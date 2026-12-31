interface WatchButtonProps {
  coinName: string
  watched: boolean
  onToggle: () => void
  showLabel?: boolean
}

export function WatchButton({
  coinName,
  watched,
  onToggle,
  showLabel = false,
}: WatchButtonProps) {
  const label = watched
    ? `Remove ${coinName} from watchlist`
    : `Add ${coinName} to watchlist`

  return (
    <button
      type="button"
      className={showLabel ? 'watch-btn watch-btn--labeled' : 'watch-btn'}
      aria-pressed={watched}
      aria-label={label}
      title={label}
      onClick={(event) => {
        event.stopPropagation()
        onToggle()
      }}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill={watched ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <polygon points="12 2.5 15.09 8.76 22 9.77 17 14.64 18.18 21.52 12 18.27 5.82 21.52 7 14.64 2 9.77 8.91 8.76 12 2.5" />
      </svg>
      {showLabel && <span>{watched ? 'Watching' : 'Watch'}</span>}
    </button>
  )
}
