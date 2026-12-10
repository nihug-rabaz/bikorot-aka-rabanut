import { Stack } from 'expo-router'
import { useMemo, useState } from 'react'
import { Alert, Pressable, StyleSheet, View } from 'react-native'
import { endpoints } from '@/api/endpoints'
import type { AdminCategory, AdminCriterion } from '@/api/types'
import { AdminHero, HeroStat, SectionLabel, StackScroll } from '@/components/admin-ui'
import { SkeletonList } from '@/components/screen'
import { Sheet, showActionSheet, type SheetAction } from '@/components/sheet'
import { AppText, Badge, Button, ErrorBanner, Field, Icon } from '@/components/ui'
import { notify, toast } from '@/lib/alert'
import { useFocusData } from '@/lib/use-async'
import { useAppTheme } from '@/theme/theme-context'

const TYPES = [
  { id: 'RADIO', label: 'תקין / לא תקין / ל״ר', short: 'בחירה' },
  { id: 'SCORE', label: 'ציון (תקין / גבולי / לא תקין)', short: 'ציון' },
  { id: 'TEXT', label: 'טקסט חופשי', short: 'טקסט' },
]
const typeShort = (t: string) => TYPES.find((x) => x.id === t)?.short ?? t

type Prompt = {
  title: string
  subtitle?: string
  label: string
  initial?: string
  withType?: boolean
  confirm: string
  submit: (value: string, type: string) => Promise<boolean>
}

