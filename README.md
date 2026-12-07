# Púlpito Digital

Herramienta web (PWA) para estudio bíblico y preparación de sermones, con enfoque reformado.
Frontend React + Vite + TipTap, funciones serverless en Vercel, Supabase (auth y sermones) y Groq (IA).

## Estructura

```
frontend/
  src/            App React (componentes, hooks, servicios)
    components/tools/   Sub-paneles de ToolsPanel (buscador, diapositivas, trivia) + plantillas HTML
  api/index.js    Entrada única de la API en Vercel (solo delega a server/)
  server/         API: routes.js · dispatch.js · handlers/ (1 archivo por endpoint) · lib/ · data/
  public/         Biblias, léxico Strong, confesiones, diccionario (JSON estáticos)
  scripts/        Utilidades puntuales (translate-catalog-once.mjs)
scripts/data/     Conversores Python de los datos de /public (ver README ahí)
```

## Desarrollo local

Requiere Node ≥ 20.6.

```bash
cd frontend
cp .env.example .env.local     # completá los valores
npm install
npm run dev:api                # API en :3001  (terminal 1)
npm run dev                    # Vite en :5173, proxea /api → :3001  (terminal 2)
```

Otros comandos: `npm test` · `npm run lint` · `npm run build`.

## Cómo está protegida la API

Todas las rutas `/api/*` exigen `Authorization: Bearer <access_token de Supabase>`.
El frontend lo agrega solo mediante `apiFetch` (`src/services/api.js`); **cualquier llamada nueva a
`/api` debe usar `apiFetch`, no `fetch`.**

Orden de `server/dispatch.js`: ruta → auth → rate limit → tamaño/forma del body → handler.

| Bucket  | Tope por usuario/hora | Rutas |
|---------|-----------------------|-------|
| `ai`    | 90  | exégesis, búsquedas, contextos, trivia, traducciones, paleta, búsqueda de foto |
| `heavy` | 30  | generar diapositivas, dictado por voz, descarga de imágenes |

Los topes están en `server/lib/rateLimit.js`; el tamaño máximo por ruta en `server/routes.js`.
Sin Redis el contador es **por instancia** (no es un tope duro): para un límite global configurá
`UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` (o las `KV_REST_API_*` de Vercel KV).

Otras defensas: allowlist anti-SSRF en la descarga de imágenes (`server/lib/stockPhotos.js`), HTML
sanitizado con DOMPurify (`src/utils/sanitizeHtml.js`), cabeceras de seguridad en `vercel.json`.

## Checklist de deploy (Vercel)

1. **Rotar** `GROQ_API_KEY` si alguna vez estuvo en un repo o zip compartido.
2. Variables en *Project Settings → Environment Variables*: ver `frontend/.env.example`
   (`VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` también las usa el servidor para validar tokens).
3. *Root Directory* = `frontend`.
4. Supabase: verificar que **RLS esté activo** en `sermons` y demás tablas (la clave publishable es pública),
   y revisar la política de registro (confirmación de email / CAPTCHA): el rate limit es por usuario.
5. Opcional pero recomendado: Upstash Redis para el rate limit global.

## Agregar un endpoint

1. Crear `frontend/server/handlers/<nombre>.js` con `export default async function (req, res)`.
2. Registrarlo en `frontend/server/routes.js` (método, ruta, bucket, tamaño máximo).
3. Llamarlo desde el cliente con `apiFetch`.

## Rendimiento

- **Carga diferida:** modales y pantallas secundarias (lienzo exegético con tldraw, ayuda, lector de
  confesiones, lista de sermones…) y los sub-paneles de `ToolsPanel` se descargan al usarse
  (`src/utils/lazyComponent.js`). `docx`, `jspdf` y `jszip` se importan dinámicamente al exportar.
  Carga inicial: ~1,2 MB (344 KB gzip) contra ~3,5 MB (1 MB gzip) antes.
- **Chunks de vendors** (`editor`, `supabase`, `react`) en `vite.config.js`: cambian poco y se cachean entre deploys.
- **Exégesis con streaming:** `POST /api/exegesis` con `stream: true` responde `text/plain` token a token;
  `runExegesis` (`src/services/api.js`) entrega el texto acumulado vía `onChunk`. Sin `stream` sigue devolviendo JSON.
