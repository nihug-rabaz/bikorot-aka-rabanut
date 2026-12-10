import Link from "next/link"
import { CalendarDays, ChevronLeft, FileDown, Lock, Users } from "lucide-react"
import { cn } from "@/lib/utils"
import type { AuditRow } from "@/lib/audits/scope"

export function auditIsOpen(a: Pick<AuditRow, "status" | "isLocked">) {
  return a.status === "DRAFT" && !a.isLocked
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("he-IL", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Jerusalem" }).format(new Date(iso))
}

export function formatRelative(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime()
  const minutes = Math.round(diffMs / 60_000)
  const rtf = new Intl.RelativeTimeFormat("he", { numeric: "auto" })
  if (Math.abs(minutes) < 60) return rtf.format(-minutes, "minute")
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return rtf.format(-hours, "hour")
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 30) return rtf.format(-days, "day")
  return formatDate(iso)
}

export function StatusBadge({ audit, className }: { audit: Pick<AuditRow, "status" | "isLocked">; className?: string }) {
  const open = auditIsOpen(audit)
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        open
          ? "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20"
          : "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20",
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", open ? "bg-amber-500" : "bg-emerald-500")} />
      {open ? "טיוטה" : "נשלחה"}
      {audit.isLocked && <Lock className="size-3" aria-label="נעולה" />}
    </span>
  )
}

export function AuditRowCard({ audit, showExport = true }: { audit: AuditRow; showExport?: boolean }) {
  const open = auditIsOpen(audit)
  return (
    <div
      className={cn(
        "group relative flex items-center gap-4 rounded-xl border bg-card p-4 transition-all hover:-translate-y-px hover:border-primary/30 hover:shadow-md active:translate-y-0 active:scale-[0.99]",
      )}
    >
      <div
        aria-hidden
        className={cn("absolute inset-y-3 right-0 w-1 rounded-l-full", open ? "bg-amber-400" : "bg-emerald-500")}
      />
      <Link href={`/audit/${audit.id}`} className="min-w-0 flex-1 space-y-1.5 after:absolute after:inset-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-base font-bold text-foreground">{audit.unitName || "ללא שם יחידה"}</h3>
          <StatusBadge audit={audit} />
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5" />
            {formatDate(audit.date)}
          </span>
          {audit.rabbiName && <span>רב: {audit.rabbiName}</span>}
          {audit.inspectors.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" />
              {audit.inspectors.map((i) => i.name).join(", ")}
            </span>
          )}
        </div>
      </Link>

      {audit.finalScore && (
        <div className="hidden shrink-0 flex-col items-center rounded-lg bg-muted px-3 py-1.5 sm:flex">
          <span className="text-[10px] font-medium text-muted-foreground">ציון</span>
          <span className="text-sm font-black tabular-nums">{audit.finalScore}</span>
        </div>
      )}

      {showExport && !open && (
        <a
          href={`/api/export/${audit.id}`}
          className="relative z-10 hidden size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:flex"
          title="ייצוא ל-Word"
          aria-label="ייצוא ל-Word"
        >
          <FileDown className="size-4" />
        </a>
      )}

      <ChevronLeft className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5" />
    </div>
  )
}
