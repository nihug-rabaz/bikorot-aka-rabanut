import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

function LoadingLabel() {
  return <span className="sr-only" role="status">טוען…</span>
}

function HeaderSkeleton({ wide = false, withAction = true }: { wide?: boolean; withAction?: boolean }) {
  return (
    <div className="sticky top-14 z-10 border-b bg-background/80 backdrop-blur-md md:top-0">
      <div className={cn("mx-auto flex items-center justify-between gap-4 px-4 py-4 sm:px-6", wide ? "max-w-7xl" : "max-w-5xl")}>
        <div className="space-y-2">
          <Skeleton className="h-6 w-40 sm:h-7" />
          <Skeleton className="h-3 w-56" />
        </div>
        {withAction && <Skeleton className="h-9 w-28 rounded-lg" />}
      </div>
    </div>
  )
}

function RowSkeleton() {
  return (
    <div className="flex items-center gap-4 rounded-xl border bg-card p-4">
      <div className="flex-1 space-y-2">
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-3 w-2/3" />
      </div>
      <Skeleton className="h-8 w-16 rounded-lg" />
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="min-h-dvh bg-muted/30" aria-busy>
      <LoadingLabel />
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <Skeleton className="h-36 w-full rounded-2xl" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <Skeleton className="h-6 w-40" />
            {Array.from({ length: 4 }).map((_, i) => (
              <RowSkeleton key={i} />
            ))}
          </div>
          <div className="space-y-3">
            <Skeleton className="h-6 w-32" />
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-2xl" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function ListPageSkeleton({ wide = false, tabs = false }: { wide?: boolean; tabs?: boolean }) {
  return (
    <div className="min-h-dvh bg-muted/30" aria-busy>
      <LoadingLabel />
      <HeaderSkeleton wide={wide} />
      <div className={cn("mx-auto space-y-4 px-4 py-6 sm:px-6", wide ? "max-w-7xl" : "max-w-5xl")}>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
          {tabs && <Skeleton className="h-11 w-full rounded-xl sm:w-80" />}
          <Skeleton className={cn("h-11 rounded-xl", tabs ? "w-full sm:w-72" : "w-full")} />
        </div>
        {Array.from({ length: 6 }).map((_, i) => (
          <RowSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}

export function SettingsSkeleton() {
  return (
    <div className="min-h-dvh bg-muted/30" aria-busy>
      <LoadingLabel />
      <HeaderSkeleton withAction={false} />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
        {[56, 32, 40].map((h, i) => (
          <div key={i} className="space-y-4 rounded-2xl border bg-card p-6">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="w-full rounded-xl" style={{ height: `${h * 4}px` }} />
          </div>
        ))}
      </div>
    </div>
  )
}

export function AuditFormSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col bg-background" aria-busy>
      <LoadingLabel />
      <div className="border-b px-4 py-4">
        <Skeleton className="h-7 w-48" />
      </div>
      <div className="flex gap-2 overflow-hidden border-b px-4 py-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-24 shrink-0 rounded-full" />
        ))}
      </div>
      <div className="flex-1 space-y-4 px-4 py-6">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="space-y-3 rounded-xl border bg-card p-4">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-4 border-t px-4 py-3">
        <Skeleton className="h-10 flex-1 rounded-md" />
        <Skeleton className="h-5 w-10" />
        <Skeleton className="h-10 flex-1 rounded-md" />
      </div>
    </div>
  )
}

export function AdminPageSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-8" aria-busy>
      <LoadingLabel />
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-40 w-full rounded-xl" />
      {Array.from({ length: 4 }).map((_, i) => (
        <RowSkeleton key={i} />
      ))}
    </div>
  )
}
