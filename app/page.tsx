export const dynamic = "force-dynamic"

import Link from "next/link"
import { getServerSession } from "next-auth"
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  FilePenLine,
  FilePlus2,
  FolderOpen,
  History,
  Settings,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { formatHebrewDate } from "@/lib/hebrew-date"
import {
  auditListInclude,
  getCurrentInspector,
  isAdminSession,
  isOpenAudit,
  myAuditsWhere,
  serializeAudit,
} from "@/lib/audits/scope"
import { AuditRowCard, formatRelative, StatusBadge } from "@/components/audits/audit-row-card"
import { DraftReminder } from "@/components/dashboard/draft-reminder"
import { SystemDashboardView } from "@/components/dashboard/system-dashboard"
import { getSystemDashboard } from "@/lib/audits/system-dashboard"
import { cn } from "@/lib/utils"

function greeting(hour: number) {
  if (hour >= 5 && hour < 12) return "בוקר טוב"
  if (hour >= 12 && hour < 17) return "צהריים טובים"
  if (hour >= 17 && hour < 21) return "ערב טוב"
  return "לילה טוב"
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const session = await getServerSession(authOptions)
  const isAdmin = isAdminSession(session)
  const inspector = await getCurrentInspector(session)
  // Admins switch between their own audits ("שלי", default) and the whole system ("מערכת").
  const view = isAdmin && (await searchParams).view === "system" ? "system" : "mine"
  const system = view === "system" ? await getSystemDashboard(inspector?.id) : null

  const mine = await prisma.audit.findMany({
    where: myAuditsWhere(inspector?.id),
    include: auditListInclude,
    orderBy: { updatedAt: "desc" },
  })
  const myAudits = mine.map((a) => serializeAudit(a, inspector?.id))

  const systemOpenCount = isAdmin ? await prisma.audit.count({ where: { status: "DRAFT", isLocked: false } }) : 0

  const myOpen = myAudits.filter(isOpenAudit)
  const mySent = myAudits.filter((a) => !isOpenAudit(a))
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const sentThisMonth = mySent.filter((a) => new Date(a.date) >= monthStart).length

  const staleDrafts = myOpen.filter((a) => Date.now() - new Date(a.updatedAt).getTime() > 3 * 24 * 60 * 60 * 1000).length

  const now = new Date()
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jerusalem" }).format(now))
  const firstName = (inspector?.name ?? session?.user?.name ?? "").split(" ")[0]
  const openList = myOpen.slice(0, 6)

  const stats: { label: string; value: number; hint: string; icon: LucideIcon; tone: string; href: string }[] = [
    { label: "טיוטות פתוחות", value: myOpen.length, hint: "ממתינות להשלמה", icon: FilePenLine, tone: "amber", href: "/my-audits?tab=drafts" },
    { label: "נשלחו החודש", value: sentThisMonth, hint: new Intl.DateTimeFormat("he-IL", { month: "long" }).format(now), icon: CheckCircle2, tone: "emerald", href: "/my-audits?tab=sent" },
    { label: "סה״כ הביקורות שלי", value: myAudits.length, hint: `${mySent.length} נשלחו`, icon: ClipboardList, tone: "primary", href: "/my-audits" },
  ]
  if (isAdmin) {
    stats.push({ label: "פתוחות במערכת", value: systemOpenCount, hint: "לתמונת המערכת", icon: FolderOpen, tone: "violet", href: "/?view=system" })
  }

  const quickActions: { href: string; label: string; description: string; icon: LucideIcon; primary?: boolean; admin?: boolean }[] = [
    { href: "/audit/new", label: "ביקורת חדשה", description: "התחלת טופס ביקורת", icon: FilePlus2, primary: true },
    { href: "/my-audits", label: "הביקורות שלי", description: "טיוטות ונשלחו", icon: ClipboardList },
    { href: "/audits", label: "היסטוריית ביקורות", description: "חיפוש, נעילה וייצוא", icon: History },
    { href: "/settings", label: "הגדרות", description: "פרופיל, מראה והתראות", icon: Settings },
    { href: "/admin/inspectors", label: "ניהול מבקרים", description: "הרשאות ומשתמשים", icon: Users, admin: true },
    { href: "/admin/form-editor", label: "עריכת טופס", description: "קטגוריות וקריטריונים", icon: SlidersHorizontal, admin: true },
  ]

  return (
    <div className="min-h-dvh bg-muted/30">
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6 sm:py-10">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-primary to-primary/80 p-6 text-primary-foreground shadow-lg shadow-primary/20 sm:p-8">
          <div aria-hidden className="absolute -left-16 -top-16 size-56 rounded-full bg-white/10 blur-2xl" />
          <div aria-hidden className="absolute -bottom-20 left-1/3 size-48 rounded-full bg-white/5 blur-2xl" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <p className="text-sm font-medium text-primary-foreground/80">{formatHebrewDate(now)}</p>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                {greeting(hour)}
                {firstName ? `, ${firstName}` : ""}
              </h1>
              <p className="text-sm text-primary-foreground/80">
                {myOpen.length > 0
                  ? `יש לך ${myOpen.length === 1 ? "ביקורת פתוחה אחת" : `${myOpen.length} ביקורות פתוחות`} שממתינות להשלמה`
                  : "אין לך ביקורות פתוחות כרגע — אפשר להתחיל ביקורת חדשה"}
              </p>
            </div>
            <Link
              href="/audit/new"
              className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl bg-white px-5 text-sm font-bold text-primary shadow-sm transition-all hover:shadow-md active:scale-[0.97] sm:self-auto"
            >
              <FilePlus2 className="size-4" />
              ביקורת חדשה
            </Link>
          </div>
        </section>

        <DraftReminder count={staleDrafts} />

        {isAdmin ? (
          <nav aria-label="תצוגת לוח הבקרה" className="inline-flex rounded-xl bg-muted p-1">
            {(
              [
                { id: "mine", label: "הביקורות שלי", href: "/" },
                { id: "system", label: "תמונת מערכת", href: "/?view=system" },
              ] as const
            ).map((t) => (
              <Link
                key={t.id}
                href={t.href}
                aria-current={view === t.id ? "page" : undefined}
                className={cn(
                  "rounded-lg px-4 py-2 text-sm font-bold transition-all active:scale-[0.97]",
                  view === t.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        ) : null}

        {system ? (
          <SystemDashboardView data={system} />
        ) : (
        <>
        {/* Stats */}
        <section className={cn("grid grid-cols-2 gap-3 sm:gap-4", isAdmin ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
          {stats.map((s) => (
            <Link
              key={s.label}
              href={s.href}
              className="group rounded-2xl border bg-card p-4 transition-all hover:-translate-y-px hover:shadow-md active:translate-y-0 active:scale-[0.98] sm:p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-muted-foreground sm:text-sm">{s.label}</span>
                <span
                  className={cn(
                    "flex size-9 items-center justify-center rounded-xl",
                    s.tone === "amber" && "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
                    s.tone === "emerald" && "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
                    s.tone === "primary" && "bg-primary/10 text-primary",
                    s.tone === "violet" && "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
                  )}
                >
                  <s.icon className="size-5" />
                </span>
              </div>
              <div className="mt-3 text-3xl font-black tabular-nums tracking-tight">{s.value}</div>
              <div className="mt-0.5 text-xs text-muted-foreground">{s.hint}</div>
            </Link>
          ))}
        </section>

        <div className="grid gap-8 lg:grid-cols-5">
          {/* Open audits */}
          <section className="space-y-4 lg:col-span-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">ביקורות פתוחות</h2>
                <p className="text-xs text-muted-foreground">טיוטות שלך שעדיין לא נשלחו</p>
              </div>
              <Link
                href="/my-audits?tab=drafts"
                className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                לכל הטיוטות
                <ArrowLeft className="size-4" />
              </Link>
            </div>

            {openList.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="size-6" />
                </div>
                <div>
                  <p className="font-bold">הכל סגור</p>
                  <p className="text-sm text-muted-foreground">אין ביקורות פתוחות כרגע</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {openList.map((a) => (
                  <AuditRowCard key={a.id} audit={a} />
                ))}
              </div>
            )}
          </section>

          {/* Quick actions + recent */}
          <aside className="space-y-8 lg:col-span-2">
            <section className="space-y-4">
              <h2 className="text-lg font-bold">פעולות מהירות</h2>
              <div className="grid grid-cols-2 gap-3">
                {quickActions
                  .filter((q) => !q.admin || isAdmin)
                  .map((q) => (
                    <Link
                      key={q.href}
                      href={q.href}
                      className={cn(
                        "group flex flex-col gap-3 rounded-2xl border p-4 transition-all hover:-translate-y-px hover:shadow-md active:translate-y-0 active:scale-[0.98]",
                        q.primary ? "border-primary/30 bg-primary/5" : "bg-card",
                        q.admin && "border-orange-200 bg-orange-50/60 dark:border-orange-500/20 dark:bg-orange-500/5",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-10 items-center justify-center rounded-xl",
                          q.primary ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                          q.admin && "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
                        )}
                      >
                        <q.icon className="size-5" />
                      </span>
                      <span>
                        <span className="block text-sm font-bold">{q.label}</span>
                        <span className="block text-xs text-muted-foreground">{q.description}</span>
                      </span>
                    </Link>
                  ))}
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-lg font-bold">פעילות אחרונה</h2>
              {myAudits.length === 0 ? (
                <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">עדיין אין פעילות</p>
              ) : (
                <ul className="divide-y rounded-2xl border bg-card">
                  {myAudits.slice(0, 5).map((a) => (
                    <li key={a.id}>
                      <Link href={`/audit/${a.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 active:bg-muted">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{a.unitName || "ללא שם יחידה"}</p>
                          <p className="text-xs text-muted-foreground">עודכן {formatRelative(a.updatedAt)}</p>
                        </div>
                        <StatusBadge audit={a} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
        </>
        )}
      </div>
    </div>
  )
}
