"use client"

import { useMemo, useState } from "react"
import { usePathname } from "next/navigation"
import { FileCheck2, FilePenLine, Inbox, Layers, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import type { AuditRow } from "@/lib/audits/scope"
import { AuditRowCard, auditIsOpen } from "@/components/audits/audit-row-card"

type Tab = "drafts" | "sent" | "all"

const TABS: { id: Tab; label: string; icon: typeof FilePenLine }[] = [
  { id: "drafts", label: "טיוטות", icon: FilePenLine },
  { id: "sent", label: "נשלחו", icon: FileCheck2 },
  { id: "all", label: "הכל", icon: Layers },
]

export function MyAuditsView({ audits, initialTab }: { audits: AuditRow[]; initialTab: Tab }) {
  const pathname = usePathname()
  const [tab, setTab] = useState<Tab>(initialTab)
  const [query, setQuery] = useState("")

  const counts = useMemo(
    () => ({
      drafts: audits.filter(auditIsOpen).length,
      sent: audits.filter((a) => !auditIsOpen(a)).length,
      all: audits.length,
    }),
    [audits],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return audits
      .filter((a) => (tab === "drafts" ? auditIsOpen(a) : tab === "sent" ? !auditIsOpen(a) : true))
      .filter(
        (a) =>
          !q ||
          a.unitName.toLowerCase().includes(q) ||
          a.rabbiName.toLowerCase().includes(q) ||
          a.inspectors.some((i) => i.name.toLowerCase().includes(q)),
      )
      .sort((a, b) =>
        tab === "drafts"
          ? new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          : new Date(b.date).getTime() - new Date(a.date).getTime(),
      )
  }, [audits, tab, query])

  const selectTab = (next: Tab) => {
    setTab(next)
    // Update the URL without a server round-trip; the list is filtered on the client already.
    window.history.replaceState(window.history.state, "", `${pathname}?tab=${next}`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="סינון ביקורות" className="inline-flex rounded-xl bg-muted p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => selectTab(t.id)}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all sm:flex-none",
                tab === t.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <t.icon className="size-4" />
              {t.label}
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs tabular-nums",
                  tab === t.id ? "bg-primary/10 text-primary" : "bg-background/60",
                )}
              >
                {counts[t.id]}
              </span>
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="חיפוש לפי יחידה, רב או מבקר"
            className="h-10 rounded-xl bg-card pr-9"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Inbox className="size-6" />
          </div>
          <p className="font-bold">
            {query ? "לא נמצאו ביקורות תואמות" : tab === "drafts" ? "אין טיוטות פתוחות" : tab === "sent" ? "עדיין לא נשלחו ביקורות" : "עדיין אין ביקורות"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((a) => (
            <AuditRowCard key={a.id} audit={a} />
          ))}
        </div>
      )}
    </div>
  )
}