- **Caché local de exégesis** (40 entradas, `localStorage`): mismo versículo + traducción no vuelve a gastar IA.
  En la UI, volver a tocar el botón sobre el resultado ya mostrado pide uno nuevo.
- La PWA sigue precacheando todos los chunks, así que el uso offline no cambia.

## PWA y accesibilidad

- **Instalable de verdad:** íconos 192/512 + maskable + apple-touch generados desde el logo, `orientation: any`
  (tablet horizontal), `theme-color` alineado con el fondo y que cambia con el modo claro/oscuro.
- **Inter autoalojada** (`public/fonts`, subset latin, licencia OFL): ya no depende de que el dispositivo la tenga.
- **Actualizaciones sin perder trabajo:** cuando un Service Worker nuevo toma el control, la página se recarga
  solo si no hubo tipeo en los últimos 10 s y no hay guardados pendientes; si no, aparece un aviso con
  «Actualizar ahora» y se aplica sola apenas es seguro. Si un chunk lazy ya no existe, se avisa en vez de fallar.
- **Diálogos propios** (`src/lib/dialogs.js` + `DialogHost`): `confirmDialog()` y `notify()` reemplazan a
  `alert`/`confirm` y se pueden usar desde cualquier módulo.
- **Modales accesibles:** `useDialog` (`src/hooks/useDialog.js`) agrega `role`, `aria-modal`, trampa de foco,
  Escape y devuelve el foco al abrir/cerrar. **Todo modal nuevo debe usarlo.**
- 80 botones de solo ícono ahora tienen `aria-label`; foco visible con teclado y `prefers-reduced-motion` respetado.
- `scripts/smoke.py`: prueba en Chromium real (ver el encabezado del archivo).

## Diseño y accesibilidad visual

- **Auditoría automática (axe-core, WCAG 2 A/AA):** 0 violaciones en tema oscuro y claro
  (`python scripts/axe.py`; antes: 61 y 26 nodos con contraste insuficiente). Correrla tras cambios de color.
- **Tokens** en `src/styles/app.css`: `--text-muted` y `--text-faint` ahora cumplen 4,5:1 en ambos temas;
  `--gold`, `--danger-soft`, `--success`, `--warning`, `--accent-fill` (fondo de botones con texto blanco),
  `--line-strong`, escalas `--space-*`, `--radius-*`, `--shadow-*`, `--text-xs…xl`. Preferí tokens a hex sueltos
  (las plantillas HTML exportables, que no tienen acceso a las variables, son la excepción).
- **Tipografía:** Source Serif 4 autoalojada (`public/fonts`, subset latin, OFL) para Biblia y sermón; Inter para la UI.
- **Tema persistente** (`pd:theme` en localStorage): antes siempre arrancaba oscuro.
- **Lectura bíblica a ancho completo:** las acciones por versículo (★ 🔗 📜 📖) estaban invisibles pero seguían
  ocupando ~180 px del renglón; ahora flotan (hover o foco de teclado) y el texto usa todo el panel.
- **Un solo sistema de avisos:** los avisos de sincronización y de Biblias offline pasaron a `notify()`
  (abajo, sin tapar la cabecera). La barra «Sin conexión» sigue siendo un estado persistente.
- `scripts/shots.py`: capturas y métrica de desborde horizontal en escritorio, tablet (ambas orientaciones) y celular.

## Refinamiento oscuro y elegante (v1.5)

Todo vive en **un único bloque** al final de `src/styles/app.css` («Refinamiento visual»): para volver atrás
alcanza con borrarlo. La app arranca siempre oscura; el claro solo si el usuario lo elige.

- **Dorado sobrio** (`--gold`, `--gold-soft`, `--gold-line`) en momentos de marca: título, números de versículo,
  encabezados del sermón, traducción/libro activo. El azul queda reservado para acciones.
- **Tipografía:** títulos del sermón en serif; interlineado 1,8.
- **Modo Pantalla (lectura/púlpito):** ahora arranca en el fondo «Púlpito» (casi negro, texto marfil; antes era
  blanco), recuerda el fondo elegido (`fs-bg`), usa serif y títulos dorados en fondos oscuros.
- **Movimiento:** una sola curva (`--ease`), diálogos y avisos con entrada suave, esqueletos de carga
  (`.skeleton`) en lugar de «Cargando…». Todo respeta `prefers-reduced-motion`.
