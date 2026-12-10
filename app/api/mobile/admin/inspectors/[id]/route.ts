import { NextResponse } from "next/server"
import { forbidden, withMobileUser } from "@/lib/mobile/auth"
import { deleteInspector, updateInspectorRole } from "@/lib/admin/inspectors"

export const dynamic = "force-dynamic"

type Ctx = { params: Promise<{ id: string }> }

/** Admin: change role. Body: { role: "ADMIN" | "INSPECTOR" }. */
export const PATCH = withMobileUser<Ctx>(async (req, user, { params }) => {
  if (!user.isAdmin) return forbidden()
  const { id } = await params
  const body = (await req.json().catch(() => null)) as { role?: unknown } | null
  const result = await updateInspectorRole(id, typeof body?.role === "string" ? body.role : "", user.actor)
  return NextResponse.json(result, { status: result.ok ? 200 : 400 })
})

export const DELETE = withMobileUser<Ctx>(async (_req, user, { params }) => {
  if (!user.isAdmin) return forbidden()
  const { id } = await params
  const result = await deleteInspector(id, user.actor)
  return NextResponse.json(result, { status: result.ok ? 200 : 400 })
})
