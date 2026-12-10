import { NextResponse } from "next/server"
import { exportAuditToDocx } from "@/app/lib/utils/export-audit"
import { canAccessAudit, notFound, withMobileUser } from "@/lib/mobile/auth"
import { LOG_EVENTS } from "@/lib/logging/events"
import { writeAppLog } from "@/lib/logging/logger"

export const dynamic = "force-dynamic"

/** Word export for the app (bearer-token version of /api/export/[id]). */
export const GET = withMobileUser<{ params: Promise<{ id: string }> }>(async (_req, user, { params }) => {
  const { id } = await params
  if (!(await canAccessAudit(user, id))) return notFound()
  try {
    const buffer = await exportAuditToDocx(id)
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="audit-${id}.docx"`,
      },
    })
  } catch (error) {
    await writeAppLog({
      level: "ERROR",
      eventType: LOG_EVENTS.auditExportDocxFailure,
      status: "FAIL",
      source: "mobile.export.docx",
      action: "Export audit to docx",
      message: error instanceof Error ? error.message : "Unknown export error",
      actor: user.actor,
      entityType: "audit",
      entityId: id,
    })
    return NextResponse.json({ error: "export_failed" }, { status: 500 })
  }
})
