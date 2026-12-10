import { api } from './client'
import { cached } from '@/offline/cache'
import type { AdminCategory, AdminInspector, AdminResult, AuditDetail, AuditRow, Dashboard, FormDefinition, Me, SavePayload, SystemDashboard } from './types'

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

  // Admin (the website's "ניהול" pages)
  adminInspectors: () => cached('admin:inspectors', () => api<{ inspectors: AdminInspector[] }>('/admin/inspectors').then((r) => r.inspectors)),
  addInspector: (body: { name: string; email: string; personalNumber: string; role: string }) =>
    api<AdminResult>('/admin/inspectors', { method: 'POST', body }),
  setInspectorRole: (id: string, role: string) =>
    api<AdminResult>(`/admin/inspectors/${encodeURIComponent(id)}`, { method: 'PATCH', body: { role } }),
  deleteInspector: (id: string) => api<AdminResult>(`/admin/inspectors/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminForm: () => cached('admin:form', () => api<{ categories: AdminCategory[] }>('/admin/form').then((r) => r.categories)),
  formAction: (body: { action: string } & Record<string, string | number>) =>
    api<AdminResult>('/admin/form', { method: 'POST', body }),
}
