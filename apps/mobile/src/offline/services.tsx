import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import { useEffect } from 'react'
import { usePrefs } from './state'
import { useUser } from '@/auth/auth-context'
import { useAutoSync, useOfflineWarmup } from './sync'

/** Background behaviour for a signed-in session: automatic sending and "screen always on". */
export function SessionServices() {
  useAutoSync()
  useOfflineWarmup(useUser().isAdmin)
  const { keepAwake } = usePrefs()
  useEffect(() => {
    if (!keepAwake) return
    void activateKeepAwakeAsync('settings')
    return () => {
      void deactivateKeepAwake('settings')
    }
  }, [keepAwake])
  return null
}
