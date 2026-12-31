import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { useRoute } from './lib/router'
import { useTheme } from './lib/theme'
import { useWatchlist } from './lib/useWatchlist'
import { CoinPage } from './pages/CoinPage'
import { MarketPage } from './pages/MarketPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { WatchlistPage } from './pages/WatchlistPage'

export function App() {
  const route = useRoute()
  const { theme, toggleTheme } = useTheme()
  const { ids, count, has, toggle } = useWatchlist()

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <Header
        route={route}
        watchlistCount={count}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main id="main-content" className="main">
        {route.name === 'market' && <MarketPage isWatched={has} onToggleWatch={toggle} />}
        {route.name === 'watchlist' && (
          <WatchlistPage ids={ids} isWatched={has} onToggleWatch={toggle} />
        )}
        {route.name === 'coin' && (
          <CoinPage coinId={route.coinId} isWatched={has} onToggleWatch={toggle} />
        )}
        {route.name === 'not-found' && <NotFoundPage />}
      </main>

      <Footer />
    </div>
  )
}

export default App
