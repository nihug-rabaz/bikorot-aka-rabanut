"use client"

import { useEffect, useState, useTransition, type ReactNode } from "react"
import { useTheme } from "next-themes"
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import { Bell, BellRing, CloudUpload, Loader2, Mail, Monitor, Moon, Palette, Sun, UserRound } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { useNotificationPrefs } from "@/lib/preferences"
import { updateMyProfile } from "@/app/settings/actions"
import { getInspectorRoleLabel } from "@/app/admin/inspectors/inspector-roles"

type Profile = {
  name: string
  email: string
  image: string | null
  personalNumber: string
  role: string
  createdCount: number
  participatedCount: number
  hasInspector: boolean
}

function SettingsCard({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Palette
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="flex items-start gap-3 border-b px-5 py-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="size-5" />
        </span>
        <div>
          <h2 className="font-bold">{title}</h2>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
}

function ProfileSection({ profile }: { profile: Profile }) {
  const { update } = useSession()
  const [name, setName] = useState(profile.name)
  const [personalNumber, setPersonalNumber] = useState(profile.personalNumber)
  const [saved, setSaved] = useState({ name: profile.name, personalNumber: profile.personalNumber })
  const [fieldError, setFieldError] = useState<{ field?: string; message?: string }>({})
  const [isPending, startTransition] = useTransition()

  const dirty = name !== saved.name || personalNumber !== saved.personalNumber

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFieldError({})
    startTransition(async () => {
      const result = await updateMyProfile({ name, personalNumber })
      if (!result.ok) {
        setFieldError({ field: result.field, message: result.error })
        if (!result.field) toast.error(result.error ?? "השמירה נכשלה")
        return
      }
      setSaved({ name: result.name ?? name, personalNumber })
      setName(result.name ?? name)
      await update({ name: result.name ?? name })
      toast.success("הפרופיל עודכן")
    })
  }

  return (
    <SettingsCard icon={UserRound} title="פרופיל" description="הפרטים שמופיעים בביקורות ובמסמכים המיוצאים">
      <div className="mb-6 flex items-center gap-4">
        <Avatar className="size-16 ring-2 ring-background shadow-md">
          {profile.image && <AvatarImage src={profile.image} alt="" referrerPolicy="no-referrer" />}
          <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">{initials(saved.name) || "?"}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 space-y-1">
          <p className="truncate text-lg font-bold">{saved.name || "ללא שם"}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full bg-muted px-2 py-0.5 font-semibold text-foreground">{getInspectorRoleLabel(profile.role)}</span>
            <span>{profile.createdCount} ביקורות שיצרת</span>
            <span aria-hidden>·</span>
            <span>{profile.participatedCount} ביקורות שהשתתפת בהן</span>
          </div>
        </div>
      </div>

      {!profile.hasInspector ? (
        <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">לא נמצא פרופיל מבקר עבור החשבון הזה. פנה למנהל המערכת.</p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="profile-name">שם מלא</Label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={fieldError.field === "name"}
                autoComplete="name"
              />
              {fieldError.field === "name" && <p className="text-xs font-medium text-destructive">{fieldError.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-pn">מספר אישי</Label>
              <Input
                id="profile-pn"
                value={personalNumber}
                onChange={(e) => setPersonalNumber(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                maxLength={9}
                dir="ltr"
                className="text-right"
                aria-invalid={fieldError.field === "personalNumber"}
              />
              {fieldError.field === "personalNumber" && (
                <p className="text-xs font-medium text-destructive">{fieldError.message}</p>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-email">אימייל</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input id="profile-email" value={profile.email} disabled dir="ltr" className="pr-9 text-right" />
            </div>
            <p className="text-xs text-muted-foreground">האימייל משמש להתחברות ולכן ניתן לשינוי רק על ידי מנהל.</p>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            {dirty && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setName(saved.name)
                  setPersonalNumber(saved.personalNumber)
                  setFieldError({})
                }}
              >
                ביטול
              </Button>
            )}
            <Button type="submit" disabled={!dirty || isPending} className="min-w-28">
              {isPending ? <Loader2 className="size-4 animate-spin" /> : "שמירת שינויים"}
            </Button>
          </div>
        </form>
      )}
    </SettingsCard>
  )
}

const THEMES = [
  { id: "light", label: "בהיר", icon: Sun },
  { id: "dark", label: "כהה", icon: Moon },
  { id: "system", label: "לפי המכשיר", icon: Monitor },
] as const

function AppearanceSection() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <SettingsCard icon={Palette} title="מראה" description="בחירת ערכת צבעים לממשק">
      <div role="radiogroup" aria-label="ערכת צבעים" className="grid grid-cols-3 gap-3">
        {THEMES.map((t) => {
          const active = mounted && theme === t.id
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(t.id)}
              className={cn(
                "group flex flex-col items-center gap-3 rounded-xl border-2 p-3 transition-all",
                active ? "border-primary bg-primary/5" : "border-transparent bg-muted/60 hover:border-border",
              )}
            >
              <ThemePreview variant={t.id} />
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                <t.icon className="size-4" />
                {t.label}
              </span>
            </button>
          )
        })}
      </div>
    </SettingsCard>
  )
}

