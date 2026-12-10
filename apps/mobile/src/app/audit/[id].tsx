import { notify } from '@/lib/alert'
import { router, Stack, useLocalSearchParams, useNavigation, usePreventRemove } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { endpoints, exportAuditDocx } from '@/api/endpoints'
import type { Answers, AuditDetail, FormDefinition, GeneralDetails } from '@/api/types'
import { AppText, Badge, Button, EmptyState, Icon } from '@/components/ui'
import { CriterionField, GeneralDetailsSection } from '@/features/audit-form/fields'
import { isOpen } from '@/lib/format'
import { isLocalId, localAuditDetail, pendingFor, removeOutboxItem, resolveId, useOutbox } from '@/offline/outbox'
import { canReachServer } from '@/offline/state'
import { saveAudit } from '@/offline/sync'
import { useAppTheme } from '@/theme/theme-context'

const GENERAL_TAB = '__general__'

/** Navigate after the "unsaved changes" guard has re-rendered with dirty=false. */
const afterRender = (fn: () => void) => setTimeout(fn, 0)

const emptyDetails = (): GeneralDetails => ({
  date: new Date().toISOString(),
  unitName: '',
  rabbiName: '',
  rabbiRank: '',
  rabbiSeniority: 0,
  rabbiIdNumber: '',
  ncoName: '',
  ncoRank: '',
  ncoSeniority: 0,
  ncoIdNumber: '',
})

