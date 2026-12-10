import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { withMobileUser } from "@/lib/mobile/auth"
import { ARCHIVED_CATEGORY_NAME } from "@/lib/form-editor/constants"

export const dynamic = "force-dynamic"

/** The audit form definition (same query as app/audit/new/page.tsx) plus the inspector list. */
export const GET = withMobileUser(async () => {
  const [categories, inspectors] = await Promise.all([
    prisma.category.findMany({
      where: { name: { not: ARCHIVED_CATEGORY_NAME }, criteria: { some: { isActive: true } } },
      orderBy: { order: "asc" },
      include: {
        criteria: {
          where: { isActive: true },
          orderBy: { order: "asc" },
          select: { id: true, label: true, type: true, order: true },
        },
      },
    }),
    prisma.inspector.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ])
  return NextResponse.json({
    categories: categories.map((c) => ({ id: c.id, name: c.name, order: c.order, criteria: c.criteria })),
    inspectors,
  })
})
