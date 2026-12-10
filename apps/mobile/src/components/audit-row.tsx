import { router } from 'expo-router'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import type { AuditRow } from '@/api/types'
import type { AuditAction } from '@/features/audit-actions'
import { formatDate, formatRelative, isOpen } from '@/lib/format'
import { useAppTheme } from '@/theme/theme-context'
import { AppText, Badge, Icon, type IconName } from './ui'

type RowActions = {
  canDelete: boolean
  busy: AuditAction | null
  onAction: (action: AuditAction) => void
  onMenu: () => void
}

export function AuditRowCard({ audit, showUpdated, actions }: { audit: AuditRow; showUpdated?: boolean; actions?: RowActions }) {
  const { colors } = useAppTheme()
  const open = isOpen(audit)
  const stripe = open ? colors.warning : audit.isLocked ? colors.textMuted : colors.success
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, opacity: actions?.busy === 'delete' ? 0.5 : 1 }]}>
      <View style={[styles.stripe, { backgroundColor: stripe }]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${audit.unitName}, ${open ? 'טיוטה' : 'נשלחה'}`}
        accessibilityHint={actions ? 'לחיצה ארוכה לתפריט פעולות' : undefined}
        onPress={() => router.push({ pathname: '/audit/[id]', params: { id: audit.id } })}
        onLongPress={actions?.onMenu}
        delayLongPress={350}
        android_ripple={{ color: 'rgba(0,0,0,0.06)' }}
        style={({ pressed }) => [styles.main, { opacity: pressed ? 0.85 : 1 }]}>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.titleRow}>
            <AppText variant="label" style={{ fontSize: 16, flexShrink: 1 }} numberOfLines={1}>
              {audit.unitName || 'ללא שם יחידה'}
            </AppText>
            {audit.isLocked ? <Badge label="נעולה" tone="locked" /> : <Badge label={open ? 'טיוטה' : 'נשלחה'} tone={open ? 'draft' : 'sent'} />}
            {audit.pending ? <Icon name="cloud-upload-outline" size={16} color={colors.primary} /> : null}
          </View>
          <AppText variant="caption" muted numberOfLines={1}>
            {showUpdated ? `עודכן ${formatRelative(audit.updatedAt)}` : formatDate(audit.date)}
            {audit.rabbiName ? ` · רב: ${audit.rabbiName}` : ''}
          </AppText>
          {audit.inspectors.length > 0 ? (
            <View style={styles.people}>
              <Icon name="people-outline" size={13} color={colors.textMuted} />
              <AppText variant="caption" muted numberOfLines={1} style={{ flexShrink: 1 }}>
                {audit.inspectors.map((i) => i.name).join(', ')}
              </AppText>
            </View>
          ) : null}
        </View>
        {audit.finalScore ? (
          <View style={[styles.score, { backgroundColor: colors.primarySoft }]}>
            <AppText variant="caption" color={colors.primary} style={{ fontWeight: '800', textAlign: 'center' }} numberOfLines={2}>
              {audit.finalScore}
            </AppText>
          </View>
        ) : (
          <Icon name="chevron-back" size={18} color={colors.textMuted} />
        )}
      </Pressable>

      {actions ? (
        <View style={[styles.bar, { borderColor: colors.border }]}>
          <ActionButton icon="people-outline" label="שיתוף" color={colors.primary} busy={actions.busy === 'share'} onPress={() => actions.onAction('share')} />
          <ActionButton icon="play" label={open ? 'המשך' : 'החזר לטיוטה'} color={colors.success} busy={actions.busy === 'resume'} onPress={() => actions.onAction('resume')} />
          <ActionButton icon="document-text-outline" label="Word" color={colors.text} busy={actions.busy === 'export'} onPress={() => actions.onAction('export')} />
          <ActionButton
            icon={audit.isLocked ? 'lock-closed' : 'lock-open-outline'}
            label={audit.isLocked ? 'פתח' : 'נעל'}
            color={audit.isLocked ? colors.danger : colors.success}
            busy={actions.busy === 'lock'}
            onPress={() => actions.onAction('lock')}
          />
          {actions.canDelete ? (
            <ActionButton icon="trash-outline" label="מחק" color={colors.danger} busy={actions.busy === 'delete'} onPress={() => actions.onAction('delete')} />
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

function ActionButton({ icon, label, color, busy, onPress }: { icon: IconName; label: string; color: string; busy: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      disabled={busy}
      onPress={onPress}
      hitSlop={4}
      android_ripple={{ color: 'rgba(0,0,0,0.08)', borderless: true, radius: 32 }}
      style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
      {busy ? <ActivityIndicator size="small" color={color} /> : <Icon name={icon} size={19} color={color} />}
      <AppText variant="caption" muted numberOfLines={1} style={{ fontSize: 11 }}>
        {label}
      </AppText>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  main: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, paddingStart: 18 },
  stripe: { position: 'absolute', start: 0, top: 12, bottom: 12, width: 4, borderTopEndRadius: 4, borderBottomEndRadius: 4, zIndex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  people: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  score: { maxWidth: 80, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10 },
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 6, paddingHorizontal: 6 },
  action: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 4, minHeight: 44 },
})
