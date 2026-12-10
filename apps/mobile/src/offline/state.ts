import * as Network from 'expo-network'
import { useSyncExternalStore } from 'react'
import { createStore, plainKv } from '@/lib/kv'

/** "Which connection may be used to send what accumulated on the device." */
export type NetworkPolicy = 'any' | 'wifi' | 'cellular'

export type Prefs = {
  /** Stay offline even with a connection: nothing is fetched or sent. */
  manualOffline: boolean
  /** Send queued saves as soon as the connection returns. Off = sync manually. */
  autoSync: boolean
  /** Never send, even when connected: everything stays (encrypted) on the device. */
  pauseSending: boolean
  network: NetworkPolicy
  keepAwake: boolean
  appLock: boolean
  notifications: boolean
}

const DEFAULT_PREFS: Prefs = {
  manualOffline: false,
  autoSync: true,
  pauseSending: false,
  network: 'any',
  keepAwake: false,
  appLock: false,
  notifications: false,
}

export type SyncInfo = {
  /** Last time a sync (manual or automatic) reached the server. */
  lastSync: string | null
  /** Last time queued items were sent automatically. */
  lastAutoSend: string | null
  syncing: boolean
}

export type NetInfo = { connected: boolean; type: Network.NetworkStateType | null }

export const prefsStore = createStore<Prefs>(DEFAULT_PREFS)
export const syncStore = createStore<SyncInfo>({ lastSync: null, lastAutoSend: null, syncing: false })
export const netStore = createStore<NetInfo>({ connected: true, type: null })

const PREFS_KEY = 'prefs.v1'
const SYNC_KEY = 'sync.v1'

export function setPrefs(patch: Partial<Prefs>) {
  prefsStore.set((p) => ({ ...p, ...patch }))
  void plainKv.set(PREFS_KEY, prefsStore.get())
}

export function setSyncInfo(patch: Partial<SyncInfo>) {
  syncStore.set((s) => ({ ...s, ...patch }))
  const { lastSync, lastAutoSend } = syncStore.get()
  void plainKv.set(SYNC_KEY, { lastSync, lastAutoSend })
}

function applyNetwork(state: Network.NetworkState) {
  netStore.set({
    connected: !!state.isConnected && state.isInternetReachable !== false,
    type: state.type ?? null,
  })
}

let loaded: Promise<void> | null = null

/** Loads saved preferences and starts watching the connection. Safe to call repeatedly. */
export function loadOfflineState() {
  loaded ??= (async () => {
    const [prefs, sync] = await Promise.all([
      plainKv.get<Partial<Prefs>>(PREFS_KEY),
      plainKv.get<Partial<SyncInfo>>(SYNC_KEY),
    ])
    prefsStore.set({ ...DEFAULT_PREFS, ...prefs })
    syncStore.set((s) => ({ ...s, ...sync, syncing: false }))
    Network.addNetworkStateListener(applyNetwork)
    applyNetwork(await Network.getNetworkStateAsync().catch(() => ({ isConnected: true })))
  })()
  return loaded
}

const isWifi = (t: Network.NetworkStateType | null) =>
  t === Network.NetworkStateType.WIFI || t === Network.NetworkStateType.ETHERNET

/** May the app talk to the server at all (reads)? */
export function canReachServer() {
  return !prefsStore.get().manualOffline && netStore.get().connected
}

/** Why sending is blocked right now, or null when sending is allowed. */
export function sendBlocker(): 'manualOffline' | 'paused' | 'noConnection' | 'wrongNetwork' | null {
  const prefs = prefsStore.get()
  const net = netStore.get()
  if (prefs.manualOffline) return 'manualOffline'
  if (prefs.pauseSending) return 'paused'
  if (!net.connected) return 'noConnection'
  if (prefs.network === 'wifi' && !isWifi(net.type)) return 'wrongNetwork'
  if (prefs.network === 'cellular' && net.type !== Network.NetworkStateType.CELLULAR) return 'wrongNetwork'
  return null
}

export const canSend = () => sendBlocker() === null

export function networkLabel(net: NetInfo) {
  if (!net.connected) return 'לא מחובר'
  switch (net.type) {
    case Network.NetworkStateType.WIFI:
      return 'מחובר • Wi‑Fi'
    case Network.NetworkStateType.CELLULAR:
      return 'מחובר • נתונים סלולריים'
    case Network.NetworkStateType.ETHERNET:
      return 'מחובר • כבל רשת'
    case Network.NetworkStateType.VPN:
      return 'מחובר • VPN'
    default:
      return 'מחובר'
  }
}

export const usePrefs = () => useSyncExternalStore(prefsStore.subscribe, prefsStore.get)
export const useSyncInfo = () => useSyncExternalStore(syncStore.subscribe, syncStore.get)
export const useNet = () => useSyncExternalStore(netStore.subscribe, netStore.get)
