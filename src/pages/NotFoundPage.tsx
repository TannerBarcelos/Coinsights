import { useEffect } from 'react'
import { Link } from '../components/Link'

interface NotFoundPageProps {
  title?: string
  message?: string
}

export function NotFoundPage({
  title = 'Page not found',
  message = 'That address does not exist on CoinInsights. Return to the market ledger or search for a coin above.',
}: NotFoundPageProps) {
  useEffect(() => {
    document.title = `${title} — CoinInsights`
  }, [title])

  return (
    <div className="container">
      <section className="error-panel">
        <p className="mono" aria-hidden="true">
          404
        </p>
        <h1 className="error-panel__title">{title}</h1>
        <p className="error-panel__body">{message}</p>
        <div className="error-panel__actions">
          <Link to="/" className="btn btn--primary">
            Back to Market
          </Link>
          <Link to="/watchlist" className="btn btn--subtle">
            Open Watchlist
          </Link>
        </div>
      </section>
    </div>
  )
}
