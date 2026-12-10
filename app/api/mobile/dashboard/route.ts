import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withMobileUser } from "@/lib/mobile/auth"
import { auditListInclude, isOpenAudit, myAuditsWhere, serializeAudit } from "@/lib/audits/scope"

export const dynamic = "force-dynamic"

/** Mirrors the website dashboard (app/page.tsx). */
export const GET = withMobileUser(async (_req, user) => {
  const inspectorId = user.inspector.id
  const mine = (
    await prisma.audit.findMany({
      where: myAuditsWhere(inspectorId),
      include: auditListInclude,
      orderBy: { updatedAt: "desc" },
    })
  ).map((a) => serializeAudit(a, inspectorId))

  const open = mine.filter(isOpenAudit)
  const sent = mine.filter((a) => !isOpenAudit(a))
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)

  const systemOpen = user.isAdmin
    ? (
        await prisma.audit.findMany({
          where: { status: "DRAFT", isLocked: false },
          include: auditListInclude,
          orderBy: { updatedAt: "desc" },
          take: 8,
        })
      ).map((a) => serializeAudit(a, inspectorId))
    : null
  const systemOpenCount = user.isAdmin ? await prisma.audit.count({ where: { status: "DRAFT", isLocked: false } }) : null

  return NextResponse.json({
    name: user.inspector.name,
    isAdmin: user.isAdmin,
    stats: {
      openDrafts: open.length,
      sentThisMonth: sent.filter((a) => new Date(a.date) >= monthStart).length,
      totalMine: mine.length,
      totalSent: sent.length,
      systemOpen: systemOpenCount,
    },
    staleDrafts: open.filter((a) => Date.now() - new Date(a.updatedAt).getTime() > 3 * 24 * 60 * 60 * 1000).length,
    openAudits: systemOpen ?? open.slice(0, 6),
    recent: mine.slice(0, 5),
  })
})
