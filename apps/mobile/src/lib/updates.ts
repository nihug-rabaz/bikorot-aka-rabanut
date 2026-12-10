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
