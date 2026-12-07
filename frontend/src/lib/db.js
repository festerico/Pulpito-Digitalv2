// ── IndexedDB: caché de sermones + cola de guardados pendientes ───────────────
const DB_NAME    = 'pulpito-digital'
const DB_VERSION = 2

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)

    req.onupgradeneeded = (e) => {
      const db = e.target.result
      // Caché de sermones para lectura offline
      if (!db.objectStoreNames.contains('sermons')) {
        db.createObjectStore('sermons', { keyPath: 'id' })
      }
      // Cola de guardados pendientes (cuando se edita offline)
      if (!db.objectStoreNames.contains('pending_saves')) {
        const store = db.createObjectStore('pending_saves', { keyPath: 'localId' })
        store.createIndex('timestamp', 'timestamp')
      }
      // Historial local de versiones de cada sermón (v2)
      if (!db.objectStoreNames.contains('sermon_versions')) {
        const store = db.createObjectStore('sermon_versions', { keyPath: 'id', autoIncrement: true })
        store.createIndex('by_sermon', 'sermonKey')
      }
    }

    req.onsuccess  = (e) => resolve(e.target.result)
    req.onerror    = (e) => reject(e.target.error)
  })
}

// ── Caché de sermones ─────────────────────────────────────────────────────────

export async function cacheSermon(sermon) {
  try {
    const db = await openDB()
    await new Promise((resolve, reject) => {
      const tx  = db.transaction('sermons', 'readwrite')
      tx.objectStore('sermons').put({
        ...sermon,
        cachedAt: new Date().toISOString(),
      })
      tx.oncomplete = resolve
      tx.onerror    = (e) => reject(e.target.error)
    })
  } catch (err) {
    console.warn('No se pudo cachear el sermón:', err)
  }
}

export async function getCachedSermon(id) {
  try {
    const db = await openDB()
    return await new Promise((resolve, reject) => {
      const tx  = db.transaction('sermons', 'readonly')
      const req = tx.objectStore('sermons').get(id)
      req.onsuccess = () => resolve(req.result || null)
      req.onerror   = (e) => reject(e.target.error)
    })
  } catch {
    return null
  }
}

export async function getCachedSermons() {
  try {
    const db = await openDB()
    return await new Promise((resolve, reject) => {
      const tx  = db.transaction('sermons', 'readonly')
      const req = tx.objectStore('sermons').getAll()
      req.onsuccess = () => resolve(req.result || [])
      req.onerror   = (e) => reject(e.target.error)
    })
  } catch {
    return []
  }
}

// ── Cola de guardados pendientes ──────────────────────────────────────────────

export async function addPendingSave({ sermonId, title, content, userId }) {
  try {
    const db = await openDB()
    await new Promise((resolve, reject) => {
      const tx    = db.transaction('pending_saves', 'readwrite')
      const store = tx.objectStore('pending_saves')
      // Usar sermonId como localId para que upserts no dupliquen
      store.put({
        localId:   sermonId || `new-${Date.now()}`,
        sermonId,
        title,
        content,
        userId,
        timestamp: Date.now(),
      })
      tx.oncomplete = resolve
      tx.onerror    = (e) => reject(e.target.error)
    })
  } catch (err) {
    console.warn('No se pudo encolar el guardado:', err)
  }
}

export async function getPendingSaves() {
  try {
    const db = await openDB()
    return await new Promise((resolve, reject) => {
      const tx  = db.transaction('pending_saves', 'readonly')
      const req = tx.objectStore('pending_saves').getAll()
      req.onsuccess = () => resolve(req.result || [])
      req.onerror   = (e) => reject(e.target.error)
    })
  } catch {
    return []
  }
}

export async function removePendingSave(localId) {
  try {
    const db = await openDB()
    await new Promise((resolve, reject) => {
      const tx = db.transaction('pending_saves', 'readwrite')
      tx.objectStore('pending_saves').delete(localId)
      tx.oncomplete = resolve
      tx.onerror    = (e) => reject(e.target.error)
    })
  } catch (err) {
    console.warn('No se pudo remover el guardado pendiente:', err)
  }
}

export async function countPendingSaves() {
  try {
    const db = await openDB()
    return await new Promise((resolve, reject) => {
      const tx  = db.transaction('pending_saves', 'readonly')
      const req = tx.objectStore('pending_saves').count()
      req.onsuccess = () => resolve(req.result || 0)
      req.onerror   = () => resolve(0)
    })
  } catch {
    return 0
  }
}

// ── Historial de versiones ────────────────────────────────────────────────────
// Instantáneas locales del contenido (no viajan a Supabase). sermonKey = id del
// sermón, o 'new' mientras todavía no se guardó.

const idbReq = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

/** @returns {Promise<number|null>} id de la versión, o null si falló */
export async function addSermonVersion({ sermonKey, content, title, words, reason, createdAt = Date.now() }) {
  try {
    const db = await openDB()
    const tx = db.transaction('sermon_versions', 'readwrite')
    return await idbReq(tx.objectStore('sermon_versions').add({ sermonKey, content, title, words, reason, createdAt }))
  } catch (err) {
    console.warn('No se pudo guardar la versión:', err)
    return null
  }
}

/** Versiones de un sermón, la más reciente primero. */
export async function getSermonVersions(sermonKey) {
  try {
    const db = await openDB()
    const all = await idbReq(db.transaction('sermon_versions').objectStore('sermon_versions').index('by_sermon').getAll(sermonKey))
    return all.sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
  } catch (err) {
    console.warn('No se pudo leer el historial:', err)
    return []
  }
}

export async function deleteSermonVersion(id) {
  try {
    const db = await openDB()
    await idbReq(db.transaction('sermon_versions', 'readwrite').objectStore('sermon_versions').delete(id))
  } catch (err) {
    console.warn('No se pudo borrar la versión:', err)
  }
}

/** Conserva solo las `keep` versiones más recientes de ese sermón. */
export async function pruneSermonVersions(sermonKey, keep = 40) {
  const all = await getSermonVersions(sermonKey)
  await Promise.all(all.slice(keep).map((v) => deleteSermonVersion(v.id)))
}