export default function AuditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const isNew = id === 'new'
  const { colors } = useAppTheme()
  const insets = useSafeAreaInsets()
  const scrollRef = useRef<ScrollViewInstance>(null)
  const navigation = useNavigation()

  const [form, setForm] = useState<FormDefinition | null>(null)
  const [audit, setAudit] = useState<AuditDetail | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [details, setDetails] = useState<GeneralDetails>(emptyDetails)
  const [answers, setAnswers] = useState<Answers>({})
  const [inspectorIds, setInspectorIds] = useState<string[]>([])
  const [dirty, setDirty] = useState(false)
  const [tab, setTab] = useState(GENERAL_TAB)

  const [saving, setSaving] = useState(false)
  const [busyAction, setBusyAction] = useState<'unlock' | 'lock' | 'export' | 'delete' | 'resume' | null>(null)

  const outbox = useOutbox()
  const queued = !!audit && outbox.some((i) => i.auditId === audit.id)
  const isLocal = !!audit && isLocalId(audit.id)

  const load = useCallback(async () => {
    try {
      // A local audit that has since reached the server: open the server copy.
      if (!isNew && resolveId(id) !== id) {
        afterRender(() => router.replace({ pathname: '/audit/[id]', params: { id: resolveId(id) } }))
        return
      }
      const pending = isNew ? undefined : pendingFor(id)
      const loadAudit = async () => {
        if (isNew) return null
        if (isLocalId(id)) {
          if (!pending) throw new Error('הביקורת לא נמצאה במכשיר.')
          return localAuditDetail(pending)
        }
        const a = await endpoints.audit(id)
        // Unsent edits on this device are newer than the server copy.
        return pending ? { ...a, generalDetails: pending.payload.generalDetails, answers: pending.payload.answers, selectedInspectorIds: pending.payload.selectedInspectorIds } : a
      }
      const [f, a] = await Promise.all([endpoints.form(), loadAudit()])
      setForm(f)
      if (a) {
        setAudit(a)
        setDetails(a.generalDetails)
        setAnswers(a.answers)
        setInspectorIds(a.selectedInspectorIds)
      }
      setDirty(false)
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'שגיאה בטעינה')
    }
  }, [id, isNew])

  useEffect(() => {
    Promise.resolve().then(load)
  }, [load])

  const readOnly = !!audit?.isLocked
  const tabs = useMemo(
    () => [{ id: GENERAL_TAB, name: 'פרטים כלליים' }, ...(form?.categories ?? []).map((c) => ({ id: c.id, name: c.name }))],
    [form],
  )
  const index = Math.max(0, tabs.findIndex((t) => t.id === tab))
  const category = form?.categories.find((c) => c.id === tab)

  const goTo = (next: number) => {
    const t = tabs[Math.min(Math.max(next, 0), tabs.length - 1)]
    if (!t) return
    setTab(t.id)
    scrollRef.current?.scrollTo({ y: 0, animated: false })
  }

  const markDirty = () => setDirty(true)

  const save = async (leaving = false): Promise<boolean> => {
    if (saving) return false
    if (!details.unitName.trim()) {
      goTo(0)
      Alert.alert('חסר שם יחידה', 'יש למלא את שם היחידה לפני השמירה.', [{ text: 'סגירה' }])
      return false
    }
    setSaving(true)
    try {
      const payload = { generalDetails: details, answers, selectedInspectorIds: inspectorIds }
      // Sent now when possible, otherwise kept (encrypted) on the device and sent later.
      const result = await saveAudit(isNew || !audit ? null : audit.id, payload)
      setDirty(false)
      if (isNew || !audit || result.auditId !== audit.id) {
        // Swap "new" (or a local id the server just replaced) for the saved audit so further saves update it.
        if (!leaving) afterRender(() => router.replace({ pathname: '/audit/[id]', params: { id: result.auditId } }))
      } else {
        setAudit({ ...audit, updatedAt: new Date().toISOString() })
      }
      if (result.queued && !leaving) {
        Alert.alert('נשמר במכשיר', 'אין כרגע אפשרות לשלוח לשרת. הביקורת נשמרה מוצפנת במכשיר ותישלח אוטומטית כשאפשר.', [{ text: 'הבנתי' }])
      }
      return true
    } catch (e) {
      Alert.alert('השמירה נכשלה', e instanceof Error ? e.message : 'נסה שוב.', [{ text: 'סגירה' }])
      return false
    } finally {
      setSaving(false)
    }
  }

  // Ask before leaving with unsaved changes (back button, swipe, Android hardware back).
  usePreventRemove(dirty && !saving, ({ data }) => {
    Alert.alert('יש שינויים שלא נשמרו', 'לשמור לפני היציאה?', [
      { text: 'המשך עריכה', style: 'cancel' },
      {
        text: 'צא בלי לשמור',
        style: 'destructive',
        onPress: () => {
          setDirty(false)
          afterRender(() => navigation.dispatch(data.action))
        },
      },
      {
        text: 'שמור וצא',
        onPress: async () => {
          if (await save(true)) afterRender(() => navigation.dispatch(data.action))
        },
      },
    ])
  })

  const runAction = async (action: NonNullable<typeof busyAction>, fn: () => Promise<void>) => {
    setBusyAction(action)
    try {
      await fn()
    } catch (e) {
      notify('הפעולה נכשלה', e instanceof Error ? e.message : 'נסה שוב.')
    } finally {
      setBusyAction(null)
    }
  }

  const unlock = () =>
    runAction('unlock', async () => {
      if (!audit) return
      await endpoints.setLocked(audit.id, false)
      setAudit({ ...audit, isLocked: false })
    })

  const showMenu = () => {
    if (!audit) return
    if (isLocal) {
      Alert.alert(details.unitName || 'ביקורת', 'הביקורת עדיין לא נשלחה לשרת. ייצוא, נעילה ושיתוף יהיו זמינים אחרי השליחה.', [
        {
          text: 'מחיקת הטיוטה מהמכשיר',
          style: 'destructive',
          onPress: () =>
            Alert.alert('למחוק את הטיוטה?', 'הביקורת קיימת רק במכשיר הזה ותימחק לצמיתות.', [
              { text: 'ביטול', style: 'cancel' },
              {
                text: 'מחיקה',
                style: 'destructive',
                onPress: async () => {
                  const item = pendingFor(audit.id)
                  if (item) await removeOutboxItem(item.id)
                  setDirty(false)
                  afterRender(() => router.back())
                },
              },
            ]),
        },
        { text: 'סגירה', style: 'cancel' },
      ])
      return
    }
    if (!canReachServer()) {
      notify('אין חיבור לשרת', 'ייצוא, נעילה ומחיקה דורשים חיבור. אפשר להמשיך למלא ולשמור — השמירה תישלח כשיהיה חיבור.')
      return
    }
    const options: { text: string; style?: 'destructive' | 'cancel'; onPress?: () => void }[] = [
      { text: 'ייצוא ל-Word ושיתוף', onPress: () => runAction('export', () => exportAuditDocx(audit.id, details.unitName)) },
    ]
    if (!audit.isLocked) {
      options.push({
        text: 'סגירה לעריכה (נעילה)',
        onPress: () =>
          runAction('lock', async () => {
            if (dirty && !(await save())) return
            await endpoints.setLocked(audit.id, true)
            setAudit({ ...audit, isLocked: true })
          }),
      })
    }
    if (!isOpen(audit)) {
      options.push({
        text: 'החזרה לטיוטה',
        onPress: () =>
          runAction('resume', async () => {
            await endpoints.resume(audit.id)
            setAudit({ ...audit, status: 'DRAFT', isLocked: false })
          }),
      })
    }
    if (audit.canDelete) {
      options.push({
        text: 'מחיקת הביקורת',
        style: 'destructive',
        onPress: () =>
          Alert.alert('למחוק את הביקורת?', 'הפעולה תמחק את הביקורת לצמיתות.', [
            { text: 'ביטול', style: 'cancel' },
            {
              text: 'מחיקה',
              style: 'destructive',
              onPress: () =>
                runAction('delete', async () => {
                  await endpoints.deleteAudit(audit.id)
                  setDirty(false)
                  afterRender(() => router.back())
                }),
            },
          ]),
      })
    }
    options.push({ text: 'ביטול', style: 'cancel' })
    Alert.alert(details.unitName || 'ביקורת', undefined, options)
  }

  const headerTitle = isNew ? 'ביקורת חדשה' : details.unitName || 'ביקורת'

  if (loadError && !form) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: headerTitle }} />
        <EmptyState icon="cloud-offline-outline" title="לא ניתן לטעון את הביקורת" subtitle={loadError} action={<Button title="נסה שוב" icon="refresh" onPress={() => void load()} />} />
      </View>
    )
  }

  if (!form || (!isNew && !audit)) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: headerTitle }} />
        <ActivityIndicator size="large" color={colors.primary} />
        <AppText muted>טוען את הטופס…</AppText>
      </View>
    )
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen
        options={{
          title: headerTitle,
          headerRight: audit
            ? () =>
                busyAction ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Pressable onPress={showMenu} hitSlop={12} accessibilityLabel="פעולות נוספות">
                    <Icon name="ellipsis-horizontal-circle" size={26} color={colors.primary} />
                  </Pressable>
                )
            : undefined,
        }}
      />

      {/* Step chips */}
      <View style={[styles.tabsBar, { borderColor: colors.border, backgroundColor: colors.card }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {tabs.map((t, i) => {
            const active = t.id === tab
            return (
              <Pressable
                key={t.id}
                onPress={() => goTo(i)}
                style={({ pressed }) => [
                  styles.tab,
                  { backgroundColor: active ? colors.primary : colors.muted, opacity: pressed ? 0.75 : 1 },
                ]}>
                <AppText variant="label" color={active ? colors.onPrimary : colors.text}>
                  {t.name}
                </AppText>
              </Pressable>
            )
          })}
        </ScrollView>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {audit ? (
          <View style={styles.statusRow}>
            <Badge label={isOpen(audit) ? 'טיוטה' : 'נשלחה'} tone={isOpen(audit) ? 'draft' : 'sent'} />
            {audit.isLocked ? <Badge label="נעולה לעריכה" tone="locked" /> : null}
            {queued ? <Badge label="ממתינה לשליחה" tone="pending" /> : null}
            {dirty ? (
              <AppText variant="caption" color={colors.warning}>
                ● שינויים שלא נשמרו
              </AppText>
            ) : null}
          </View>
        ) : null}

        {tab === GENERAL_TAB ? (
          <GeneralDetailsSection
            details={details}
            readOnly={readOnly}
            inspectors={form.inspectors}
            selectedInspectorIds={inspectorIds}
            onChange={(patch) => {
              setDetails((d) => ({ ...d, ...patch }))
              markDirty()
            }}
            onToggleInspector={(iid) => {
              setInspectorIds((ids) => (ids.includes(iid) ? ids.filter((x) => x !== iid) : [...ids, iid]))
              markDirty()
            }}
          />
        ) : category ? (
          <View style={{ gap: 12 }}>
            <AppText variant="heading">{category.name}</AppText>
            {category.criteria.map((c) => (
              <CriterionField
                key={c.id}
                criterion={c}
                readOnly={readOnly}
                value={answers[c.id]?.value}
                comment={answers[c.id]?.comment}
                onValue={(v) => {
                  setAnswers((a) => ({ ...a, [c.id]: { ...a[c.id], value: v } }))
                  markDirty()
                }}
                onComment={(v) => {
                  setAnswers((a) => ({ ...a, [c.id]: { ...a[c.id], comment: v } }))
                  markDirty()
                }}
              />
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 10, borderColor: colors.border, backgroundColor: colors.card }]}>
        {readOnly ? (
          <Button title={busyAction === 'unlock' ? 'מעביר לעריכה…' : 'ערוך'} icon="create-outline" size="lg" loading={busyAction === 'unlock'} onPress={unlock} style={{ flex: 1 }} />
        ) : (
          <>
            <Button icon="chevron-forward" variant="outline" size="lg" disabled={index === 0} onPress={() => goTo(index - 1)} style={{ width: 54, paddingHorizontal: 0 }} />
            <AppText variant="label" muted style={{ minWidth: 44, textAlign: 'center' }}>
              {index + 1}/{tabs.length}
            </AppText>
            <Button icon="chevron-back" variant="outline" size="lg" disabled={index === tabs.length - 1} onPress={() => goTo(index + 1)} style={{ width: 54, paddingHorizontal: 0 }} />
            <Button title={saving ? 'שומר…' : 'שמור'} icon="save-outline" size="lg" loading={saving} onPress={() => void save()} style={{ flex: 1 }} />
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  tabsBar: { borderBottomWidth: StyleSheet.hairlineWidth },
  tabs: { gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
})
