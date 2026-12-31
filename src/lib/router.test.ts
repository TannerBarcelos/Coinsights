import { describe, expect, it } from 'vitest'
import { matchRoute } from './router'

describe('matchRoute', () => {
  it('routes /, /coins, /watchlist, /coin/:id, and unknown paths accurately', () => {
    expect(matchRoute('/')).toEqual({ name: 'market' })
    expect(matchRoute('/coins')).toEqual({ name: 'redirect-market' })
    expect(matchRoute('/coins/')).toEqual({ name: 'redirect-market' })
    expect(matchRoute('/watchlist')).toEqual({ name: 'watchlist' })
    expect(matchRoute('/coin/90')).toEqual({ name: 'coin', coinId: '90' })
    expect(matchRoute('/coin/bitcoin/')).toEqual({ name: 'coin', coinId: 'bitcoin' })
    expect(matchRoute('/coin/90/extra')).toEqual({ name: 'not-found', path: '/coin/90/extra' })
    expect(matchRoute('/unknown')).toEqual({ name: 'not-found', path: '/unknown' })
  })
})
