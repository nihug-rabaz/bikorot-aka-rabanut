import { prisma } from "@/lib/prisma"
import { cleanupOldLogs } from "@/lib/logging/logger"

/** App log export (CSV for Excel, or JSONL), shared by /api/logs/export and /api/mobile/admin/logs. */

function toCsvValue(value: unknown) {
  const raw = value == null ? "" : String(value)
  return `"${raw.replace(/"/g, "\"\"")}"`
}

export function parseLogsExportParams(url: URL) {
  const format = (url.searchParams.get("format") ?? "csv").toLowerCase() === "jsonl" ? "jsonl" : "csv"
  const days = Math.min(Math.max(Number.parseInt(url.searchParams.get("days") ?? "30", 10) || 30, 1), 30)
  return { format, days } as const
}

export async function buildLogsExport({ format, days }: { format: "csv" | "jsonl"; days: number }) {
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  await cleanupOldLogs(30)
  const logs = await prisma.appLog.findMany({
    where: { createdAt: { gte: cutoff } },
    orderBy: { createdAt: "desc" },
  })

  if (format === "jsonl") {
    return {
      body: logs.map((log) => JSON.stringify(log)).join("\n"),
      contentType: "application/x-ndjson; charset=utf-8",
      filename: `app-logs-last-${days}-days.jsonl`,
      count: logs.length,
    }
  }

  const headers = [
    "createdAt",
    "level",
    "eventType",
    "status",
    "source",
    "action",
    "actorUserId",
    "actorEmail",
    "actorName",
    "entityType",
    "entityId",
    "message",
    "metadata",
  ]
  const rows = logs.map((log) => [
    log.createdAt.toISOString(),
    log.level,
    log.eventType,
    log.status,
    log.source,
    log.action,
    log.actorUserId ?? "",
    log.actorEmail ?? "",
    log.actorName ?? "",
    log.entityType ?? "",
    log.entityId ?? "",
    log.message ?? "",
    log.metadata ? JSON.stringify(log.metadata) : "",
  ])
  return {
    body: `\uFEFF${[headers, ...rows].map((row) => row.map(toCsvValue).join(",")).join("\n")}`,
    contentType: "text/csv; charset=utf-8",
    filename: `app-logs-last-${days}-days.csv`,
    count: logs.length,
  }
}
