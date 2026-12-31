export type ChartRange = '24h' | '7d' | '30d' | '90d' | '1y'

export interface Coin {
  id: string
  symbol: string
  name: string
  slug: string
  rank: number | null
  priceUsd: number | null
  priceBtc: number | null
  change1h: number | null
  change24h: number | null
  change7d: number | null
  marketCapUsd: number | null
  volume24hUsd: number | null
  circulatingSupply: number | null
  totalSupply: number | null
  maxSupply: number | null
}

export interface GlobalStats {
  coinsCount: number | null
  activeMarkets: number | null
  totalMarketCapUsd: number | null
  totalVolume24hUsd: number | null
  btcDominance: number | null
  ethDominance: number | null
  marketCapChange24h: number | null
}

export interface SearchResult {
  id: string
  symbol: string
  name: string
  slug: string
  rank: number | null
}

export interface PricePoint {
  time: number
  price: number
}

export interface MarketSnapshot {
  coins: Coin[]
  global: GlobalStats | null
  fetchedAt: number
}

export class ProviderError extends Error {
  readonly status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ProviderError'
    this.status = status
  }
}

export class CoinNotFoundError extends ProviderError {
  readonly coinId: string

  constructor(coinId: string) {
    super(`Coin "${coinId}" was not found.`, 404)
    this.name = 'CoinNotFoundError'
    this.coinId = coinId
  }
}
