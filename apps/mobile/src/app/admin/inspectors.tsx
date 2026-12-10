import { Stack } from 'expo-router'
import { useMemo, useState } from 'react'
import { Alert, Pressable, StyleSheet, View } from 'react-native'
import { ApiError } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type { AdminInspector } from '@/api/types'
import { AdminHero, HeroStat, SearchBox, SectionLabel, StackScroll } from '@/components/admin-ui'
import { SkeletonList } from '@/components/screen'
import { Sheet, showActionSheet } from '@/components/sheet'
import { AppText, Badge, Button, EmptyState, ErrorBanner, Field, Icon, Segmented } from '@/components/ui'
import { notify, toast } from '@/lib/alert'
import { useFocusData } from '@/lib/use-async'
import { useAppTheme } from '@/theme/theme-context'

const roleLabel = (role: string) => (role === 'ADMIN' ? 'מנהל' : 'מבקר')

export default function AdminInspectorsScreen() {
  const { colors } = useAppTheme()
  const { data, setData, error, refreshing, refresh, reload } = useFocusData(endpoints.adminInspectors)
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = (data ?? []).filter(
      (i) => !q || i.name.toLowerCase().includes(q) || (i.email ?? '').toLowerCase().includes(q) || i.personalNumber.includes(q),
    )
    return [
      { role: 'ADMIN', title: 'מנהלים', items: list.filter((i) => i.role === 'ADMIN') },
      { role: 'INSPECTOR', title: 'מבקרים', items: list.filter((i) => i.role !== 'ADMIN') },
    ].filter((g) => g.items.length > 0)
  }, [data, query])

  const admins = (data ?? []).filter((i) => i.role === 'ADMIN').length

  const act = async (inspector: AdminInspector, fn: () => Promise<{ message?: string }>) => {
    setBusyId(inspector.id)
    try {
      const r = await fn()
      if (r.message) toast(r.message)
      await reload()
    } catch (e) {
      notify('הפעולה נכשלה', e instanceof Error ? e.message : 'נסה שוב.')
    } finally {
      setBusyId(null)
    }
  }

  const openMenu = (i: AdminInspector) => {
    const nextRole = i.role === 'ADMIN' ? 'INSPECTOR' : 'ADMIN'
    showActionSheet({
      title: i.name,
      subtitle: [roleLabel(i.role), i.email].filter(Boolean).join(' · '),
      actions: [
        ...(i.isMe && i.role === 'ADMIN'
          ? []
          : [
              {
                label: nextRole === 'ADMIN' ? 'הפוך למנהל' : 'הפוך למבקר',
                description: nextRole === 'ADMIN' ? 'גישה לניהול מבקרים, עריכת טופס ולוגים' : 'הסרת הרשאות הניהול',
                icon: nextRole === 'ADMIN' ? ('shield-checkmark-outline' as const) : ('person-outline' as const),
                tone: 'warning' as const,
                onPress: () => void act(i, () => endpoints.setInspectorRole(i.id, nextRole)),
              },
            ]),
        ...(i.isMe
          ? []
          : [
              {
                label: 'מחיקת מבקר',
                description: i.createdAudits > 0 ? `יצר ${i.createdAudits} ביקורות — ייתכן שלא ניתן למחוק` : undefined,
                icon: 'trash-outline' as const,
                tone: 'danger' as const,
                onPress: () =>
                  Alert.alert('למחוק את המבקר?', `${i.name} יוסר מהמערכת ולא יוכל להתחבר.`, [
                    { text: 'ביטול', style: 'cancel' },
                    { text: 'מחיקה', style: 'destructive', onPress: () => void act(i, () => endpoints.deleteInspector(i.id)) },
                  ]),
              },
            ]),
      ],
    })
  }

  return (
    <>
      <Stack.Screen options={{ title: 'ניהול מבקרים' }} />
      <StackScroll refreshing={refreshing} onRefresh={refresh}>
        <AdminHero icon="people" title="ניהול מבקרים" subtitle="הוספה, הרשאות ומחיקה של משתמשי המערכת">
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <HeroStat value={data?.length ?? '—'} label="משתמשים" />
            <HeroStat value={data ? admins : '—'} label="מנהלים" />
            <HeroStat value={data ? data.length - admins : '—'} label="מבקרים" />
          </View>
        </AdminHero>

        <Button title="הוספת מבקר חדש" icon="person-add-outline" size="lg" onPress={() => setAdding(true)} />
        <SearchBox value={query} onChange={setQuery} placeholder="חיפוש לפי שם, מייל או מספר אישי" />

        {error && !data ? <ErrorBanner message={error} onRetry={refresh} /> : null}
        {!data && !error ? <SkeletonList rows={4} /> : null}
        {data && groups.length === 0 ? <EmptyState icon="search-outline" title="לא נמצאו מבקרים" /> : null}

        {groups.map((g) => (
          <View key={g.role} style={{ gap: 8 }}>
            <SectionLabel>
              {g.title} · {g.items.length}
            </SectionLabel>
            {g.items.map((i) => (
              <Pressable
                key={i.id}
                onPress={() => openMenu(i)}
                accessibilityRole="button"
                accessibilityHint="פתיחת פעולות"
                style={({ pressed }) => [
                  styles.person,
                  { backgroundColor: colors.card, borderColor: colors.border, opacity: busyId === i.id ? 0.5 : pressed ? 0.85 : 1 },
                ]}>
                <View style={[styles.avatar, { backgroundColor: i.role === 'ADMIN' ? colors.adminSoft : colors.primarySoft }]}>
                  <AppText variant="label" color={i.role === 'ADMIN' ? colors.admin : colors.primary} style={{ fontSize: 16 }}>
                    {i.name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('') || '?'}
                  </AppText>
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <AppText variant="label" style={{ fontSize: 16, flexShrink: 1 }} numberOfLines={1}>
                      {i.name}
                    </AppText>
                    {i.isMe ? <Badge label="אני" tone="pending" /> : null}
                    {i.role === 'ADMIN' ? <Badge label="מנהל" tone="admin" /> : null}
                  </View>
                  <AppText variant="caption" muted numberOfLines={1}>
                    {i.email || 'ללא מייל'}
                    {i.personalNumber ? ` · מ"א ${i.personalNumber}` : ''}
                  </AppText>
                  <AppText variant="caption" muted>
                    יצר {i.createdAudits} · השתתף ב-{i.participatedAudits}
                  </AppText>
                </View>
                <Icon name="ellipsis-vertical" size={20} color={colors.textMuted} />
              </Pressable>
            ))}
          </View>
        ))}
      </StackScroll>

      <AddInspectorSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onAdded={(name) => {
          setAdding(false)
          toast(`${name} נוסף למערכת`)
          setData(null)
          void reload()
        }}
      />
    </>
  )
}

