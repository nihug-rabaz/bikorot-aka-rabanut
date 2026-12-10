import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { endpoints } from '@/api/endpoints'
import { AuditRowCard } from '@/components/audit-row'
import { Screen, SkeletonList } from '@/components/screen'
import { AppText, Button, Card, EmptyState, ErrorBanner, Icon, type IconName } from '@/components/ui'
import { greeting } from '@/lib/format'
import { useFocusData } from '@/lib/use-async'
import { useUser } from '@/auth/auth-context'
import { useOutbox, withPending } from '@/offline/outbox'
import { sendBlocker, useNet, usePrefs } from '@/offline/state'
import { useAppTheme } from '@/theme/theme-context'

function Stat({ label, value, icon, color, soft, onPress }: { label: string; value: number | string; icon: IconName; color: string; soft: string; onPress: () => void }) {
  const { colors } = useAppTheme()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.stat,
        { backgroundColor: colors.card, borderColor: colors.border, transform: [{ scale: pressed ? 0.97 : 1 }] },
      ]}>
      <View style={[styles.statIcon, { backgroundColor: soft }]}>
        <Icon name={icon} size={18} color={color} />
      </View>
      <AppText variant="title" style={{ fontSize: 28 }}>
        {value}
      </AppText>
      <AppText variant="caption" muted>
        {label}
      </AppText>
    </Pressable>
  )
}

export default function HomeScreen() {
  const { colors } = useAppTheme()
  const { data, error, refreshing, refresh } = useFocusData(endpoints.dashboard)
  const firstName = data?.name.split(' ')[0] ?? ''
  const user = useUser()
  const outbox = useOutbox()
  usePrefs()
  const net = useNet()
  const blocker = sendBlocker()
  const offline = blocker === 'manualOffline' || !net.connected
  const openAudits = data ? withPending(data.openAudits, outbox, user.name) : []

  return (
    <Screen title={`${greeting()}${firstName ? `, ${firstName}` : ''}`} subtitle="ביקורת אכ״א · הרבנות הצבאית" refreshing={refreshing} onRefresh={refresh}>
      {error && !data ? <ErrorBanner message={error} onRetry={refresh} /> : null}

      <Pressable
        onPress={() => router.push({ pathname: '/audit/[id]', params: { id: 'new' } })}
        accessibilityRole="button"
        style={({ pressed }) => [styles.hero, { backgroundColor: colors.primary, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <AppText variant="heading" color="#fff">
            ביקורת חדשה
          </AppText>
          <AppText color="rgba(255,255,255,0.85)">
            {data ? (data.stats.openDrafts > 0 ? `יש לך ${data.stats.openDrafts} טיוטות פתוחות` : 'אין טיוטות פתוחות') : 'התחלת טופס ביקורת'}
          </AppText>
        </View>
        <View style={styles.heroIcon}>
          <Icon name="add" size={28} color={colors.primary} />
        </View>
      </Pressable>

      {outbox.length > 0 || offline ? (
        <Pressable
          onPress={() => router.push('/pending')}
          style={[styles.reminder, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
          <Icon name={outbox.length > 0 ? 'cloud-upload-outline' : 'cloud-offline-outline'} color={colors.primary} />
          <AppText style={{ flex: 1 }}>
            {outbox.length === 1
              ? 'ביקורת אחת שמורה במכשיר וממתינה לשליחה'
              : outbox.length > 1
                ? `${outbox.length} ביקורות שמורות במכשיר וממתינות לשליחה`
                : 'עובדים ללא חיבור — שמירות יישמרו במכשיר'}
            {outbox.length > 0 && blocker ? ' (השליחה ממתינה)' : ''}
          </AppText>
          <Icon name="chevron-back" size={18} color={colors.primary} />
        </Pressable>
      ) : null}

      {data && data.staleDrafts > 0 ? (
        <Pressable
          onPress={() => router.navigate('/my-audits')}
          style={[styles.reminder, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}>
          <Icon name="time-outline" color={colors.warning} />
          <AppText style={{ flex: 1 }}>
            יש {data.staleDrafts} טיוטות שלא עודכנו יותר מ-3 ימים.
          </AppText>
          <AppText variant="label" color={colors.warning}>
            להשלמה
          </AppText>
        </Pressable>
      ) : null}

      {!data ? (
        <SkeletonList rows={4} />
      ) : (
        <>
          <View style={styles.stats}>
            <Stat label="טיוטות פתוחות" value={data.stats.openDrafts} icon="create-outline" color={colors.warning} soft={colors.warningSoft} onPress={() => router.navigate('/my-audits')} />
            <Stat label="נשלחו החודש" value={data.stats.sentThisMonth} icon="checkmark-circle-outline" color={colors.success} soft={colors.successSoft} onPress={() => router.navigate('/my-audits')} />
            <Stat label="סה״כ שלי" value={data.stats.totalMine} icon="clipboard-outline" color={colors.primary} soft={colors.primarySoft} onPress={() => router.navigate('/my-audits')} />
            {data.stats.systemOpen !== null ? (
              <Stat label="פתוחות במערכת" value={data.stats.systemOpen} icon="folder-open-outline" color={colors.admin} soft={colors.adminSoft} onPress={() => router.navigate('/history')} />
            ) : null}
          </View>

          <View style={styles.sectionHeader}>
            <AppText variant="heading">{data.isAdmin ? 'ביקורות פתוחות במערכת' : 'הטיוטות שלי'}</AppText>
            <Button title="הכל" variant="ghost" onPress={() => router.navigate(data.isAdmin ? '/history' : '/my-audits')} />
          </View>
          {openAudits.length === 0 ? (
            <Card>
              <EmptyState icon="checkmark-done-outline" title="אין ביקורות פתוחות" subtitle="כל הביקורות הושלמו ונשלחו." />
            </Card>
          ) : (
            <View style={{ gap: 10 }}>
              {openAudits.map((a) => (
                <AuditRowCard key={a.id} audit={a} showUpdated />
              ))}
            </View>
          )}

          {data.recent.length > 0 ? (
            <>
              <AppText variant="heading">פעילות אחרונה</AppText>
              <View style={{ gap: 10 }}>
                {data.recent.map((a) => (
                  <AuditRowCard key={a.id} audit={a} showUpdated />
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20, borderRadius: 20 },
  heroIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  reminder: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { flexGrow: 1, flexBasis: '45%', borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 4 },
  statIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
})
