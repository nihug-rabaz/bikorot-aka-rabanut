"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { signOut, useSession } from "next-auth/react"
import {
  ClipboardList,
  FileDown,
  FilePlus2,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  SlidersHorizontal,
  Sun,
  Users,
  type LucideIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useIsMobile } from "@/hooks/use-mobile"
import { NEW_AUDIT_PATH, useNavigationGuard } from "@/app/lib/navigation/use-navigation-guard"
import { navLog } from "@/app/lib/navigation/log"

export const SIDEBAR_WIDTH = "15rem"

type NavItem = { href: string; label: string; icon: LucideIcon; match: (p: string) => boolean }

const mainItems: NavItem[] = [
  { href: "/", label: "דף הבית", icon: LayoutDashboard, match: (p) => p === "/" },
  { href: NEW_AUDIT_PATH, label: "ביקורת חדשה", icon: FilePlus2, match: (p) => p === NEW_AUDIT_PATH },
  { href: "/my-audits", label: "הביקורות שלי", icon: ClipboardList, match: (p) => p.startsWith("/my-audits") },
  { href: "/audits", label: "היסטוריית ביקורות", icon: History, match: (p) => p.startsWith("/audits") },
]

const adminItems: NavItem[] = [
  { href: "/admin/inspectors", label: "ניהול מבקרים", icon: Users, match: (p) => p.startsWith("/admin/inspectors") },
  { href: "/admin/form-editor", label: "עריכת טופס", icon: SlidersHorizontal, match: (p) => p.startsWith("/admin/form-editor") },
]

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <Image src="/rabanut-logo.png" alt="" width={36} height={36} className="size-9 rounded-full shadow-sm" />
      <div className="leading-tight">
        <p className="text-base font-black tracking-tight">ביקורת אכ"א</p>
        <p className="text-[11px] font-medium text-muted-foreground">הרבנות הצבאית</p>
      </div>
    </div>
  )
}

function NavButton({
  item,
  active,
  disabled,
  onClick,
  tone = "default",
}: {
  item: Pick<NavItem, "label" | "icon">
  active?: boolean
  disabled?: boolean
  onClick: () => void
  tone?: "default" | "admin"
}) {
  const Icon = item.icon
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-right text-sm font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
        active
          ? tone === "admin"
            ? "bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300"
            : "bg-primary/10 text-primary"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {active && <span aria-hidden className="absolute inset-y-2 right-0 w-1 rounded-l-full bg-current" />}
      <Icon className="size-5 shrink-0" aria-hidden />
      <span className="truncate">{item.label}</span>
    </button>
  )
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const { data: session } = useSession()
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === "ADMIN"
  const { isSaving, requestAction, requestNavigation } = useNavigationGuard()

  const go = (href: string) => {
    const trigger = href === NEW_AUDIT_PATH ? "new-audit" : "sidebar"
    navLog("Sidebar", "navigation item clicked", { href, trigger })
    requestNavigation(href, { trigger })
    onNavigate?.()
  }

  return (
    <nav className="flex flex-1 flex-col gap-6 overflow-y-auto" aria-label="ניווט ראשי">
      <div className="space-y-1">
        {mainItems.map((item) => (
          <NavButton key={item.href} item={item} active={item.match(pathname)} disabled={isSaving} onClick={() => go(item.href)} />
        ))}
      </div>

      {isAdmin && (
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">ניהול</p>
          {adminItems.map((item) => (
            <NavButton
              key={item.href}
              item={item}
              tone="admin"
              active={item.match(pathname)}
              disabled={isSaving}
              onClick={() => go(item.href)}
            />
          ))}
          <NavButton
            item={{ label: "הורדת לוגים", icon: FileDown }}
            tone="admin"
            disabled={isSaving}
            onClick={() => {
              navLog("Sidebar", "export logs clicked")
              requestAction(
                () => {
                  window.location.href = "/api/logs/export?days=30&format=csv"
                },
                { trigger: "sidebar", label: "הורדת לוגים" },
              )
              onNavigate?.()
            }}
          />
        </div>
      )}
    </nav>
  )
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const isDark = mounted && resolvedTheme === "dark"
  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      aria-label={isDark ? "מעבר למצב בהיר" : "מעבר למצב כהה"}
      title={isDark ? "מצב בהיר" : "מצב כהה"}
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  )
}

function UserFooter({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const { data: session } = useSession()
  const { isSaving, requestAction, requestNavigation } = useNavigationGuard()
  if (!session) return null

  const name = session.user?.name ?? ""
  const role = (session.user as { role?: string } | undefined)?.role
  const settingsActive = pathname.startsWith("/settings")

  return (
    <div className="space-y-2 border-t pt-3">
      <NavButton
        item={{ label: "הגדרות", icon: Settings }}
        active={settingsActive}
        disabled={isSaving}
        onClick={() => {
          requestNavigation("/settings", { trigger: "sidebar" })
          onNavigate?.()
        }}
      />
      <div className="flex items-center gap-2 rounded-xl bg-muted/60 p-2">
        <Avatar className="size-9">
          {session.user?.image && <AvatarImage src={session.user.image} alt="" referrerPolicy="no-referrer" />}
          <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
            {name
              .split(" ")
              .filter(Boolean)
              .slice(0, 2)
              .map((p) => p[0])
              .join("") || "?"}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="truncate text-[11px] text-muted-foreground">{role === "ADMIN" ? "מנהל" : "מבקר"}</p>
        </div>
        <ThemeToggle />
        <button
          type="button"
          disabled={isSaving}
          onClick={() => {
            navLog("Sidebar", "sign out clicked")
            requestAction(
              async () => {
                await signOut({ callbackUrl: "/auth/signin" })
              },
              { trigger: "signout", label: "התנתקות" },
            )
          }}
          className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
          aria-label="התנתקות"
          title="התנתקות"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  )
}

export function Sidebar() {
  const pathname = usePathname() ?? "/"
  const isMobile = useIsMobile()
  const [sheetOpen, setSheetOpen] = useState(false)

  if (isMobile) {
    return (
      <>
        <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b bg-background/80 px-3 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex size-10 items-center justify-center rounded-lg transition-colors hover:bg-muted"
            aria-label="פתיחת תפריט"
          >
            <Menu className="size-5" />
          </button>
          <div className="flex items-center gap-2">
            <Image src="/rabanut-logo.png" alt="" width={28} height={28} className="size-7 rounded-full" />
            <span className="text-sm font-black">ביקורת אכ"א</span>
          </div>
          <ThemeToggle />
        </header>
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="right" className="flex w-[min(18rem,85vw)] flex-col gap-6 p-4 pt-6">
            <SheetHeader className="p-0 text-right">
              <SheetTitle className="sr-only">תפריט</SheetTitle>
              <Brand />
            </SheetHeader>
            <NavLinks pathname={pathname} onNavigate={() => setSheetOpen(false)} />
            <UserFooter pathname={pathname} onNavigate={() => setSheetOpen(false)} />
          </SheetContent>
        </Sheet>
      </>
    )
  }

  return (
    <aside
      className="fixed right-0 top-0 z-30 flex h-full flex-col gap-6 border-l bg-card p-3 pt-5"
      style={{ width: SIDEBAR_WIDTH }}
      aria-label="סרגל ניווט"
    >
      <Brand />
      <NavLinks pathname={pathname} />
      <UserFooter pathname={pathname} />
    </aside>
  )
}

export const sidebarWidth = SIDEBAR_WIDTH
