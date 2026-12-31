import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CoinNotFoundError,
  ProviderError,
  clearMemoryCache,
  fetchCoinDetail,
  fetchCoinHistory,
  fetchMarketSnapshot,
  loadCachedMarketSnapshot,
  parseCoin,
  parseHistoryResponse,
  parseOhlcvResponse,
  parseSearchResponse,
  parseSparklineResponse,
  parseTickersResponse,
  saveCachedMarketSnapshot,
  searchCoins,
} from './index'
import type { StorageLike } from '../lib/storage'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  }
}

beforeEach(() => {
  clearMemoryCache()
})

describe('CoinLore v2 response validation', () => {
  it('parses scientific-notation prices and percent changes cleanly', () => {
    const shib = parseCoin({
      id: '45088',
      symbol: 'shib',
      name: 'Shiba Inu',
      nameid: 'shiba-inu',
      rank: 25,
      price_usd: '3.0277055555556e-6',
      price_btc: '0.00000000006',
      percent_change_1h: '0.12',
      percent_change_24h: '-2.54',
      percent_change_7d: '5.1',
    })

    expect(shib).not.toBeNull()
    expect(shib?.symbol).toBe('SHIB')
    expect(shib?.priceUsd).toBeCloseTo(3.0277055555556e-6, 12)
    expect(shib?.change24h).toBe(-2.54)
    expect(shib?.change7d).toBe(5.1)
  })

  it('rejects malformed ticker envelopes and skips incomplete rows', () => {
    expect(() => parseTickersResponse({ nope: true })).toThrow()
    const coins = parseTickersResponse({
      data: [{ id: '90', symbol: 'BTC', name: 'Bitcoin', price_usd: '50000' }, { id: '' }],
    })
    expect(coins).toHaveLength(1)
    expect(coins[0]?.id).toBe('90')
  })

  it('preserves the first point and sorts OHLCV ascending in UTC', () => {
    const points = parseOhlcvResponse({
      data: [
        { time: '2026-12-29T00:00:00Z', close: '48061.96' },
        { time: '2026-12-28T00:00:00Z', close: '49028.28' },
        { time: '2026-12-27T00:00:00Z', close: '49257.92' },
      ],
    })
    expect(points).toHaveLength(3)
    expect(points[0]).toEqual({ time: Date.UTC(2026, 11, 27, 0, 0, 0), price: 49257.92 })
    expect(points[2]).toEqual({ time: Date.UTC(2026, 11, 29, 0, 0, 0), price: 48061.96 })
  })

  it('parses 24h history and 7d sparkline timestamps accurately in UTC', () => {
    const history = parseHistoryResponse({
      data: [
        { time: '2026-12-30T01:00:00Z', price: '48139.23' },
        { time: '2026-12-30T02:00:00Z', price: '48233.05' },
      ],
    })
    expect(history).toEqual([
      { time: Date.UTC(2026, 11, 30, 1, 0, 0), price: 48139.23 },
      { time: Date.UTC(2026, 11, 30, 2, 0, 0), price: 48233.05 },
    ])

    const spark = parseSparklineResponse(
      {
        start_at: 1798070400,
        interval_seconds: 3600,
        data: {
          bitcoin: { id: '90', prices: [47000, 47500, 48000] },
        },
      },
      '90',
    )
    expect(spark).toEqual([
      { time: 1798070400 * 1000, price: 47000 },
      { time: (1798070400 + 3600) * 1000, price: 47500 },
      { time: (1798070400 + 7200) * 1000, price: 48000 },
    ])
  })

  it('filters search results to unique coins', () => {
    const results = parseSearchResponse({
      data: [
        { id: '90', symbol: 'btc', name: 'Bitcoin', nameid: 'bitcoin', rank: 1, type: 'coin' },
        { id: '90', symbol: 'btc', name: 'Bitcoin', nameid: 'bitcoin', rank: 1, type: 'coin' },
        { id: '1', symbol: 'BIN', name: 'Binance', type: 'exchange' },
      ],
    })
    expect(results).toEqual([
      { id: '90', symbol: 'BTC', name: 'Bitcoin', slug: 'bitcoin', rank: 1 },
    ])
  })
})

