import Constants from 'expo-constants'
import { useState } from 'react'
import { Alert, Pressable, StyleSheet, View } from 'react-native'
import { endpoints } from '@/api/endpoints'
import { ApiError } from '@/api/client'
import { API_URL } from '@/api/config'
import { useAuth, useUser } from '@/auth/auth-context'
import { Screen } from '@/components/screen'
import { AppText, Badge, Button, Card, Field, Icon, type IconName } from '@/components/ui'
import { useAppTheme, type ThemePref } from '@/theme/theme-context'

const THEMES: { id: ThemePref; label: string; icon: IconName }[] = [
  { id: 'light', label: 'בהיר', icon: 'sunny-outline' },
  { id: 'dark', label: 'כהה', icon: 'moon-outline' },
  { id: 'system', label: 'לפי המכשיר', icon: 'phone-portrait-outline' },
]

export default function SettingsScreen() {
  const user = useUser()
  const { setUser, signOut } = useAuth()
  const { colors, pref, setPref } = useAppTheme()
  const [name, setName] = useState(user.name)
  const [personalNumber, setPersonalNumber] = useState(user.personalNumber)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; personalNumber?: string; form?: string }>({})
  const [saved, setSaved] = useState(false)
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

  const confirmSignOut = () =>
    Alert.alert('התנתקות', 'להתנתק מהאפליקציה?', [
      { text: 'ביטול', style: 'cancel' },
      { text: 'התנתקות', style: 'destructive', onPress: () => void signOut() },
    ])

  const initials = user.name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('') || '?'

  return (
    <Screen title="הגדרות" subtitle="פרופיל ומראה">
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

      <Card style={{ gap: 12 }}>
        <AppText variant="heading">מראה</AppText>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {THEMES.map((t) => {
            const active = pref === t.id
            return (
              <Pressable
                key={t.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => setPref(t.id)}
                style={({ pressed }) => [
                  styles.themeOption,
                  {
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.card,
                    transform: [{ scale: pressed ? 0.96 : 1 }],
                  },
                ]}>
                <Icon name={t.icon} color={active ? colors.primary : colors.textMuted} />
                <AppText variant="caption" color={active ? colors.primary : colors.text} style={{ textAlign: 'center' }}>
                  {t.label}
                </AppText>
              </Pressable>
            )
          })}
        </View>
      </Card>

      <Button title="התנתקות" icon="log-out-outline" variant="outline" onPress={confirmSignOut} />
      <AppText variant="caption" muted style={{ textAlign: 'center' }}>
        גרסה {Constants.expoConfig?.version ?? '—'} · {API_URL.replace(/^https?:\/\//, '')}
      </AppText>
    </Screen>
  )
}

const styles = StyleSheet.create({
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  themeOption: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5 },
})
