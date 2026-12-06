// ── IndexedDB: caché de sermones + cola de guardados pendientes ───────────────
const DB_NAME    = 'pulpito-digital'
const DB_VERSION = 1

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
