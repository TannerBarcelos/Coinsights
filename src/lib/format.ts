const UTC_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

const MINUS = '\u2212'

export const MISSING_DISPLAY = '—'

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

export function formatPrice(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return MISSING_DISPLAY
  if (value === 0) return '$0.00'

  const negative = value < 0
  const abs = Math.abs(value)
  const sign = negative ? MINUS : ''

  if (abs >= 1) {
    return `${sign}$${abs.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`
  }

  if (abs >= 0.01) {
    return `${sign}$${abs.toLocaleString('en-US', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    })}`
  }

  if (abs >= 0.0001) {
    return `${sign}$${abs.toLocaleString('en-US', {
      minimumFractionDigits: 6,
      maximumFractionDigits: 6,
    })}`
  }

  // Tiny prices (e.g. SHIB / PEPE at 3e-6): keep 4 significant digits in decimal form, never $0.00.
  const leadingZeros = Math.max(0, Math.floor(-Math.log10(abs)))
  const decimals = Math.min(12, leadingZeros + 4)
  if (abs < 1e-12) {
    return `${sign}<$0.000000000001`
  }
  const fixed = abs.toFixed(decimals).replace(/0+$/, '')
  const trimmed = fixed.endsWith('.') ? `${fixed}00` : fixed
  return `${sign}$${trimmed}`
}

export function formatCompactUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return MISSING_DISPLAY
  const negative = value < 0
  const abs = Math.abs(value)
  const sign = negative ? MINUS : ''

  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(2)}K`
  return formatPrice(value)
}

export function formatSupply(value: number | null | undefined, symbol?: string): string {
  if (value == null || !Number.isFinite(value) || value <= 0) return MISSING_DISPLAY

  let num: string
  if (value >= 1e12) num = `${(value / 1e12).toFixed(2)}T`
  else if (value >= 1e9) num = `${(value / 1e9).toFixed(2)}B`
  else if (value >= 1e6) num = `${(value / 1e6).toFixed(2)}M`
  else if (value >= 1e3) num = value.toLocaleString('en-US', { maximumFractionDigits: 0 })
  else num = value.toLocaleString('en-US', { maximumFractionDigits: 2 })

  return symbol ? `${num} ${symbol}` : num
}

export function formatBtcPrice(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value) || value <= 0) return MISSING_DISPLAY
  if (value >= 1) return `${value.toFixed(4)} BTC`
  if (value >= 0.0001) return `${value.toFixed(6)} BTC`
  const leadingZeros = Math.max(0, Math.floor(-Math.log10(value)))
  const decimals = Math.min(10, leadingZeros + 3)
  return `${value.toFixed(decimals)} BTC`
}

export interface FormattedPercent {
  text: string
  arrow: string
  direction: 'up' | 'down' | 'flat' | 'missing'
  srLabel: string
}

export function formatPercent(value: number | null | undefined): FormattedPercent {
  if (value == null || !Number.isFinite(value)) {
    return {
      text: MISSING_DISPLAY,
      arrow: '',
      direction: 'missing',
      srLabel: 'Not available',
    }
  }

  const rounded = Math.abs(value) < 0.005 ? 0 : value
  if (rounded === 0) {
    return {
      text: '0.00%',
      arrow: '•',
      direction: 'flat',
      srLabel: 'unchanged, 0.00 percent',
    }
  }

  const absText = Math.abs(rounded).toFixed(2)
  if (rounded > 0) {
    return {
      text: `+${absText}%`,
      arrow: '▲',
      direction: 'up',
      srLabel: `up ${absText} percent`,
    }
  }

  return {
    text: `${MINUS}${absText}%`,
    arrow: '▼',
    direction: 'down',
    srLabel: `down ${absText} percent`,
  }
}

export function formatUtcDate(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) return MISSING_DISPLAY
  const date = new Date(timestampMs)
  if (Number.isNaN(date.getTime())) return MISSING_DISPLAY
  const month = UTC_MONTHS[date.getUTCMonth()] ?? ''
  return `${month} ${date.getUTCDate()}, ${date.getUTCFullYear()}`
}

export function formatUtcTime(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) return MISSING_DISPLAY
  const date = new Date(timestampMs)
  if (Number.isNaN(date.getTime())) return MISSING_DISPLAY
  return `${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())}`
}

export function formatAsOfUtc(timestampMs: number): string {
  if (!Number.isFinite(timestampMs)) return MISSING_DISPLAY
  const date = new Date(timestampMs)
  if (Number.isNaN(date.getTime())) return MISSING_DISPLAY
  const month = UTC_MONTHS[date.getUTCMonth()] ?? ''
  return `${month} ${date.getUTCDate()}, ${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())} UTC`
}

export function formatInteger(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return MISSING_DISPLAY
  return Math.round(value).toLocaleString('en-US')
}

export function coinToneIndex(symbol: string): number {
  let hash = 0
  for (let i = 0; i < symbol.length; i++) {
    hash = (hash * 31 + symbol.charCodeAt(i)) >>> 0
  }
  return hash % 8
}

export function coinMonogram(symbol: string, name: string): string {
  const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (clean.length >= 1) return clean.slice(0, 3)
  const fallback = name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  return fallback.slice(0, 2) || '?'
}
