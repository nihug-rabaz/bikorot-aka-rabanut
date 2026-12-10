"use client"

import type React from "react"
import { usePathname } from "next/navigation"
import { useSession } from "next-auth/react"
import { Sidebar } from "@/components/Sidebar"

/**
 * Renders the app chrome (sidebar / mobile header) only for signed-in users.
 * Auth pages and unauthenticated visitors get a clean full-screen layout.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { status } = useSession()

  const isAuthRoute = pathname?.startsWith("/auth")
  const showChrome = !isAuthRoute && status !== "unauthenticated"

  if (!showChrome) {
    return <main className="min-h-dvh">{children}</main>
  }

  return (
    <div className="flex min-h-dvh">
      <main className="min-w-0 flex-1 pt-14 md:pt-0 md:pr-[15rem]">{children}</main>
      <Sidebar />
    </div>
  )
}
