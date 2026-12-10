import { notify } from '@/lib/alert'
import { router } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { Alert, Linking, Platform, Pressable, StyleSheet, Switch, View } from 'react-native'
import { ApiError } from '@/api/client'
import { API_URL } from '@/api/config'
import { endpoints } from '@/api/endpoints'
import { useAuth, useUser } from '@/auth/auth-context'
import { Screen } from '@/components/screen'
import { AppText, Badge, Button, Card, Field, Icon, Segmented, type IconName } from '@/components/ui'
import { formatDateTime } from '@/lib/format'
import { applyUpdate, checkAndFetchUpdate, versionInfo } from '@/lib/updates'
import { clearCache } from '@/offline/cache'
import { useInbox } from '@/offline/inbox'
import { ensureNotificationPermission, showSystemNotification } from '@/offline/notify'
import { useOutbox } from '@/offline/outbox'
import { networkLabel, sendBlocker, setPrefs, useNet, usePrefs, useSyncInfo, type NetworkPolicy } from '@/offline/state'
import { syncAndRefresh } from '@/offline/sync'
import { blockerText } from '@/offline/texts'
import { authenticate, biometricAvailability } from '@/security/app-lock'
import { useAppTheme, type ThemePref } from '@/theme/theme-context'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card style={{ gap: 14 }}>
      <AppText variant="heading">{title}</AppText>
      {children}
    </Card>
  )
}

function SwitchRow({ title, subtitle, value, onChange }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useAppTheme()
  return (
    <Pressable onPress={() => onChange(!value)} style={styles.switchRow} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label" style={{ fontSize: 15 }}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" muted>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.border }} thumbColor="#fff" />
    </Pressable>
  )
}

function NavRow({ icon, title, subtitle, onPress }: { icon: IconName; title: string; subtitle: string; onPress: () => void }) {
  const { colors } = useAppTheme()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      android_ripple={{ color: 'rgba(0,0,0,0.06)' }}
      style={({ pressed }) => [styles.navRow, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.navIcon, { backgroundColor: colors.adminSoft }]}>
        <Icon name={icon} size={20} color={colors.admin} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label" style={{ fontSize: 15 }}>
          {title}
        </AppText>
        <AppText variant="caption" muted>
          {subtitle}
        </AppText>
      </View>
      <Icon name="chevron-back" size={18} color={colors.textMuted} />
    </Pressable>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <AppText>
      <AppText muted>{label}: </AppText>
      {value}
    </AppText>
  )
}

function LinkText({ title, onPress }: { title: string; onPress: () => void }) {
  const { colors } = useAppTheme()
  return (
    <Pressable onPress={onPress} hitSlop={8} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, alignSelf: 'flex-start' })}>
      <AppText variant="label" color={colors.primary}>
        {title}
      </AppText>
    </Pressable>
  )
}

const THEMES: { id: ThemePref; label: string }[] = [
  { id: 'light', label: 'בהיר' },
  { id: 'dark', label: 'כהה' },
  { id: 'system', label: 'לפי המכשיר' },
]

const NETWORKS: { id: NetworkPolicy; label: string }[] = [
  { id: 'any', label: 'כל חיבור' },
  { id: 'wifi', label: 'רק Wi‑Fi' },
  { id: 'cellular', label: 'רק סלולרי' },
]

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'נסה שוב.')

