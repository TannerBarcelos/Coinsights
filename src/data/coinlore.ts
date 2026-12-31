import { readJsonStorage, writeJsonStorage, type StorageLike } from '../lib/storage'
import {
  CoinNotFoundError,
  ProviderError,
  type ChartRange,
  type Coin,
  type MarketSnapshot,
  type PricePoint,
  type SearchResult,
} from './types'
import {
  parseCachedCoin,
  parseHistoryResponse,
  parseOhlcvResponse,
  parsePositiveNumber,
  parseSearchResponse,
  parseSparklineResponse,
  parseTickersResponse,
} from './validate'

const API_BASE = 'https://api.coinlore.net/api/v2'
const REQUEST_TIMEOUT_MS = 12_000
const MARKET_CACHE_KEY = 'coininsights:cache:market:v2'
const COIN_CACHE_PREFIX = 'coininsights:cache:coin:v2:'
const MEMORY_TTL_MS = 45_000
const OHLCV_TTL_MS = 10 * 60_000

interface MemoryEntry<T> {
  value: T
  expiresAt: number
}

const memoryCache = new Map<string, MemoryEntry<unknown>>()
const inflight = new Map<string, Promise<unknown>>()

export function clearMemoryCache(): void {
  memoryCache.clear()
  inflight.clear()
}

function createAbortError(): DOMException {
  return new DOMException('Aborted', 'AbortError')
}

function withCallerSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) {
    // Avoid unhandled rejection if the shared promise rejects later and nobody else awaits it.
    promise.catch(() => {})
    return Promise.reject(createAbortError())
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(createAbortError())
    }
    signal.addEventListener('abort', onAbort, { once: true })

    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        if (!signal.aborted) resolve(value)
      },
      (err) => {
        signal.removeEventListener('abort', onAbort)
        if (!signal.aborted) reject(err)
      },
    )
  })
}

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key)
    return null
  }
  return entry.value as T
}

function setCached<T>(key: string, value: T, ttlMs: number): T {
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs })
  return value
}

