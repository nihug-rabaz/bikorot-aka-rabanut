"use client"

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { usePathname, useSearchParams } from "next/navigation"

/**
 * Global "a navigation is in flight" signal.
 *
 * Next.js gives no built-in event for "router.push started", so anything that
 * navigates (the sidebar, internal <a>/<Link> clicks, programmatic pushes)
 * calls startRouteProgress(). The bar completes as soon as the URL changes.
 */

let pendingHref: string | null = null
const listeners = new Set<() => void>()
let safetyTimer: ReturnType<typeof setTimeout> | null = null

function emit() {
  for (const l of listeners) l()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function stripQuery(href: string) {
  return href.split(/[?#]/)[0] || "/"
}

export function startRouteProgress(href: string) {
  if (typeof window === "undefined") return
  const target = new URL(href, window.location.href)
  const current = window.location
  if (target.pathname === current.pathname && target.search === current.search) return

  pendingHref = target.pathname + target.search
  if (safetyTimer) clearTimeout(safetyTimer)
  // Never leave the bar hanging if a navigation is aborted or fails silently.
  safetyTimer = setTimeout(finishRouteProgress, 20000)
  emit()
}

export function finishRouteProgress() {
  if (safetyTimer) clearTimeout(safetyTimer)
  safetyTimer = null
  if (pendingHref === null) return
  pendingHref = null
  emit()
}

/** The path (without query) currently being navigated to, or null. */
export function usePendingPath() {
  const href = useSyncExternalStore(
    subscribe,
    () => pendingHref,
    () => null,
  )
  return href ? stripQuery(href) : null
}

function shouldTrackAnchor(event: MouseEvent, anchor: HTMLAnchorElement) {
  if (event.defaultPrevented || event.button !== 0) return false
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  if (anchor.target && anchor.target !== "_self") return false
  if (anchor.hasAttribute("download")) return false
  const href = anchor.getAttribute("href")
  if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return false
  const url = new URL(anchor.href, window.location.href)
  if (url.origin !== window.location.origin) return false
  if (url.pathname.startsWith("/api/")) return false
  return true
}

function RouteChangeListener() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams?.toString()

  useEffect(() => {
    finishRouteProgress()
  }, [pathname, search])

  return null
}

type Phase = "idle" | "loading" | "finishing"

function ProgressBar() {
  const pending = usePendingPath()
  const [phase, setPhase] = useState<Phase>("idle")
  const wasPending = useRef(false)

  useEffect(() => {
    if (pending) {
      wasPending.current = true
      setPhase("loading")
      return
    }
    if (!wasPending.current) return
    wasPending.current = false
    setPhase("finishing")
    const t = setTimeout(() => setPhase("idle"), 350)
    return () => clearTimeout(t)
  }, [pending])

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]"
      style={{ opacity: phase === "idle" ? 0 : 1, transition: "opacity 200ms ease" }}
    >
      <div
        className="h-full origin-right bg-primary shadow-[0_0_8px_var(--color-primary)]"
        style={{
          transform: `scaleX(${phase === "idle" ? 0 : phase === "loading" ? 0.85 : 1})`,
          transition:
            phase === "loading"
              ? "transform 8s cubic-bezier(0.1, 0.7, 0.2, 1)"
              : phase === "finishing"
                ? "transform 200ms ease-out"
                : "none",
        }}
      />
    </div>
  )
}

export function RouteProgress() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.("a")
      if (!anchor || !shouldTrackAnchor(event, anchor)) return
      startRouteProgress(anchor.href)
    }
    // Bubble phase so handlers that call preventDefault() (e.g. the unsaved-changes guard) win.
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [])

  return (
    <>
      <ProgressBar />
      <Suspense fallback={null}>
        <RouteChangeListener />
      </Suspense>
    </>
  )
}
