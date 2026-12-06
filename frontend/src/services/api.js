import { API_URL } from '../config';
import { supabase } from '../lib/supabase';

/**
 * fetch() para nuestra API (/api/*): agrega el access_token de Supabase.
 * Si el servidor responde 401 (token vencido) refresca la sesión y reintenta una vez.
 */
export async function apiFetch(input, init = {}) {
  const send = async (refresh = false) => {
    let session = null;
    try {
      const { data } = refresh
        ? await supabase.auth.refreshSession()
        : await supabase.auth.getSession();
      session = data?.session ?? null;
    } catch { /* sin sesión: el servidor responderá 401 */ }

    const headers = new Headers(init.headers || {});
    if (session?.access_token) headers.set('Authorization', `Bearer ${session.access_token}`);
    return fetch(input, { ...init, headers });
  };

  const res = await send();
  return res.status === 401 ? send(true) : res;
}

// ── Exégesis: streaming + caché local ───────────────────────────────────────
// Mismo versículo + traducción → mismo resultado sin gastar cuota de IA.
// Máx. 40 entradas (las más viejas se descartan). Pasar { fresh: true } para saltear el caché.
const EXEGESIS_CACHE_KEY = 'pd:exegesis:v1';
const EXEGESIS_CACHE_MAX = 40;

function readExegesisCache() {
  try { return JSON.parse(localStorage.getItem(EXEGESIS_CACHE_KEY) || '{}') || {}; } catch { return {}; }
}

function writeExegesisCache(key, text) {
  try {
    const all = readExegesisCache();
    all[key] = { t: text, at: Date.now() };
    const keys = Object.keys(all);
    if (keys.length > EXEGESIS_CACHE_MAX) {
      keys.sort((a, b) => all[a].at - all[b].at)
        .slice(0, keys.length - EXEGESIS_CACHE_MAX)
        .forEach((k) => delete all[k]);
    }
    localStorage.setItem(EXEGESIS_CACHE_KEY, JSON.stringify(all));
  } catch { /* storage lleno o bloqueado: no pasa nada */ }
}

/**
 * @param {object}   [opts]
 * @param {(partial: string) => void} [opts.onChunk]  recibe el texto acumulado a medida que llega
 * @param {boolean}  [opts.fresh]                     ignora el caché local
 * @returns {Promise<{ text: string }>}
 * Si el stream se corta, lanza un Error con `.partial` (texto recibido hasta ahí).
 */
export async function runExegesis(reference, text, translation, { onChunk, fresh = false } = {}) {
  const cacheKey = `${translation}|${reference}|${text}`;
  if (!fresh) {
    const hit = readExegesisCache()[cacheKey];
    if (hit?.t) {
      onChunk?.(hit.t);
      return { text: hit.t };
    }
  }

  const res = await apiFetch(`${API_URL}/api/exegesis`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reference, text, translation, stream: true })
  });

  if (!res.ok) {
    throw new Error('Error en exégesis');
  }

  // Respuesta JSON clásica (servidor sin streaming)
  if ((res.headers.get('content-type') || '').includes('application/json')) {
    const data = await res.json();
    if (data?.text) writeExegesisCache(cacheKey, data.text);
    return data;
  }

  let acc = '';
  try {
    if (!res.body?.getReader) {
      acc = await res.text();
      onChunk?.(acc);
    } else {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        onChunk?.(acc);
      }
      acc += decoder.decode();
    }
  } catch (err) {
    const e = new Error('Respuesta interrumpida', { cause: err });
    e.partial = acc;
    throw e;
  }

  if (!acc.trim()) throw new Error('Respuesta vacía');
  writeExegesisCache(cacheKey, acc);
  return { text: acc };
}
