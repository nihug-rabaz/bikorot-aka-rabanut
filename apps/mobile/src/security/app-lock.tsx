import * as LocalAuthentication from 'expo-local-authentication'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AppState, Image, StyleSheet, View } from 'react-native'
import { AppText, Button } from '@/components/ui'
import { prefsStore, usePrefs } from '@/offline/state'
import { useAppTheme } from '@/theme/theme-context'

/** Lock again after the app spent this long in the background. */
const RELOCK_AFTER_MS = 60_000

export async function biometricAvailability(): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!(await LocalAuthentication.hasHardwareAsync())) return { ok: false, reason: 'אין במכשיר הזה חיישן ביומטרי או נעילת מסך.' }
  const level = await LocalAuthentication.getEnrolledLevelAsync()
  if (level === LocalAuthentication.SecurityLevel.NONE) {
    return { ok: false, reason: 'יש להגדיר במכשיר נעילת מסך (קוד, טביעת אצבע או זיהוי פנים) לפני הפעלת הנעילה.' }
  }
  return { ok: true }
}

export async function authenticate(promptMessage = 'פתיחת ביקורת אכ״א') {
  const res = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'ביטול',
    disableDeviceFallback: false,
  })
  return res.success
}

/** Covers the app with a lock screen when "נעילת אפליקציה" is on (at launch and after a minute in the background). */
export function AppLockGate({ children, active }: { children: ReactNode; active: boolean }) {
  const appLock = usePrefs().appLock && active
  const { colors } = useAppTheme()
  const [locked, setLocked] = useState(() => prefsStore.get().appLock)
  const [busy, setBusy] = useState(false)
  const backgroundAt = useRef<number | null>(null)

  const unlock = useCallback(async () => {
    setBusy(true)
    try {
      if (await authenticate()) setLocked(false)
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') backgroundAt.current = Date.now()
      if (state === 'active' && backgroundAt.current !== null) {
        const away = Date.now() - backgroundAt.current
        backgroundAt.current = null
        if (prefsStore.get().appLock && away >= RELOCK_AFTER_MS) setLocked(true)
      }
    })
    return () => sub.remove()
  }, [])

  // Prompt right away whenever the lock screen appears.
  useEffect(() => {
    if (locked && appLock) Promise.resolve().then(unlock)
  }, [locked, appLock, unlock])

  // Overlay instead of replacing the tree, so an open form keeps its unsaved state underneath.
  return (
    <View style={{ flex: 1 }}>
      {children}
      {locked && appLock ? (
    <View style={[StyleSheet.absoluteFill, styles.lock, { backgroundColor: colors.background }]}>
      <Image source={require('@/../assets/images/icon.png')} style={styles.logo} />
      <AppText variant="title" style={{ textAlign: 'center' }}>
        האפליקציה נעולה
      </AppText>
      <AppText muted style={{ textAlign: 'center' }}>
        כדי להמשיך יש לאמת את זהותך.
      </AppText>
      <Button title="פתיחה" icon="finger-print" size="lg" loading={busy} onPress={() => void unlock()} style={{ alignSelf: 'stretch' }} />
    </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  lock: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32 },
  logo: { width: 96, height: 96, borderRadius: 22, marginBottom: 8 },
})
