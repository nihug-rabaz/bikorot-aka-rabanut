import { NextResponse } from "next/server"
import { forbidden, withMobileUser } from "@/lib/mobile/auth"
import { getSystemDashboard } from "@/lib/audits/system-dashboard"

export const dynamic = "force-dynamic"

/** Admin-only system-wide dashboard (same data as the website's "מערכת" tab). */
export const GET = withMobileUser(async (_req, user) => {
  if (!user.isAdmin) return forbidden()
  return NextResponse.json(await getSystemDashboard(user.inspector.id))
})
