import * as Crypto from 'expo-crypto'
import { useSyncExternalStore } from 'react'
import { createStore, secureKv } from '@/lib/kv'
import { showSystemNotification } from './notify'
import { prefsStore } from './state'

/** In-app message box (sync results, failures). Always on; system notifications only if enabled. */

export type InboxItem = { id: string; title: string; body: string; at: string; read: boolean }

const KEY = 'inbox'
const MAX = 50
export const inboxStore = createStore<InboxItem[]>([])

export async function loadInbox() {
  inboxStore.set((await secureKv.get<InboxItem[]>(KEY)) ?? [])
}

export async function addNotice(title: string, body: string) {
  inboxStore.set((items) => [{ id: Crypto.randomUUID(), title, body, at: new Date().toISOString(), read: false }, ...items].slice(0, MAX))
  await secureKv.set(KEY, inboxStore.get())
  if (prefsStore.get().notifications) await showSystemNotification(title, body)
}

export async function markAllRead() {
  if (!inboxStore.get().some((i) => !i.read)) return
  inboxStore.set((items) => items.map((i) => ({ ...i, read: true })))
  await secureKv.set(KEY, inboxStore.get())
}

export async function clearInbox() {
  inboxStore.set([])
  await secureKv.remove(KEY)
}

export const useInbox = () => useSyncExternalStore(inboxStore.subscribe, inboxStore.get)
