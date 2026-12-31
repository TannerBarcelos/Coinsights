import type { PricePoint } from '../data'

const DAY_MS = 24 * 60 * 60 * 1000
const MIN_SPAN_30D_MS = 25 * DAY_MS
const MIN_SPAN_90D_MS = 80 * DAY_MS
const MIN_SPAN_1Y_MS = 330 * DAY_MS
const MIN_SPAN_YEAR_EXTREMA_MS = 300 * DAY_MS

export interface PriceExtremum {
  price: number
  time: number
  isNow: boolean
}

export interface HistoryStats {
  change30d: number | null
  change90d: number | null
  change1y: number | null
  high1y: PriceExtremum | null
  low1y: PriceExtremum | null
  distanceFromHigh1y: number | null
}

function findPointNear(sorted: readonly PricePoint[], targetMs: number, maxDriftMs: number): PricePoint | null {
  let best: PricePoint | null = null
  let bestDiff = Number.POSITIVE_INFINITY
  for (const pt of sorted) {
    const diff = Math.abs(pt.time - targetMs)
    if (diff < bestDiff) {
      bestDiff = diff
      best = pt
    }
  }
  if (!best || bestDiff > maxDriftMs) return null
  return best
}

function percentChange(fromPrice: number, toPrice: number): number | null {
  if (!Number.isFinite(fromPrice) || !Number.isFinite(toPrice) || fromPrice <= 0) return null
  return ((toPrice - fromPrice) / fromPrice) * 100
}

export function computeHistoryStats(
  dailyPoints: readonly PricePoint[],
  currentPrice: number | null,
  nowMs?: number,
): HistoryStats {
  const empty: HistoryStats = {
    change30d: null,
    change90d: null,
    change1y: null,
    high1y: null,
    low1y: null,
    distanceFromHigh1y: null,
  }

  const valid = dailyPoints
    .filter((pt) => Number.isFinite(pt.time) && Number.isFinite(pt.price) && pt.price > 0)
    .sort((a, b) => a.time - b.time)

  const first = valid[0]
  const last = valid[valid.length - 1]
  if (!first || !last || valid.length < 2) return empty

  const hasCurrent = currentPrice !== null && Number.isFinite(currentPrice) && currentPrice > 0
  const referencePrice = hasCurrent ? currentPrice : last.price
  const referenceTime =
    hasCurrent && nowMs !== undefined && Number.isFinite(nowMs) && nowMs >= last.time
      ? nowMs
      : last.time

  const spanMs = referenceTime - first.time

  let change30d: number | null = null
  if (spanMs >= MIN_SPAN_30D_MS) {
    const base = findPointNear(valid, referenceTime - 30 * DAY_MS, 5 * DAY_MS)
    if (base) change30d = percentChange(base.price, referencePrice)
  }

  let change90d: number | null = null
  if (spanMs >= MIN_SPAN_90D_MS) {
    const base = findPointNear(valid, referenceTime - 90 * DAY_MS, 10 * DAY_MS)
    if (base) change90d = percentChange(base.price, referencePrice)
  }

  let change1y: number | null = null
  if (spanMs >= MIN_SPAN_1Y_MS) {
    const base = findPointNear(valid, referenceTime - 365 * DAY_MS, 35 * DAY_MS)
    if (base) change1y = percentChange(base.price, referencePrice)
  }

  let high1y: PriceExtremum | null = null
  let low1y: PriceExtremum | null = null
  let distanceFromHigh1y: number | null = null

  if (spanMs >= MIN_SPAN_YEAR_EXTREMA_MS) {
    const cutoff = referenceTime - 366 * DAY_MS
    const yearWindow = valid.filter((pt) => pt.time >= cutoff)
    const firstInWindow = yearWindow[0]
    if (firstInWindow) {
      let hi: PriceExtremum = { price: firstInWindow.price, time: firstInWindow.time, isNow: false }
      let lo: PriceExtremum = { price: firstInWindow.price, time: firstInWindow.time, isNow: false }
      for (const pt of yearWindow) {
        if (pt.price > hi.price) hi = { price: pt.price, time: pt.time, isNow: false }
        if (pt.price < lo.price) lo = { price: pt.price, time: pt.time, isNow: false }
      }
      if (hasCurrent) {
        if (currentPrice > hi.price) {
          hi = { price: currentPrice, time: referenceTime, isNow: true }
        }
        if (currentPrice < lo.price) {
          lo = { price: currentPrice, time: referenceTime, isNow: true }
        }
      }
      high1y = hi
      low1y = lo
      distanceFromHigh1y = percentChange(hi.price, referencePrice)
    }
  }

  return {
    change30d,
    change90d,
    change1y,
    high1y,
    low1y,
    distanceFromHigh1y,
  }
}

export function hasAnyHistoryStats(stats: HistoryStats): boolean {
  return (
    stats.change30d !== null ||
    stats.change90d !== null ||
    stats.change1y !== null ||
    stats.high1y !== null ||
    stats.low1y !== null ||
    stats.distanceFromHigh1y !== null
  )
}
