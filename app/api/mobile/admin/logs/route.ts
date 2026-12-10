import { NextResponse } from "next/server"
import { forbidden, withMobileUser } from "@/lib/mobile/auth"
import { buildLogsExport, parseLogsExportParams } from "@/lib/logging/export"

export const dynamic = "force-dynamic"

/** Admin: download the app logs (?days=1..30&format=csv|jsonl), like /api/logs/export on the website. */
export const GET = withMobileUser(async (req, user) => {
  if (!user.isAdmin) return forbidden()
  const file = await buildLogsExport(parseLogsExportParams(new URL(req.url)))
  return new NextResponse(file.body, {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="${file.filename}"`,
      "X-Log-Count": String(file.count),
    },
  })
})
