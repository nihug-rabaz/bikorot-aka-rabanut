"use server"

import { revalidatePath } from "next/cache"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { actorFromSession } from "@/lib/logging/logger"
import { createAuditRecord, updateAuditRecord, type SaveAuditParams } from "@/lib/audits/persist"

export async function saveAudit(data: SaveAuditParams) {
  const session = await getServerSession(authOptions)
  const result = await createAuditRecord(data, actorFromSession(session))
  if (result.success) {
    revalidatePath("/")
    revalidatePath("/audits")
  }
  return result
}

export async function updateAudit(auditId: string, data: SaveAuditParams) {
  const session = await getServerSession(authOptions)
  const result = await updateAuditRecord(auditId, data, actorFromSession(session))
  if (result.success) {
    revalidatePath("/")
    revalidatePath("/audits")
    revalidatePath(`/audit/${auditId}`)
  }
  return result
}
