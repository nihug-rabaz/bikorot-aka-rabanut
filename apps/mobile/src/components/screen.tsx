import type { ReactNode } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/theme-context'
import { AppText } from './ui'

/** Scrollable tab screen with a large title header and pull-to-refresh. */
export function Screen({
  title,
  subtitle,
  action,
  children,
  refreshing,
  onRefresh,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  refreshing?: boolean
  onRefresh?: () => void
}) {
  const { colors } = useAppTheme()
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32 }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined
      }>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="title">{title}</AppText>
          {subtitle ? <AppText muted>{subtitle}</AppText> : null}
        </View>
        {action}
      </View>
      {children}
    </ScrollView>
  )
}

/** Placeholder rows shown on first load so the screen never looks frozen. */
export function SkeletonList({ rows = 5 }: { rows?: number }) {
  const { colors } = useAppTheme()
  return (
    <View style={{ gap: 12 }} accessibilityLabel="טוען">
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={[styles.skeleton, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.bar, { width: '45%', backgroundColor: colors.muted }]} />
          <View style={[styles.bar, { width: '75%', height: 10, backgroundColor: colors.muted }]} />
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  skeleton: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 10 },
  bar: { height: 14, borderRadius: 6 },
})
