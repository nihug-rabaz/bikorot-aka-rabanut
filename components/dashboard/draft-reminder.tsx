"use client"

import { useState } from "react"
import Link from "next/link"
import { BellRing, X } from "lucide-react"
import { useNotificationPrefs } from "@/lib/preferences"

export function DraftReminder({ count }: { count: number }) {
  const [prefs] = useNotificationPrefs()
  const [dismissed, setDismissed] = useState(false)

  if (!prefs.draftReminders || dismissed || count === 0) return null

  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200"
    >
      <BellRing className="size-5 shrink-0" />
      <p className="flex-1 text-sm font-medium">
        {count === 1 ? "יש טיוטה אחת" : `יש ${count} טיוטות`} שלא עודכנו יותר מ-3 ימים.{" "}
        <Link href="/my-audits?tab=drafts" className="font-bold underline underline-offset-2">
          להשלמה
        </Link>
      </p>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
        aria-label="סגירת התזכורת"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}
