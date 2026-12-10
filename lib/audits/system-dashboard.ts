import { prisma } from "@/lib/prisma"
import { auditListInclude, serializeAudit, type AuditRow } from "@/lib/audits/scope"

/**
 * Admin "system" dashboard: every audit in the system, not just the admin's own.
 * Shared by the website (app/page.tsx?view=system) and the app (/api/mobile/dashboard/system).
 */

const OPEN = { status: "DRAFT", isLocked: false } as const
const STALE_DAYS = 3
const TREND_MONTHS = 6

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
  /** Audits per month by audit date, oldest first (last 6 months including this one). */
  trend: { month: string; label: string; total: number; sent: number }[]
  /** Final score of submitted audits ("תקין" / "תקין גבולי" / "לא תקין" …), most common first. */
  scores: { score: string; count: number }[]
  /** Inspectors with the most audits created in the last 30 days. */
  topInspectors: { id: string; name: string; count: number }[]
  openAudits: AuditRow[]
  recent: AuditRow[]
}

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`

export async function getSystemDashboard(viewerInspectorId?: string | null): Promise<SystemDashboard> {
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const trendStart = new Date(now.getFullYear(), now.getMonth() - (TREND_MONTHS - 1), 1)
  const staleBefore = new Date(now.getTime() - STALE_DAYS * 24 * 60 * 60 * 1000)
  const last30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const notOpen = { NOT: OPEN }

  const [total, open, sentThisMonth, createdThisMonth, staleOpen, trendRows, scoreRows, creatorRows, openAudits, recent] =
    await Promise.all([
      prisma.audit.count(),
      prisma.audit.count({ where: OPEN }),
      prisma.audit.count({ where: { ...notOpen, date: { gte: monthStart } } }),
      prisma.audit.count({ where: { createdAt: { gte: monthStart } } }),
      prisma.audit.count({ where: { ...OPEN, updatedAt: { lt: staleBefore } } }),
      prisma.audit.findMany({ where: { date: { gte: trendStart } }, select: { date: true, status: true, isLocked: true } }),
      prisma.audit.groupBy({ by: ["finalScore"], where: { ...notOpen, finalScore: { not: null } }, _count: { _all: true } }),
      prisma.audit.groupBy({ by: ["creatorId"], where: { createdAt: { gte: last30 }, creatorId: { not: null } }, _count: { _all: true } }),
      prisma.audit.findMany({ where: OPEN, include: auditListInclude, orderBy: { updatedAt: "desc" }, take: 8 }),
      prisma.audit.findMany({ include: auditListInclude, orderBy: { updatedAt: "desc" }, take: 8 }),
    ])

  const trend: SystemDashboard["trend"] = []
  for (let i = 0; i < TREND_MONTHS; i++) {
    const d = new Date(trendStart.getFullYear(), trendStart.getMonth() + i, 1)
    trend.push({
      month: monthKey(d),
      label: new Intl.DateTimeFormat("he-IL", { month: "short" }).format(d),
      total: 0,
      sent: 0,
    })
  }
  for (const row of trendRows) {
    const bucket = trend.find((t) => t.month === monthKey(row.date))
    if (!bucket) continue
    bucket.total++
    if (!(row.status === "DRAFT" && !row.isLocked)) bucket.sent++
  }

  const top = creatorRows.sort((a, b) => b._count._all - a._count._all).slice(0, 5)
  const names = await prisma.inspector.findMany({
    where: { id: { in: top.map((t) => t.creatorId!) } },
    select: { id: true, name: true },
  })

  return {
    stats: {
      total,
      open,
      sent: total - open,
      sentThisMonth,
      createdThisMonth,
      staleOpen,
      activeInspectors: creatorRows.length,
    },
    trend,
    scores: scoreRows
      .map((r) => ({ score: (r.finalScore ?? "").trim(), count: r._count._all }))
      .filter((r) => r.score)
      .sort((a, b) => b.count - a.count),
    topInspectors: top.map((t) => ({
      id: t.creatorId!,
      name: names.find((n) => n.id === t.creatorId)?.name ?? "—",
      count: t._count._all,
    })),
    openAudits: openAudits.map((a) => serializeAudit(a, viewerInspectorId)),
    recent: recent.map((a) => serializeAudit(a, viewerInspectorId)),
  }
}
