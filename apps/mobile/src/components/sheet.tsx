import { useEffect, useState, type ReactNode } from 'react'
import { Animated, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAppTheme } from '@/theme/theme-context'
import { AppText, Icon, type IconName } from './ui'

/** Bottom sheet over a dimmed backdrop. Tap outside or the back button closes it. */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  visible: boolean
  onClose: () => void
  title?: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  const { colors } = useAppTheme()
  const insets = useSafeAreaInsets()
  const [anim] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!visible) return
    anim.setValue(0)
    Animated.spring(anim, { toValue: 1, useNativeDriver: true, damping: 22, stiffness: 220, mass: 0.8 }).start()
  }, [visible, anim])

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      {/* Android shrinks this container when the keyboard opens, so the sheet stays above it. */}
      <View style={styles.container}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="סגירה" />
      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.card,
            paddingBottom: insets.bottom + 12,
            maxHeight: '92%',
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [400, 0] }) }],
          },
        ]}>
        <View style={[styles.grabber, { backgroundColor: colors.border }]} />
        {title ? (
          <View style={styles.header}>
            <AppText variant="heading" numberOfLines={2}>
              {title}
            </AppText>
            {subtitle ? (
              <AppText variant="caption" muted numberOfLines={2}>
                {subtitle}
              </AppText>
            ) : null}
          </View>
        ) : null}
        <ScrollView style={{ flexShrink: 1 }} bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, gap: 4 }}>
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </Animated.View>
      </View>
    </Modal>
  )
}

export type SheetAction = {
  label: string
  description?: string
  icon: IconName
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger'
  onPress: () => void
}

/** One row of an action sheet: tinted icon tile, label and an optional explanation line. */
export function SheetRow({ action, onDone }: { action: SheetAction; onDone?: () => void }) {
  const { colors } = useAppTheme()
  const tone = {
    default: { fg: colors.text, bg: colors.muted },
    primary: { fg: colors.primary, bg: colors.primarySoft },
    success: { fg: colors.success, bg: colors.successSoft },
    warning: { fg: colors.warning, bg: colors.warningSoft },
    danger: { fg: colors.danger, bg: colors.dangerSoft },
  }[action.tone ?? 'default']
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        onDone?.()
        // Let the sheet close before the action opens its own dialog or screen.
        setTimeout(action.onPress, 180)
      }}
      android_ripple={{ color: 'rgba(0,0,0,0.06)' }}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.muted : 'transparent' }]}>
      <View style={[styles.rowIcon, { backgroundColor: tone.bg }]}>
        <Icon name={action.icon} size={20} color={tone.fg} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label" style={{ fontSize: 16 }} color={action.tone === 'danger' ? colors.danger : colors.text}>
          {action.label}
        </AppText>
        {action.description ? (
          <AppText variant="caption" muted>
            {action.description}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  )
}

type SheetRequest = { title: string; subtitle?: string; actions: SheetAction[] }
let present: ((req: SheetRequest) => void) | null = null

/** Opens the app-wide action sheet (rendered by <ActionSheetHost/> in the root layout). */
export function showActionSheet(req: SheetRequest) {
  present?.(req)
}

export function ActionSheetHost() {
  const [req, setReq] = useState<SheetRequest | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    present = (next) => {
      setReq(next)
      setVisible(true)
    }
    return () => {
      present = null
    }
  }, [])

  const close = () => setVisible(false)
  return (
    <Sheet visible={visible} onClose={close} title={req?.title} subtitle={req?.subtitle}>
      {req?.actions.map((a) => <SheetRow key={a.label} action={a} onDone={close} />)}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  container: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopStartRadius: 24,
    borderTopEndRadius: 24,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 24,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: 10 },
  header: { paddingHorizontal: 20, paddingBottom: 10, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11, paddingHorizontal: 8, borderRadius: 14 },
  rowIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 16, paddingTop: 10, gap: 8 },
})
