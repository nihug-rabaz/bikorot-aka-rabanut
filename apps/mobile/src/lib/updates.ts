import * as Application from 'expo-application'
import * as Updates from 'expo-updates'

/** Version / OTA details for the settings screen. */
export function versionInfo() {
  return {
    version: `${Application.nativeApplicationVersion || '—'} (${Application.nativeBuildVersion || '—'})`,
    profile: process.env.EXPO_PUBLIC_BUILD_PROFILE ?? (__DEV__ ? 'development' : '—'),
    channel: Updates.channel || '—',
    runtime: Updates.runtimeVersion || '—',
    updateId: Updates.isEmbeddedLaunch ? 'מובנה בהתקנה' : (Updates.updateId || '—'),
    createdAt: Updates.createdAt ?? null,
    enabled: Updates.isEnabled,
  }
}

export type UpdateCheck = { status: 'disabled' } | { status: 'upToDate' } | { status: 'downloaded' }

/** Checks the EAS Update channel and downloads a newer update if there is one. */
export async function checkAndFetchUpdate(): Promise<UpdateCheck> {
  if (!Updates.isEnabled) return { status: 'disabled' }
  const check = await Updates.checkForUpdateAsync()
  if (!check.isAvailable) return { status: 'upToDate' }
  await Updates.fetchUpdateAsync()
  return { status: 'downloaded' }
}

export const applyUpdate = () => Updates.reloadAsync()

/**
 * On every cold start: if a newer OTA update exists, download it and restart into it right away,
 * while the splash screen is still showing. Gives up after `timeoutMs` (slow or no connection) and
 * opens the current version; an update still downloading then applies on the next launch.
 */
export async function applyUpdateOnLaunch(timeoutMs = 6000) {
  if (__DEV__ || !Updates.isEnabled) return
  let timedOut = false
  const timeout = new Promise<void>((resolve) =>
    setTimeout(() => {
      timedOut = true
      resolve()
    }, timeoutMs),
  )
  const update = (async () => {
    try {
      const check = await Updates.checkForUpdateAsync()
      if (!check.isAvailable) return
      const fetched = await Updates.fetchUpdateAsync()
      // Never restart under the user once the app is already showing.
      if (fetched.isNew && !timedOut) await Updates.reloadAsync()
    } catch {
      // Offline or server unavailable: start normally.
    }
  })()
  await Promise.race([update, timeout])
}
