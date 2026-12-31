import { useMemo, useState } from 'react'
import type { Coin } from '../data'
import { MISSING_DISPLAY, formatCompactUsd, formatPrice } from '../lib/format'
import { CoinBadge } from './CoinBadge'
import { Link } from './Link'
import { PercentChange } from './PercentChange'
import { WatchButton } from './WatchButton'

export type SortKey = 'rank' | 'name' | 'priceUsd' | 'change24h' | 'change7d' | 'marketCapUsd'
export type SortDir = 'asc' | 'desc'

interface CoinTableProps {
  coins: readonly Coin[]
  isWatched: (id: string) => boolean
  onToggleWatch: (id: string) => void
  heading: string
  showFilter?: boolean
}

const SORT_OPTIONS: ReadonlyArray<{ key: SortKey; label: string; defaultDir: SortDir }> = [
  { key: 'rank', label: 'Rank', defaultDir: 'asc' },
  { key: 'name', label: 'Name', defaultDir: 'asc' },
  { key: 'priceUsd', label: 'Price', defaultDir: 'desc' },
  { key: 'change24h', label: '24h %', defaultDir: 'desc' },
  { key: 'change7d', label: '7d %', defaultDir: 'desc' },
  { key: 'marketCapUsd', label: 'Market Cap', defaultDir: 'desc' },
]

function compareCoins(a: Coin, b: Coin, key: SortKey, dir: SortDir): number {
  const mult = dir === 'asc' ? 1 : -1
  if (key === 'name') {
    return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) * mult
  }
  const av = a[key]
  const bv = b[key]
  if (av == null && bv == null) return 0
  if (av == null) return 1
  if (bv == null) return -1
  return (av - bv) * mult
}

