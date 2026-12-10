import * as Crypto from 'expo-crypto'
import { useSyncExternalStore } from 'react'
import type { AuditDetail, AuditRow, SavePayload } from '@/api/types'
import { createStore, secureKv } from '@/lib/kv'

/**
 * Audit saves waiting to be sent to the server. Stored encrypted on the device.
 * One entry per audit: saving again replaces the payload (the server takes the full form).
 * Audits created without a connection get a temporary "local-…" id until the server assigns one.
 */

export type OutboxItem = {
  id: string
  auditId: string
  payload: SavePayload
  createdAt: string
  updatedAt: string
  attempts: number
  lastError: string | null
}

const KEY = 'outbox'
const MAP_KEY = 'outbox.idmap'

export const outboxStore = createStore<OutboxItem[]>([])
let idMap: Record<string, string> = {}

export const isLocalId = (id: string) => id.startsWith('local-')
export const newLocalId = () => `local-${Crypto.randomUUID()}`

/** A local id that has since been created on the server resolves to the server id. */
export const resolveId = (id: string) => idMap[id] ?? id

export async function loadOutbox() {
  const [items, map] = await Promise.all([secureKv.get<OutboxItem[]>(KEY), secureKv.get<Record<string, string>>(MAP_KEY)])
  outboxStore.set(items ?? [])
  idMap = map ?? {}
}

const persist = () => secureKv.set(KEY, outboxStore.get())

export async function enqueueSave(auditId: string, payload: SavePayload) {
  const now = new Date().toISOString()
  outboxStore.set((items) => {
    const existing = items.find((i) => i.auditId === auditId)
    if (existing) {
      return items.map((i) => (i === existing ? { ...i, payload, updatedAt: now, lastError: null, attempts: 0 } : i))
    }
    return [...items, { id: Crypto.randomUUID(), auditId, payload, createdAt: now, updatedAt: now, attempts: 0, lastError: null }]
  })
  await persist()
}

/**
 * Called after the server accepted `sent`. If the user saved again while it was in flight,
 * the newer payload stays queued (re-pointed at the server id for a freshly created audit).
 */
export async function markSent(sent: OutboxItem, serverId?: string) {
  if (serverId && isLocalId(sent.auditId)) {
    idMap = { ...idMap, [sent.auditId]: serverId }
    await secureKv.set(MAP_KEY, idMap)
  }
  outboxStore.set((items) =>
    items.flatMap((i) => {
      if (i.id !== sent.id) return [i]
      if (i.updatedAt === sent.updatedAt) return []
      return [{ ...i, auditId: serverId ?? i.auditId, attempts: 0, lastError: null }]
    }),
  )
  await persist()
}

export async function markFailed(item: OutboxItem, error: string) {
  outboxStore.set((items) => items.map((i) => (i.id === item.id ? { ...i, attempts: i.attempts + 1, lastError: error } : i)))
  await persist()
}

export async function removeOutboxItem(id: string) {
  outboxStore.set((items) => items.filter((i) => i.id !== id))
  await persist()
}

export async function clearOutbox() {
  outboxStore.set([])
  idMap = {}
  await Promise.all([secureKv.remove(KEY), secureKv.remove(MAP_KEY)])
}

export const pendingFor = (auditId: string) => outboxStore.get().find((i) => i.auditId === resolveId(auditId))

export const useOutbox = () => useSyncExternalStore(outboxStore.subscribe, outboxStore.get)

/** Builds an audit view for an audit that so far exists only on this device. */
export function localAuditDetail(item: OutboxItem): AuditDetail {
  return {
    id: item.auditId,
    status: 'DRAFT',
    isLocked: false,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    creator: null,
    finalScore: null,
    generalDetails: item.payload.generalDetails,
    selectedInspectorIds: item.payload.selectedInspectorIds,
    answers: item.payload.answers,
    canDelete: true,
  }
}

/** Shows queued saves in audit lists: new local audits are added, queued edits are marked. */
export function withPending(rows: AuditRow[], items: OutboxItem[], creatorName: string | null): AuditRow[] {
  const byId = new Map(items.map((i) => [i.auditId, i]))
  const merged = rows.map((r) => {
    const item = byId.get(r.id)
    if (!item) return r
    byId.delete(r.id)
    const d = item.payload.generalDetails
    return { ...r, unitName: d.unitName, rabbiName: d.rabbiName, date: d.date, updatedAt: item.updatedAt, pending: true }
  })
  const local = [...byId.values()]
    .filter((i) => isLocalId(i.auditId))
    .map<AuditRow>((i) => ({
      id: i.auditId,
      unitName: i.payload.generalDetails.unitName,
      rabbiName: i.payload.generalDetails.rabbiName,
      date: i.payload.generalDetails.date,
      updatedAt: i.updatedAt,
      finalScore: null,
      status: 'DRAFT',
      isLocked: false,
      isMine: true,
      creatorName,
      inspectors: [],
      pending: true,
    }))
  return [...local, ...merged]
}
