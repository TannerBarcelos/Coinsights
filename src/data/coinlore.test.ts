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
  it('parses scientific-notation prices and null max_supply faithfully', () => {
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
      market_cap_usd: '1784063050.0654',
      volume_24h_usd: '123456789',
      circulating_supply: '589552695333683',
      total_supply: '589552695333683',
      max_supply: null,
    })

    expect(shib).not.toBeNull()
    expect(shib?.symbol).toBe('SHIB')
    expect(shib?.priceUsd).toBeCloseTo(3.0277055555556e-6, 12)
    expect(shib?.maxSupply).toBeNull()
    expect(shib?.change24h).toBe(-2.54)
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

  it('round-trips market snapshot cache safely', () => {
    const storage = createMemoryStorage()
    const snapshot = {
      fetchedAt: Date.UTC(2026, 11, 30, 12, 0, 0),
      global: {
        coinsCount: 15000,
        activeMarkets: 22000,
        totalMarketCapUsd: 1.8e12,
        totalVolume24hUsd: 7e10,
        btcDominance: 55.8,
        ethDominance: 10.9,
        marketCapChange24h: 2.3,
      },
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
          marketCapUsd: 9.99e11,
          volume24hUsd: 1.7e10,
          circulatingSupply: 19970852,
          totalSupply: 19970852,
          maxSupply: 21000000,
        },
      ],
    }

    saveCachedMarketSnapshot(snapshot, storage)
    expect(loadCachedMarketSnapshot(storage)).toEqual(snapshot)
  })
})
