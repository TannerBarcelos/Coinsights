import { formatPercent } from '../lib/format'

interface PercentChangeProps {
  value: number | null | undefined
  pill?: boolean
  contextLabel?: string
}

export function PercentChange({ value, pill = false, contextLabel }: PercentChangeProps) {
  const formatted = formatPercent(value)
  const className = [
    'pct',
    `pct--${formatted.direction}`,
    pill ? 'pct--pill' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const srText = contextLabel ? `${contextLabel}: ${formatted.srLabel}` : formatted.srLabel

  return (
    <span className={className}>
      {formatted.arrow && (
        <span className="pct__arrow" aria-hidden="true">
          {formatted.arrow}
        </span>
      )}
      <span aria-hidden="true">{formatted.text}</span>
      <span className="sr-only">{srText}</span>
    </span>
  )
}
