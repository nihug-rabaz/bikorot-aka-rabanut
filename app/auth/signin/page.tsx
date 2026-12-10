"use client"

import { Suspense, useEffect, useState } from "react"
import Image from "next/image"
import { signIn, useSession } from "next-auth/react"
import { useRouter, useSearchParams } from "next/navigation"
import { AlertCircle, Loader2, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"

const ERROR_MESSAGES: Record<string, string> = {
  AccessDenied: "אין לך הרשאה לגשת למערכת. פנה למנהל כדי שיוסיף את כתובת המייל שלך.",
  OAuthCallback: "ההתחברות לא הושלמה. נסה להתחבר שוב.",
  OAuthSignin: "לא ניתן היה להתחיל את ההתחברות מול Google. נסה שוב.",
  Callback: "ההתחברות לא הושלמה. נסה להתחבר שוב.",
  SessionRequired: "יש להתחבר כדי להמשיך.",
}
const DEFAULT_ERROR = "אירעה שגיאה בתהליך ההתחברות. נסה שוב."

/** Accept only same-origin relative paths, to avoid bouncing users to another host. */
function safeCallbackUrl(raw: string | null): string {
  if (!raw) return "/"
  try {
    const url = new URL(raw, window.location.origin)
    if (url.origin !== window.location.origin) return "/"
    if (url.pathname.startsWith("/auth")) return "/"
    return `${url.pathname}${url.search}${url.hash}` || "/"
  } catch {
    return "/"
  }
}

function GoogleIcon() {
  return (
    <svg className="size-5" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  )
}

function FullScreenLoader({ label }: { label: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-muted/40">
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        {label}
      </div>
    </div>
  )
}

function SignInContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { status } = useSession()
  const [isRedirecting, setIsRedirecting] = useState(false)

  const error = searchParams.get("error")
  const callbackUrl = typeof window === "undefined" ? "/" : safeCallbackUrl(searchParams.get("callbackUrl"))

  // Already signed in (e.g. a stale error page, or returning user) -> go straight into the app.
  useEffect(() => {
    if (status !== "authenticated") return
    // API routes (e.g. the mobile app's sign-in bridge) need a full page load, not a client-side transition.
    if (callbackUrl.startsWith("/api/")) window.location.replace(callbackUrl)
    else router.replace(callbackUrl)
  }, [status, callbackUrl, router])

  if (status === "loading" || status === "authenticated") {
    return <FullScreenLoader label={status === "authenticated" ? "מעביר למערכת..." : "טוען..."} />
  }

  const errorMessage = error ? ERROR_MESSAGES[error] ?? DEFAULT_ERROR : null

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-muted/40 px-4 py-10">
      {/* soft background accents */}
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -right-32 size-[28rem] rounded-full bg-primary/5 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="overflow-hidden rounded-3xl border bg-card shadow-xl shadow-primary/5">
          <div className="h-1.5 bg-gradient-to-l from-primary via-primary/70 to-primary/40" />

          <div className="space-y-8 px-6 py-10 sm:px-10">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="rounded-full bg-background p-1.5 shadow-md ring-1 ring-border">
                <Image src="/rabanut-logo.png" alt="סמל הרבנות הצבאית" width={88} height={88} priority className="size-20 sm:size-22" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-3xl font-black tracking-tight text-foreground">ביקורת אכ"א</h1>
                <p className="text-sm font-medium text-muted-foreground">מערכת דיגיטלית לניהול ביקורות רבנות</p>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/20 bg-destructive/10 p-3.5 text-right text-sm font-semibold leading-snug text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-4">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={isRedirecting}
                onClick={() => {
                  setIsRedirecting(true)
                  signIn("google", { callbackUrl })
                }}
                className="h-12 w-full gap-3 rounded-xl border-2 bg-background text-base font-bold shadow-sm transition-all hover:border-primary/40 hover:bg-background hover:shadow-md"
              >
                {isRedirecting ? <Loader2 className="size-5 animate-spin" /> : <GoogleIcon />}
                {isRedirecting ? "מעביר ל-Google..." : "התחברות עם Google"}
              </Button>

              <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3.5" />
                <span>הכניסה מורשית למבקרים רשומים בלבד</span>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">החיבור נשמר למשך 30 יום במכשיר זה</p>
      </div>
    </div>
  )
}

export default function SignInPage() {
  return (
    <Suspense fallback={<FullScreenLoader label="טוען..." />}>
      <SignInContent />
    </Suspense>
  )
}
