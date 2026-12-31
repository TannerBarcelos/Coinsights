import { useCallback, useEffect, useState } from 'react'
import {
  CoinNotFoundError,
  fetchCoinDetail,
  fetchCoinHistory,
  loadCachedCoin,
  type ChartRange,
  type Coin,
  type PricePoint,
} from '../data'
import {
  formatAsOfUtc,
  formatBtcPrice,
  formatPrice,
} from '../lib/format'
import { CoinBadge } from '../components/CoinBadge'
import { Link } from '../components/Link'
import { PercentChange } from '../components/PercentChange'
import { PriceChart } from '../components/PriceChart'
import { StatusBanner } from '../components/StatusBanner'
import { WatchButton } from '../components/WatchButton'
import { NotFoundPage } from './NotFoundPage'

interface CoinPageProps {
  coinId: string
  isWatched: (id: string) => boolean
  onToggleWatch: (id: string) => void
}

const RANGES: ReadonlyArray<ChartRange> = ['24h', '7d', '30d', '90d', '1y']

export function CoinPage({ coinId, isWatched, onToggleWatch }: CoinPageProps) {
  const [coin, setCoin] = useState<Coin | null>(() => loadCachedCoin(coinId)?.coin ?? null)
  const [fetchedAt, setFetchedAt] = useState<number | null>(
    () => loadCachedCoin(coinId)?.fetchedAt ?? null,
  )
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)

  const [range, setRange] = useState<ChartRange>('7d')
  const [points, setPoints] = useState<PricePoint[]>([])
  const [chartLoading, setChartLoading] = useState(true)
  const [chartError, setChartError] = useState<string | null>(null)

  const loadCoin = useCallback(
    (forceRefresh = false, signal?: AbortSignal) => {
      if (forceRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }
      setNotFound(false)

      fetchCoinDetail(coinId, { forceRefresh, signal })
        .then((res) => {
          setCoin(res.coin)
          setFetchedAt(res.fetchedAt)
          setStale(false)
          setError(null)
          setNotFound(false)
          setLoading(false)
          setRefreshing(false)
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return
          if (err instanceof CoinNotFoundError) {
            setCoin(null)
            setNotFound(true)
            setError(null)
            setLoading(false)
            setRefreshing(false)
            return
          }
          const message = err instanceof Error ? err.message : 'Unable to load coin quote.'
          const cached = loadCachedCoin(coinId)
          if (cached) {
            setCoin(cached.coin)
            setFetchedAt(cached.fetchedAt)
            setStale(true)
            setError(message)
          } else {
            setCoin(null)
            setError(message)
          }
          setLoading(false)
          setRefreshing(false)
        })
    },
    [coinId],
  )

  useEffect(() => {
    const cached = loadCachedCoin(coinId)
    setCoin(cached?.coin ?? null)
    setFetchedAt(cached?.fetchedAt ?? null)
    setStale(false)
    setError(null)
    setNotFound(false)
    setPoints([])

    const controller = new AbortController()
    loadCoin(false, controller.signal)
    return () => controller.abort()
  }, [coinId, loadCoin])

  useEffect(() => {
    if (coin) {
      document.title = `${coin.name} (${coin.symbol}) — CoinInsights`
    } else if (notFound) {
      document.title = 'Coin not found — CoinInsights'
    }
  }, [coin, notFound])

  const resolvedId = coin?.id ?? null

  const loadHistory = useCallback(
    (targetId: string, targetRange: ChartRange, forceRefresh = false, signal?: AbortSignal) => {
      setChartLoading(true)
      setChartError(null)
      fetchCoinHistory(targetId, targetRange, { forceRefresh, signal })
        .then((nextPoints) => {
          setPoints(nextPoints)
          setChartLoading(false)
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return
          setChartError(err instanceof Error ? err.message : 'Unable to load chart history.')
          setChartLoading(false)
        })
    },
    [],
  )

  useEffect(() => {
    if (!resolvedId) return
    const controller = new AbortController()
    loadHistory(resolvedId, range, false, controller.signal)
    return () => controller.abort()
  }, [resolvedId, range, loadHistory])

  if (notFound) {
    return (
      <NotFoundPage
        title="Coin not found"
        message={`We could not find a cryptocurrency matching “${coinId}”. Check the address or search for a coin above.`}
      />
    )
  }

  if (!coin && loading) {
    return (
      <div className="container">
        <Link to="/" className="back-link">
          ← Market
        </Link>
        <div className="skeleton-stack" aria-busy="true" aria-label="Loading coin details">
          <div className="skeleton-line skeleton-line--short" />
          <div className="skeleton-line skeleton-line--tall" />
          <div className="skeleton-line" />
        </div>
      </div>
    )
  }

  if (!coin && error) {
    return (
      <div className="container">
        <Link to="/" className="back-link">
          ← Market
        </Link>
        <section className="error-panel" role="alert">
          <h1 className="error-panel__title">Quote unavailable</h1>
          <p className="error-panel__body">{error}</p>
          <div className="error-panel__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => loadCoin(true)}
              disabled={refreshing}
            >
              {refreshing ? 'Retrying…' : 'Retry'}
            </button>
            <Link to="/" className="btn btn--subtle">
              Back to Market
            </Link>
          </div>
        </section>
      </div>
    )
  }

  if (!coin) return null

  return (
    <div className="container">
      <Link to="/" className="back-link">
        ← Market
      </Link>

      {stale && fetchedAt !== null && (
        <StatusBanner
          fetchedAt={fetchedAt}
          message={error ?? 'Live quote unavailable.'}
          onRetry={() => {
            loadCoin(true)
            if (resolvedId) loadHistory(resolvedId, range, true)
          }}
          retrying={refreshing}
        />
      )}

      <header className="coin-hero">
        <div className="coin-hero__identity">
          <CoinBadge symbol={coin.symbol} name={coin.name} size="lg" />
          <div>
            <div className="coin-hero__title-row">
              <h1 className="coin-hero__name">{coin.name}</h1>
              <span className="coin-hero__symbol">{coin.symbol}</span>
              {coin.rank !== null && <span className="coin-hero__rank">Rank #{coin.rank}</span>}
            </div>
          </div>
        </div>

        <WatchButton
          coinName={coin.name}
          watched={isWatched(coin.id)}
          onToggle={() => onToggleWatch(coin.id)}
          showLabel
        />
      </header>

      <div className="coin-quote">
        <p className="coin-quote__price">
          {formatPrice(coin.priceUsd)}
          {coin.priceUsd === null && <span className="sr-only">Price not available</span>}
        </p>

        <div className="coin-quote__deltas" aria-label="Recent price changes">
          <span className="delta-item">
            <span className="delta-item__label">1h</span>
            <PercentChange value={coin.change1h} pill contextLabel="1 hour change" />
          </span>
          <span className="delta-item">
            <span className="delta-item__label">24h</span>
            <PercentChange value={coin.change24h} pill contextLabel="24 hour change" />
          </span>
          <span className="delta-item">
            <span className="delta-item__label">7d</span>
            <PercentChange value={coin.change7d} pill contextLabel="7 day change" />
          </span>
        </div>
      </div>

      <div className="coin-layout">
        <section className="chart-section" aria-label="Historical price chart">
          <div className="chart-controls">
            <div className="range-group" role="group" aria-label="Chart time range">
              {RANGES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="range-btn"
                  aria-pressed={range === item}
                  onClick={() => setRange(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            {fetchedAt !== null && (
              <span className="chart-asof">Quote as of {formatAsOfUtc(fetchedAt)}</span>
            )}
          </div>

          {chartError ? (
            <div className="error-panel" role="alert">
              <h2 className="error-panel__title">Chart unavailable</h2>
              <p className="error-panel__body">{chartError}</p>
              <button
                type="button"
                className="btn btn--subtle"
                onClick={() => {
                  if (resolvedId) loadHistory(resolvedId, range, true)
                }}
              >
                Retry chart
              </button>
            </div>
          ) : (
            <PriceChart points={points} name={coin.name} range={range} loading={chartLoading} />
          )}
        </section>

        <aside className="metrics-panel" aria-label="Price summary">
          <h2 className="metrics-panel__title">Price Summary</h2>
          <dl className="metrics-list">
            <div className="metrics-list__row">
              <dt className="metrics-list__term">Price in BTC</dt>
              <dd className="metrics-list__value">
                {formatBtcPrice(coin.priceBtc)}
                {coin.priceBtc === null && <span className="sr-only">Not available</span>}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  )
}
