export const dynamic = "force-dynamic"

import Link from "next/link"
import { getServerSession } from "next-auth"
import { FilePlus2 } from "lucide-react"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { auditListInclude, getCurrentInspector, myAuditsWhere, serializeAudit } from "@/lib/audits/scope"
import { MyAuditsView } from "@/components/audits/my-audits-view"
import { PageHeader } from "@/components/page-header"

export default async function MyAuditsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>
}) {
  const params = await searchParams
  const session = await getServerSession(authOptions)
  const inspector = await getCurrentInspector(session)

  const audits = await prisma.audit.findMany({
    where: myAuditsWhere(inspector?.id),
    include: auditListInclude,
    orderBy: { updatedAt: "desc" },
  })

  const tab = params?.tab === "sent" ? "sent" : params?.tab === "all" ? "all" : "drafts"

  return (
    <div className="min-h-dvh bg-muted/30">
      <PageHeader
        title="הביקורות שלי"
        description="ביקורות שיצרת או שהשתתפת בהן"
        action={
          <Link
            href="/audit/new"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <FilePlus2 className="size-4" />
            ביקורת חדשה
          </Link>
        }
      />
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <MyAuditsView audits={audits.map((a) => serializeAudit(a, inspector?.id))} initialTab={tab} />
      </div>
    </div>
  )
}
