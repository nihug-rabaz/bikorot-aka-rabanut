import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { LOG_EVENTS } from "@/lib/logging/events"
import { actorFromSession, writeAppLog } from "@/lib/logging/logger"
import { buildLogsExport, parseLogsExportParams } from "@/lib/logging/export"

export async function GET(req: Request) {
  const session = await getServerSession(authOptions)
  const actor = actorFromSession(session)
  const role = (session?.user as { role?: string } | undefined)?.role

  if (!session || role !== "ADMIN") {
    await writeAppLog({
      level: "WARN",
      eventType: LOG_EVENTS.authAccessDenied,
      status: "BLOCKED",
      source: "api.logs.export",
      action: "Unauthorized logs export attempt",
      message: "Logs export blocked due to missing admin permissions.",
      actor,
    })
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
  }

  try {
    const file = await buildLogsExport(parseLogsExportParams(new URL(req.url)))
    return new NextResponse(file.body, {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename="${file.filename}"`,
      },
    })
  } catch (error) {
    await writeAppLog({
      level: "ERROR",
      eventType: LOG_EVENTS.serverException,
      status: "FAIL",
      source: "api.logs.export",
      action: "Logs export failed",
      message: error instanceof Error ? error.message : "Unknown logs export error",
      actor,
    })
    return NextResponse.json({ error: "Failed to export logs" }, { status: 500 })
  }
}
