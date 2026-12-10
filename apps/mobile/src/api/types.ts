/** Response shapes of the website's /api/mobile endpoints (see app/api/mobile on the server). */

export type Me = {
  id: string
  name: string
  email: string | null
  personalNumber: string
  role: string
  isAdmin: boolean
  stats: { created: number; participated: number }
}

export type AuditRow = {
  id: string
  unitName: string
  rabbiName: string
  date: string
  updatedAt: string
  finalScore: string | null
  status: string
  isLocked: boolean
  isMine: boolean
  isCreator?: boolean
  creatorName: string | null
  inspectors: { id: string; name: string }[]
  /** Client-only: has a save waiting in the device's send queue. */
  pending?: boolean
}

export type Dashboard = {
  name: string
  isAdmin: boolean
  stats: {
    openDrafts: number
    sentThisMonth: number
    totalMine: number
    totalSent: number
    systemOpen: number | null
  }
  staleDrafts: number
  openAudits: AuditRow[]
  recent: AuditRow[]
}

export type Criterion = { id: string; label: string; type: 'RADIO' | 'SCORE' | 'TEXT' | string; order: number }
export type Category = { id: string; name: string; order: number; criteria: Criterion[] }
export type InspectorOption = { id: string; name: string }
export type FormDefinition = { categories: Category[]; inspectors: InspectorOption[] }

export type GeneralDetails = {
  date: string
  unitName: string
  rabbiName: string
  rabbiRank: string
  rabbiSeniority: number
  rabbiIdNumber: string
  ncoName: string
  ncoRank: string
  ncoSeniority: number
  ncoIdNumber: string
}

export type AnswerEntry = { value?: string | null; comment?: string | null }
export type Answers = Record<string, AnswerEntry>

export type AuditDetail = {
  id: string
  status: string
  isLocked: boolean
  createdAt: string
  updatedAt: string
  creator: { id: string; name: string } | null
  finalScore: string | null
  generalDetails: GeneralDetails
  selectedInspectorIds: string[]
  answers: Answers
  canDelete: boolean
}

export type SavePayload = {
  generalDetails: GeneralDetails
  answers: Answers
  selectedInspectorIds: string[]
}

/** Admin-only system-wide dashboard (server: lib/audits/system-dashboard.ts). */
export type SystemDashboard = {
  stats: {
    total: number
    open: number
    sent: number
    sentThisMonth: number
    createdThisMonth: number
    staleOpen: number
    activeInspectors: number
  }
  trend: { month: string; label: string; total: number; sent: number }[]
  scores: { score: string; count: number }[]
  topInspectors: { id: string; name: string; count: number }[]
  openAudits: AuditRow[]
  recent: AuditRow[]
}

export type AdminInspector = {
  id: string
  name: string
  email: string | null
  personalNumber: string
  role: 'ADMIN' | 'INSPECTOR' | string
  isMe: boolean
  createdAudits: number
  participatedAudits: number
}

export type AdminCriterion = { id: string; label: string; type: string; order: number; isActive: boolean; answers: number }
export type AdminCategory = { id: string; name: string; order: number; isArchive: boolean; criteria: AdminCriterion[] }
export type AdminResult = { ok: boolean; message?: string; error?: string }
