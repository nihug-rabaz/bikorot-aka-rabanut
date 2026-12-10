"use server"

import { revalidatePath } from "next/cache"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { LOG_EVENTS } from "@/lib/logging/events"
import { actorFromSession, writeAppLog } from "@/lib/logging/logger"

export type ProfileActionResult = {
  ok: boolean
  error?: string
  field?: "name" | "personalNumber"
  name?: string
}

export async function updateMyProfile(input: { name: string; personalNumber: string }): Promise<ProfileActionResult> {
  const session = await getServerSession(authOptions)
  const actor = actorFromSession(session)
  const email = session?.user?.email?.toLowerCase()
  if (!email) return { ok: false, error: "יש להתחבר מחדש." }

  const name = (input.name ?? "").trim().replace(/\s+/g, " ")
  const personalNumber = (input.personalNumber ?? "").trim()

  if (name.length < 2 || name.length > 60) {
    return { ok: false, field: "name", error: "יש להזין שם מלא (2–60 תווים)." }
  }
  if (!/^\d{5,9}$/.test(personalNumber)) {
    return { ok: false, field: "personalNumber", error: "מספר אישי צריך להכיל 5–9 ספרות." }
  }

  try {
    const inspector = await prisma.inspector.findFirst({ where: { email } })
    if (!inspector) return { ok: false, error: "לא נמצא פרופיל מבקר עבור החשבון הזה." }

    const duplicate = personalNumber !== inspector.personalNumber && await prisma.inspector.findFirst({
      where: { personalNumber, NOT: { id: inspector.id } },
      select: { id: true },
    })
    if (duplicate) {
      return { ok: false, field: "personalNumber", error: "המספר האישי כבר משויך למבקר אחר." }
    }

    await prisma.inspector.update({ where: { id: inspector.id }, data: { name, personalNumber } })
    await prisma.user.updateMany({ where: { email }, data: { name } })

    await writeAppLog({
      eventType: LOG_EVENTS.profileUpdateSuccess,
      status: "SUCCESS",
      source: "settings.profile",
      action: "Profile updated",
      entityType: "Inspector",
      entityId: inspector.id,
      actor,
    })

    revalidatePath("/", "layout")
    return { ok: true, name }
  } catch (error) {
    await writeAppLog({
      level: "ERROR",
      eventType: LOG_EVENTS.profileUpdateFailure,
      status: "FAIL",
      source: "settings.profile",
      action: "Profile update failed",
      message: error instanceof Error ? error.message : "Unknown error",
      actor,
    })
    return { ok: false, error: "שמירת הפרופיל נכשלה. נסה שוב." }
  }
}
