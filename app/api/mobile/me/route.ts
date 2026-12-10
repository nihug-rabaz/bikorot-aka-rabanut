import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { withMobileUser } from "@/lib/mobile/auth"
import { LOG_EVENTS } from "@/lib/logging/events"
import { writeAppLog } from "@/lib/logging/logger"
import { serializeMe } from "../serializers"

export const dynamic = "force-dynamic"

export const GET = withMobileUser(async (_req, user) => NextResponse.json(await serializeMe(user.inspector)))

/** Same validation as the website's settings page (app/settings/actions.ts). */
export const PATCH = withMobileUser(async (request, user) => {
  const body = (await request.json().catch(() => ({}))) as { name?: string; personalNumber?: string }
  const name = (body.name ?? "").trim().replace(/\s+/g, " ")
  const personalNumber = (body.personalNumber ?? "").trim()

  if (name.length < 2 || name.length > 60) {
    return NextResponse.json({ error: "יש להזין שם מלא (2–60 תווים).", field: "name" }, { status: 400 })
  }
  if (!/^\d{5,9}$/.test(personalNumber)) {
    return NextResponse.json({ error: "מספר אישי צריך להכיל 5–9 ספרות.", field: "personalNumber" }, { status: 400 })
  }
  if (personalNumber !== user.inspector.personalNumber) {
    const duplicate = await prisma.inspector.findFirst({
      where: { personalNumber, NOT: { id: user.inspector.id } },
      select: { id: true },
    })
    if (duplicate) {
      return NextResponse.json({ error: "המספר האישי כבר משויך למבקר אחר.", field: "personalNumber" }, { status: 400 })
    }
  }

  const updated = await prisma.inspector.update({ where: { id: user.inspector.id }, data: { name, personalNumber } })
  if (user.inspector.email) await prisma.user.updateMany({ where: { email: user.inspector.email }, data: { name } })
  await writeAppLog({
    eventType: LOG_EVENTS.profileUpdateSuccess,
    status: "SUCCESS",
    source: "mobile.profile",
    action: "Profile updated",
    entityType: "Inspector",
    entityId: user.inspector.id,
    actor: user.actor,
  })
  revalidatePath("/", "layout")
  return NextResponse.json(await serializeMe(updated))
})