export default function AdminFormScreen() {
  const { colors } = useAppTheme()
  const { data, error, refreshing, refresh, reload } = useFocusData(endpoints.adminForm)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [prompt, setPrompt] = useState<Prompt | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [moving, setMoving] = useState<AdminCriterion | null>(null)

  const categories = useMemo(() => (data ?? []).filter((c) => !c.isArchive), [data])
  const archive = useMemo(() => (data ?? []).find((c) => c.isArchive && c.criteria.length > 0), [data])
  const activeCount = categories.reduce((n, c) => n + c.criteria.filter((k) => k.isActive).length, 0)
  const removedCount = (data ?? []).reduce((n, c) => n + c.criteria.filter((k) => !k.isActive).length, 0)

  /** Runs one form-editor operation on the server and reloads. Returns whether it succeeded. */
  const run = async (key: string, body: { action: string } & Record<string, string | number>) => {
    setBusy(key)
    try {
      const r = await endpoints.formAction(body)
      if (r.message) toast(r.message)
      await reload()
      return true
    } catch (e) {
      notify('הפעולה נכשלה', e instanceof Error ? e.message : 'נסה שוב.')
      return false
    } finally {
      setBusy(null)
    }
  }

  const categoryMenu = (c: AdminCategory, index: number) => {
    const actions: SheetAction[] = [
      {
        label: 'הוספת קריטריון',
        icon: 'add-circle-outline',
        tone: 'primary',
        onPress: () => addCriterion(c),
      },
      {
        label: 'שינוי שם',
        icon: 'create-outline',
        onPress: () =>
          setPrompt({
            title: 'שינוי שם קטגוריה',
            label: 'שם הקטגוריה',
            initial: c.name,
            confirm: 'שמירה',
            submit: (name) => run(c.id, { action: 'renameCategory', categoryId: c.id, name }),
          }),
      },
    ]
    if (index > 0) actions.push({ label: 'הזזה למעלה', icon: 'arrow-up', onPress: () => void run(c.id, { action: 'moveCategory', categoryId: c.id, position: index }) })
    if (index < categories.length - 1)
      actions.push({ label: 'הזזה למטה', icon: 'arrow-down', onPress: () => void run(c.id, { action: 'moveCategory', categoryId: c.id, position: index + 2 }) })
    actions.push({
      label: 'מחיקת קטגוריה',
      description: 'אפשרי רק כשאין בה קריטריונים פעילים',
      icon: 'trash-outline',
      tone: 'danger',
      onPress: () =>
        Alert.alert('למחוק את הקטגוריה?', `"${c.name}" תימחק. קריטריונים שהוסרו בה יעברו לארכיון.`, [
          { text: 'ביטול', style: 'cancel' },
          { text: 'מחיקה', style: 'destructive', onPress: () => void run(c.id, { action: 'deleteCategory', categoryId: c.id }) },
        ]),
    })
    showActionSheet({ title: c.name, subtitle: `קטגוריה ${index + 1} מתוך ${categories.length}`, actions })
  }

  const addCriterion = (c: AdminCategory) =>
    setPrompt({
      title: 'קריטריון חדש',
      subtitle: c.name,
      label: 'נוסח הקריטריון',
      withType: true,
      confirm: 'הוספה',
      submit: async (label, type) => {
        const ok = await run(c.id, { action: 'addCriterion', categoryId: c.id, label, type })
        if (ok) setExpanded((e) => ({ ...e, [c.id]: true }))
        return ok
      },
    })

  const criterionMenu = (c: AdminCategory, k: AdminCriterion) => {
    const active = c.criteria.filter((x) => x.isActive)
    const index = active.findIndex((x) => x.id === k.id)
    const actions: SheetAction[] = []
    if (k.isActive) {
      actions.push({
        label: 'עריכת נוסח',
        icon: 'create-outline',
        tone: 'primary',
        onPress: () =>
          setPrompt({
            title: 'עריכת קריטריון',
            subtitle: c.name,
            label: 'נוסח הקריטריון',
            initial: k.label,
            confirm: 'שמירה',
            submit: (label) => run(k.id, { action: 'renameCriterion', criterionId: k.id, label }),
          }),
      })
      if (index > 0) actions.push({ label: 'הזזה למעלה', icon: 'arrow-up', onPress: () => void run(k.id, { action: 'moveCriterion', criterionId: k.id, position: index }) })
      if (index < active.length - 1)
        actions.push({ label: 'הזזה למטה', icon: 'arrow-down', onPress: () => void run(k.id, { action: 'moveCriterion', criterionId: k.id, position: index + 2 }) })
      if (categories.length > 1) actions.push({ label: 'העברה לקטגוריה אחרת', icon: 'swap-horizontal', onPress: () => setMoving(k) })
      actions.push({
        label: 'הסרה מהטופס',
        description: 'לא יופיע בביקורות חדשות; תשובות קיימות נשמרות',
        icon: 'eye-off-outline',
        tone: 'warning',
        onPress: () => void run(k.id, { action: 'removeCriterion', criterionId: k.id }),
      })
    } else {
      actions.push({ label: 'שחזור לטופס', icon: 'refresh', tone: 'success', onPress: () => void run(k.id, { action: 'restoreCriterion', criterionId: k.id }) })
      if (k.answers === 0)
        actions.push({
          label: 'מחיקה לצמיתות',
          icon: 'trash-outline',
          tone: 'danger',
          onPress: () =>
            Alert.alert('למחוק לצמיתות?', 'הקריטריון יימחק ולא ניתן יהיה לשחזר אותו.', [
              { text: 'ביטול', style: 'cancel' },
              { text: 'מחיקה', style: 'destructive', onPress: () => void run(k.id, { action: 'deleteCriterion', criterionId: k.id }) },
            ]),
        })
    }
    showActionSheet({
      title: k.label,
      subtitle: `${typeShort(k.type)} · ${k.answers} תשובות${k.isActive ? '' : ' · הוסר'}`,
      actions,
    })
  }

  const renderCategory = (c: AdminCategory, index: number, isArchive = false) => {
    const open = !!expanded[c.id]
    const active = c.criteria.filter((k) => k.isActive).length
    return (
      <View key={c.id} style={[styles.category, { backgroundColor: colors.card, borderColor: colors.border, opacity: busy === c.id ? 0.6 : 1 }]}>
        <Pressable
          onPress={() => setExpanded((e) => ({ ...e, [c.id]: !open }))}
          android_ripple={{ color: 'rgba(0,0,0,0.05)' }}
          style={styles.categoryHead}>
          <View style={[styles.num, { backgroundColor: isArchive ? colors.muted : colors.primarySoft }]}>
            {isArchive ? (
              <Icon name="archive-outline" size={16} color={colors.textMuted} />
            ) : (
              <AppText variant="label" color={colors.primary}>
                {index + 1}
              </AppText>
            )}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="label" style={{ fontSize: 16 }} numberOfLines={2}>
              {isArchive ? 'ארכיון קריטריונים שהוסרו' : c.name}
            </AppText>
            <AppText variant="caption" muted>
              {isArchive ? `${c.criteria.length} קריטריונים` : `${active} קריטריונים פעילים${c.criteria.length > active ? ` · ${c.criteria.length - active} הוסרו` : ''}`}
            </AppText>
          </View>
          {!isArchive ? (
            <Pressable onPress={() => categoryMenu(c, index)} hitSlop={10} accessibilityLabel={`פעולות לקטגוריה ${c.name}`} style={styles.iconBtn}>
              <Icon name="ellipsis-vertical" size={20} color={colors.textMuted} />
            </Pressable>
          ) : null}
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
        </Pressable>

        {open ? (
          <View style={[styles.criteria, { borderColor: colors.border }]}>
            {c.criteria.map((k) => {
              const activeIndex = c.criteria.filter((x) => x.isActive).findIndex((x) => x.id === k.id)
              return (
                <Pressable
                  key={k.id}
                  onPress={() => criterionMenu(c, k)}
                  style={({ pressed }) => [styles.criterion, { backgroundColor: pressed ? colors.muted : 'transparent', opacity: busy === k.id ? 0.5 : k.isActive ? 1 : 0.6 }]}>
                  <AppText variant="caption" muted style={{ width: 22, textAlign: 'center', fontWeight: '700' }}>
                    {k.isActive ? activeIndex + 1 : '–'}
                  </AppText>
                  <View style={{ flex: 1, gap: 4 }}>
                    <AppText style={k.isActive ? undefined : { textDecorationLine: 'line-through' }}>{k.label}</AppText>
                    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                      <Badge label={typeShort(k.type)} tone={k.type === 'TEXT' ? 'locked' : k.type === 'SCORE' ? 'admin' : 'pending'} />
                      {!k.isActive ? <Badge label="הוסר" tone="draft" /> : null}
                      {k.answers > 0 ? (
                        <AppText variant="caption" muted>
                          {k.answers} תשובות
                        </AppText>
                      ) : null}
                    </View>
                  </View>
                  <Icon name="ellipsis-horizontal" size={18} color={colors.textMuted} />
                </Pressable>
              )
            })}
            {!isArchive ? (
              <Pressable onPress={() => addCriterion(c)} style={({ pressed }) => [styles.addRow, { opacity: pressed ? 0.6 : 1 }]}>
                <Icon name="add-circle" size={20} color={colors.primary} />
                <AppText variant="label" color={colors.primary}>
                  הוספת קריטריון
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    )
  }

  return (
    <>
      <Stack.Screen options={{ title: 'עריכת טופס' }} />
      <StackScroll refreshing={refreshing} onRefresh={refresh}>
        <AdminHero icon="options" title="עריכת טופס הביקורת" subtitle="השינויים חלים על ביקורות חדשות ועל טיוטות פתוחות">
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <HeroStat value={data ? categories.length : '—'} label="קטגוריות" />
            <HeroStat value={data ? activeCount : '—'} label="קריטריונים" />
            <HeroStat value={data ? removedCount : '—'} label="הוסרו" />
          </View>
        </AdminHero>

        <Button
          title="הוספת קטגוריה"
          icon="add"
          size="lg"
          onPress={() =>
            setPrompt({
              title: 'קטגוריה חדשה',
              label: 'שם הקטגוריה',
              confirm: 'הוספה',
              submit: (name) => run('new', { action: 'addCategory', name }),
            })
          }
        />

        {error && !data ? <ErrorBanner message={error} onRetry={refresh} /> : null}
        {!data && !error ? <SkeletonList rows={6} /> : null}

        {data ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <SectionLabel>קטגוריות לפי סדר הטופס</SectionLabel>
              <Pressable
                hitSlop={8}
                onPress={() => {
                  const allOpen = categories.every((c) => expanded[c.id])
                  setExpanded(Object.fromEntries(categories.map((c) => [c.id, !allOpen])))
                }}>
                <AppText variant="label" color={colors.primary}>
                  {categories.every((c) => expanded[c.id]) ? 'כווץ הכל' : 'פתח הכל'}
                </AppText>
              </Pressable>
            </View>
            {categories.map((c, i) => renderCategory(c, i))}
            {archive ? renderCategory(archive, categories.length, true) : null}
          </>
        ) : null}
      </StackScroll>

      {prompt ? <PromptSheet key={prompt.title + (prompt.initial ?? '')} prompt={prompt} onClose={() => setPrompt(null)} /> : null}

      <Sheet visible={!!moving} onClose={() => setMoving(null)} title="העברה לקטגוריה" subtitle={moving?.label}>
        {categories
          .filter((c) => !c.criteria.some((k) => k.id === moving?.id))
          .map((c) => (
            <Pressable
              key={c.id}
              onPress={() => {
                const k = moving
                setMoving(null)
                if (k) void run(k.id, { action: 'moveCriterionToCategory', criterionId: k.id, targetCategoryId: c.id })
              }}
              style={({ pressed }) => [styles.moveRow, { backgroundColor: pressed ? colors.muted : 'transparent' }]}>
              <Icon name="folder-outline" size={20} color={colors.primary} />
              <AppText variant="label" style={{ flex: 1, fontSize: 16 }}>
                {c.name}
              </AppText>
            </Pressable>
          ))}
      </Sheet>
    </>
  )
}

function PromptSheet({ prompt, onClose }: { prompt: Prompt; onClose: () => void }) {
  const { colors } = useAppTheme()
  const [value, setValue] = useState(prompt.initial ?? '')
  const [type, setType] = useState('RADIO')
  const [saving, setSaving] = useState(false)
  const trimmed = value.trim()

  const submit = async () => {
    if (!trimmed) return
    setSaving(true)
    const ok = await prompt.submit(trimmed, type)
    setSaving(false)
    if (ok) onClose()
  }

  return (
    <Sheet
      visible
      onClose={onClose}
      title={prompt.title}
      subtitle={prompt.subtitle}
      footer={
        <Button
          title={saving ? 'שומר…' : prompt.confirm}
          icon="checkmark"
          size="lg"
          loading={saving}
          disabled={!trimmed || trimmed === prompt.initial}
          onPress={() => void submit()}
        />
      }>
      <View style={{ gap: 12 }}>
        <Field label={prompt.label} value={value} onChangeText={setValue} multiline={prompt.withType || (prompt.initial?.length ?? 0) > 40} autoFocus />
        {prompt.withType ? (
          <View style={{ gap: 6 }}>
            <AppText variant="label">סוג תשובה</AppText>
            {TYPES.map((t) => {
              const on = t.id === type
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setType(t.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[styles.typeRow, { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primarySoft : 'transparent' }]}>
                  <Icon name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? colors.primary : colors.textMuted} />
                  <AppText variant="label">{t.label}</AppText>
                </Pressable>
              )
            })}
          </View>
        ) : null}
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  category: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  categoryHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  num: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { padding: 4 },
  criteria: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 4, paddingHorizontal: 6 },
  criterion: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 12 },
  moveRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 10, borderRadius: 12 },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1 },
})