function ThemePreview({ variant }: { variant: "light" | "dark" | "system" }) {
  const pane = (dark: boolean) => (
    <div className={cn("flex h-full flex-1 gap-1 p-1.5", dark ? "bg-neutral-900" : "bg-white")}>
      <div className="flex flex-1 flex-col gap-1">
        <div className={cn("h-2 w-3/4 rounded-sm", dark ? "bg-neutral-700" : "bg-neutral-200")} />
        <div className={cn("h-2 w-1/2 rounded-sm", dark ? "bg-neutral-700" : "bg-neutral-200")} />
        <div className="mt-auto h-2.5 w-2/3 rounded-sm bg-primary" />
      </div>
      <div className={cn("w-3 rounded-sm", dark ? "bg-neutral-800" : "bg-neutral-100")} />
    </div>
  )
  return (
    <div className="flex h-16 w-full overflow-hidden rounded-lg border shadow-sm">
      {variant === "system" ? (
        <>
          {pane(false)}
          {pane(true)}
        </>
      ) : (
        pane(variant === "dark")
      )}
    </div>
  )
}

function ToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onCheckedChange,
  disabled,
  id,
}: {
  icon: typeof Bell
  title: string
  description: ReactNode
  checked: boolean
  onCheckedChange: (v: boolean) => void
  disabled?: boolean
  id: string
}) {
  return (
    <div className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
      <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
      <label htmlFor={id} className="flex-1 cursor-pointer space-y-0.5">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{description}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} dir="ltr" />
    </div>
  )
}

function NotificationsSection() {
  const [prefs, update] = useNotificationPrefs()
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default")

  useEffect(() => {
    setPermission(typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported")
  }, [])

  const toggleBrowser = async (enabled: boolean) => {
    if (!enabled) {
      update({ browserNotifications: false })
      return
    }
    if (permission === "unsupported") return
    let result = Notification.permission
    if (result === "default") result = await Notification.requestPermission()
    setPermission(result)
    if (result === "granted") {
      update({ browserNotifications: true })
      toast.success("התראות הדפדפן הופעלו")
    } else {
      update({ browserNotifications: false })
      toast.error("הדפדפן חסם התראות. אפשר לאשר אותן בהגדרות האתר בדפדפן.")
    }
  }

  const browserDescription =
    permission === "unsupported"
      ? "הדפדפן הזה לא תומך בהתראות."
      : permission === "denied"
        ? "ההתראות חסומות בדפדפן. כדי להפעיל, אשר התראות בהגדרות האתר."
        : "הודעה במכשיר כשנתונים שנשמרו ללא רשת הועלו לשרת, גם כשהאפליקציה ברקע."

  return (
    <SettingsCard icon={Bell} title="התראות" description="ההגדרות נשמרות במכשיר הזה בלבד">
      <div className="divide-y">
        <ToggleRow
          id="pref-drafts"
          icon={BellRing}
          title="תזכורת לטיוטות פתוחות"
          description="הצגת תזכורת בדף הבית על טיוטות שלא עודכנו יותר מ-3 ימים."
          checked={prefs.draftReminders}
          onCheckedChange={(v) => update({ draftReminders: v })}
        />
        <ToggleRow
          id="pref-sync"
          icon={CloudUpload}
          title="הודעות סנכרון"
          description="הודעה קופצת כשנתונים שנשמרו במצב לא מקוון הועלו לשרת."
          checked={prefs.syncToasts}
          onCheckedChange={(v) => update({ syncToasts: v })}
        />
        <ToggleRow
          id="pref-browser"
          icon={Bell}
          title="התראות דפדפן"
          description={browserDescription}
          checked={prefs.browserNotifications && permission === "granted"}
          onCheckedChange={toggleBrowser}
          disabled={permission === "unsupported" || permission === "denied"}
        />
      </div>
    </SettingsCard>
  )
}

export function SettingsView({ profile }: { profile: Profile }) {
  return (
    <div className="space-y-6">
      <ProfileSection profile={profile} />
      <AppearanceSection />
      <NotificationsSection />
    </div>
  )
}
