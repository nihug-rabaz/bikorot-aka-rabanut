import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'

/**
 * Loads data when the screen gains focus (so lists are fresh after editing an audit),
 * keeps the previous data visible while refreshing, and exposes pull-to-refresh state.
 * `load` must be a stable function (module-level or memoized).
 */
export function useFocusData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const run = useCallback(async (mode: 'focus' | 'pull') => {
    if (mode === 'pull') setRefreshing(true)
    try {
      setData(await load())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'שגיאה בטעינה')
    } finally {
      setRefreshing(false)
    }
  }, [load])

  useFocusEffect(
    useCallback(() => {
      void run('focus')
    }, [run]),
  )

  return { data, setData, error, refreshing, refresh: () => run('pull'), reload: () => run('focus') }
}
