import type { ReactNode } from 'react'
import { RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/theme-context'
import { AppText, Icon, type IconName } from './ui'

/** Scroll container for stack screens (the native header shows the title). */
export function StackScroll({ children, refreshing, onRefresh }: { children: ReactNode; refreshing?: boolean; onRefresh?: () => void }) {
  const { colors } = useAppTheme()
  const insets = useSafeAreaInsets()
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 32 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}>
      {children}
    </ScrollView>
  )
}

/** Hero strip at the top of admin screens. */
export function AdminHero({ icon, title, subtitle, children }: { icon: IconName; title: string; subtitle: string; children?: ReactNode }) {
  const { colors } = useAppTheme()
  return (
    <View style={[styles.hero, { backgroundColor: colors.primary }]}>
      <View style={styles.heroTop}>
        <View style={styles.heroIcon}>
          <Icon name={icon} size={22} color="#fff" />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="heading" color="#fff">
            {title}
          </AppText>
          <AppText variant="caption" color="rgba(255,255,255,0.85)">
            {subtitle}
          </AppText>
        </View>
      </View>
      {children}
    </View>
  )
}

export function HeroStat({ value, label }: { value: number | string; label: string }) {
  return (
    <View style={styles.heroStat}>
      <AppText variant="heading" color="#fff" style={{ fontSize: 22 }}>
        {value}
      </AppText>
      <AppText variant="caption" color="rgba(255,255,255,0.85)">
        {label}
      </AppText>
    </View>
  )
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const { colors } = useAppTheme()
  return (
    <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Icon name="search" size={18} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={{ flex: 1, color: colors.text, fontSize: 16, textAlign: 'right', paddingVertical: 10 }}
      />
    </View>
  )
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <AppText variant="label" muted style={{ marginTop: 4, marginHorizontal: 4 }}>
      {children}
    </AppText>
  )
}

const styles = StyleSheet.create({
  hero: { borderRadius: 20, padding: 16, gap: 14 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  heroStat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, gap: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 },
})