function AddInspectorSheet({ visible, onClose, onAdded }: { visible: boolean; onClose: () => void; onAdded: (name: string) => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [personalNumber, setPersonalNumber] = useState('')
  const [role, setRole] = useState<'INSPECTOR' | 'ADMIN'>('INSPECTOR')
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ form?: string; email?: string; personalNumber?: string }>({})
  const { colors } = useAppTheme()

  const submit = async () => {
    if (!name.trim() || !email.trim() || !personalNumber.trim()) {
      setErrors({ form: 'חובה למלא שם, מייל ומספר אישי.' })
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setErrors({ email: 'כתובת מייל לא תקינה.' })
      return
    }
    setSaving(true)
    setErrors({})
    try {
      await endpoints.addInspector({ name: name.trim(), email: email.trim(), personalNumber: personalNumber.trim(), role })
      onAdded(name.trim())
      setName('')
      setEmail('')
      setPersonalNumber('')
      setRole('INSPECTOR')
    } catch (e) {
      const message = e instanceof Error ? e.message : 'שמירת המבקר נכשלה.'
      const field = e instanceof ApiError ? e.field : undefined
      setErrors(field === 'email' ? { email: message } : field === 'personalNumber' ? { personalNumber: message } : { form: message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="הוספת מבקר חדש"
      subtitle="המבקר יוכל להתחבר עם חשבון Google של המייל הזה"
      footer={<Button title={saving ? 'שומר…' : 'הוספה'} icon="person-add" size="lg" loading={saving} onPress={() => void submit()} />}>
      <View style={{ gap: 12, paddingBottom: 4 }}>
        <Field label="שם מלא" value={name} onChangeText={setName} placeholder="הרב ישראל ישראלי" autoCapitalize="words" />
        <Field
          label="אימייל"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          placeholder="name@gmail.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Field
          label="מספר אישי"
          value={personalNumber}
          onChangeText={(t) => setPersonalNumber(t.replace(/\D/g, '').slice(0, 9))}
          error={errors.personalNumber}
          keyboardType="number-pad"
          placeholder="5–9 ספרות"
        />
        <View style={{ gap: 6 }}>
          <AppText variant="label">הרשאה</AppText>
          <Segmented
            value={role}
            onChange={setRole}
            options={[
              { id: 'INSPECTOR', label: 'מבקר' },
              { id: 'ADMIN', label: 'מנהל' },
            ]}
          />
        </View>
        {errors.form ? <AppText color={colors.danger}>{errors.form}</AppText> : null}
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
})
