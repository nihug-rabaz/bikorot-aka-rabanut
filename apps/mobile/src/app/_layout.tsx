import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { I18nManager, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AuthProvider, useAuth } from '@/auth/auth-context'
import { AppText, Button, EmptyState } from '@/components/ui'
import { AppThemeProvider, useAppTheme } from '@/theme/theme-context'

// Hebrew UI: production builds are forced RTL by the expo-localization plugin (app.json).
// In Expo Go this applies from the next app launch.
if (!I18nManager.isRTL) {
  I18nManager.allowRTL(true)
  I18nManager.forceRTL(true)
}

SplashScreen.preventAutoHideAsync()

function RootNavigator() {
  const { state, restore } = useAuth()
  const { colors, scheme } = useAppTheme()

  useEffect(() => {
    if (state.status !== 'loading') void SplashScreen.hideAsync()
  }, [state.status])

  const navTheme = scheme === 'dark' ? DarkTheme : DefaultTheme
  const theme = {
    ...navTheme,
    colors: { ...navTheme.colors, background: colors.background, card: colors.card, text: colors.text, primary: colors.primary, border: colors.border },
  }

  if (state.status === 'loading') return <View style={{ flex: 1, backgroundColor: colors.background }} />

  if (state.status === 'offline') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.background }}>
        <EmptyState
          icon="cloud-offline-outline"
          title="אין חיבור לשרת"
          subtitle="לא הצלחנו להתחבר. בדוק את החיבור לאינטרנט ונסה שוב."
          action={<Button title="נסה שוב" icon="refresh" onPress={() => void restore()} style={{ marginTop: 8 }} />}
        />
        <AppText variant="caption" muted style={{ textAlign: 'center' }}>
          {' '}
        </AppText>
      </View>
    )
  }

  const signedIn = state.status === 'signedIn'
  return (
    <ThemeProvider value={theme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="audit/[id]" options={{ headerShown: true, title: '', headerBackTitle: 'חזרה' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  )
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  )
}
