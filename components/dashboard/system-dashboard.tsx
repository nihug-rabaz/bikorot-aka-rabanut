import Link from "next/link"
import { AlarmClock, ArrowLeft, CheckCircle2, ClipboardList, FolderOpen, Send, Users, type LucideIcon } from "lucide-react"
import type { SystemDashboard } from "@/lib/audits/system-dashboard"
import { AuditRowCard, formatRelative, StatusBadge } from "@/components/audits/audit-row-card"
import { cn } from "@/lib/utils"

const TONES = {
  primary: "bg-primary/10 text-primary",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  red: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  sky: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
} as const

function scoreTone(score: string) {
  if (score.includes("לא")) return "bg-red-500"
  if (score.includes("גבולי")) return "bg-amber-500"
  if (score.includes("תקין")) return "bg-emerald-500"
  return "bg-primary"
}

/** The admin "מערכת" tab of the home page: all audits of all inspectors. */
export function SystemDashboardView({ data }: { data: SystemDashboard }) {
  const { stats } = data
  const cards: { label: string; value: number; hint: string; icon: LucideIcon; tone: keyof typeof TONES; href: string }[] = [
    { label: "סה״כ ביקורות", value: stats.total, hint: `${stats.sent} נשלחו`, icon: ClipboardList, tone: "primary", href: "/audits" },
    { label: "פתוחות במערכת", value: stats.open, hint: "טיוטות של כל המבקרים", icon: FolderOpen, tone: "violet", href: "/audits" },
    { label: "נשלחו החודש", value: stats.sentThisMonth, hint: `${stats.createdThisMonth} נפתחו החודש`, icon: Send, tone: "emerald", href: "/audits" },
    { label: "תקועות מעל 3 ימים", value: stats.staleOpen, hint: "טיוטות שלא עודכנו", icon: AlarmClock, tone: "red", href: "/audits" },
  ]
  const maxTrend = Math.max(1, ...data.trend.map((t) => t.total))
  const scoreTotal = data.scores.reduce((s, r) => s + r.count, 0)

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="group rounded-2xl border bg-card p-4 transition-all hover:-translate-y-px hover:shadow-md active:translate-y-0 active:scale-[0.98] sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground sm:text-sm">{s.label}</span>
              <span className={cn("flex size-9 items-center justify-center rounded-xl", TONES[s.tone])}>
                <s.icon className="size-5" />
              </span>
            </div>
            <div className="mt-3 text-3xl font-black tabular-nums tracking-tight">{s.value}</div>
            <div className="mt-0.5 text-xs text-muted-foreground">{s.hint}</div>
          </Link>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Monthly trend */}
        <section className="rounded-2xl border bg-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2 className="text-base font-bold">ביקורות לפי חודש</h2>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary" /> נשלחו
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-primary/25" /> טיוטות
              </span>
            </div>
          </div>
          <div className="flex h-44 items-end gap-3" role="list" aria-label="ביקורות לפי חודש">
            {data.trend.map((t) => (
              <div key={t.month} role="listitem" className="flex flex-1 flex-col items-center gap-1.5" title={`${t.label}: ${t.total} ביקורות, ${t.sent} נשלחו`}>
                <span className="text-xs font-bold tabular-nums">{t.total}</span>
                <div className="flex w-full max-w-12 flex-col justify-end overflow-hidden rounded-t-lg bg-muted" style={{ height: "120px" }}>
                  <div className="bg-primary/25" style={{ height: `${((t.total - t.sent) / maxTrend) * 100}%` }} />
                  <div className="bg-primary" style={{ height: `${(t.sent / maxTrend) * 100}%` }} />
                </div>
                <span className="text-xs text-muted-foreground">{t.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Final scores */}
        <section className="space-y-4 rounded-2xl border bg-card p-5">
          <h2 className="text-base font-bold">ציון סופי בביקורות שנשלחו</h2>
          {data.scores.length === 0 ? (
            <p className="text-sm text-muted-foreground">אין עדיין ציונים</p>
          ) : (
            <ul className="space-y-3">
              {data.scores.map((s) => (
                <li key={s.score} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">{s.score}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {s.count} · {Math.round((s.count / scoreTotal) * 100)}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", scoreTone(s.score))} style={{ width: `${(s.count / scoreTotal) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-8 lg:grid-cols-5">
        <section className="space-y-4 lg:col-span-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">ביקורות פתוחות במערכת</h2>
              <p className="text-xs text-muted-foreground">טיוטות שעדיין לא נשלחו, של כל המבקרים</p>
            </div>
            <Link href="/audits" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              לכל הביקורות
              <ArrowLeft className="size-4" />
            </Link>
          </div>
          {data.openAudits.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
              <div className={cn("flex size-12 items-center justify-center rounded-2xl", TONES.emerald)}>
                <CheckCircle2 className="size-6" />
              </div>
              <p className="font-bold">אין ביקורות פתוחות במערכת</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.openAudits.map((a) => (
                <AuditRowCard key={a.id} audit={a} />
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-8 lg:col-span-2">
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold">מבקרים פעילים</h2>
              <p className="text-xs text-muted-foreground">
                {stats.activeInspectors} מבקרים פתחו ביקורות ב-30 הימים האחרונים
              </p>
            </div>
            {data.topInspectors.length === 0 ? (
              <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">אין פעילות ב-30 הימים האחרונים</p>
            ) : (
              <ul className="divide-y rounded-2xl border bg-card">
                {data.topInspectors.map((i, idx) => (
                  <li key={i.id} className="flex items-center gap-3 px-4 py-3">
                    <span className={cn("flex size-8 items-center justify-center rounded-lg text-sm font-bold", TONES.sky)}>{idx + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{i.name}</span>
                    <span className="flex items-center gap-1 text-sm tabular-nums text-muted-foreground">
                      <Users className="size-3.5" />
                      {i.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold">פעילות אחרונה במערכת</h2>
            {data.recent.length === 0 ? (
              <p className="rounded-2xl border bg-card p-4 text-sm text-muted-foreground">עדיין אין פעילות</p>
            ) : (
              <ul className="divide-y rounded-2xl border bg-card">
                {data.recent.map((a) => (
                  <li key={a.id}>
                    <Link href={`/audit/${a.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 active:bg-muted">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{a.unitName || "ללא שם יחידה"}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {a.creatorName ? `${a.creatorName} · ` : ""}עודכן {formatRelative(a.updatedAt)}
                        </p>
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
    </div>
  )
}
