import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { addSermonVersion, deleteSermonVersion, getSermonVersions, pruneSermonVersions } from './db.js'

const v = (sermonKey, n, extra = {}) => ({
  sermonKey,
  content: { type: 'doc', n },
  title: `T${n}`,
  words: n,
  reason: 'auto',
  createdAt: 1000 + n,
  ...extra,
})

describe('historial de versiones (IndexedDB)', () => {
  it('guarda y devuelve la más reciente primero, separado por sermón', async () => {
    await addSermonVersion(v('a', 1))
    await addSermonVersion(v('a', 3))
    await addSermonVersion(v('a', 2))
    await addSermonVersion(v('b', 9))
    expect((await getSermonVersions('a')).map((x) => x.words)).toEqual([3, 2, 1])
    expect((await getSermonVersions('b')).map((x) => x.words)).toEqual([9])
    expect(await getSermonVersions('nada')).toEqual([])
  })

  it('poda conservando las más recientes', async () => {
    for (let i = 1; i <= 8; i++) await addSermonVersion(v('p', i))
    await pruneSermonVersions('p', 3)
    expect((await getSermonVersions('p')).map((x) => x.words)).toEqual([8, 7, 6])
  })

  it('borra una versión puntual', async () => {
    const id = await addSermonVersion(v('d', 1))
    await addSermonVersion(v('d', 2))
    await deleteSermonVersion(id)
    expect((await getSermonVersions('d')).map((x) => x.words)).toEqual([2])
  })
})
