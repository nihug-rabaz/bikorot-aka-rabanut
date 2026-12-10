import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { useAppTheme } from '@/theme/theme-context'

export type IconName = ComponentProps<typeof Ionicons>['name']

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useAppTheme()
  return <Ionicons name={name} size={size} color={color ?? colors.text} />
}

type TextVariant = 'title' | 'heading' | 'body' | 'label' | 'caption'

const textStyles: Record<TextVariant, TextStyle> = {
  title: { fontSize: 26, fontWeight: '900' },
  heading: { fontSize: 18, fontWeight: '800' },
  body: { fontSize: 15, fontWeight: '400' },
  label: { fontSize: 14, fontWeight: '600' },
  caption: { fontSize: 12, fontWeight: '500' },
}

export function AppText({
  variant = 'body',
  muted,
  color,
  style,
  children,
  numberOfLines,
}: {
  variant?: TextVariant
  muted?: boolean
  color?: string
  style?: StyleProp<TextStyle>
  children: ReactNode
  numberOfLines?: number
}) {
  const { colors } = useAppTheme()
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[textStyles[variant], styles.text, { color: color ?? (muted ? colors.textMuted : colors.text) }, style]}>
      {children}
    </Text>
  )
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useAppTheme()
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>{children}</View>
  )
}

type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'danger'

/** Pressable with immediate press feedback and a built-in loading state (blocks double taps). */
export function Button({
  title,
  icon,
  variant = 'primary',
  loading,
  disabled,
  onPress,
  style,
  size = 'md',
}: {
  title?: string
  icon?: IconName
  variant?: ButtonVariant
  loading?: boolean
  disabled?: boolean
  onPress?: PressableProps['onPress']
  style?: StyleProp<ViewStyle>
  size?: 'md' | 'lg' | 'icon'
}) {
  const { colors } = useAppTheme()
  const bg =
    variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : variant === 'outline' ? colors.card : 'transparent'
  const fg = variant === 'primary' || variant === 'danger' ? colors.onPrimary : variant === 'ghost' ? colors.primary : colors.text
  const inactive = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      android_ripple={{ color: 'rgba(0,0,0,0.08)' }}
      style={({ pressed }) => [
        styles.button,
        size === 'lg' && styles.buttonLg,
        size === 'icon' && styles.buttonIcon,
        {
          backgroundColor: bg,
          borderColor: variant === 'outline' ? colors.border : 'transparent',
          opacity: disabled && !loading ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        style,
      ]}>
      {loading ? <ActivityIndicator size="small" color={fg} /> : icon ? <Icon name={icon} size={size === 'lg' ? 22 : 18} color={fg} /> : null}
      {title ? (
        <Text style={[styles.buttonText, size === 'lg' && { fontSize: 17 }, { color: fg }]} numberOfLines={1}>
          {title}
        </Text>
      ) : null}
    </Pressable>
  )
}

export function Field({
  label,
  error,
  style,
  ...input
}: TextInputProps & { label: string; error?: string; style?: StyleProp<ViewStyle> }) {
  const { colors } = useAppTheme()
  return (
    <View style={[{ gap: 6 }, style]}>
      <AppText variant="label">{label}</AppText>
      <TextInput
        placeholderTextColor={colors.textMuted}
        {...input}
        style={[
          styles.input,
          input.multiline && styles.inputMultiline,
          {
            color: input.editable === false ? colors.textMuted : colors.text,
            backgroundColor: input.editable === false ? colors.muted : colors.card,
            borderColor: error ? colors.danger : colors.border,
          },
        ]}
      />
      {error ? (
        <AppText variant="caption" color={colors.danger}>
          {error}
        </AppText>
      ) : null}
    </View>
  )
}

export function Badge({ label, tone }: { label: string; tone: 'draft' | 'sent' | 'locked' | 'admin' | 'pending' }) {
  const { colors } = useAppTheme()
  const map = {
    draft: { bg: colors.warningSoft, fg: colors.warning },
    sent: { bg: colors.successSoft, fg: colors.success },
    locked: { bg: colors.muted, fg: colors.textMuted },
    admin: { bg: colors.adminSoft, fg: colors.admin },
    pending: { bg: colors.primarySoft, fg: colors.primary },
  }[tone]
  return (
    <View style={[styles.badge, { backgroundColor: map.bg }]}>
      <Text style={{ color: map.fg, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  )
}

export function EmptyState({ icon, title, subtitle, action }: { icon: IconName; title: string; subtitle?: string; action?: ReactNode }) {
  const { colors } = useAppTheme()
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.muted }]}>
        <Icon name={icon} size={28} color={colors.textMuted} />
      </View>
      <AppText variant="heading" style={{ textAlign: 'center' }}>
        {title}
      </AppText>
      {subtitle ? (
        <AppText muted style={{ textAlign: 'center' }}>
          {subtitle}
        </AppText>
      ) : null}
      {action}
    </View>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string; count?: number }[]
  value: T
  onChange: (id: T) => void
}) {
  const { colors } = useAppTheme()
  return (
    <View style={[styles.segmented, { backgroundColor: colors.muted }]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.id === value
        return (
          <Pressable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.id)}
            style={({ pressed }) => [
              styles.segment,
              active && { backgroundColor: colors.card, shadowOpacity: 0.08 },
              { opacity: pressed ? 0.7 : 1 },
            ]}>
            <Text style={{ color: active ? colors.text : colors.textMuted, fontWeight: '700', fontSize: 14 }}>
              {o.label}
              {o.count !== undefined ? ` · ${o.count}` : ''}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { colors } = useAppTheme()
  return (
    <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
      <Icon name="cloud-offline-outline" color={colors.danger} />
      <AppText style={{ flex: 1 }} color={colors.danger}>
        {message}
      </AppText>
      {onRetry ? <Button title="נסה שוב" variant="ghost" onPress={onRetry} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  // 'auto' = natural alignment: follows the RTL layout (right side). An explicit 'right' is
  // mirrored to the left by React Native when RTL is on, so never hard-code it for text.
  text: { textAlign: 'auto', writingDirection: 'rtl' },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 16 },
  button: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonLg: { minHeight: 54, borderRadius: 14, paddingHorizontal: 20 },
  buttonIcon: { minHeight: 40, width: 40, paddingHorizontal: 0, borderRadius: 10 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 16, textAlign: 'right' },
  inputMultiline: { minHeight: 110, paddingTop: 12, textAlignVertical: 'top' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 48, paddingHorizontal: 24 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', padding: 4, borderRadius: 14, gap: 4 },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    shadowOpacity: 0,
  },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1 },
})
