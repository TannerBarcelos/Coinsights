import { describe, expect, it } from 'vitest'
import {
  MISSING_DISPLAY,
  coinMonogram,
  coinToneIndex,
  formatAsOfUtc,
  formatBtcPrice,
  formatPercent,
  formatPrice,
  formatUtcDate,
  formatUtcTime,
} from './format'

describe('formatPrice', () => {
  it('formats standard and large USD prices with 2 decimals and commas', () => {
    expect(formatPrice(50032.22)).toBe('$50,032.22')
    expect(formatPrice(1.5)).toBe('$1.50')
    expect(formatPrice(1)).toBe('$1.00')
  })

  it('formats sub-dollar and tiny prices without collapsing to $0.00', () => {
    expect(formatPrice(0.0452)).toBe('$0.0452')
    expect(formatPrice(0.00394255)).toBe('$0.003943')
    expect(formatPrice(3.0277055555556e-6)).toBe('$0.000003028')
    expect(formatPrice(3.9846040769231e-6)).toBe('$0.000003985')
    expect(formatPrice(1e-9)).toBe('$0.000000001')
    expect(formatPrice(1e-14)).toBe('<$0.000000000001')
  })

  it('handles zero, negative, and missing values safely', () => {
    expect(formatPrice(0)).toBe('$0.00')
    expect(formatPrice(-12.5)).toBe('\u2212$12.50')
    expect(formatPrice(null)).toBe(MISSING_DISPLAY)
    expect(formatPrice(undefined)).toBe(MISSING_DISPLAY)
    expect(formatPrice(Number.NaN)).toBe(MISSING_DISPLAY)
    expect(formatPrice(Number.POSITIVE_INFINITY)).toBe(MISSING_DISPLAY)
  })
})

describe('formatBtcPrice', () => {
  it('formats BTC-denominated prices cleanly', () => {
    expect(formatBtcPrice(1)).toBe('1.0000 BTC')
    expect(formatBtcPrice(0.03195)).toBe('0.031950 BTC')
    expect(formatBtcPrice(null)).toBe(MISSING_DISPLAY)
  })
})

describe('formatPercent', () => {
  it('encodes direction with arrow, sign, and screen-reader text', () => {
    const up = formatPercent(3.8316)
    expect(up.text).toBe('+3.83%')
    expect(up.arrow).toBe('▲')
    expect(up.direction).toBe('up')
    expect(up.srLabel).toBe('up 3.83 percent')

    const down = formatPercent(-1.425)
    expect(down.text).toBe('\u22121.43%')
    expect(down.arrow).toBe('▼')
    expect(down.direction).toBe('down')
    expect(down.srLabel).toBe('down 1.43 percent')

    const flat = formatPercent(0.001)
    expect(flat.text).toBe('0.00%')
    expect(flat.direction).toBe('flat')

    const missing = formatPercent(null)
    expect(missing.text).toBe(MISSING_DISPLAY)
    expect(missing.direction).toBe('missing')
    expect(missing.srLabel).toBe('Not available')
  })
})

describe('UTC date and time formatting', () => {
  it('never shifts dates by local time zone and renders midnight as 00:00', () => {
    const midnightUtc = Date.UTC(2026, 11, 29, 0, 0, 0)
    expect(formatUtcDate(midnightUtc)).toBe('Dec 29, 2026')
    expect(formatUtcTime(midnightUtc)).toBe('00:00')
    expect(formatAsOfUtc(midnightUtc)).toBe('Dec 29, 00:00 UTC')

    const lateUtc = Date.UTC(2026, 0, 1, 23, 59, 0)
    expect(formatUtcDate(lateUtc)).toBe('Jan 1, 2026')
    expect(formatUtcTime(lateUtc)).toBe('23:59')
  })
})

describe('coin badges', () => {
  it('distinguishes 4-letter tickers like USDT and USDC and stays deterministic', () => {
    expect(coinToneIndex('BTC')).toBe(coinToneIndex('BTC'))
    expect(coinToneIndex('BTC')).toBeGreaterThanOrEqual(0)
    expect(coinToneIndex('BTC')).toBeLessThan(8)
    expect(coinMonogram('btc', 'Bitcoin')).toBe('BTC')
    expect(coinMonogram('usdt', 'Tether')).toBe('USDT')
    expect(coinMonogram('usdc', 'USD Coin')).toBe('USDC')
    expect(coinMonogram('shib', 'Shiba Inu')).toBe('SHIB')
    expect(coinMonogram('wsteth', 'Wrapped stETH')).toBe('WSTE')
    expect(coinMonogram('', 'Solana')).toBe('SO')
  })
})
