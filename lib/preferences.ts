"use client"

import { useCallback, useSyncExternalStore } from "react"

export type NotificationPrefs = {
  /** Toast when data that was saved offline is uploaded to the server. */
  syncToasts: boolean
  /** Native browser/OS notification for sync events while the app is in the background. */
  browserNotifications: boolean
  /** Dashboard reminder about drafts that were not touched for a few days. */
  draftReminders: boolean
}

const STORAGE_KEY = "aka:notification-prefs"
const CHANGE_EVENT = "aka:prefs-change"

export const DEFAULT_PREFS: NotificationPrefs = {
  syncToasts: true,
  browserNotifications: false,
  draftReminders: true,
}

let cachedRaw: string | null | undefined
let cachedPrefs: NotificationPrefs = DEFAULT_PREFS

export function readPrefs(): NotificationPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    raw = null
  }
  if (raw === cachedRaw) return cachedPrefs
  cachedRaw = raw
  try {
    cachedPrefs = raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS
  } catch {
    cachedPrefs = DEFAULT_PREFS
  }
  return cachedPrefs
}

function writePrefs(next: NotificationPrefs) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable (private mode) - keep in-memory only */
    cachedRaw = JSON.stringify(next)
    cachedPrefs = next
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(callback: () => void) {
  window.addEventListener(CHANGE_EVENT, callback)
  window.addEventListener("storage", callback)
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback)
    window.removeEventListener("storage", callback)
  }
}

export function useNotificationPrefs() {
  const prefs = useSyncExternalStore(subscribe, readPrefs, () => DEFAULT_PREFS)
  const update = useCallback((patch: Partial<NotificationPrefs>) => {
    writePrefs({ ...readPrefs(), ...patch })
  }, [])
  return [prefs, update] as const
}

/** Shows a native notification only when allowed and the app is not in the foreground. */
export function notifyInBackground(title: string, body: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return
  if (!readPrefs().browserNotifications || Notification.permission !== "granted") return
  if (document.visibilityState === "visible") return
  try {
    new Notification(title, { body, icon: "/icon-192.png", lang: "he", dir: "rtl" })
  } catch {
    /* some mobile browsers only allow notifications via a service worker */
  }
}
