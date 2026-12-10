import type { Session } from "next-auth"
import { prisma } from "@/lib/prisma"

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
  /** The viewer created this audit (creators and admins may delete it). */
  isCreator: boolean
  creatorName: string | null
  inspectors: { id: string; name: string }[]
}

/** An audit is "open" while it is still a draft and not locked; otherwise it was submitted/closed. */
export function isOpenAudit(a: { status: string | null; isLocked: boolean | null }) {
  return (a.status ?? "DRAFT") === "DRAFT" && !a.isLocked
}

export function isAdminSession(session: Session | null) {
  return (session?.user as { role?: string } | undefined)?.role === "ADMIN"
}

export async function getCurrentInspector(session: Session | null) {
  const email = session?.user?.email?.toLowerCase()
  if (!email) return null
  return prisma.inspector.findFirst({ where: { email } })
}

/** Prisma `where` for audits that belong to an inspector (creator or participant). */
export function myAuditsWhere(inspectorId: string | null | undefined) {
  if (!inspectorId) return { id: "__none__" }
  return {
    OR: [{ creatorId: inspectorId }, { inspectors: { some: { id: inspectorId } } }],
  }
}

type AuditWithRelations = {
  id: string
  unitName: string
  rabbiName: string
  date: Date
  updatedAt: Date
  finalScore: string | null
  status: string | null
  isLocked: boolean | null
  creatorId: string | null
  creator: { name: string } | null
  inspectors: { id: string; name: string }[]
}

export function serializeAudit(a: AuditWithRelations, inspectorId?: string | null): AuditRow {
  const inspectors = [...a.inspectors].sort((x, y) => {
    if (x.id === a.creatorId) return -1
    if (y.id === a.creatorId) return 1
    return 0
  })
  return {
    id: a.id,
    unitName: a.unitName,
    rabbiName: a.rabbiName,
    date: a.date.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    finalScore: a.finalScore,
    status: a.status ?? "DRAFT",
    isLocked: a.isLocked ?? false,
    isMine: !!inspectorId && (a.creatorId === inspectorId || a.inspectors.some((i) => i.id === inspectorId)),
    isCreator: !!inspectorId && a.creatorId === inspectorId,
    creatorName: a.creator?.name ?? null,
    inspectors: inspectors.map((i) => ({ id: i.id, name: i.name })),
  }
}

export const auditListInclude = {
  inspectors: { select: { id: true, name: true } },
  creator: { select: { name: true } },
} as const