- Si el dorado resulta fuerte, se ajusta en un solo lugar: `--gold` (y `#d9b84c` en `SermonPanels.jsx` para Pantalla).

## Herramientas del sermón (v1.6)

Menú «Más acciones» (⋯) del editor:

- **Historial de versiones** (`useSermonHistory`, `VersionHistoryModal`): instantáneas **locales** (IndexedDB, store
  `sermon_versions`, DB v2) cada vez que dejás de escribir 90 s (máx. una cada 5 min), al ocultar la pestaña, y
  siempre antes de cargar una plantilla o restaurar. Máx. 40 por sermón. Restaurar guarda antes el contenido actual.
  No viaja a Supabase: no requiere cambios de esquema ni RLS (y, por eso, no sincroniza entre dispositivos).
  El hook replica las protecciones de `useSermonAutoSave` contra cruces entre sermones (clave y contenido leídos
  juntos, temporizador descartado al cambiar de sermón, margen tras el cambio).
- **Plantillas** (`sermonTemplates.js`): básica, expositivo, temático, textual y cristocéntrico. Reemplazar pide
  confirmación y deja copia en el historial. Para agregar una, sumar un objeto a `SERMON_TEMPLATES`.
- **Exportar Markdown** (`utils/exportMarkdown.js`): títulos, listas anidadas, citas y énfasis.
- **Verificación de citas confesionales** (`utils/confessionCitations.js`, `ConfessionCheck`): en el resultado de la
  exégesis detecta citas a Westminster (Confesión y Catecismo Mayor), Heidelberg, Belga y Dort, comprueba que
  existan en `/public/confessions` y muestra el texto real. Lo inexistente va primero. Las citas por Domingo de
  Heidelberg y al Catecismo Menor figuran como «sin contrastar» (la app no los indexa): nunca como correctas.
  **Verifica la existencia de la referencia, no que respalde la afirmación del análisis.** Los textos locales están en inglés.
- `scripts/fase5.py`: recorrido completo en Chromium real (21 comprobaciones).

## Biblia local y trivia (v1.6.1)

- **No se usa api.bible.** Todas las traducciones se leen de `public/bibles/*.json`; se eliminaron los endpoints
  `/api/verse` y `/api/bible/*` y la variable `BIBLE_API_KEY`.
- **La trivia** corre en una ventana aparte (blob) sin sesión ni Biblia propias. Le pide a la app, por `postMessage`
  y solo entre ventanas del mismo origen, (1) el token de Supabase vigente (nunca se escribe en el HTML) y (2) el
  texto de cada pasaje, leído de la Biblia local (`TRIVIA_TRANSLATION = 'nbla'` en `TriviaLauncherPanel.jsx`).
  Si el navegador bloquea la ventana emergente se avisa (un HTML descargado no tendría sesión).
- `scripts/trivia.py`: prueba de la trivia en Chromium real.

## Trivia: más viva y proyectable (v1.7)

La trivia (`tools/triviaTemplate.js`) ya traía peregrino, confeti, racha, sonidos y temporizador; se sumó:

- **Teclado** para manejarla desde la compu mientras se proyecta: `A–D` o `1–4` responden, `Espacio`/`Enter`/`→`
  avanzan, `M` silencia, `F` pantalla completa. Botones 🔊/⛶ en la esquina; el sonido se recuerda.
- **Pantallas anchas (TV/proyector, ≥1240 px y 3:2):** disposición ancha con opciones en 2×2 y escala de hasta 2,2×
  (`fitScale`); en la ventana chica nada cambia.
- **Accesibilidad:** `prefers-reduced-motion` (sin animaciones, confeti ni partículas), región `aria-live` que anuncia
  pregunta, opciones y acierto/error, ilustración marcada como decorativa, foco visible.
- **Pulido:** tipografía Source Serif 4 (igual que la app), letras en medallón, brillo en el botón principal y la cruz,
  progreso dorado que cuenta la pregunta respondida, puntaje final que cuenta hacia arriba, aviso «¡Se acabó el
  tiempo!» y «¡Imparable!» a la 5.ª racha.
- Al agregar JS/CSS dentro de la plantilla: **no usar backticks ni `${` sin escapar** (vive dentro de un template literal).
- `scripts/trivia.py` (18+ comprobaciones) y `scripts/trivia_shots.py` (capturas, incluida vista de TV).
