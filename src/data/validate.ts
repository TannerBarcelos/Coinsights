import type { Coin, GlobalStats, PricePoint, SearchResult } from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '') return null
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

export function parsePositiveNumber(value: unknown): number | null {
  const num = parseFiniteNumber(value)
  return num !== null && num > 0 ? num : null
}

export function parseNonNegativeNumber(value: unknown): number | null {
  const num = parseFiniteNumber(value)
  return num !== null && num >= 0 ? num : null
}

function parseNonEmptyString(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : null
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }
  return null
}

export function parseCoin(raw: unknown): Coin | null {
  if (!isRecord(raw)) return null
  const id = parseNonEmptyString(raw.id)
  const name = parseNonEmptyString(raw.name)
  const symbol = parseNonEmptyString(raw.symbol)
  if (!id || !name || !symbol) return null

  const slug = parseNonEmptyString(raw.nameid) ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const rank = parsePositiveNumber(raw.rank)

  return {
    id,
    symbol: symbol.toUpperCase(),
    name,
    slug,
    rank: rank !== null ? Math.round(rank) : null,
    priceUsd: parseNonNegativeNumber(raw.price_usd),
    priceBtc: parseNonNegativeNumber(raw.price_btc),
    change1h: parseFiniteNumber(raw.percent_change_1h),
    change24h: parseFiniteNumber(raw.percent_change_24h),
    change7d: parseFiniteNumber(raw.percent_change_7d),
    marketCapUsd: parsePositiveNumber(raw.market_cap_usd),
    volume24hUsd: parsePositiveNumber(raw.volume_24h_usd),
    circulatingSupply: parsePositiveNumber(raw.circulating_supply),
    totalSupply: parsePositiveNumber(raw.total_supply),
    maxSupply: parsePositiveNumber(raw.max_supply),
  }
}

export function parseTickersResponse(raw: unknown): Coin[] {
  if (!isRecord(raw) || !Array.isArray(raw.data)) {
    throw new Error('Unexpected coin list response format.')
  }
  const coins: Coin[] = []
  for (const item of raw.data) {
    const coin = parseCoin(item)
    if (coin) coins.push(coin)
  }
  return coins
}

export function parseGlobalResponse(raw: unknown): GlobalStats | null {
  if (!isRecord(raw)) return null
  const entry = Array.isArray(raw.data) ? raw.data[0] : raw.data
  if (!isRecord(entry)) return null

  return {
    coinsCount: parsePositiveNumber(entry.coins_count),
    activeMarkets: parsePositiveNumber(entry.active_markets),
    totalMarketCapUsd: parsePositiveNumber(entry.total_mcap),
    totalVolume24hUsd: parsePositiveNumber(entry.total_volume),
    btcDominance: parseNonNegativeNumber(entry.btc_d),
    ethDominance: parseNonNegativeNumber(entry.eth_d),
    marketCapChange24h: parseFiniteNumber(entry.mcap_change),
  }
}

export function parseSearchResponse(raw: unknown): SearchResult[] {
  if (!isRecord(raw) || !Array.isArray(raw.data)) {
    throw new Error('Unexpected search response format.')
  }
  const results: SearchResult[] = []
  const seen = new Set<string>()
  for (const item of raw.data) {
    if (!isRecord(item)) continue
    if (typeof item.type === 'string' && item.type !== 'coin') continue
    const id = parseNonEmptyString(item.id)
    const name = parseNonEmptyString(item.name)
    const symbol = parseNonEmptyString(item.symbol)
    if (!id || !name || !symbol || seen.has(id)) continue
    seen.add(id)
    const rank = parsePositiveNumber(item.rank)
    results.push({
      id,
      symbol: symbol.toUpperCase(),
      name,
      slug: parseNonEmptyString(item.nameid) ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      rank: rank !== null ? Math.round(rank) : null,
    })
  }
  return results
}