export default function SettingsScreen() {
  const user = useUser()
  const { setUser, signOut, refreshUser } = useAuth()
  const { colors, pref, setPref } = useAppTheme()
  const prefs = usePrefs()
  const net = useNet()
  const sync = useSyncInfo()
  const outbox = useOutbox()
  const inbox = useInbox()
  const unread = inbox.filter((n) => !n.read).length
  const blocker = sendBlocker()
  const info = versionInfo()

  const [name, setName] = useState(user.name)
  const [personalNumber, setPersonalNumber] = useState(user.personalNumber)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; personalNumber?: string; form?: string }>({})
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState<'update' | 'sync' | 'test' | null>(null)
  const dirty = name.trim() !== user.name || personalNumber !== user.personalNumber

  const save = async () => {
    setErrors({})
    setSaved(false)
    setSaving(true)
    try {
      setUser(await endpoints.updateMe({ name, personalNumber }))
      setSaved(true)
    } catch (e) {
      const err = e as ApiError
      if (err.field === 'name' || err.field === 'personalNumber') setErrors({ [err.field]: err.message })
      else setErrors({ form: err.message })
    } finally {
      setSaving(false)
    }
  }

  const toggleLock = async (on: boolean) => {
    if (!on) {
      if (await authenticate('אימות לביטול הנעילה')) setPrefs({ appLock: false })
      return
    }
    const available = await biometricAvailability()
    if (!available.ok) return Alert.alert('לא ניתן להפעיל נעילה', available.reason, [{ text: 'סגירה' }])
    if (await authenticate('אימות להפעלת הנעילה')) setPrefs({ appLock: true })
  }

  const toggleNotifications = async (on: boolean) => {
    if (!on) return setPrefs({ notifications: false })
    if (await ensureNotificationPermission()) return setPrefs({ notifications: true })
    Alert.alert('אין הרשאה להתראות', 'אפשר לאשר התראות לאפליקציה בהגדרות המכשיר.', [
      { text: 'סגירה', style: 'cancel' },
      { text: 'פתיחת הגדרות', onPress: () => void Linking.openSettings() },
    ])
  }

  const testNotification = async () => {
    setBusy('test')
    try {
      if (!(await ensureNotificationPermission())) return notify('אין הרשאה להתראות', 'אפשר לאשר התראות בהגדרות המכשיר.')
      await showSystemNotification('התראת בדיקה', 'ההתראות פועלות במכשיר הזה.')
    } finally {
      setBusy(null)
    }
  }

  const checkUpdate = async () => {
    setBusy('update')
    try {
      const result = await checkAndFetchUpdate()
      if (result.status === 'disabled') {
        notify('עדכוני OTA לא פעילים', 'בגרסת הפיתוח אין עדכונים. העדכונים פועלים באפליקציה המותקנת (APK / חנות).')
      } else if (result.status === 'upToDate') {
        notify('האפליקציה מעודכנת', 'אין עדכון חדש.')
      } else {
        Alert.alert('עדכון הורד', 'להפעיל את האפליקציה מחדש כדי להחיל אותו?', [
          { text: 'אחר כך', style: 'cancel' },
          { text: 'הפעלה מחדש', onPress: () => void applyUpdate() },
        ])
      }
    } catch (e) {
      notify('בדיקת העדכון נכשלה', errorText(e))
    } finally {
      setBusy(null)
    }
  }

  const syncNow = async () => {
    setBusy('sync')
    try {
      const r = await syncAndRefresh(user.isAdmin)
      await refreshUser().catch(() => undefined)
      const parts = [
        r.sent ? `נשלחו ${r.sent} פעולות לשרת.` : null,
        r.failed ? `${r.failed} פעולות נכשלו.` : null,
        r.blocked && r.remaining ? `${r.remaining} פעולות עדיין ממתינות (${blockerText(sendBlocker()) ?? 'השליחה חסומה'}).` : null,
        `הנתונים עודכנו. ${r.downloaded} טיוטות פתוחות זמינות לעבודה ללא חיבור.`,
      ].filter(Boolean)
      notify('הסנכרון הושלם', parts.join('\n'))
    } catch (e) {
      notify('הסנכרון נכשל', errorText(e))
    } finally {
      setBusy(null)
    }
  }

  const confirmClearCache = () =>
    Alert.alert(
      'לנקות את המטמון המקומי?',
      'הנתונים שנשמרו לעבודה ללא חיבור יימחקו ויורדו מחדש בחיבור הבא. פעולות שממתינות לשליחה לא יימחקו.',
      [
        { text: 'ביטול', style: 'cancel' },
        {
          text: 'ניקוי',
          style: 'destructive',
          onPress: async () => {
            const n = await clearCache()
            notify('המטמון נוקה', `${n} פריטים נמחקו מהמכשיר.`)
          },
        },
      ],
    )

  const confirmSignOut = () =>
    Alert.alert(
      'התנתקות',
      outbox.length > 0
        ? `יש ${outbox.length} פעולות שעוד לא נשלחו לשרת. התנתקות תמחק אותן מהמכשיר לצמיתות.`
        : 'התנתקות תמחק מהמכשיר את הנתונים השמורים לעבודה ללא חיבור.',
      [
        { text: 'ביטול', style: 'cancel' },
        { text: 'התנתקות', style: 'destructive', onPress: () => void signOut() },
      ],
    )

  const status = (() => {
    if (blocker) return { text: blockerText(blocker)!, color: colors.warning }
    if (!prefs.autoSync) return { text: 'סנכרון אוטומטי כבוי — יש לסנכרן ידנית.', color: colors.textMuted }
    return { text: 'סנכרון אוטומטי פעיל — הממתינים יישלחו מיד.', color: colors.success }
  })()

  const initials = user.name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('') || '?'

  return (
    <Screen title="הגדרות" subtitle="פרופיל, אבטחה, סנכרון ותצוגה">
      <Card style={{ gap: 16 }}>
        <View style={styles.profileHead}>
          <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
            <AppText variant="heading" color={colors.primary}>
              {initials}
            </AppText>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <AppText variant="heading">{user.name}</AppText>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Badge label={user.isAdmin ? 'מנהל' : 'מבקר'} tone={user.isAdmin ? 'admin' : 'sent'} />
              <AppText variant="caption" muted>
                יצרת {user.stats.created} · השתתפת ב-{user.stats.participated}
              </AppText>
            </View>
          </View>
        </View>

        <Field label="שם מלא" value={name} onChangeText={setName} error={errors.name} autoCapitalize="words" />
        <Field
          label="מספר אישי"
          value={personalNumber}
          onChangeText={(t) => setPersonalNumber(t.replace(/\D/g, '').slice(0, 9))}
          keyboardType="number-pad"
          error={errors.personalNumber}
          placeholder="5–9 ספרות"
        />
        <Field label="אימייל" value={user.email ?? ''} editable={false} />
        {errors.form ? <AppText color={colors.danger}>{errors.form}</AppText> : null}
        {saved && !dirty ? (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Icon name="checkmark-circle" color={colors.success} />
            <AppText color={colors.success}>הפרופיל עודכן</AppText>
          </View>
        ) : null}
        <Button title="שמירת שינויים" onPress={save} loading={saving} disabled={!dirty} />
      </Card>

      {user.isAdmin ? (
        <Section title="ניהול">
          <View style={{ gap: 2, marginHorizontal: -6 }}>
            <NavRow icon="people-outline" title="ניהול מבקרים" subtitle="הוספה, הרשאות ומחיקה" onPress={() => router.push('/admin/inspectors')} />
            <NavRow icon="options-outline" title="עריכת טופס" subtitle="קטגוריות וקריטריונים של הביקורת" onPress={() => router.push('/admin/form')} />
            <NavRow icon="download-outline" title="הורדת לוגים" subtitle="יומן פעולות המערכת (CSV / JSONL)" onPress={() => router.push('/admin/logs')} />
          </View>
        </Section>
      ) : null}

      <Section title="נעילת אפליקציה">
        <SwitchRow
          title={Platform.OS === 'ios' ? 'נעילה עם Face ID / קוד מכשיר' : 'נעילה עם טביעת אצבע / קוד מכשיר'}
          subtitle="כשפעילה — נדרש אימות בפתיחה ובחזרה אחרי דקה ברקע."
          value={prefs.appLock}
          onChange={(v) => void toggleLock(v)}
        />
      </Section>

      <Section title="התראות">
        <SwitchRow title="התראות במכשיר זה" subtitle="התראה כשביקורות שנשמרו במכשיר נשלחות לשרת או כשהשליחה נכשלת." value={prefs.notifications} onChange={(v) => void toggleNotifications(v)} />
        <Button title="שלח התראת בדיקה" icon="notifications-outline" loading={busy === 'test'} onPress={() => void testNotification()} />
        <View style={{ gap: 4 }}>
          <AppText variant="label">הודעות באפליקציה</AppText>
          <AppText variant="caption" muted>
            {unread === 1 ? 'הודעה אחת שלא נקראה' : unread > 1 ? `${unread} הודעות שלא נקראו` : 'אין הודעות שלא נקראו'} • תיבת ההודעות פעילה תמיד.
          </AppText>
        </View>
        <LinkText title="פתח הודעות" onPress={() => router.push('/notifications')} />
      </Section>

      <Section title="גרסה ועדכונים (OTA)">
        <View style={{ gap: 6 }}>
          <InfoRow label="גרסת אפליקציה" value={info.version} />
          <InfoRow label="פרופיל / ערוץ" value={`${info.profile} • ${info.channel}`} />
          <InfoRow label="Runtime" value={info.runtime} />
          <InfoRow label="מזהה עדכון" value={info.updateId} />
          <InfoRow label="עדכון אחרון שהוחל" value={info.createdAt ? formatDateTime(info.createdAt) : '—'} />
        </View>
        <Button title="בדוק ועדכן OTA" icon="cloud-download-outline" loading={busy === 'update'} onPress={() => void checkUpdate()} />
      </Section>

      <Section title="זמינות וסנכרון">
        <View style={{ gap: 6 }}>
          <InfoRow label="חיבור" value={networkLabel(net)} />
          <InfoRow label="ממתינים לשליחה במכשיר" value={String(outbox.length)} />
          <InfoRow label="סנכרון אחרון" value={sync.syncing ? 'מסנכרן…' : sync.lastSync ? formatDateTime(sync.lastSync) : 'לא סונכרן עדיין'} />
          <InfoRow label="שליחה אוטומטית אחרונה לשרת" value={sync.lastAutoSend ? formatDateTime(sync.lastAutoSend) : 'לא נשלח עדיין'} />
        </View>
        <AppText variant="label" color={status.color}>
          {status.text}
        </AppText>
        <LinkText title="לצפייה בפעולות הממתינות" onPress={() => router.push('/pending')} />
      </Section>

      <Section title="מצב עבודה ושליחה">
        <SwitchRow title="מצב אופליין ידני" subtitle="נשארים אופליין גם כשיש רשת — המידע נשמר במכשיר ולא נשלח." value={prefs.manualOffline} onChange={(v) => setPrefs({ manualOffline: v })} />
        <SwitchRow title="סנכרון אוטומטי לשרת" subtitle="שולח את מה שהצטבר במכשיר ברגע שהחיבור חוזר. בכיבוי — מסנכרנים ידנית." value={prefs.autoSync} onChange={(v) => setPrefs({ autoSync: v })} />
        <SwitchRow title="עצירת השליחה לשרת" subtitle="לא נשלח מידע גם כשיש חיבור — הכל נשמר מוצפן במכשיר עד לביטול." value={prefs.pauseSending} onChange={(v) => setPrefs({ pauseSending: v })} />
        <View style={{ gap: 8 }}>
          <AppText variant="label">רשת מותרת לסנכרון</AppText>
          <AppText variant="caption" muted>
            איזה סוג חיבור מותר לשלוח את המידע שהצטבר.
          </AppText>
          <Segmented value={prefs.network} onChange={(v) => setPrefs({ network: v })} options={NETWORKS} />
        </View>
        <Button title="סנכרון + רענון נתוני מערכת" icon="sync-outline" size="lg" loading={busy === 'sync'} onPress={() => void syncNow()} />
        <AppText variant="caption" muted>
          שולח את התורים הממתינים מהמכשיר ומוריד מהשרת את הטופס, הרשימות והטיוטות הפתוחות לעבודה ללא חיבור.
        </AppText>
        <AppText variant="caption" muted>
          API: {API_URL}
        </AppText>
        <Button title="נקה מטמון מקומי" icon="trash-outline" variant="danger" onPress={confirmClearCache} />
      </Section>

      <Section title="תצוגה">
        <View style={{ gap: 8 }}>
          <AppText variant="label">מצב תצוגה</AppText>
          <Segmented value={pref} onChange={setPref} options={THEMES} />
        </View>
        <SwitchRow title="מסך דולק כל הזמן" subtitle="המסך לא ייכבה כל עוד האפליקציה פתוחה." value={prefs.keepAwake} onChange={(v) => setPrefs({ keepAwake: v })} />
      </Section>

      <Section title="חשבון">
        <Button title="התנתקות" icon="log-out-outline" variant="danger" size="lg" onPress={confirmSignOut} />
      </Section>
    </Screen>
  )
}

const styles = StyleSheet.create({
  navRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 12 },
  navIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
})
