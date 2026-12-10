export const dynamic = "force-dynamic"

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getCurrentInspector } from "@/lib/audits/scope"
import { PageHeader } from "@/components/page-header"
import { SettingsView } from "@/components/settings/settings-view"

export default async function SettingsPage() {
  const session = await getServerSession(authOptions)
  const inspector = await getCurrentInspector(session)
  const [createdCount, participatedCount] = inspector
    ? await Promise.all([
        prisma.audit.count({ where: { creatorId: inspector.id } }),
        prisma.audit.count({ where: { inspectors: { some: { id: inspector.id } } } }),
      ])
    : [0, 0]

  return (
    <div className="min-h-dvh bg-muted/30">
      <PageHeader title="הגדרות" description="פרופיל, מראה והתראות" />
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <SettingsView
          profile={{
            name: inspector?.name ?? session?.user?.name ?? "",
            email: session?.user?.email ?? "",
            image: session?.user?.image ?? null,
            personalNumber: inspector?.personalNumber === "0000000" ? "" : inspector?.personalNumber ?? "",
            role: inspector?.role ?? "INSPECTOR",
            createdCount,
            participatedCount,
            hasInspector: !!inspector,
          }}
        />
      </div>
    </div>
  )
}
