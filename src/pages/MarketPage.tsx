import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  fetchMarketSnapshot,
  loadCachedMarketSnapshot,
  type Coin,
  type MarketSnapshot,
} from '../data'
import { formatAsOfUtc, formatPrice } from '../lib/format'
import { CoinBadge } from '../components/CoinBadge'
import { CoinTable } from '../components/CoinTable'
import { Link } from '../components/Link'
import { PercentChange } from '../components/PercentChange'
import { StatusBanner } from '../components/StatusBanner'

interface MarketPageProps {
  isWatched: (id: string) => boolean
  onToggleWatch: (id: string) => void
}

function selectMovers(coins: readonly Coin[]): { gainers: Coin[]; losers: Coin[] } {
  const withChange = coins.filter((c): c is Coin & { change24h: number } => c.change24h !== null)
  const gainers = [...withChange].sort((a, b) => b.change24h - a.change24h).slice(0, 3)
  const losers = [...withChange].sort((a, b) => a.change24h - b.change24h).slice(0, 3)
  return { gainers, losers }
}

export function MarketPage({ isWatched, onToggleWatch }: MarketPageProps) {
  const [snapshot, setSnapshot] = useState<MarketSnapshot | null>(() => loadCachedMarketSnapshot())
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [stale, setStale] = useState(false)

  const loadMarket = useCallback((forceRefresh = false, signal?: AbortSignal) => {
    if (forceRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    fetchMarketSnapshot({ forceRefresh, signal })
      .then((fresh) => {
        setSnapshot(fresh)
        setError(null)
        setStale(false)
        setLoading(false)
        setRefreshing(false)
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        const message =
          err instanceof Error ? err.message : 'Unable to load market prices from CoinLore.'
        const cached = loadCachedMarketSnapshot()
        if (cached) {
          setSnapshot(cached)
          setStale(true)
          setError(message)
        } else {
          setError(message)
        }
        setLoading(false)
        setRefreshing(false)
      })
  }, [])

  useEffect(() => {
    document.title = 'CoinInsights · Crypto prices'
    const controller = new AbortController()
    loadMarket(false, controller.signal)
    return () => controller.abort()
  }, [loadMarket])

  const movers = useMemo(
    () => (snapshot ? selectMovers(snapshot.coins) : { gainers: [], losers: [] }),
    [snapshot],
  )

  return (
    <div className="container">
      {stale && snapshot && (
        <StatusBanner
          fetchedAt={snapshot.fetchedAt}
          message={error ?? 'Live prices unavailable.'}
          onRetry={() => loadMarket(true)}
          retrying={refreshing}
        />
      )}

      <div className="page-head page-head--compact">
        <div className="page-head__titles">
          <h1 className="page-title">Crypto prices</h1>
          <p className="page-subtitle">The 100 largest coins, as ranked by CoinLore.</p>
        </div>

        <div className="page-head__meta">
          {snapshot && <span className="mono">As of {formatAsOfUtc(snapshot.fetchedAt)}</span>}
          <button
            type="button"
            className="btn btn--subtle"
            onClick={() => loadMarket(true)}
            disabled={refreshing}
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {!snapshot && loading ? (
        <div className="skeleton-stack" aria-busy="true" aria-label="Loading market prices">
          <div className="skeleton-line skeleton-line--short" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
        </div>
      ) : !snapshot && error ? (
        <section className="error-panel" role="alert">
          <h2 className="error-panel__title">Prices unavailable</h2>
          <p className="error-panel__body">{error}</p>
          <div className="error-panel__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => loadMarket(true)}
              disabled={refreshing}
            >
              {refreshing ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        </section>
      ) : snapshot ? (
        <>
          {(movers.gainers.length > 0 || movers.losers.length > 0) && (
            <section className="movers" aria-label="24-hour top movers from the top 100">
              <div className="movers__column">
                <h2 className="movers__heading">
                  <span>Top Gainers · 24h</span>
                  <span>Top 100</span>
                </h2>
                <ul className="movers__list">
                  {movers.gainers.map((coin) => (
                    <li key={coin.id} className="movers__row">
                      <Link to={`/coin/${encodeURIComponent(coin.id)}`} className="movers__link">
                        <span className="movers__coin">
                          <CoinBadge symbol={coin.symbol} name={coin.name} />
                          <span className="movers__name">{coin.name}</span>
                          <span className="movers__symbol">{coin.symbol}</span>
                        </span>
                        <span className="movers__price">{formatPrice(coin.priceUsd)}</span>
                        <PercentChange value={coin.change24h} pill contextLabel="24 hour gain" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="movers__column">
                <h2 className="movers__heading">
                  <span>Top Losers · 24h</span>
                  <span>Top 100</span>
                </h2>
                <ul className="movers__list">
                  {movers.losers.map((coin) => (
                    <li key={coin.id} className="movers__row">
                      <Link to={`/coin/${encodeURIComponent(coin.id)}`} className="movers__link">
                        <span className="movers__coin">
                          <CoinBadge symbol={coin.symbol} name={coin.name} />
                          <span className="movers__name">{coin.name}</span>
                          <span className="movers__symbol">{coin.symbol}</span>
                        </span>
                        <span className="movers__price">{formatPrice(coin.priceUsd)}</span>
                        <PercentChange value={coin.change24h} pill contextLabel="24 hour loss" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          <CoinTable
            coins={snapshot.coins}
            isWatched={isWatched}
            onToggleWatch={onToggleWatch}
            heading="Top 100 Coins"
            showFilter
          />
        </>
      ) : null}
    </div>
  )
}
