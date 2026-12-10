import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import type { AuditRow } from '@/api/types'
import { formatDate, formatRelative, isOpen } from '@/lib/format'
import { useAppTheme } from '@/theme/theme-context'
import { AppText, Badge, Icon } from './ui'

export function AuditRowCard({ audit, showUpdated }: { audit: AuditRow; showUpdated?: boolean }) {
  const { colors } = useAppTheme()
  const open = isOpen(audit)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${audit.unitName}, ${open ? 'טיוטה' : 'נשלחה'}`}
      onPress={() => router.push({ pathname: '/audit/[id]', params: { id: audit.id } })}
      android_ripple={{ color: 'rgba(0,0,0,0.06)' }}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          transform: [{ scale: pressed ? 0.985 : 1 }],
          opacity: pressed ? 0.9 : 1,
        },
      ]}>
      <View style={[styles.stripe, { backgroundColor: open ? colors.warning : colors.success }]} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={styles.titleRow}>
          <AppText variant="label" style={{ fontSize: 16, flexShrink: 1 }} numberOfLines={1}>
            {audit.unitName || 'ללא שם יחידה'}
          </AppText>
          <Badge label={open ? 'טיוטה' : 'נשלחה'} tone={open ? 'draft' : 'sent'} />
          {audit.isLocked ? <Icon name="lock-closed" size={14} color={colors.textMuted} /> : null}
          {audit.pending ? <Icon name="cloud-upload-outline" size={16} color={colors.primary} /> : null}
        </View>
        <AppText variant="caption" muted numberOfLines={1}>
          {showUpdated ? `עודכן ${formatRelative(audit.updatedAt)}` : formatDate(audit.date)}
          {audit.rabbiName ? ` · ${audit.rabbiName}` : ''}
        </AppText>
        {audit.inspectors.length > 0 ? (
          <AppText variant="caption" muted numberOfLines={1}>
            {audit.inspectors.map((i) => i.name).join(', ')}
          </AppText>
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
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    paddingStart: 18,
    overflow: 'hidden',
  },
  stripe: { position: 'absolute', start: 0, top: 12, bottom: 12, width: 4, borderTopEndRadius: 4, borderBottomEndRadius: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  score: { maxWidth: 80, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10 },
})
