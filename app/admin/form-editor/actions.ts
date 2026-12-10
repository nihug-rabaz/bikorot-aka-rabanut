"use server"

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import * as formStructure from "@/lib/admin/form-structure"
import { LOG_EVENTS } from "@/lib/logging/events"
import { actorFromSession, writeAppLog } from "@/lib/logging/logger"

const DENIED: formStructure.FormEditorActionResult = { ok: false, error: "אין לך הרשאה לערוך את הטופס." }

/** Server actions are public endpoints: every one checks for an admin session itself. */
async function adminActor(action: string) {
  const session = await getServerSession(authOptions)
  const actor = actorFromSession(session)
  if ((session?.user as { role?: string } | undefined)?.role === "ADMIN") return actor
  await writeAppLog({
    level: "WARN",
    eventType: LOG_EVENTS.authAccessDenied,
    status: "BLOCKED",
    source: "admin.form-editor",
    action,
    message: "Form editor action blocked for non-admin user.",
    actor,
  })
  return null
}

export async function addCategory(formData: FormData) {
  const actor = await adminActor("addCategory")
  return actor ? formStructure.addCategory(formData, actor) : DENIED
}

export async function renameCategory(formData: FormData) {
  const actor = await adminActor("renameCategory")
  return actor ? formStructure.renameCategory(formData, actor) : DENIED
}

export async function moveCategoryWithinList(formData: FormData) {
  const actor = await adminActor("moveCategoryWithinList")
  return actor ? formStructure.moveCategoryWithinList(formData, actor) : DENIED
}

export async function deleteCategory(formData: FormData) {
  const actor = await adminActor("deleteCategory")
  return actor ? formStructure.deleteCategory(formData, actor) : DENIED
}

export async function addCriterion(formData: FormData) {
  const actor = await adminActor("addCriterion")
  return actor ? formStructure.addCriterion(formData, actor) : DENIED
}

export async function renameCriterion(formData: FormData) {
  const actor = await adminActor("renameCriterion")
  return actor ? formStructure.renameCriterion(formData, actor) : DENIED
}

export async function moveCriterionWithinCategory(formData: FormData) {
  const actor = await adminActor("moveCriterionWithinCategory")
  return actor ? formStructure.moveCriterionWithinCategory(formData, actor) : DENIED
}

export async function moveCriterionToCategory(formData: FormData) {
  const actor = await adminActor("moveCriterionToCategory")
  return actor ? formStructure.moveCriterionToCategory(formData, actor) : DENIED
}

export async function softDeleteCriterion(formData: FormData) {
  const actor = await adminActor("softDeleteCriterion")
  return actor ? formStructure.softDeleteCriterion(formData, actor) : DENIED
}

export async function restoreCriterion(formData: FormData) {
  const actor = await adminActor("restoreCriterion")
  return actor ? formStructure.restoreCriterion(formData, actor) : DENIED
}

export async function permanentlyDeleteCriterion(formData: FormData) {
  const actor = await adminActor("permanentlyDeleteCriterion")
  return actor ? formStructure.permanentlyDeleteCriterion(formData, actor) : DENIED
}
