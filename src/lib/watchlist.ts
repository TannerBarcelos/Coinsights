import { getBrowserStorage, readJsonStorage, writeJsonStorage, type StorageLike } from './storage'

export const WATCHLIST_STORAGE_KEY = 'coininsights:watchlist:v1'
export const MAX_WATCHLIST_SIZE = 100

const VALID_COIN_ID = /^[A-Za-z0-9_-]{1,32}$/

export function sanitizeWatchlistIds(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (!VALID_COIN_ID.test(trimmed) || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
    if (result.length >= MAX_WATCHLIST_SIZE) break
  }
  return result
}

export function loadWatchlistIds(storage: StorageLike | null = getBrowserStorage()): string[] {
  return readJsonStorage(WATCHLIST_STORAGE_KEY, sanitizeWatchlistIds, storage) ?? []
}

export function saveWatchlistIds(
  ids: readonly string[],
  storage: StorageLike | null = getBrowserStorage(),
): string[] {
  const clean = sanitizeWatchlistIds([...ids]) ?? []
  writeJsonStorage(WATCHLIST_STORAGE_KEY, clean, storage)
  return clean
}

export function toggleWatchlistId(
  current: readonly string[],
  coinId: string,
): { ids: string[]; added: boolean } {
  const trimmed = coinId.trim()
  if (!VALID_COIN_ID.test(trimmed)) {
    return { ids: [...current], added: false }
  }
  if (current.includes(trimmed)) {
    return { ids: current.filter((id) => id !== trimmed), added: false }
  }
  if (current.length >= MAX_WATCHLIST_SIZE) {
    return { ids: [...current], added: false }
  }
  return { ids: [trimmed, ...current], added: true }
}

type Listener = (ids: string[]) => void
const listeners = new Set<Listener>()
let storageBound = false

function notifyAll(ids: string[]) {
  for (const listener of listeners) {
    listener(ids)
  }
}

export function subscribeWatchlist(listener: Listener): () => void {
  listeners.add(listener)
  if (!storageBound && typeof window !== 'undefined') {
    storageBound = true
    window.addEventListener('storage', (event) => {
      if (event.key === WATCHLIST_STORAGE_KEY || event.key === null) {
        notifyAll(loadWatchlistIds())
      }
    })
  }
  return () => {
    listeners.delete(listener)
  }
}

export function setWatchlistIds(ids: readonly string[]): string[] {
  const saved = saveWatchlistIds(ids)
  notifyAll(saved)
  return saved
}

export function toggleWatchlist(coinId: string): { ids: string[]; added: boolean } {
  const next = toggleWatchlistId(loadWatchlistIds(), coinId)
  const saved = saveWatchlistIds(next.ids)
  notifyAll(saved)
  return { ids: saved, added: next.added }
}
