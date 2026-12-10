import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Alert, Pressable, StyleSheet, TextInput, View } from 'react-native'
import { endpoints } from '@/api/endpoints'
import type { AuditRow, InspectorOption } from '@/api/types'
import { useUser } from '@/auth/auth-context'
import { Sheet, showActionSheet, type SheetAction } from '@/components/sheet'
import { AppText, Button, Icon } from '@/components/ui'
import { notify, toast } from '@/lib/alert'
import { DOCX_MIME, downloadToCache, safeFileName, saveFileToDevice, shareFile } from '@/lib/files'
import { isOpen } from '@/lib/format'
import { isLocalId, pendingFor, removeOutboxItem } from '@/offline/outbox'
import { canReachServer } from '@/offline/state'
import { useAppTheme } from '@/theme/theme-context'

export type AuditAction = 'share' | 'resume' | 'export' | 'lock' | 'delete'

/** What the actions need to know about an audit (a list row or the open audit). */
export type ActionableAudit = {
  id: string
  unitName: string
  status: string
  isLocked: boolean
  canDelete: boolean
  inspectorIds: string[]
}

export const fromRow = (a: AuditRow, isAdmin: boolean): ActionableAudit => ({
  id: a.id,
  unitName: a.unitName,
  status: a.status,
  isLocked: a.isLocked,
  canDelete: isAdmin || !!a.isCreator || isLocalId(a.id),
  inspectorIds: a.inspectors.map((i) => i.id),
})

/** Downloads the Word file, then saves it on the device or opens the share sheet. */
export async function exportWord(audit: { id: string; unitName: string }, mode: 'save' | 'share') {
  const file = await downloadToCache(
    `/audits/${encodeURIComponent(audit.id)}/export`,
    `${safeFileName(audit.unitName, 'ביקורת')}-${audit.id.slice(-6)}.docx`,
  )
  if (mode === 'share') return shareFile(file, DOCX_MIME, 'שיתוף קובץ הביקורת')
  if (await saveFileToDevice(file, DOCX_MIME)) toast('הקובץ נשמר במכשיר')
}

/**
 * The audit actions of the website's list (share with inspectors, resume, Word export, lock/unlock,
 * delete) for native screens. Render `sheets` once in the screen.
 */