export function CoinTable({
  coins,
  isWatched,
  onToggleWatch,
  heading,
  showFilter = false,
}: CoinTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('rank')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [filterText, setFilterText] = useState('')

  function handleSort(key: SortKey, defaultDir: SortDir) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir(defaultDir)
    }
  }

  const visibleCoins = useMemo(() => {
    const q = filterText.trim().toLowerCase()
    const filtered = q
      ? coins.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.symbol.toLowerCase().includes(q) ||
            c.slug.toLowerCase().includes(q),
        )
      : [...coins]

    return filtered.sort((a, b) => compareCoins(a, b, sortKey, sortDir))
  }, [coins, filterText, sortKey, sortDir])

  function ariaSort(key: SortKey): 'ascending' | 'descending' | 'none' {
    if (sortKey !== key) return 'none'
    return sortDir === 'asc' ? 'ascending' : 'descending'
  }

  function sortIndicator(key: SortKey): string {
    if (sortKey !== key) return ''
    return sortDir === 'asc' ? '↑' : '↓'
  }

  return (
    <section aria-label={heading}>
      <div className="ledger-toolbar">
        <h2 className="ledger-toolbar__heading">
          {heading} <span className="mono">({visibleCoins.length})</span>
        </h2>

        <div className="ledger-toolbar__controls">
          {showFilter && (
            <input
              type="search"
              className="filter-input"
              placeholder="Filter this list…"
              aria-label="Filter coins in table"
              value={filterText}
              onChange={(event) => setFilterText(event.target.value)}
            />
          )}

          <div className="mobile-sort">
            <label htmlFor="mobile-sort-select" className="sr-only">
              Sort coins by
            </label>
            <select
              id="mobile-sort-select"
              className="mobile-sort__select"
              value={sortKey}
              onChange={(event) => {
                const key = event.target.value as SortKey
                const opt = SORT_OPTIONS.find((item) => item.key === key)
                setSortKey(key)
                setSortDir(opt?.defaultDir ?? 'desc')
              }}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn--subtle"
              aria-label={`Sort direction: ${sortDir === 'asc' ? 'ascending' : 'descending'}`}
              onClick={() => setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            >
              {sortDir === 'asc' ? '↑' : '↓'}
            </button>
          </div>
        </div>
      </div>

      {visibleCoins.length === 0 ? (
        <div className="empty-panel">
          <p className="empty-panel__body">No coins in this list match “{filterText.trim()}”.</p>
          <button
            type="button"
            className="btn btn--subtle"
            onClick={() => setFilterText('')}
          >
            Clear filter
          </button>
        </div>
      ) : (
        <div className="ledger-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th className="is-rank" scope="col" aria-sort={ariaSort('rank')}>
                  <button
                    type="button"
                    className="sort-btn"
                    data-active={sortKey === 'rank'}
                    onClick={() => handleSort('rank', 'asc')}
                  >
                    # {sortIndicator('rank')}
                  </button>
                </th>
                <th scope="col" aria-sort={ariaSort('name')}>
                  <button
                    type="button"
                    className="sort-btn"
                    data-active={sortKey === 'name'}
                    onClick={() => handleSort('name', 'asc')}
                  >
                    Coin {sortIndicator('name')}
                  </button>
                </th>
                <th className="is-num" scope="col" aria-sort={ariaSort('priceUsd')}>
                  <button
                    type="button"
                    className="sort-btn"
                    data-active={sortKey === 'priceUsd'}
                    onClick={() => handleSort('priceUsd', 'desc')}
                  >
                    Price {sortIndicator('priceUsd')}
                  </button>
                </th>
                <th className="is-num" scope="col" aria-sort={ariaSort('change24h')}>
                  <button
                    type="button"
                    className="sort-btn"
                    data-active={sortKey === 'change24h'}
                    onClick={() => handleSort('change24h', 'desc')}
                  >
                    24h {sortIndicator('change24h')}
                  </button>
                </th>
                <th className="is-num" scope="col" aria-sort={ariaSort('change7d')}>
                  <button
                    type="button"
                    className="sort-btn"
                    data-active={sortKey === 'change7d'}
                    onClick={() => handleSort('change7d', 'desc')}
                  >
                    7d {sortIndicator('change7d')}
                  </button>
                </th>
                <th className="is-num" scope="col" aria-sort={ariaSort('marketCapUsd')}>
                  <button
                    type="button"
                    className="sort-btn"
                    data-active={sortKey === 'marketCapUsd'}
                    onClick={() => handleSort('marketCapUsd', 'desc')}
                  >
                    Market Cap {sortIndicator('marketCapUsd')}
                  </button>
                </th>
                <th className="is-watch" scope="col">
                  <span className="sr-only">Watchlist</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleCoins.map((coin) => (
                <tr key={coin.id}>
                  <td className="is-rank">
                    <span className="rank-num">
                      {coin.rank !== null ? coin.rank : MISSING_DISPLAY}
                    </span>
                  </td>
                  <td>
                    <Link to={`/coin/${encodeURIComponent(coin.id)}`} className="coin-cell">
                      <CoinBadge symbol={coin.symbol} name={coin.name} />
                      <span className="coin-cell__text">
                        <span className="coin-cell__name">{coin.name}</span>
                        <span className="coin-cell__symbol">{coin.symbol}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="is-num">
                    <span className="price-num">{formatPrice(coin.priceUsd)}</span>
                    {coin.priceUsd === null && <span className="sr-only">Not available</span>}
                  </td>
                  <td className="is-num">
                    <PercentChange value={coin.change24h} contextLabel="24 hour change" />
                  </td>
                  <td className="is-num">
                    <PercentChange value={coin.change7d} contextLabel="7 day change" />
                  </td>
                  <td className="is-num">
                    <span className="cap-num">{formatCompactUsd(coin.marketCapUsd)}</span>
                    {coin.marketCapUsd === null && <span className="sr-only">Not available</span>}
                  </td>
                  <td className="is-watch">
                    <WatchButton
                      coinName={coin.name}
                      watched={isWatched(coin.id)}
                      onToggle={() => onToggleWatch(coin.id)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="ledger-mobile">
            {visibleCoins.map((coin) => (
              <li key={coin.id} className="ledger-mobile__item">
                <Link to={`/coin/${encodeURIComponent(coin.id)}`} className="ledger-mobile__link">
                  <div className="ledger-mobile__identity">
                    <CoinBadge symbol={coin.symbol} name={coin.name} />
                    <div className="ledger-mobile__names">
                      <span className="ledger-mobile__name">{coin.name}</span>
                      <span className="ledger-mobile__sub">
                        <span>{coin.rank !== null ? `#${coin.rank}` : '—'}</span>
                        <span>{coin.symbol}</span>
                        <span>·</span>
                        <span>MCap {formatCompactUsd(coin.marketCapUsd)}</span>
                      </span>
                    </div>
                  </div>
                  <div className="ledger-mobile__quote">
                    <span className="price-num">{formatPrice(coin.priceUsd)}</span>
                    <div className="ledger-mobile__changes">
                      <PercentChange value={coin.change24h} contextLabel="24 hour change" />
                    </div>
                  </div>
                </Link>
                <WatchButton
                  coinName={coin.name}
                  watched={isWatched(coin.id)}
                  onToggle={() => onToggleWatch(coin.id)}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
