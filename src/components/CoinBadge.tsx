import { coinMonogram, coinToneIndex } from '../lib/format'

interface CoinBadgeProps {
  symbol: string
  name: string
  size?: 'sm' | 'lg'
}

export function CoinBadge({ symbol, name, size = 'sm' }: CoinBadgeProps) {
  const tone = coinToneIndex(symbol || name)
  const label = coinMonogram(symbol, name)

  return (
    <span
      className={size === 'lg' ? 'coin-badge coin-badge--lg' : 'coin-badge'}
      data-tone={tone}
      data-len={label.length}
      aria-hidden="true"
    >
      {label}
    </span>
  )
}
