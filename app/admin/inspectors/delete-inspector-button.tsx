"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Loader2, Trash2 } from "lucide-react"
import { deleteInspector } from "./actions"

interface DeleteInspectorButtonProps {
  inspectorId: string
}

export function DeleteInspectorButton({ inspectorId }: DeleteInspectorButtonProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()

  const handleConfirm = (event: React.MouseEvent) => {
    // Keep the dialog open with a spinner until the delete finishes.
    event.preventDefault()
    startTransition(async () => {
      try {
        const result = await deleteInspector(inspectorId)
        if (!result.ok) {
          toast.error(result.error ?? "מחיקת המבקר נכשלה")
          return
        }
        router.refresh()
        toast.success("המבקר נמחק")
        setOpen(false)
      } catch {
        toast.error("מחיקת המבקר נכשלה")
      }
    })
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-destructive hover:bg-destructive/10"
        onClick={() => setOpen(true)}
      >
        <Trash2 className="size-5" />
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>מחיקת מבקר</AlertDialogTitle>
          <AlertDialogDescription>
            מחיקה זו אינה ניתנת לביטול. האם אתה בטוח שברצונך למחוק את המבקר?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>ביטול</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={isPending}
            className="gap-2 bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {isPending && <Loader2 className="size-4 animate-spin" />}
            {isPending ? "מוחק…" : "מחק"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
