import { useCallback, useEffect, useState } from 'react'
import { loadWatchlistIds, subscribeWatchlist, toggleWatchlist } from './watchlist'

export function useWatchlist() {
  const [ids, setIds] = useState<string[]>(() => loadWatchlistIds())

  useEffect(() => {
    return subscribeWatchlist(setIds)
  }, [])

  const has = useCallback((coinId: string) => ids.includes(coinId), [ids])

  const toggle = useCallback((coinId: string) => {
    const result = toggleWatchlist(coinId)
    return result.added
  }, [])

  return { ids, count: ids.length, has, toggle }
}
