import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import type { SystemDashboard } from '@/api/types'
import { AuditRowCard } from '@/components/audit-row'
import { AppText, Card, EmptyState, Icon, type IconName } from '@/components/ui'
import { formatRelative } from '@/lib/format'
import { useAppTheme } from '@/theme/theme-context'

/** Admin "תמונת מערכת" view of the home tab: all audits of all inspectors. Mirrors the website. */
export function SystemDashboardView({ data }: { data: SystemDashboard }) {
  const { colors } = useAppTheme()
  const { stats } = data
  const maxTrend = Math.max(1, ...data.trend.map((t) => t.total))
  const scoreTotal = data.scores.reduce((s, r) => s + r.count, 0)
  const goHistory = () => router.navigate('/history')

  const cards: { label: string; value: number; hint: string; icon: IconName; color: string; soft: string }[] = [
    { label: 'סה״כ ביקורות', value: stats.total, hint: `${stats.sent} נשלחו`, icon: 'clipboard-outline', color: colors.primary, soft: colors.primarySoft },
    { label: 'פתוחות במערכת', value: stats.open, hint: 'של כל המבקרים', icon: 'folder-open-outline', color: colors.admin, soft: colors.adminSoft },
    { label: 'נשלחו החודש', value: stats.sentThisMonth, hint: `${stats.createdThisMonth} נפתחו החודש`, icon: 'send-outline', color: colors.success, soft: colors.successSoft },
    { label: 'תקועות מעל 3 ימים', value: stats.staleOpen, hint: 'טיוטות שלא עודכנו', icon: 'alarm-outline', color: colors.danger, soft: colors.dangerSoft },
  ]

  const scoreColor = (score: string) =>
    score.includes('לא') ? colors.danger : score.includes('גבולי') ? colors.warning : score.includes('תקין') ? colors.success : colors.primary

  return (
    <>
      <View style={styles.stats}>
        {cards.map((c) => (
          <Pressable
            key={c.label}
            onPress={goHistory}
            accessibilityRole="button"
            style={({ pressed }) => [styles.stat, { backgroundColor: colors.card, borderColor: colors.border, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
            <View style={[styles.statIcon, { backgroundColor: c.soft }]}>
              <Icon name={c.icon} size={18} color={c.color} />
            </View>
            <AppText variant="title" style={{ fontSize: 28 }}>
              {c.value}
            </AppText>
            <AppText variant="caption">{c.label}</AppText>
            <AppText variant="caption" muted>
              {c.hint}
            </AppText>
          </Pressable>
        ))}
      </View>

      <Card style={{ gap: 12 }}>
        <View style={styles.rowBetween}>
          <AppText variant="heading">ביקורות לפי חודש</AppText>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Legend color={colors.primary} label="נשלחו" />
            <Legend color={colors.primarySoft} label="טיוטות" />
          </View>
        </View>
        <View style={styles.chart} accessibilityLabel={data.trend.map((t) => `${t.label}: ${t.total}`).join(', ')}>
          {data.trend.map((t) => (
            <View key={t.month} style={styles.barCol}>
              <AppText variant="caption" style={{ fontWeight: '800', textAlign: 'center' }}>
                {t.total}
              </AppText>
              <View style={[styles.barTrack, { backgroundColor: colors.muted }]}>
                <View style={{ height: `${((t.total - t.sent) / maxTrend) * 100}%`, backgroundColor: colors.primarySoft }} />
                <View style={{ height: `${(t.sent / maxTrend) * 100}%`, backgroundColor: colors.primary }} />
              </View>
              <AppText variant="caption" muted style={{ textAlign: 'center' }}>
                {t.label}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <AppText variant="heading">ציון סופי בביקורות שנשלחו</AppText>
        {data.scores.length === 0 ? (
          <AppText muted>אין עדיין ציונים</AppText>
        ) : (
          data.scores.map((s) => (
            <View key={s.score} style={{ gap: 4 }}>
              <View style={styles.rowBetween}>
                <AppText variant="label">{s.score}</AppText>
                <AppText variant="caption" muted>
                  {s.count} · {Math.round((s.count / scoreTotal) * 100)}%
                </AppText>
              </View>
              <View style={[styles.progress, { backgroundColor: colors.muted }]}>
                <View style={{ width: `${(s.count / scoreTotal) * 100}%`, height: '100%', borderRadius: 4, backgroundColor: scoreColor(s.score) }} />
              </View>
            </View>
          ))
        )}
      </Card>

      <View style={styles.rowBetween}>
        <AppText variant="heading">ביקורות פתוחות במערכת</AppText>
        <Pressable onPress={goHistory} hitSlop={8}>
          <AppText variant="label" color={colors.primary}>
            הכל
          </AppText>
        </Pressable>
      </View>
      {data.openAudits.length === 0 ? (
        <Card>
          <EmptyState icon="checkmark-done-outline" title="אין ביקורות פתוחות במערכת" />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {data.openAudits.map((a) => (
            <AuditRowCard key={a.id} audit={a} showUpdated />
          ))}
        </View>
      )}

      <Card style={{ gap: 10 }}>
        <View style={{ gap: 2 }}>
          <AppText variant="heading">מבקרים פעילים</AppText>
          <AppText variant="caption" muted>
            {stats.activeInspectors} מבקרים פתחו ביקורות ב-30 הימים האחרונים
          </AppText>
        </View>
        {data.topInspectors.length === 0 ? (
          <AppText muted>אין פעילות ב-30 הימים האחרונים</AppText>
        ) : (
          data.topInspectors.map((i, idx) => (
            <View key={i.id} style={styles.inspectorRow}>
              <View style={[styles.rank, { backgroundColor: colors.primarySoft }]}>
                <AppText variant="label" color={colors.primary}>
                  {idx + 1}
                </AppText>
              </View>
              <AppText variant="label" style={{ flex: 1 }} numberOfLines={1}>
                {i.name}
              </AppText>
              <AppText variant="label" muted>
                {i.count}
              </AppText>
            </View>
          ))
        )}
      </Card>

      {data.recent.length > 0 ? (
        <Card style={{ gap: 10 }}>
          <AppText variant="heading">פעילות אחרונה במערכת</AppText>
          {data.recent.map((a) => (
            <Pressable
              key={a.id}
              onPress={() => router.push({ pathname: '/audit/[id]', params: { id: a.id } })}
              style={({ pressed }) => [styles.inspectorRow, { opacity: pressed ? 0.6 : 1 }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="label" numberOfLines={1}>
                  {a.unitName || 'ללא שם יחידה'}
                </AppText>
                <AppText variant="caption" muted numberOfLines={1}>
                  {a.creatorName ? `${a.creatorName} · ` : ''}עודכן {formatRelative(a.updatedAt)}
                </AppText>
              </View>
              <Icon name="chevron-back" size={16} color={colors.textMuted} />
            </Pressable>
          ))}
        </Card>
      ) : null}
    </>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <AppText variant="caption" muted>
        {label}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { flexGrow: 1, flexBasis: '45%', borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 2 },
  statIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 170 },
  barCol: { flex: 1, gap: 4 },
  barTrack: { height: 120, borderTopLeftRadius: 8, borderTopRightRadius: 8, overflow: 'hidden', justifyContent: 'flex-end' },
  progress: { height: 8, borderRadius: 4, overflow: 'hidden', flexDirection: 'row' },
  inspectorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rank: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
})
