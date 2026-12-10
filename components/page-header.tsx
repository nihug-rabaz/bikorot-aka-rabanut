import type React from "react"

export function PageHeader({
  title,
  description,
  action,
  wide = false,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  wide?: boolean
}) {
  return (
    <header className="sticky top-14 z-10 border-b bg-background/80 backdrop-blur-md md:top-0">
      <div className={`mx-auto flex ${wide ? "max-w-7xl" : "max-w-5xl"} items-center justify-between gap-4 px-4 py-4 sm:px-6`}>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-black tracking-tight sm:text-2xl">{title}</h1>
          {description && <p className="truncate text-xs text-muted-foreground sm:text-sm">{description}</p>}
        </div>
        {action}
      </div>
    </header>
  )
}
