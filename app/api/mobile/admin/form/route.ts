import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { forbidden, withMobileUser } from "@/lib/mobile/auth"
import * as formStructure from "@/lib/admin/form-structure"
import { ARCHIVED_CATEGORY_NAME } from "@/lib/form-editor/constants"

export const dynamic = "force-dynamic"

/** Admin: the full form structure, including removed criteria (same data as /admin/form-editor). */
export const GET = withMobileUser(async (_req, user) => {
  if (!user.isAdmin) return forbidden()
  const categories = await prisma.category.findMany({
    orderBy: { order: "asc" },
    include: { criteria: { orderBy: { order: "asc" }, include: { _count: { select: { answers: true } } } } },
  })
  return NextResponse.json({
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      order: c.order,
      isArchive: c.name === ARCHIVED_CATEGORY_NAME,
      criteria: c.criteria.map((k) => ({
        id: k.id,
        label: k.label,
        type: k.type,
        order: k.order,
        isActive: k.isActive,
        answers: k._count.answers,
      })),
    })),
  })
})

const ACTIONS = {
  addCategory: formStructure.addCategory,
  renameCategory: formStructure.renameCategory,
  moveCategory: formStructure.moveCategoryWithinList,
  deleteCategory: formStructure.deleteCategory,
  addCriterion: formStructure.addCriterion,
  renameCriterion: formStructure.renameCriterion,
  moveCriterion: formStructure.moveCriterionWithinCategory,
  moveCriterionToCategory: formStructure.moveCriterionToCategory,
  removeCriterion: formStructure.softDeleteCriterion,
  restoreCriterion: formStructure.restoreCriterion,
  deleteCriterion: formStructure.permanentlyDeleteCriterion,
} as const

const FIELDS = ["name", "categoryId", "position", "label", "type", "criterionId", "targetCategoryId", "targetPosition"]

/** Admin: one form-editor operation. Body: { action, ...fields } (same fields as the website forms). */
export const POST = withMobileUser(async (req, user) => {
  if (!user.isAdmin) return forbidden()
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const action = typeof body?.action === "string" ? body.action : ""
  if (!(action in ACTIONS)) return NextResponse.json({ ok: false, error: "פעולה לא מוכרת." }, { status: 400 })
  const fd = new FormData()
  for (const key of FIELDS) {
    const value = body?.[key]
    if (typeof value === "string" || typeof value === "number") fd.set(key, String(value))
  }
  const result = await ACTIONS[action as keyof typeof ACTIONS](fd, user.actor)
  return NextResponse.json(result, { status: result.ok ? 200 : 400 })
})
