import * as Crypto from 'expo-crypto'
import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { API_URL } from '@/api/config'
import { setApiToken, setUnauthorizedHandler } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type { Me } from '@/api/types'
import { plainKv } from '@/lib/kv'
import { KEYS, storage } from '@/lib/storage'
import { clearCache } from '@/offline/cache'
import { clearInbox, loadInbox } from '@/offline/inbox'
import { clearOutbox, loadOutbox } from '@/offline/outbox'
import { loadOfflineState, setSyncInfo } from '@/offline/state'

const OWNER_KEY = 'session.owner'

/** Removes everything this user kept on the device (cache, send queue, messages). */
async function wipeLocalData() {
  await Promise.all([clearCache(), clearOutbox(), clearInbox(), plainKv.remove(OWNER_KEY)])
  setSyncInfo({ lastSync: null, lastAutoSend: null })
}

/** Data on the device belongs to one account: a different account starts clean. */
async function claimDevice(email: string | null) {
  const owner = await plainKv.get<string>(OWNER_KEY)
  if (owner && owner !== email) await wipeLocalData()
  await plainKv.set(OWNER_KEY, email)
}

type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'offline' }
  | { status: 'signedIn'; user: Me }

type AuthContextValue = {
  state: AuthState
  signIn: () => Promise<{ ok: true } | { ok: false; error: string }>
  /** Explicit sign-out: also deletes the data kept on the device. */
  signOut: () => Promise<void>
  refreshUser: () => Promise<void>
  /** Retry restoring the saved session (after launching without a connection). */
  restore: () => Promise<void>
  setUser: (user: Me) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

const toBase64Url = (s: string) => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const randomHex = (bytes: number) =>
  Array.from(Crypto.getRandomBytes(bytes), (b) => b.toString(16).padStart(2, '0')).join('')

const ERRORS: Record<string, string> = {
  AccessDenied: 'החשבון הזה לא מורשה. פנה למנהל המערכת כדי שיוסיף אותך כמבקר.',
  invalid_grant: 'ההתחברות פגה. נסה שוב.',
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  // Token expired/revoked: back to sign-in, but keep unsent work so it goes out after signing in again.
  const endSession = useCallback(async () => {
    setApiToken(null)
    await storage.remove(KEYS.token)
    setState({ status: 'signedOut' })
  }, [])

  const signOut = useCallback(async () => {
    await endSession()
    await wipeLocalData()
  }, [endSession])

  useEffect(() => {
    setUnauthorizedHandler(() => void endSession())
    return () => setUnauthorizedHandler(null)
  }, [endSession])

  // Restore the saved session on launch.
  const loadSession = useCallback(async () => {
    await Promise.all([loadOfflineState(), loadOutbox(), loadInbox()]).catch(() => undefined)
    // Development only: EXPO_PUBLIC_DEV_TOKEN lets you test against a local server without Google sign-in.
    // __DEV__ is false in release builds, so this never applies to builds installed by users.
    const devToken = __DEV__ ? process.env.EXPO_PUBLIC_DEV_TOKEN : undefined
    const token = (await storage.get(KEYS.token)) ?? devToken ?? null
    if (!token) return setState({ status: 'signedOut' })
    setApiToken(token)
    try {
      // Falls back to the copy kept on the device when offline (see offline/cache).
      setState({ status: 'signedIn', user: await endpoints.me() })
    } catch (error) {
      // A rejected token already ended the session; anything else means no connection and no saved copy.
      if ((error as { status?: number }).status !== 401) setState({ status: 'offline' })
    }
  }, [])

  useEffect(() => {
    // Defer to a microtask: state is only set once the stored token has been read.
    Promise.resolve().then(loadSession)
  }, [loadSession])

  const restore = useCallback(async () => {
    setState({ status: 'loading' })
    await loadSession()
  }, [loadSession])

  /**
   * Opens the website's Google sign-in in the system browser (PKCE), then exchanges the
   * one-time code for an app token. See lib/mobile/auth.ts on the server.
   */
  const signIn = useCallback(async (): Promise<{ ok: true } | { ok: false; error: string }> => {
    const verifier = randomHex(32)
    const challenge = toBase64Url(
      await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
        encoding: Crypto.CryptoEncoding.BASE64,
      }),
    )
    const stateParam = randomHex(16)
    const redirectUri = Linking.createURL('auth')
    const startUrl =
      `${API_URL}/api/mobile/auth/start?redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&code_challenge=${challenge}&state=${stateParam}`

    const result = await WebBrowser.openAuthSessionAsync(startUrl, redirectUri)
    if (result.type !== 'success') return { ok: false, error: '' }

    const { queryParams } = Linking.parse(result.url)
    if (queryParams?.state !== stateParam) return { ok: false, error: 'ההתחברות נכשלה (state). נסה שוב.' }
    if (typeof queryParams?.error === 'string') {
      return { ok: false, error: ERRORS[queryParams.error] ?? 'ההתחברות נכשלה.' }
    }
    const code = typeof queryParams?.code === 'string' ? queryParams.code : null
    if (!code) return { ok: false, error: 'ההתחברות נכשלה. נסה שוב.' }

    try {
      const res = await fetch(`${API_URL}/api/mobile/auth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, code_verifier: verifier }),
      })
      const data = (await res.json().catch(() => null)) as { token?: string; user?: Me; error?: string } | null
      if (!res.ok || !data?.token || !data.user) {
        return { ok: false, error: ERRORS[data?.error ?? ''] ?? 'ההתחברות נכשלה. נסה שוב.' }
      }
      await claimDevice(data.user.email)
      await storage.set(KEYS.token, data.token)
      setApiToken(data.token)
      setState({ status: 'signedIn', user: data.user })
      return { ok: true }
    } catch {
      return { ok: false, error: 'אין חיבור לשרת. בדוק את החיבור לאינטרנט.' }
    }
  }, [])

  const refreshUser = useCallback(async () => {
    const user = await endpoints.me()
    setState({ status: 'signedIn', user })
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      signIn,
      signOut,
      refreshUser,
      restore,
      setUser: (user) => setState({ status: 'signedIn', user }),
    }),
    [state, signIn, signOut, refreshUser, restore],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export function useUser() {
  const { state } = useAuth()
  if (state.status !== 'signedIn') throw new Error('useUser used while signed out')
  return state.user
}
