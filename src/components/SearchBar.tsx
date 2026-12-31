import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { loadCachedMarketSnapshot, searchCoins, type SearchResult } from '../data'
import { navigate } from '../lib/router'
import { CoinBadge } from './CoinBadge'

const DEBOUNCE_MS = 280
const MAX_RESULTS = 12

function matchLocalCoins(query: string): SearchResult[] {
  const snapshot = loadCachedMarketSnapshot()
  if (!snapshot) return []
  const q = query.trim().toLowerCase()
  if (!q) return []

  const matches: SearchResult[] = []
  for (const coin of snapshot.coins) {
    if (
      coin.name.toLowerCase().includes(q) ||
      coin.symbol.toLowerCase().includes(q) ||
      coin.slug.toLowerCase().includes(q)
    ) {
      matches.push({
        id: coin.id,
        symbol: coin.symbol,
        name: coin.name,
        slug: coin.slug,
        rank: coin.rank,
      })
    }
  }
  return matches
}

function mergeAndRank(query: string, remote: SearchResult[], local: SearchResult[]): SearchResult[] {
  const q = query.trim().toLowerCase()
  const byId = new Map<string, SearchResult>()
  for (const item of remote) byId.set(item.id, item)
  for (const item of local) {
    if (!byId.has(item.id)) byId.set(item.id, item)
  }

  function score(item: SearchResult): number {
    const sym = item.symbol.toLowerCase()
    const name = item.name.toLowerCase()
    if (sym === q) return 0
    if (name === q) return 1
    if (sym.startsWith(q)) return 2
    if (name.startsWith(q)) return 3
    return 4
  }

  return Array.from(byId.values())
    .sort((a, b) => {
      const diff = score(a) - score(b)
      if (diff !== 0) return diff
      const ra = a.rank ?? Number.MAX_SAFE_INTEGER
      const rb = b.rank ?? Number.MAX_SAFE_INTEGER
      return ra - rb
    })
    .slice(0, MAX_RESULTS)
}

export function SearchBar() {
  const listboxId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(-1)

  useEffect(() => {
    function handleGlobalKey(event: globalThis.KeyboardEvent) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      event.preventDefault()
      inputRef.current?.focus()
    }

    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  }, [])

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [])

  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      setResults([])
      setLoading(false)
      setError(null)
      setActiveIndex(-1)
      return
    }

    const local = matchLocalCoins(trimmed)
    setResults(mergeAndRank(trimmed, [], local))
    setActiveIndex(local.length > 0 ? 0 : -1)
    setError(null)

    const controller = new AbortController()
    setLoading(true)

    const timer = window.setTimeout(() => {
      searchCoins(trimmed, { signal: controller.signal })
        .then((remote) => {
          if (controller.signal.aborted) return
          const merged = mergeAndRank(trimmed, remote, local)
          setResults(merged)
          setActiveIndex(merged.length > 0 ? 0 : -1)
          setLoading(false)
          setError(null)
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return
          setLoading(false)
          if (local.length === 0) {
            setError('Search unavailable right now.')
          }
        })
    }, DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  function selectCoin(coin: SearchResult) {
    setOpen(false)
    setQuery('')
    setResults([])
    setActiveIndex(-1)
    navigate(`/coin/${encodeURIComponent(coin.id)}`)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      setOpen(false)
      setActiveIndex(-1)
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open && query.trim()) setOpen(true)
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length)
      }
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (results.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1))
      }
      return
    }

    if (event.key === 'Enter') {
      if (results.length > 0) {
        event.preventDefault()
        const chosen = results[activeIndex >= 0 ? activeIndex : 0]
        if (chosen) selectCoin(chosen)
      }
    }
  }

  const showPopover = open && query.trim().length > 0
  const activeOptionId =
    showPopover && activeIndex >= 0 && results[activeIndex]
      ? `${listboxId}-opt-${results[activeIndex].id}`
      : undefined

  return (
    <div className="search" ref={rootRef}>
      <div className="search__field">
        <span className="search__icon" aria-hidden="true">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.2" y2="16.2" />
          </svg>
        </span>

        <input
          ref={inputRef}
          type="search"
          className="search__input"
          placeholder="Search all coins by name or ticker…"
          aria-label="Search coins by name or ticker"
          role="combobox"
          aria-expanded={showPopover}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeOptionId}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setOpen(true)
          }}
          onFocus={() => {
            if (query.trim()) setOpen(true)
          }}
          onKeyDown={handleKeyDown}
        />

        {query ? (
          <button
            type="button"
            className="search__clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery('')
              setResults([])
              setOpen(false)
              inputRef.current?.focus()
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        ) : (
          <kbd className="search__kbd" aria-hidden="true">
            /
          </kbd>
        )}
      </div>

      {showPopover && (
        <div className="search__popover">
          {results.length > 0 ? (
            <ul id={listboxId} className="search__list" role="listbox" aria-label="Matching coins">
              {results.map((coin, index) => {
                const selected = index === activeIndex
                return (
                  <li
                    key={coin.id}
                    id={`${listboxId}-opt-${coin.id}`}
                    role="option"
                    aria-selected={selected}
                    className="search__option"
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      selectCoin(coin)
                    }}
                  >
                    <span className="search__option-main">
                      <CoinBadge symbol={coin.symbol} name={coin.name} />
                      <span className="search__option-name">{coin.name}</span>
                      <span className="search__option-symbol">{coin.symbol}</span>
                    </span>
                    <span className="search__option-rank">
                      {coin.rank !== null ? `#${coin.rank}` : '—'}
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : loading ? (
            <div className="search__status" role="status">
              Searching CoinLore catalogue…
            </div>
          ) : error ? (
            <div className="search__status" role="status">
              {error}
            </div>
          ) : (
            <div className="search__status" role="status">
              No coins matched “{query.trim()}”.
            </div>
          )}
        </div>
      )}
    </div>
  )
}
