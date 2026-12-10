import { useEffect } from 'react'
import { AppState } from 'react-native'
import { ApiError } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type { SavePayload } from '@/api/types'
import { isOpen } from '@/lib/format'
import { readCache, writeCache } from './cache'
import { addNotice } from './inbox'
import { enqueueSave, isLocalId, markFailed, markSent, newLocalId, outboxStore, pendingFor, resolveId } from './outbox'
import { canReachServer, canSend, netStore, prefsStore, setSyncInfo } from './state'

export type FlushResult = { sent: number; failed: number; remaining: number; blocked: boolean }

/** Automatic retries stop after this many failures per item (manual sync still retries). */
const AUTO_RETRY_LIMIT = 3

let running: Promise<FlushResult> | null = null

/** Sends the queued saves, oldest first. Concurrent calls share one run. */
export function flushOutbox({ auto = false } = {}): Promise<FlushResult> {
  running ??= doFlush(auto).finally(() => {
    running = null
  })
  return running
}

async function doFlush(auto: boolean): Promise<FlushResult> {
  const items = outboxStore.get().filter((i) => !auto || i.attempts < AUTO_RETRY_LIMIT)
  if (items.length === 0) return { sent: 0, failed: 0, remaining: outboxStore.get().length, blocked: false }
  if (!canSend()) return { sent: 0, failed: 0, remaining: outboxStore.get().length, blocked: true }

  setSyncInfo({ syncing: true })
  let sent = 0
  let failed = 0
  let blocked = false
  for (const item of items) {
    try {
      if (isLocalId(item.auditId)) {
        const { auditId } = await endpoints.createAudit(item.payload)
        await markSent(item, auditId)
      } else {
        await endpoints.updateAudit(item.auditId, item.payload)
        await markSent(item)
      }
      sent++
    } catch (e) {
      const status = e instanceof ApiError ? e.status : -1
      if (status === 0 || status === 401) {
        blocked = true
        break
      }
      await markFailed(item, e instanceof Error ? e.message : 'שגיאה לא ידועה')
      failed++
    }
  }

  const now = new Date().toISOString()
  setSyncInfo({
    syncing: false,
    ...(!blocked && { lastSync: now }),
    ...(auto && sent > 0 && { lastAutoSend: now }),
  })
  if (auto && sent > 0) {
    await addNotice('הביקורות נשלחו', sent === 1 ? 'ביקורת אחת שנשמרה במכשיר נשלחה לשרת.' : `${sent} ביקורות שנשמרו במכשיר נשלחו לשרת.`)
  }
  if (failed > 0) {
    await addNotice('שליחה נכשלה', `${failed} פעולות לא נשלחו. אפשר לראות את הפרטים בהגדרות ← פעולות ממתינות.`)
  }
  return { sent, failed, remaining: outboxStore.get().length, blocked }
}

export type SaveResult = { auditId: string; queued: boolean }

/**
 * Saves an audit. Sent right away when allowed; otherwise (no connection, offline mode,
 * sending paused, wrong network) kept on the device and sent later.
 * `auditId` null = a new audit.
 */
export async function saveAudit(auditId: string | null, payload: SavePayload): Promise<SaveResult> {
  const id = auditId ? resolveId(auditId) : null

  if (canSend() && !(id && pendingFor(id))) {
    try {
      if (!id || isLocalId(id)) {
        const { auditId: created } = await endpoints.createAudit(payload)
        return { auditId: created, queued: false }
      }
      await endpoints.updateAudit(id, payload)
      await patchCachedDetail(id, payload)
      return { auditId: id, queued: false }
    } catch (e) {
      // Lost the connection mid-request: fall through to the queue. Anything else is a real error.
      if (!(e instanceof ApiError && e.status === 0)) throw e
    }
  }

  const target = id ?? newLocalId()
  await enqueueSave(target, payload)
  if (!isLocalId(target)) await patchCachedDetail(target, payload)
  if (canSend()) {
    await flushOutbox()
    const finalId = resolveId(target)
    return { auditId: finalId, queued: !!pendingFor(finalId) }
  }
  return { auditId: target, queued: true }
}

/** Keeps the offline copy of an audit in step with what the user saved. */
async function patchCachedDetail(id: string, payload: SavePayload) {
  const key = `audit:${id}`
  const hit = await readCache<import('@/api/types').AuditDetail>(key)
  if (!hit) return
  await writeCache(key, {
    ...hit,
    generalDetails: payload.generalDetails,
    answers: payload.answers,
    selectedInspectorIds: payload.selectedInspectorIds,
    updatedAt: new Date().toISOString(),
  })
}

/**
 * "סנכרון + רענון": sends the queue, then downloads fresh copies of everything needed to
 * work offline (form, lists, and the open drafts themselves).
 */
export async function syncAndRefresh(isAdmin: boolean) {
  const flush = await flushOutbox()
  if (!canReachServer()) {
    throw new ApiError(0, prefsStore.get().manualOffline ? 'מצב אופליין ידני פעיל — כבה אותו כדי לסנכרן.' : 'אין חיבור לאינטרנט.')
  }
  const downloaded = await prefetchForOffline(isAdmin)
  setSyncInfo({ lastSync: new Date().toISOString() })
  return { ...flush, downloaded }
}

/** Downloads what is needed to keep working without a connection. Returns the number of drafts stored. */
export async function prefetchForOffline(isAdmin: boolean) {
  const [mine] = await Promise.all([
    endpoints.audits('mine'),
    endpoints.me(),
    endpoints.form(),
    endpoints.dashboard(),
    isAdmin ? endpoints.audits('all') : Promise.resolve(null),
  ])
  const drafts = mine.filter((a) => isOpen(a)).slice(0, 30)
  await Promise.all(drafts.map((a) => endpoints.audit(a.id).catch(() => null)))
  return drafts.length
}

let warmed = false

/** Once per app run, as soon as the server is reachable, store the form and open drafts for offline use. */
export function useOfflineWarmup(isAdmin: boolean) {
  useEffect(() => {
    const tryWarm = () => {
      if (warmed || !canReachServer()) return
      warmed = true
      prefetchForOffline(isAdmin).catch(() => {
        warmed = false
      })
    }
    tryWarm()
    const unsubNet = netStore.subscribe(tryWarm)
    const unsubPrefs = prefsStore.subscribe(tryWarm)
    return () => {
      unsubNet()
      unsubPrefs()
    }
  }, [isAdmin])
}

/** Sends queued saves automatically: when the connection returns, the app comes back, and every 2 minutes. */
export function useAutoSync() {
  useEffect(() => {
    const tryFlush = () => {
      if (prefsStore.get().autoSync && outboxStore.get().length > 0 && canSend()) void flushOutbox({ auto: true })
    }
    tryFlush()
    const unsubNet = netStore.subscribe(tryFlush)
    const unsubPrefs = prefsStore.subscribe(tryFlush)
    const appState = AppState.addEventListener('change', (s) => s === 'active' && tryFlush())
    const timer = setInterval(tryFlush, 120_000)
    return () => {
      unsubNet()
      unsubPrefs()
      appState.remove()
      clearInterval(timer)
    }
  }, [])
}