function parseUtcTimestampMs(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    // Handle Unix seconds vs milliseconds cleanly
    return value < 1e12 ? value * 1000 : value
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return null
    const parsed = Date.parse(trimmed)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function dedupeAndSortPoints(points: PricePoint[]): PricePoint[] {
  const sorted = [...points].sort((a, b) => a.time - b.time)
  const deduped: PricePoint[] = []
  for (const point of sorted) {
    const prev = deduped[deduped.length - 1]
    if (prev && prev.time === point.time) {
      deduped[deduped.length - 1] = point
    } else {
      deduped.push(point)
    }
  }
  return deduped
}

export function parseHistoryResponse(raw: unknown): PricePoint[] {
  if (!isRecord(raw) || !Array.isArray(raw.data)) {
    throw new Error('Unexpected price history response format.')
  }
  const points: PricePoint[] = []
  for (const item of raw.data) {
    if (!isRecord(item)) continue
    const time = parseUtcTimestampMs(item.time)
    const price = parseNonNegativeNumber(item.price)
    if (time !== null && price !== null) {
      points.push({ time, price })
    }
  }
  return dedupeAndSortPoints(points)
}

export function parseSparklineResponse(raw: unknown, coinId: string): PricePoint[] {
  if (!isRecord(raw) || !isRecord(raw.data)) {
    throw new Error('Unexpected sparkline response format.')
  }
  const startAtSec = parsePositiveNumber(raw.start_at)
  const intervalSec = parsePositiveNumber(raw.interval_seconds)
  if (startAtSec === null || intervalSec === null) return []

  const entries = Object.values(raw.data)
  let match: Record<string, unknown> | null = null
  for (const entry of entries) {
    if (!isRecord(entry)) continue
    if (parseNonEmptyString(entry.id) === coinId) {
      match = entry
      break
    }
  }
  if (!match && entries.length === 1 && isRecord(entries[0])) {
    match = entries[0]
  }
  if (!match || !Array.isArray(match.prices)) return []

  const points: PricePoint[] = []
  for (let i = 0; i < match.prices.length; i++) {
    const price = parseNonNegativeNumber(match.prices[i])
    if (price !== null) {
      points.push({
        time: (startAtSec + i * intervalSec) * 1000,
        price,
      })
    }
  }
  return dedupeAndSortPoints(points)
}

export function parseOhlcvResponse(raw: unknown): PricePoint[] {
  if (!isRecord(raw) || !Array.isArray(raw.data)) {
    throw new Error('Unexpected OHLCV response format.')
  }
  const points: PricePoint[] = []
  for (const item of raw.data) {
    if (!isRecord(item)) continue
    const time = parseUtcTimestampMs(item.time)
    const close = parseNonNegativeNumber(item.close)
    if (time !== null && close !== null) {
      points.push({ time, price: close })
    }
  }
  return dedupeAndSortPoints(points)
}

export function parseCachedCoin(raw: unknown): Coin | null {
  if (!isRecord(raw)) return null
  const id = parseNonEmptyString(raw.id)
  const name = parseNonEmptyString(raw.name)
  const symbol = parseNonEmptyString(raw.symbol)
  const slug = parseNonEmptyString(raw.slug)
  if (!id || !name || !symbol || !slug) return null

  return {
    id,
    symbol,
    name,
    slug,
    rank: parsePositiveNumber(raw.rank),
    priceUsd: parseNonNegativeNumber(raw.priceUsd),
    priceBtc: parseNonNegativeNumber(raw.priceBtc),
    change1h: parseFiniteNumber(raw.change1h),
    change24h: parseFiniteNumber(raw.change24h),
    change7d: parseFiniteNumber(raw.change7d),
    marketCapUsd: parsePositiveNumber(raw.marketCapUsd),
    volume24hUsd: parsePositiveNumber(raw.volume24hUsd),
    circulatingSupply: parsePositiveNumber(raw.circulatingSupply),
    totalSupply: parsePositiveNumber(raw.totalSupply),
    maxSupply: parsePositiveNumber(raw.maxSupply),
  }
}