describe('CoinLore API client behavior', () => {
  it('throws CoinNotFoundError when CoinLore returns 404 coin_not_found', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({ error: { code: 'coin_not_found', message: 'Unknown coin ID 999999.' } }, 404),
    )

    await expect(fetchCoinDetail('999999', { fetcher })).rejects.toBeInstanceOf(CoinNotFoundError)
  })

  it('throws ProviderError on network failure without fabricating data', async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(fetchMarketSnapshot({ fetcher })).rejects.toBeInstanceOf(ProviderError)
  })

  it('reuses cached 365-day OHLCV data across 30d, 90d, and 1y ranges', async () => {
    const candles = Array.from({ length: 120 }, (_, i) => ({
      time: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
      close: String(100 + i),
    })).reverse()

    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ data: candles }))

    const points30 = await fetchCoinHistory('90', '30d', { fetcher })
    const points90 = await fetchCoinHistory('90', '90d', { fetcher })
    const points1y = await fetchCoinHistory('90', '1y', { fetcher })

    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(points30).toHaveLength(30)
    expect(points90).toHaveLength(90)
    expect(points1y).toHaveLength(120)
    expect(points30[0]?.price).toBe(190)
    expect(points30[29]?.price).toBe(219)
  })

  it('does not cancel a shared in-flight request when the first caller aborts (30d then 90d)', async () => {
    const candles = Array.from({ length: 120 }, (_, i) => ({
      time: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
      close: String(100 + i),
    })).reverse()

    const deferred: { resolve: ((res: Response) => void) | null } = { resolve: null }
    const fetcher = vi.fn<typeof fetch>().mockImplementation(
      (_input, init) =>
        new Promise<Response>((resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
          deferred.resolve = resolve
        }),
    )

    const firstController = new AbortController()
    const secondController = new AbortController()

    const call30d = fetchCoinHistory('90', '30d', { fetcher, signal: firstController.signal })
    const call90d = fetchCoinHistory('90', '90d', { fetcher, signal: secondController.signal })

    // First caller aborts while the shared OHLCV request is still in flight.
    firstController.abort()
    await expect(call30d).rejects.toMatchObject({ name: 'AbortError' })

    // Underlying network request must still complete and resolve the second caller.
    expect(fetcher).toHaveBeenCalledTimes(1)
    deferred.resolve?.(jsonResponse({ data: candles }))

    const points90 = await call90d
    expect(points90).toHaveLength(90)
    expect(points90[0]?.price).toBe(130)
    expect(points90[89]?.price).toBe(219)
  })

  it('does not cancel a shared in-flight search request when the first caller aborts', async () => {
    const deferred: { resolve: ((res: Response) => void) | null } = { resolve: null }
    const fetcher = vi.fn<typeof fetch>().mockImplementation(
      (_input, init) =>
        new Promise<Response>((resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'))
          })
          deferred.resolve = resolve
        }),
    )

    const firstController = new AbortController()
    const secondController = new AbortController()

    const first = searchCoins('btc', { fetcher, signal: firstController.signal })
    const second = searchCoins('btc', { fetcher, signal: secondController.signal })

    firstController.abort()
    await expect(first).rejects.toMatchObject({ name: 'AbortError' })

    expect(fetcher).toHaveBeenCalledTimes(1)
    deferred.resolve?.(
      jsonResponse({
        data: [{ id: '90', symbol: 'BTC', name: 'Bitcoin', nameid: 'bitcoin', rank: 1, type: 'coin' }],
      }),
    )

    const results = await second
    expect(results).toHaveLength(1)
    expect(results[0]?.id).toBe('90')
  })

  it('round-trips market snapshot cache safely', () => {
    const storage = createMemoryStorage()
    const snapshot = {
      fetchedAt: Date.UTC(2026, 11, 30, 12, 0, 0),
      coins: [
        {
          id: '90',
          symbol: 'BTC',
          name: 'Bitcoin',
          slug: 'bitcoin',
          rank: 1,
          priceUsd: 50000,
          priceBtc: 1,
          change1h: 0.5,
          change24h: 3.8,
          change7d: 6.4,
        },
      ],
    }

    saveCachedMarketSnapshot(snapshot, storage)
    expect(loadCachedMarketSnapshot(storage)).toEqual(snapshot)
  })
})