export function useAuditActions({
  onChanged,
  onDeleted,
  beforeServerAction,
  openAfterResume = true,
}: {
  /** The audit changed on the server; `patch` is what changed (refresh lists, update the open audit). */
  onChanged?: (id: string, patch: Partial<ActionableAudit>) => void
  onDeleted?: (id: string) => void
  /** e.g. save unsaved edits first; return false to cancel. */
  beforeServerAction?: (action: AuditAction) => Promise<boolean>
  /** Navigate to the audit after "continue" (false inside the audit screen itself). */
  openAfterResume?: boolean
} = {}) {
  const [busy, setBusy] = useState<{ id: string; action: AuditAction } | null>(null)
  const [shareFor, setShareFor] = useState<ActionableAudit | null>(null)

  const run = async (audit: ActionableAudit, action: AuditAction, fn: () => Promise<void>) => {
    if (busy) return
    if (isLocalId(audit.id) && action !== 'delete' && action !== 'resume') {
      notify('הביקורת עדיין לא נשלחה', 'שיתוף, ייצוא ונעילה יהיו זמינים אחרי שהביקורת תישלח לשרת.')
      return
    }
    if (!isLocalId(audit.id) && !canReachServer()) {
      notify('אין חיבור לשרת', 'הפעולה דורשת חיבור. אפשר להמשיך למלא ולשמור — השמירה תישלח כשיהיה חיבור.')
      return
    }
    setBusy({ id: audit.id, action })
    try {
      if (beforeServerAction && !(await beforeServerAction(action))) return
      await fn()
    } catch (e) {
      notify('הפעולה נכשלה', e instanceof Error ? e.message : 'נסה שוב.')
    } finally {
      setBusy(null)
    }
  }

  const resume = (audit: ActionableAudit) => {
    if (isOpen(audit) || isLocalId(audit.id)) {
      if (openAfterResume) router.push({ pathname: '/audit/[id]', params: { id: audit.id } })
      return
    }
    void run(audit, 'resume', async () => {
      await endpoints.resume(audit.id)
      onChanged?.(audit.id, { status: 'DRAFT', isLocked: false })
      toast('הביקורת חזרה לטיוטה')
      if (openAfterResume) router.push({ pathname: '/audit/[id]', params: { id: audit.id } })
    })
  }

  const exportDoc = (audit: ActionableAudit) =>
    showActionSheet({
      title: 'ייצוא ל-Word',
      subtitle: audit.unitName || undefined,
      actions: [
        {
          label: 'הורדה למכשיר',
          description: 'שמירת קובץ ה-Word בתיקייה שתבחר במכשיר',
          icon: 'download-outline',
          tone: 'primary',
          onPress: () => void run(audit, 'export', () => exportWord(audit, 'save')),
        },
        {
          label: 'ייצוא ושיתוף',
          description: 'שליחה בוואטסאפ, במייל, לדרייב ועוד',
          icon: 'share-social-outline',
          tone: 'success',
          onPress: () => void run(audit, 'export', () => exportWord(audit, 'share')),
        },
      ],
    })

  const toggleLock = (audit: ActionableAudit) =>
    void run(audit, 'lock', async () => {
      await endpoints.setLocked(audit.id, !audit.isLocked)
      onChanged?.(audit.id, { isLocked: !audit.isLocked })
      toast(audit.isLocked ? 'הביקורת נפתחה לעריכה' : 'הביקורת ננעלה')
    })

  const remove = (audit: ActionableAudit) => {
    const local = isLocalId(audit.id)
    Alert.alert(
      local ? 'למחוק את הטיוטה?' : 'למחוק את הביקורת?',
      local ? 'הביקורת קיימת רק במכשיר הזה ותימחק לצמיתות.' : `"${audit.unitName || 'ביקורת'}" תימחק לצמיתות, כולל כל התשובות.`,
      [
        { text: 'ביטול', style: 'cancel' },
        {
          text: 'מחיקה',
          style: 'destructive',
          onPress: () =>
            void run(audit, 'delete', async () => {
              if (local) {
                const item = pendingFor(audit.id)
                if (item) await removeOutboxItem(item.id)
              } else {
                await endpoints.deleteAudit(audit.id)
              }
              onDeleted?.(audit.id)
              toast('הביקורת נמחקה')
            }),
        },
      ],
    )
  }

  const share = (audit: ActionableAudit) => {
    if (isLocalId(audit.id)) return void run(audit, 'share', async () => {})
    setShareFor(audit)
  }

  const handlers: Record<AuditAction, (a: ActionableAudit) => void> = {
    share,
    resume,
    export: exportDoc,
    lock: toggleLock,
    delete: remove,
  }

  /** The full menu (long press on a row, "⋯" in the audit screen). */
  const openMenu = (audit: ActionableAudit, { includeOpen = true } = {}) => {
    const open = isOpen(audit)
    const actions: SheetAction[] = []
    if (isLocalId(audit.id)) {
      if (includeOpen) actions.push({ label: 'המשך ביקורת', icon: 'play', tone: 'success', onPress: () => resume(audit) })
      actions.push({ label: 'מחיקת הטיוטה מהמכשיר', icon: 'trash-outline', tone: 'danger', onPress: () => remove(audit) })
      showActionSheet({
        title: audit.unitName || 'ביקורת',
        subtitle: 'עדיין לא נשלחה לשרת — שיתוף, ייצוא ונעילה יהיו זמינים אחרי השליחה',
        actions,
      })
      return
    }
    if (includeOpen || !open) {
      actions.push({
        label: open ? 'המשך ביקורת' : 'המשך ביקורת (חזרה לטיוטה)',
        description: open ? 'פתיחת הטיוטה להמשך מילוי' : 'החזרת הביקורת לטיוטה ופתיחתה לעריכה',
        icon: 'play',
        tone: 'success',
        onPress: () => resume(audit),
      })
    }
    actions.push(
      { label: 'שיתוף עם מבקרים', description: 'הוספה או הסרה של מבקרים — הביקורת תופיע אצלם', icon: 'people-outline', tone: 'primary', onPress: () => share(audit) },
      { label: 'ייצוא ל-Word', description: 'הורדה למכשיר או שיתוף', icon: 'document-text-outline', onPress: () => exportDoc(audit) },
      audit.isLocked
        ? { label: 'פתיחה לעריכה', description: 'הסרת הנעילה מהביקורת', icon: 'lock-open-outline', tone: 'warning', onPress: () => toggleLock(audit) }
        : { label: 'סגירה לעריכה (נעילה)', description: 'אף אחד לא יוכל לשנות עד לפתיחה', icon: 'lock-closed-outline', tone: 'warning', onPress: () => toggleLock(audit) },
    )
    if (audit.canDelete) actions.push({ label: 'מחיקת הביקורת', icon: 'trash-outline', tone: 'danger', onPress: () => remove(audit) })
    showActionSheet({ title: audit.unitName || 'ביקורת', subtitle: open ? 'טיוטה' : audit.isLocked ? 'נעולה לעריכה' : 'נשלחה', actions })
  }

  const sheets = (
    <InspectorShareSheet
      audit={shareFor}
      onClose={() => setShareFor(null)}
      onSaved={(ids) => {
        if (shareFor) onChanged?.(shareFor.id, { inspectorIds: ids })
      }}
    />
  )

  return { busy, handlers, openMenu, sheets, isBusy: (id: string, action?: AuditAction) => busy?.id === id && (!action || busy.action === action) }
}

