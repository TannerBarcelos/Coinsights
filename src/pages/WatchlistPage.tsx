import { useCallback, useEffect, useState } from 'react'
import { fetchCoinsByIds, loadCachedCoin, type Coin } from '../data'
import { formatAsOfUtc } from '../lib/format'
import { CoinTable } from '../components/CoinTable'
import { Link } from '../components/Link'
import { StatusBanner } from '../components/StatusBanner'

interface WatchlistPageProps {
  ids: readonly string[]
  isWatched: (id: string) => boolean
  onToggleWatch: (id: string) => void
}

function loadCachedWatchlistCoins(ids: readonly string[]): { coins: Coin[]; fetchedAt: number | null } {
  const coins: Coin[] = []
  let oldest: number | null = null
  for (const id of ids) {
    const cached = loadCachedCoin(id)
    if (cached) {
      coins.push(cached.coin)
      oldest = oldest === null ? cached.fetchedAt : Math.min(oldest, cached.fetchedAt)
    }
  }
  return { coins, fetchedAt: oldest }
}

export function WatchlistPage({ ids, isWatched, onToggleWatch }: WatchlistPageProps) {
  const [coins, setCoins] = useState<Coin[]>(() => loadCachedWatchlistCoins(ids).coins)
  const [fetchedAt, setFetchedAt] = useState<number | null>(
    () => loadCachedWatchlistCoins(ids).fetchedAt,
  )
  const [loading, setLoading] = useState(ids.length > 0)
  const [refreshing, setRefreshing] = useState(false)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const idKey = ids.join(',')

  const loadWatchlist = useCallback(
    (forceRefresh = false, signal?: AbortSignal) => {
      const currentIds = idKey ? idKey.split(',') : []
      if (currentIds.length === 0) {
        setCoins([])
        setFetchedAt(null)
        setLoading(false)
        setRefreshing(false)
        setStale(false)
        setError(null)
        return
      }

      if (forceRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      fetchCoinsByIds(currentIds, { forceRefresh, signal })
        .then((res) => {
          setCoins(res.coins)
          setFetchedAt(res.fetchedAt)
          setStale(false)
          setError(null)
          setLoading(false)
          setRefreshing(false)
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return
          const message = err instanceof Error ? err.message : 'Unable to refresh watchlist prices.'
          const cached = loadCachedWatchlistCoins(currentIds)
          if (cached.coins.length > 0) {
            setCoins(cached.coins)
            setFetchedAt(cached.fetchedAt)
            setStale(true)
            setError(message)
          } else {
            setCoins([])
            setError(message)
          }
          setLoading(false)
          setRefreshing(false)
        })
    },
    [idKey],
  )

  useEffect(() => {
    document.title = 'Watchlist · CoinInsights'
    const controller = new AbortController()
    // Always fetch fresh prices when visiting Watchlist or changing saved IDs.
    loadWatchlist(true, controller.signal)
    return () => controller.abort()
  }, [loadWatchlist])

  // Immediately filter out coins removed from the watchlist without waiting on network.
  const displayedCoins = coins.filter((coin) => ids.includes(coin.id))

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <h1 className="page-title">Watchlist</h1>
          <p className="page-subtitle">
            Saved locally in this browser. Prices refresh live from CoinLore.
          </p>
        </div>

        {ids.length > 0 && (
          <div className="page-head__meta">
            {fetchedAt !== null && <span className="mono">As of {formatAsOfUtc(fetchedAt)}</span>}
            <button
              type="button"
              className="btn btn--subtle"
              onClick={() => loadWatchlist(true)}
              disabled={refreshing}
            >
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        )}
      </div>

      {stale && fetchedAt !== null && displayedCoins.length > 0 && (
        <StatusBanner
          fetchedAt={fetchedAt}
          message={error ?? 'Live prices unavailable.'}
          onRetry={() => loadWatchlist(true)}
          retrying={refreshing}
        />
      )}

      {ids.length === 0 ? (
        <section className="empty-panel">
          <h2 className="empty-panel__title">No coins watched yet</h2>
          <p className="empty-panel__body">
            Star any coin on the Prices list or open a coin page to track it here. Only coin IDs are
            stored in your browser.
          </p>
          <div className="empty-panel__actions">
            <Link to="/" className="btn btn--primary">
              Browse prices
            </Link>
          </div>
        </section>
      ) : displayedCoins.length === 0 && loading ? (
        <div className="skeleton-stack" aria-busy="true" aria-label="Loading watchlist prices">
          <div className="skeleton-line skeleton-line--short" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
        </div>
      ) : displayedCoins.length === 0 && error ? (
        <section className="error-panel" role="alert">
          <h2 className="error-panel__title">Watchlist prices unavailable</h2>
          <p className="error-panel__body">{error}</p>
          <div className="error-panel__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => loadWatchlist(true)}
              disabled={refreshing}
            >
              {refreshing ? 'Retrying…' : 'Retry'}
            </button>
          </div>
        </section>
      ) : (
        <CoinTable
          coins={displayedCoins}
          isWatched={isWatched}
          onToggleWatch={onToggleWatch}
          heading="Watched Coins"
        />
      )}
    </div>
  )
}
