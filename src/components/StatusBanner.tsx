import { formatAsOfUtc } from '../lib/format'

interface StatusBannerProps {
  fetchedAt: number
  message?: string
  onRetry: () => void
  retrying?: boolean
}

export function StatusBanner({
  fetchedAt,
  message = 'Live data unavailable.',
  onRetry,
  retrying = false,
}: StatusBannerProps) {
  return (
    <div className="banner" role="status">
      <span>
        {message} Showing saved prices as of <strong className="mono">{formatAsOfUtc(fetchedAt)}</strong>.
      </span>
      <button type="button" className="btn btn--subtle" onClick={onRetry} disabled={retrying}>
        {retrying ? 'Retrying…' : 'Retry'}
      </button>
    </div>
  )
}
