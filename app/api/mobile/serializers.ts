import { prisma } from "@/lib/prisma"

/** Shapes shared by the mobile API responses. Keep in sync with apps/mobile/src/api/types.ts. */

export async function serializeMe(inspector: {
  id: string
  name: string
  email: string | null
  personalNumber: string
  role: string
}) {
  const [created, participated] = await Promise.all([
    prisma.audit.count({ where: { creatorId: inspector.id } }),
    prisma.audit.count({ where: { inspectors: { some: { id: inspector.id } } } }),
  ])
  return {
    id: inspector.id,
    name: inspector.name,
    email: inspector.email,
    personalNumber: inspector.personalNumber === "0000000" ? "" : inspector.personalNumber,
    role: inspector.role,
    isAdmin: inspector.role === "ADMIN",
    stats: { created, participated },
  }
}
