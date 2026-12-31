import { describe, expect, it } from 'vitest'
import type { StorageLike } from './storage'
import { readJsonStorage, writeJsonStorage } from './storage'
import {
  MAX_WATCHLIST_SIZE,
  WATCHLIST_STORAGE_KEY,
  loadWatchlistIds,
  sanitizeWatchlistIds,
  saveWatchlistIds,
  toggleWatchlistId,
} from './watchlist'

function createMemoryStorage(initial?: Record<string, string>): StorageLike {
  const map = new Map<string, string>(Object.entries(initial ?? {}))
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
    removeItem: (key) => {
      map.delete(key)
    },
  }
}

function createBrokenStorage(): StorageLike {
  return {
    getItem: () => {
      throw new Error('SecurityError')
    },
    setItem: () => {
      throw new Error('QuotaExceededError')
    },
    removeItem: () => {
      throw new Error('SecurityError')
    },
  }
}

describe('storage safety', () => {
  it('returns null on corrupted JSON or throwing storage', () => {
    const corrupted = createMemoryStorage({ k: '{bad json' })
    expect(readJsonStorage('k', (v) => v, corrupted)).toBeNull()

    const broken = createBrokenStorage()
    expect(readJsonStorage('k', (v) => v, broken)).toBeNull()
    expect(writeJsonStorage('k', ['90'], broken)).toBe(false)
  })
})

describe('watchlist storage', () => {
  it('stores IDs only, deduplicates, and filters invalid entries', () => {
    const storage = createMemoryStorage()
    const saved = saveWatchlistIds(['90', '80', '90', ' bad id! ', ''], storage)
    expect(saved).toEqual(['90', '80'])
    expect(storage.getItem(WATCHLIST_STORAGE_KEY)).toBe('["90","80"]')
    expect(loadWatchlistIds(storage)).toEqual(['90', '80'])
  })

  it('recovers safely from corrupted or non-array stored values', () => {
    expect(
      loadWatchlistIds(createMemoryStorage({ [WATCHLIST_STORAGE_KEY]: 'not-json' })),
    ).toEqual([])
    expect(
      loadWatchlistIds(createMemoryStorage({ [WATCHLIST_STORAGE_KEY]: '{"id":"90"}' })),
    ).toEqual([])
    expect(
      loadWatchlistIds(createMemoryStorage({ [WATCHLIST_STORAGE_KEY]: '[123, null, "90", "80"]' })),
    ).toEqual(['90', '80'])
    expect(loadWatchlistIds(createBrokenStorage())).toEqual([])
  })

  it('caps watchlist size at MAX_WATCHLIST_SIZE', () => {
    const many = Array.from({ length: MAX_WATCHLIST_SIZE + 25 }, (_, i) => String(i + 1))
    expect(sanitizeWatchlistIds(many)).toHaveLength(MAX_WATCHLIST_SIZE)
  })

  it('toggles coin IDs cleanly without mutating input', () => {
    const initial = ['90', '80']
    const removed = toggleWatchlistId(initial, '90')
    expect(removed).toEqual({ ids: ['80'], added: false })
    expect(initial).toEqual(['90', '80'])

    const added = toggleWatchlistId(removed.ids, '48543')
    expect(added).toEqual({ ids: ['48543', '80'], added: true })
  })
})