async function fetchJson(
  path: string,
  options?: { fetcher?: typeof fetch },
): Promise<unknown> {
  const fetcher = options?.fetcher ?? globalThis.fetch
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    const response = await fetcher(`${API_BASE}${path}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })

    if (!response.ok) {
      let message = `CoinLore returned HTTP ${response.status}.`
      try {
        const body = (await response.json()) as { error?: { message?: string; code?: string } }
        if (body?.error?.code === 'coin_not_found') {
          throw new ProviderError(body.error.message ?? message, 404)
        }
        if (body?.error?.message) {
          message = body.error.message
        }
      } catch (err) {
        if (err instanceof ProviderError) throw err
      }
      throw new ProviderError(message, response.status)
    }

    return await response.json()
  } catch (err) {
    if (err instanceof ProviderError) throw err
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ProviderError('Request timed out. CoinLore took too long to respond.')
    }
    throw new ProviderError('Unable to reach CoinLore. Check your connection and try again.')
  } finally {
    clearTimeout(timeout)
  }
}

function dedupeRequest<T>(
  key: string,
  ttlMs: number,
  bypassCache: boolean,
  factory: () => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError())
  }

  if (!bypassCache) {
    const cached = getCached<T>(key)
    if (cached !== null) return Promise.resolve(cached)
  }

  let shared = inflight.get(key) as Promise<T> | undefined
  if (!shared) {
    shared = factory()
      .then((result) => {
        setCached(key, result, ttlMs)
        return result
      })
      .finally(() => {
        inflight.delete(key)
      })
    inflight.set(key, shared)
  }

  return withCallerSignal(shared, signal)
}

function validateMarketSnapshot(raw: unknown): MarketSnapshot | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  if (!Array.isArray(record.coins)) return null
  const fetchedAt = parsePositiveNumber(record.fetchedAt)
  if (fetchedAt === null) return null

  const coins: Coin[] = []
  for (const item of record.coins) {
    const parsed = parseCachedCoin(item)
    if (parsed) coins.push(parsed)
  }
  if (coins.length === 0) return null

  return { coins, fetchedAt }
}

export function loadCachedMarketSnapshot(storage?: StorageLike | null): MarketSnapshot | null {
  return readJsonStorage(MARKET_CACHE_KEY, validateMarketSnapshot, storage)
}

export function saveCachedMarketSnapshot(
  snapshot: MarketSnapshot,
  storage?: StorageLike | null,
): void {
  writeJsonStorage(MARKET_CACHE_KEY, snapshot, storage)
}

interface CachedCoinSnapshot {
  coin: Coin
  fetchedAt: number
}

function validateCachedCoinSnapshot(raw: unknown): CachedCoinSnapshot | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const record = raw as Record<string, unknown>
  const coin = parseCachedCoin(record.coin)
  const fetchedAt = parsePositiveNumber(record.fetchedAt)
  if (!coin || fetchedAt === null) return null
  return { coin, fetchedAt }
}

export function loadCachedCoin(
  coinId: string,
  storage?: StorageLike | null,
): CachedCoinSnapshot | null {
  const direct = readJsonStorage(
    `${COIN_CACHE_PREFIX}${coinId}`,
    validateCachedCoinSnapshot,
    storage,
  )
  if (direct) return direct

  const market = loadCachedMarketSnapshot(storage)
  if (!market) return null
  const found = market.coins.find((c) => c.id === coinId || c.slug === coinId.toLowerCase())
  return found ? { coin: found, fetchedAt: market.fetchedAt } : null
}

export function saveCachedCoin(
  coin: Coin,
  fetchedAt: number,
  storage?: StorageLike | null,
): void {
  writeJsonStorage(`${COIN_CACHE_PREFIX}${coin.id}`, { coin, fetchedAt }, storage)
}

export async function fetchMarketSnapshot(options?: {
  forceRefresh?: boolean
  signal?: AbortSignal
  fetcher?: typeof fetch
}): Promise<MarketSnapshot> {
  const force = Boolean(options?.forceRefresh)
  return dedupeRequest(
    'market:top100',
    MEMORY_TTL_MS,
    force,
    async () => {
      const tickersRaw = await fetchJson('/tickers/?start=0&limit=100', {
        fetcher: options?.fetcher,
      })
      const coins = parseTickersResponse(tickersRaw)
      if (coins.length === 0) {
        throw new ProviderError('CoinLore returned an empty market list.')
      }
      const result: MarketSnapshot = {
        coins,
        fetchedAt: Date.now(),
      }
      saveCachedMarketSnapshot(result)
      return result
    },
    options?.signal,
  )
}

export async function fetchCoinsByIds(
  ids: readonly string[],
  options?: { forceRefresh?: boolean; signal?: AbortSignal; fetcher?: typeof fetch },
): Promise<{ coins: Coin[]; fetchedAt: number }> {
  const cleanIds = Array.from(
    new Set(ids.map((id) => id.trim()).filter((id) => /^\d+$/.test(id))),
  ).slice(0, 100)

  if (cleanIds.length === 0) {
    return { coins: [], fetchedAt: Date.now() }
  }

  const key = `tickers:${cleanIds.join(',')}`
  return dedupeRequest(
    key,
    MEMORY_TTL_MS,
    Boolean(options?.forceRefresh),
    async () => {
      const raw = await fetchJson(`/ticker/?id=${encodeURIComponent(cleanIds.join(','))}`, {
        fetcher: options?.fetcher,
      })
      const coins = parseTickersResponse(raw)
      const fetchedAt = Date.now()
      for (const coin of coins) {
        saveCachedCoin(coin, fetchedAt)
      }
      return { coins, fetchedAt }
    },
    options?.signal,
  )
}

export async function fetchCoinDetail(
  idOrSlug: string,
  options?: { forceRefresh?: boolean; signal?: AbortSignal; fetcher?: typeof fetch },
): Promise<{ coin: Coin; fetchedAt: number }> {
  const trimmed = idOrSlug.trim()
  if (!trimmed) throw new CoinNotFoundError(idOrSlug)

  let coinId = trimmed
  if (!/^\d+$/.test(trimmed)) {
    const matches = await searchCoins(trimmed, options)
    const exact = matches.find(
      (item) =>
        item.slug.toLowerCase() === trimmed.toLowerCase() ||
        item.symbol.toLowerCase() === trimmed.toLowerCase(),
    )
    if (!exact) {
      throw new CoinNotFoundError(trimmed)
    }
    coinId = exact.id
  }

  try {
    const result = await fetchCoinsByIds([coinId], options)
    const coin = result.coins[0]
    if (!coin) throw new CoinNotFoundError(trimmed)
    return { coin, fetchedAt: result.fetchedAt }
  } catch (err) {
    if (err instanceof ProviderError && err.status === 404) {
      throw new CoinNotFoundError(trimmed)
    }
    throw err
  }
}

export async function searchCoins(
  query: string,
  options?: { signal?: AbortSignal; fetcher?: typeof fetch },
): Promise<SearchResult[]> {
  const trimmed = query.trim()
  if (trimmed.length < 1) return []
  const key = `search:${trimmed.toLowerCase()}`
  return dedupeRequest(
    key,
    60_000,
    false,
    async () => {
      const raw = await fetchJson(`/search/?q=${encodeURIComponent(trimmed)}`, {
        fetcher: options?.fetcher,
      })
      return parseSearchResponse(raw)
    },
    options?.signal,
  )
}

function sliceOhlcvRange(points: readonly PricePoint[], days: number): PricePoint[] {
  if (points.length <= days) return [...points]
  return points.slice(points.length - days)
}

export async function fetchCoinHistory(
  coinId: string,
  range: ChartRange,
  options?: { forceRefresh?: boolean; signal?: AbortSignal; fetcher?: typeof fetch },
): Promise<PricePoint[]> {
  const force = Boolean(options?.forceRefresh)
  if (!/^\d+$/.test(coinId.trim())) {
    return []
  }

  if (range === '24h') {
    return dedupeRequest(
      `history:24h:${coinId}`,
      MEMORY_TTL_MS,
      force,
      async () => {
        const raw = await fetchJson(`/coin/history/?id=${encodeURIComponent(coinId)}`, {
          fetcher: options?.fetcher,
        })
        return parseHistoryResponse(raw)
      },
      options?.signal,
    )
  }

  if (range === '7d') {
    return dedupeRequest(
      `history:7d:${coinId}`,
      3 * 60_000,
      force,
      async () => {
        try {
          const raw = await fetchJson(`/sparklines/?ids=${encodeURIComponent(coinId)}`, {
            fetcher: options?.fetcher,
          })
          const points = parseSparklineResponse(raw, coinId)
          if (points.length >= 2) return points
        } catch {
          // Fall through to daily OHLCV if sparklines are unavailable for a long-tail coin.
        }
        const ohlcv = await fetchYearlyOhlcv(coinId, {
          forceRefresh: force,
          fetcher: options?.fetcher,
        })
        return sliceOhlcvRange(ohlcv, 7)
      },
      options?.signal,
    )
  }

  const yearly = await fetchYearlyOhlcv(coinId, {
    forceRefresh: force,
    signal: options?.signal,
    fetcher: options?.fetcher,
  })
  if (range === '30d') return sliceOhlcvRange(yearly, 30)
  if (range === '90d') return sliceOhlcvRange(yearly, 90)
  return yearly
}

function fetchYearlyOhlcv(
  coinId: string,
  options?: { forceRefresh?: boolean; signal?: AbortSignal; fetcher?: typeof fetch },
): Promise<PricePoint[]> {
  return dedupeRequest(
    `ohlcv:365:${coinId}`,
    OHLCV_TTL_MS,
    Boolean(options?.forceRefresh),
    async () => {
      const raw = await fetchJson(
        `/coin/ohlcv/?coin=${encodeURIComponent(coinId)}&limit=365`,
        { fetcher: options?.fetcher },
      )
      return parseOhlcvResponse(raw)
    },
    options?.signal,
  )
}
