"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import { Loader2, MoreVertical } from "lucide-react"
import { updateInspectorRole } from "./actions"
import { getInspectorRoleLabel, INSPECTOR_ROLES } from "./inspector-roles"

interface InspectorRoleMenuProps {
  inspectorId: string
  currentRole: string
}

export function InspectorRoleMenu({ inspectorId, currentRole }: InspectorRoleMenuProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const handleSelect = (role: string) => {
    if (role === currentRole || isPending) return
    startTransition(async () => {
      try {
        const result = await updateInspectorRole(inspectorId, role)
        if (!result.ok) {
          toast.error(result.error ?? "עדכון ההרשאה נכשל")
          return
        }
        router.refresh()
        toast.success(`ההרשאה עודכנה ל${getInspectorRoleLabel(role)}`)
      } catch {
        toast.error("עדכון ההרשאה נכשל")
      }
    })
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-9" disabled={isPending} aria-busy={isPending || undefined}>
          {isPending ? <Loader2 className="size-5 animate-spin" /> : <MoreVertical className="size-5" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>הרשאה</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={currentRole} onValueChange={handleSelect}>
          {INSPECTOR_ROLES.map((role) => (
            <DropdownMenuRadioItem key={role} value={role}>
              {getInspectorRoleLabel(role)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
