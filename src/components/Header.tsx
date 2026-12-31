import type { Route } from '../lib/router'
import type { ThemeMode } from '../lib/theme'
import { Link } from './Link'
import { SearchBar } from './SearchBar'

interface HeaderProps {
  route: Route
  watchlistCount: number
  theme: ThemeMode
  onToggleTheme: () => void
}

export function Header({ route, watchlistCount, theme, onToggleTheme }: HeaderProps) {
  const isMarket = route.name === 'market'
  const isWatchlist = route.name === 'watchlist'

  return (
    <header className="masthead">
      <div className="container masthead__inner">
        <Link to="/" className="brand" aria-label="CoinInsights home">
          <span className="brand__mark" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
              <rect width="32" height="32" rx="3" fill="currentColor" />
              <path
                d="M8.5 21.5L13.5 15.5L17.5 18.5L23.5 10.5"
                stroke="var(--bg)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="23.5" cy="10.5" r="2.2" fill="var(--accent)" />
            </svg>
          </span>
          <span className="brand__name">CoinInsights</span>
        </Link>

        <nav className="nav" aria-label="Primary">
          <Link to="/" className="nav__link" aria-current={isMarket ? 'page' : undefined}>
            Market
          </Link>
          <Link
            to="/watchlist"
            className="nav__link"
            aria-current={isWatchlist ? 'page' : undefined}
          >
            <span>Watchlist</span>
            <span className="nav__count" aria-label={`${watchlistCount} saved`}>
              {watchlistCount}
            </span>
          </Link>
        </nav>

        <SearchBar />

        <button
          type="button"
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {theme === 'dark' ? (
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          ) : (
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
          <span className="theme-toggle__label">{theme === 'dark' ? 'Light' : 'Dark'}</span>
        </button>
      </div>
    </header>
  )
}
