import { Image } from 'expo-image'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuth } from '@/auth/auth-context'
import { AppText, Button, Card } from '@/components/ui'
import { useAppTheme } from '@/theme/theme-context'

export default function SignInScreen() {
  const { signIn } = useAuth()
  const { colors } = useAppTheme()
  const insets = useSafeAreaInsets()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSignIn = async () => {
    setError(null)
    setLoading(true)
    const result = await signIn()
    setLoading(false)
    if (!result.ok && result.error) setError(result.error)
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      <View style={[styles.glow, { backgroundColor: colors.primarySoft }]} />
      <View style={styles.center}>
        <Image source={require('@/assets/images/rabanut-logo.png')} style={styles.logo} contentFit="contain" />
        <AppText variant="title" style={{ textAlign: 'center', fontSize: 30 }}>
          ביקורת אכ״א
        </AppText>
        <AppText muted style={{ textAlign: 'center' }}>
          הרבנות הצבאית · מערכת ביקורות
        </AppText>
      </View>

      <Card style={{ gap: 14 }}>
        <AppText variant="heading" style={{ textAlign: 'center' }}>
          כניסה למערכת
        </AppText>
        <AppText muted style={{ textAlign: 'center' }}>
          התחברות עם חשבון Google שהוגדר לך על ידי מנהל המערכת.
        </AppText>
        {error ? (
          <View style={[styles.error, { backgroundColor: colors.dangerSoft }]}>
            <AppText color={colors.danger} style={{ textAlign: 'center' }}>
              {error}
            </AppText>
          </View>
        ) : null}
        <Button title={loading ? 'מתחבר…' : 'התחברות עם Google'} icon="logo-google" size="lg" loading={loading} onPress={onSignIn} />
      </Card>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 20, justifyContent: 'space-between' },
  glow: { position: 'absolute', top: -160, alignSelf: 'center', width: 420, height: 420, borderRadius: 210, opacity: 0.7 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  logo: { width: 112, height: 112, marginBottom: 8 },
  error: { padding: 12, borderRadius: 12 },
})
