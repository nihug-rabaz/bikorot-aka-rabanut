import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { api, ApiError, authHeader } from './client'
import { API_URL } from './config'
import { cached } from '@/offline/cache'
import type { AuditDetail, AuditRow, Dashboard, FormDefinition, Me, SavePayload, SystemDashboard } from './types'

export const endpoints = {
  me: () => cached('me', () => api<Me>('/me')),
  updateMe: (body: { name: string; personalNumber: string }) => api<Me>('/me', { method: 'PATCH', body }),
  dashboard: () => cached('dashboard', () => api<Dashboard>('/dashboard')),
  systemDashboard: () => cached('dashboard:system', () => api<SystemDashboard>('/dashboard/system')),
  audits: (scope: 'mine' | 'all') =>
    cached(`audits:${scope}`, () => api<{ audits: AuditRow[] }>(`/audits?scope=${scope}`).then((r) => r.audits)),
  form: () => cached('form', () => api<FormDefinition>('/form')),
  audit: (id: string) => cached(`audit:${id}`, () => api<AuditDetail>(`/audits/${encodeURIComponent(id)}`)),
  createAudit: (body: SavePayload) => api<{ auditId: string }>('/audits', { method: 'POST', body }),
  updateAudit: (id: string, body: SavePayload) =>
    api<{ auditId: string }>(`/audits/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  deleteAudit: (id: string) => api<{ ok: true }>(`/audits/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setLocked: (id: string, locked: boolean) =>
    api<{ ok: true }>(`/audits/${encodeURIComponent(id)}/lock`, { method: 'POST', body: { locked } }),
  resume: (id: string) => api<{ ok: true }>(`/audits/${encodeURIComponent(id)}/resume`, { method: 'POST' }),
  setInspectors: (id: string, inspectorIds: string[]) =>
    api<{ ok: true }>(`/audits/${encodeURIComponent(id)}/inspectors`, { method: 'PUT', body: { inspectorIds } }),
}

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

/** Downloads the Word export and opens the system share sheet (save to Files, WhatsApp, mail…). */
export async function exportAuditDocx(id: string, unitName: string) {
  const safeName = (unitName || 'ביקורת').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60)
  const dest = new File(Paths.cache, `${safeName}-${id.slice(-6)}.docx`)
  if (dest.exists) dest.delete()
  const task = File.createDownloadTask(`${API_URL}/api/mobile/audits/${encodeURIComponent(id)}/export`, dest, {
    headers: authHeader(),
  })
  const file = await task.downloadAsync().catch(() => null)
  if (!file || !file.exists || file.size === 0) throw new ApiError(500, 'ייצוא הקובץ נכשל. נסה שוב.')
  if (!(await Sharing.isAvailableAsync())) throw new ApiError(0, 'שיתוף קבצים לא זמין במכשיר הזה.')
  await Sharing.shareAsync(file.uri, {
    mimeType: DOCX,
    UTI: 'org.openxmlformats.wordprocessingml.document',
    dialogTitle: 'שיתוף קובץ הביקורת',
  })
}
