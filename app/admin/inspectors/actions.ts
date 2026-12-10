"use server"

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import * as inspectors from "@/lib/admin/inspectors"
import { LOG_EVENTS } from "@/lib/logging/events"
import { actorFromSession, writeAppLog } from "@/lib/logging/logger"

const DENIED: inspectors.InspectorActionResult = { ok: false, error: "אין לך הרשאה לנהל מבקרים." }

/** Server actions are public endpoints: every one checks for an admin session itself. */
async function adminActor(action: string) {
    const session = await getServerSession(authOptions)
    const actor = actorFromSession(session)
    if ((session?.user as { role?: string } | undefined)?.role === "ADMIN") return actor
    await writeAppLog({
        level: "WARN",
        eventType: LOG_EVENTS.authAccessDenied,
        status: "BLOCKED",
        source: "admin.inspectors",
        action,
        message: "Inspector action blocked for non-admin user.",
        actor,
    })
    return null
}

export async function addInspector(formData: FormData) {
    const actor = await adminActor("addInspector")
    return actor ? inspectors.addInspector(formData, actor) : DENIED
}

export async function deleteInspector(id: string) {
    const actor = await adminActor("deleteInspector")
    return actor ? inspectors.deleteInspector(id, actor) : DENIED
}

export async function updateInspectorRole(id: string, role: string) {
    const actor = await adminActor("updateInspectorRole")
    return actor ? inspectors.updateInspectorRole(id, role, actor) : DENIED
}
