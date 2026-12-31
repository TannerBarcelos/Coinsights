import { useId, useMemo, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { formatPercent, formatPrice, formatUtcDate, formatUtcTime } from '../lib/format'
import './PriceChart.css'

export type PricePoint = { time: number; price: number }

export type PriceChartProps = {
  points: readonly PricePoint[]
  name: string
  range: '24h' | '7d' | '30d' | '90d' | '1y'
  loading?: boolean
}

const rangeLabels: Record<PriceChartProps['range'], string> = {
  '24h': '24 hours',
  '7d': '7 days',
  '30d': '30 days',
  '90d': '90 days',
  '1y': '1 year',
}

const maxDateTimestamp = 8.64e15
const viewBoxSize = 1000

function describePoint(point: PricePoint) {
  return `${formatPrice(point.price)} on ${formatUtcDate(point.time)} at ${formatUtcTime(point.time)} UTC`
}

function chartData(points: readonly PricePoint[]) {
  const sorted = points
    .filter(({ time, price }) => Math.abs(time) <= maxDateTimestamp && Number.isFinite(price))
    .sort((first, second) => first.time - second.time)
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  if (!first || !last) return null

  let low = first.price
  let high = first.price
  for (const { price } of sorted) {
    low = Math.min(low, price)
    high = Math.max(high, price)
  }

  const duration = last.time - first.time
  const priceSpan = high - low
  // Halve the domain only if subtracting the extrema would overflow.
  const priceScale = Number.isFinite(priceSpan) ? 1 : 0.5
  const scaledLow = low * priceScale
  const scaledSpan = high * priceScale - scaledLow
  const samples = sorted.map((point) => ({
    ...point,
    x: duration === 0 ? 50 : ((point.time - first.time) / duration) * 100,
    y: priceSpan === 0 ? 50 : ((high * priceScale - point.price * priceScale) / scaledSpan) * 100,
  }))

  const line = samples.map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x * 10} ${y * 10}`).join(' ')
  const area = duration === 0 ? undefined : `${line} V${viewBoxSize} H0 Z`
  const prices = priceSpan === 0 ? [low] : [high, low + (high * priceScale - scaledLow) / (2 * priceScale), low]
  if (!Number.isFinite(prices[1]) && priceSpan !== 0) prices[1] = low / 2 + high / 2
  const times = duration === 0 ? [first.time] : [first.time, first.time + duration / 2, last.time]
  const rangeChange = first.price > 0 ? ((last.price - first.price) / first.price) * 100 : null

  return { first, last, low, high, samples, line, area, prices, times, rangeChange }
}

export function PriceChart({ points, name, range, loading = false }: PriceChartProps) {
  const id = useId()
  const data = useMemo(() => chartData(points), [points])
  const [selection, setSelection] = useState<{
    data: NonNullable<typeof data>
    name: string
    range: PriceChartProps['range']
    index: number
  } | null>(null)

  const title = `${name} price chart`
  const summaryId = `${id}-summary`
  const instructionsId = `${id}-instructions`

  if (loading && !data) {
    return (
      <figure className="price-chart" aria-label={title} aria-busy="true">
        <div className="price-chart__empty">Loading {rangeLabels[range]} price history…</div>
      </figure>
    )
  }

  if (!data) {
    return (
      <figure className="price-chart" aria-label={title}>
        <figcaption className="price-chart__empty">
          No price data available for the selected range of {rangeLabels[range]}.
        </figcaption>
      </figure>
    )
  }

  const { first, last, low, high, samples, line, area, prices, times, rangeChange } = data
  const finalIndex = samples.length - 1
  const selectedIndex =
    selection?.data === data && selection.name === name && selection.range === range
      ? selection.index
      : null
  const active = samples[selectedIndex ?? finalIndex]
  if (!active) return null

  const shownDate = formatUtcDate(active.time)
  const shownTime = formatUtcTime(active.time)
  const pointDescription = describePoint(active)
  const firstTimestamp = `${formatUtcDate(first.time)} at ${formatUtcTime(first.time)} UTC`
  const lastTimestamp = `${formatUtcDate(last.time)} at ${formatUtcTime(last.time)} UTC`
  const interactive = samples.length > 1
  const periodChange = formatPercent(rangeChange)

  function select(index: number) {
    if (data && index !== selectedIndex) setSelection({ data, name, range, index })
  }

  function selectPointer(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (bounds.width === 0) return

    const x = ((event.clientX - bounds.left) / bounds.width) * 100
    // Find the closest plotted timestamp, starting with its insertion position.
    let start = 0
    let end = finalIndex
    while (start < end) {
      const middle = Math.floor((start + end) / 2)
      if ((samples[middle]?.x ?? 0) < x) start = middle + 1
      else end = middle
    }

    const previous = samples[start - 1]
    const next = samples[start]
    const index = previous && next && x - previous.x <= next.x - x ? start - 1 : start
    select(index)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = selectedIndex ?? finalIndex
    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        select(Math.max(0, index - 1))
        break
      case 'ArrowRight':
      case 'ArrowUp':
        select(Math.min(finalIndex, index + 1))
        break
      case 'Home':
        select(0)
        break
      case 'End':
        select(finalIndex)
        break
      default:
        return
    }
    event.preventDefault()
  }

  return (
    <figure className="price-chart" aria-label={title} data-loading={loading || undefined}>
      {interactive && (
        <p id={instructionsId} className="price-chart__sr-only">
          Use the arrow keys to move between samples, or Home and End to jump to the first or last
          sample. You can also hover or touch the plot to inspect a price.
        </p>
      )}

      <div className="price-chart__readout" aria-live="polite">
        <span className="price-chart__price">{formatPrice(active.price)}</span>
        <span className="price-chart__timestamp">
          {selectedIndex === null ? 'Latest · ' : ''}
          {shownDate} · {shownTime} UTC
        </span>
      </div>

      <div className="price-chart__grid">
        <div className="price-chart__prices" aria-hidden="true" data-single={prices.length === 1}>
          {prices.map((price, index) => (
            <span key={index}>{formatPrice(price)}</span>
          ))}
        </div>

        <div
          className="price-chart__plot"
          role={interactive ? 'slider' : undefined}
          tabIndex={interactive ? 0 : undefined}
          aria-label={interactive ? `${name} price samples` : undefined}
          aria-describedby={interactive ? `${summaryId} ${instructionsId}` : undefined}
          aria-valuemin={interactive ? 1 : undefined}
          aria-valuemax={interactive ? samples.length : undefined}
          aria-valuenow={interactive ? (selectedIndex ?? finalIndex) + 1 : undefined}
          aria-valuetext={interactive ? pointDescription : undefined}
          onKeyDown={interactive ? handleKeyDown : undefined}
          onBlur={interactive ? () => setSelection(null) : undefined}
          onPointerMove={
            interactive
              ? (event) => {
                  if (event.isPrimary && (event.pointerType !== 'touch' || event.buttons === 1)) {
                    selectPointer(event)
                  }
                }
              : undefined
          }
          onPointerDown={
            interactive
              ? (event) => {
                  if (event.isPrimary && event.button === 0) selectPointer(event)
                }
              : undefined
          }
          onPointerLeave={
            interactive
              ? (event) => {
                  if (event.pointerType === 'mouse') setSelection(null)
                }
              : undefined
          }
          onPointerCancel={interactive ? () => setSelection(null) : undefined}
        >
          <svg
            className="price-chart__svg"
            width="100%"
            height="100%"
            aria-hidden="true"
            focusable="false"
          >
            <line className="price-chart__rule" x1="0" y1="0" x2="100%" y2="0" />
            <line
              className="price-chart__rule price-chart__rule--middle"
              x1="0"
              y1="50%"
              x2="100%"
              y2="50%"
            />
            <line className="price-chart__rule" x1="0" y1="100%" x2="100%" y2="100%" />
            <svg
              width="100%"
              height="100%"
              viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
              preserveAspectRatio="none"
              overflow="visible"
            >
              {area && <path className="price-chart__area" d={area} />}
              <path className="price-chart__line" d={line} vectorEffect="non-scaling-stroke" />
            </svg>
            {selectedIndex !== null && (
              <line
                className="price-chart__cursor"
                x1={`${active.x}%`}
                y1="0"
                x2={`${active.x}%`}
                y2="100%"
              />
            )}
            <circle className="price-chart__dot" cx={`${active.x}%`} cy={`${active.y}%`} r="4" />
          </svg>
        </div>

        <div className="price-chart__times" aria-hidden="true" data-single={times.length === 1}>
          {times.map((time, index) => (
            <span key={index}>
              {formatUtcDate(time)}
              {range === '24h' && <span className="price-chart__time">{formatUtcTime(time)}</span>}
            </span>
          ))}
        </div>
      </div>

      <figcaption id={summaryId} className="price-chart__summary">
        <span className="price-chart__summary-item">
          <span className="price-chart__summary-label">{rangeLabels[range]} change</span>{' '}
          <span className={`pct pct--${periodChange.direction}`}>
            {periodChange.arrow && (
              <span className="pct__arrow" aria-hidden="true">
                {periodChange.arrow}
              </span>
            )}
            <span>{periodChange.text}</span>
            <span className="sr-only"> ({periodChange.srLabel})</span>
          </span>
        </span>
        <span className="price-chart__summary-item">
          <span className="price-chart__summary-label">Low</span> {formatPrice(low)}
        </span>
        <span className="price-chart__summary-item">
          <span className="price-chart__summary-label">High</span> {formatPrice(high)}
        </span>
        <span className="price-chart__summary-item">
          <span className="price-chart__summary-label">Samples</span> {samples.length}
        </span>
        <span className="price-chart__sr-only">
          {first.time === last.time
            ? ` Data at ${firstTimestamp}.`
            : ` Data from ${firstTimestamp} to ${lastTimestamp}.`}
        </span>
      </figcaption>
    </figure>
  )
}
