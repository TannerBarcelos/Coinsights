import { describe, expect, it } from 'vitest'
import type { PricePoint } from '../data'
import { computeHistoryStats, hasAnyHistoryStats } from './historyStats'

const DAY_MS = 24 * 60 * 60 * 1000

function buildDailySeries(days: number, priceAt: (dayIndex: number) => number, endUtcMs: number): PricePoint[] {
  const start = endUtcMs - (days - 1) * DAY_MS
  return Array.from({ length: days }, (_, i) => ({
    time: start + i * DAY_MS,
    price: priceAt(i),
  }))
}

describe('computeHistoryStats', () => {
  const endDay = Date.UTC(2026, 11, 29, 0, 0, 0)
  const now = Date.UTC(2026, 11, 30, 12, 0, 0)

  it('computes 30d, 90d, 1y changes, 1-year high/low with dates, and distance from high', () => {
    // 365 daily points: start at 100, peak at 200 on day 200, trough at 50 on day 100,
    // day 365-90 = 80, day 365-30 = 125, current live price = 150.
    const points = buildDailySeries(
      365,
      (i) => {
        if (i === 0) return 100
        if (i === 100) return 50
        if (i === 200) return 200
        if (i === 275) return 80
        if (i === 335) return 125
        return 120
      },
      endDay,
    )

    const stats = computeHistoryStats(points, 150, now)
    expect(hasAnyHistoryStats(stats)).toBe(true)
    expect(stats.change30d).toBeCloseTo(((150 - 125) / 125) * 100, 6)
    expect(stats.change90d).toBeCloseTo(((150 - 80) / 80) * 100, 6)
    expect(stats.change1y).toBeCloseTo(((150 - 100) / 100) * 100, 6)

    expect(stats.high1y).toEqual({
      price: 200,
      time: points[200]?.time,
      isNow: false,
    })
    expect(stats.low1y).toEqual({
      price: 50,
      time: points[100]?.time,
      isNow: false,
    })
    expect(stats.distanceFromHigh1y).toBeCloseTo(-25, 6)
  })

  it('marks current quote as the 1-year high when live price exceeds daily closes', () => {
    const points = buildDailySeries(365, () => 100, endDay)
    const stats = computeHistoryStats(points, 125, now)

    expect(stats.high1y).toEqual({ price: 125, time: now, isNow: true })
    expect(stats.distanceFromHigh1y).toBe(0)
  })

  it('returns only supported windows when history is partial (e.g. 45 days)', () => {
    const points = buildDailySeries(45, (i) => (i === 15 ? 80 : 100), endDay)
    const stats = computeHistoryStats(points, 100, now)

    expect(stats.change30d).toBeCloseTo(25, 6)
    expect(stats.change90d).toBeNull()
    expect(stats.change1y).toBeNull()
    expect(stats.high1y).toBeNull()
    expect(stats.low1y).toBeNull()
    expect(stats.distanceFromHigh1y).toBeNull()
  })

  it('returns all nulls when history is too short or empty', () => {
    const shortSeries = buildDailySeries(10, () => 100, endDay)
    expect(hasAnyHistoryStats(computeHistoryStats(shortSeries, 105, now))).toBe(false)
    expect(hasAnyHistoryStats(computeHistoryStats([], 105, now))).toBe(false)
  })
})
