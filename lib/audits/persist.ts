import { prisma } from "@/lib/prisma"
import type { GeneralDetails, AnswersByCriterionId } from "@/components/audit-form/types"
import { LOG_EVENTS } from "@/lib/logging/events"
import { writeAppLog } from "@/lib/logging/logger"

/**
 * Audit create/update shared by the web server actions (app/actions.ts) and the
 * mobile API (app/api/mobile). Callers handle auth and cache revalidation.
 */

export interface SaveAuditParams {
  generalDetails: GeneralDetails
  answers: AnswersByCriterionId
  selectedInspectorIds: string[]
}

export type AuditActor = { userId?: string; email?: string; name?: string }

export type SaveAuditResult = { success: true; auditId: string } | { success: false; error: string }

const SUMMARY_LABELS = {
  summaryEvaluation: "הערכת מבקר",
  recommendations: "המלצות מבקר",
  finalScore: "ציון",
} as const

async function findActorInspector(actor: AuditActor) {
  if (!actor.email) return null
  return prisma.inspector.findFirst({ where: { email: actor.email.toLowerCase() } })
}

function generalDetailsData(g: GeneralDetails) {
  return {
    date: new Date(g.date),
    unitName: g.unitName,
    rabbiName: g.rabbiName,
    rabbiRank: g.rabbiRank,
    rabbiSeniority: Number(g.rabbiSeniority) || 0,
    rabbiIdNumber: g.rabbiIdNumber,
    ncoName: g.ncoName,
    ncoRank: g.ncoRank,
    ncoSeniority: Number(g.ncoSeniority) || 0,
    ncoIdNumber: g.ncoIdNumber,
  }
}

async function upsertAnswers(auditId: string, answers: AnswersByCriterionId) {
  for (const [criterionId, entry] of Object.entries(answers)) {
    if (entry.value === undefined && entry.comment === undefined) continue
    await prisma.answer.upsert({
      where: { auditId_criterionId: { auditId, criterionId } },
      create: { auditId, criterionId, value: entry.value ?? null, comment: entry.comment ?? null },
      update: { value: entry.value ?? null, comment: entry.comment ?? null },
    })
  }
}

async function syncSummaryFields(auditId: string, answers: AnswersByCriterionId) {
  const summaryCategory = await prisma.category.findFirst({
    where: { name: "סיכום" },
    include: { criteria: { where: { isActive: true }, orderBy: { order: "asc" } } },
  })
  if (!summaryCategory) return
  const byLabel: Record<string, string | null> = {}
  for (const c of summaryCategory.criteria) {
    byLabel[c.label] = answers[c.id]?.value ?? null
  }
  await prisma.audit.update({
    where: { id: auditId },
    data: {
      summaryEvaluation: byLabel[SUMMARY_LABELS.summaryEvaluation] ?? null,
      recommendations: byLabel[SUMMARY_LABELS.recommendations] ?? null,
      finalScore: byLabel[SUMMARY_LABELS.finalScore] ?? null,
    },
  })
}

export async function createAuditRecord(data: SaveAuditParams, actor: AuditActor): Promise<SaveAuditResult> {
  try {
    let allInspectorIds = data.selectedInspectorIds
    let creatorConnect: { connect: { id: string } } | undefined

    const inspector = await findActorInspector(actor)
    if (inspector) {
      creatorConnect = { connect: { id: inspector.id } }
      if (!allInspectorIds.includes(inspector.id)) {
        allInspectorIds = [inspector.id, ...allInspectorIds]
      }
    }

    const audit = await prisma.audit.create({
      data: {
        ...generalDetailsData(data.generalDetails),
        ...(creatorConnect && { creator: creatorConnect }),
        summaryEvaluation: null,
        recommendations: null,
        finalScore: null,
        status: "DRAFT",
        ...(allInspectorIds.length > 0 && {
          inspectors: { connect: allInspectorIds.map((id) => ({ id })) },
        }),
      },
    })

    await upsertAnswers(audit.id, data.answers)
    await syncSummaryFields(audit.id, data.answers)

    await writeAppLog({
      eventType: LOG_EVENTS.auditCreateSuccess,
      status: "SUCCESS",
      source: "audit.actions",
      action: "Create audit",
      message: "Audit saved successfully.",
      actor,
      entityType: "audit",
      entityId: audit.id,
    })
    return { success: true, auditId: audit.id }
  } catch (error) {
    console.error("Error saving audit:", error)
    await writeAppLog({
      level: "ERROR",
      eventType: LOG_EVENTS.auditCreateFailure,
      status: "FAIL",
      source: "audit.actions",
      action: "Create audit",
      message: error instanceof Error ? error.message : "Unknown create audit error",
      actor,
    })
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}

export async function updateAuditRecord(
  auditId: string,
  data: SaveAuditParams,
  actor: AuditActor,
): Promise<SaveAuditResult> {
  try {
    let allInspectorIds = data.selectedInspectorIds
    const inspector = await findActorInspector(actor)
    if (inspector && !allInspectorIds.includes(inspector.id)) {
      allInspectorIds = [inspector.id, ...allInspectorIds]
    }

    await prisma.audit.update({
      where: { id: auditId },
      data: {
        ...generalDetailsData(data.generalDetails),
        inspectors: { set: allInspectorIds.map((id) => ({ id })) },
      },
    })

    await upsertAnswers(auditId, data.answers)
    await syncSummaryFields(auditId, data.answers)

    await writeAppLog({
      eventType: LOG_EVENTS.auditUpdateSuccess,
      status: "SUCCESS",
      source: "audit.actions",
      action: "Update audit",
      message: "Audit updated successfully.",
      actor,
      entityType: "audit",
      entityId: auditId,
    })
    return { success: true, auditId }
  } catch (error) {
    console.error("Error updating audit:", error)
    await writeAppLog({
      level: "ERROR",
      eventType: LOG_EVENTS.auditUpdateFailure,
      status: "FAIL",
      source: "audit.actions",
      action: "Update audit",
      message: error instanceof Error ? error.message : "Unknown update audit error",
      actor,
      entityType: "audit",
      entityId: auditId,
    })
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" }
  }
}