/** Pick which inspectors take part in an audit; the audit then shows up in their lists too. */
function InspectorShareSheet({
  audit,
  onClose,
  onSaved,
}: {
  audit: ActionableAudit | null
  onClose: () => void
  onSaved: (ids: string[]) => void
}) {
  return audit ? <InspectorShareSheetBody key={audit.id} audit={audit} onClose={onClose} onSaved={onSaved} /> : null
}

function InspectorShareSheetBody({ audit, onClose, onSaved }: { audit: ActionableAudit; onClose: () => void; onSaved: (ids: string[]) => void }) {
  const { colors } = useAppTheme()
  const me = useUser()
  const [inspectors, setInspectors] = useState<InspectorOption[] | null>(null)
  const [selected, setSelected] = useState<string[]>(audit.inspectorIds)
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    endpoints
      .form()
      .then((f) => alive && setInspectors(f.inspectors))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'טעינת המבקרים נכשלה'))
    return () => {
      alive = false
    }
  }, [])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = (inspectors ?? []).filter((i) => !q || i.name.toLowerCase().includes(q))
    // Current participants first (fixed while ticking, so rows don't jump), then by name.
    const on = (id: string) => Number(audit.inspectorIds.includes(id))
    return list.sort((a, b) => on(b.id) - on(a.id) || a.name.localeCompare(b.name, 'he'))
  }, [inspectors, query, audit.inspectorIds])

  const changed = selected.length !== audit.inspectorIds.length || selected.some((id) => !audit.inspectorIds.includes(id))

  const save = async () => {
    setSaving(true)
    try {
      await endpoints.setInspectors(audit.id, selected)
      onSaved(selected)
      toast('רשימת המבקרים עודכנה')
      onClose()
    } catch (e) {
      notify('העדכון נכשל', e instanceof Error ? e.message : 'נסה שוב.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      visible
      onClose={onClose}
      title="שיתוף עם מבקרים"
      subtitle={`${audit.unitName || 'ביקורת'} · ${selected.length === 1 ? 'מבקר אחד' : `${selected.length} מבקרים`}`}
      footer={<Button title={saving ? 'שומר…' : 'שמירה'} icon="checkmark" size="lg" loading={saving} disabled={!changed} onPress={() => void save()} />}>
      <View style={[styles.search, { backgroundColor: colors.muted }]}>
        <Icon name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="חיפוש מבקר"
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, color: colors.text, fontSize: 16, textAlign: 'right', paddingVertical: 10 }}
        />
      </View>
      {error ? (
        <AppText color={colors.danger} style={{ padding: 12 }}>
          {error}
        </AppText>
      ) : !inspectors ? (
        <AppText muted style={{ padding: 12 }}>
          טוען מבקרים…
        </AppText>
      ) : (
        visible.map((i) => {
          const on = selected.includes(i.id)
          return (
            <Pressable
              key={i.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => setSelected((s) => (on ? s.filter((x) => x !== i.id) : [...s, i.id]))}
              style={({ pressed }) => [styles.person, { backgroundColor: pressed ? colors.muted : 'transparent' }]}>
              <View style={[styles.avatar, { backgroundColor: on ? colors.primary : colors.muted }]}>
                <AppText variant="label" color={on ? colors.onPrimary : colors.textMuted}>
                  {i.name.trim().charAt(0)}
                </AppText>
              </View>
              <AppText variant="label" style={{ flex: 1, fontSize: 16 }}>
                {i.name}
                {i.id === me.id ? ' (אני)' : ''}
              </AppText>
              <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? colors.primary : colors.border} />
            </Pressable>
          )
        })
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 12, marginBottom: 6 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingHorizontal: 6, borderRadius: 12 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
})
