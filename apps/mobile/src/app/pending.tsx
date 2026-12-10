import { notify } from '@/lib/alert'
import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppText, Button, Card, EmptyState, Icon } from '@/components/ui'
import { formatRelative } from '@/lib/format'
import { isLocalId, removeOutboxItem, useOutbox } from '@/offline/outbox'
import { sendBlocker, useNet, usePrefs } from '@/offline/state'
import { flushOutbox } from '@/offline/sync'
import { blockerText } from '@/offline/texts'
import { useAppTheme } from '@/theme/theme-context'

/** The device's send queue: what is waiting, why, and manual retry/remove. */
export default function PendingScreen() {
  const { colors } = useAppTheme()
  const insets = useSafeAreaInsets()
  const items = useOutbox()
  usePrefs()
  useNet()
  const blocker = sendBlocker()
  const [sending, setSending] = useState(false)

  const sendNow = async () => {
    setSending(true)
    try {
      const r = await flushOutbox()
      if (r.blocked) notify('לא נשלח', blockerText(sendBlocker()) ?? 'אין חיבור לשרת.')
      else if (r.failed) notify('חלק מהפעולות נכשלו', 'הפרטים מופיעים ליד כל פעולה.')
    } finally {
      setSending(false)
    }
  }

  const remove = (id: string, local: boolean) =>
    Alert.alert(
      'למחוק את הפעולה?',
      local ? 'הביקורת קיימת רק במכשיר הזה. מחיקה תמחק אותה לצמיתות.' : 'השינויים שלא נשלחו יימחקו. הגרסה שבשרת לא תשתנה.',
      [
        { text: 'ביטול', style: 'cancel' },
        { text: 'מחיקה', style: 'destructive', onPress: () => void removeOutboxItem(id) },
      ],
    )

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
      {items.length === 0 ? (
        <EmptyState icon="checkmark-done-outline" title="אין פעולות ממתינות" subtitle="כל מה שנשמר במכשיר כבר נשלח לשרת." />
      ) : (
        <>
          {blocker ? (
            <View style={[styles.note, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}>
              <Icon name="cloud-offline-outline" color={colors.warning} />
              <AppText style={{ flex: 1 }}>{blockerText(blocker)}</AppText>
            </View>
          ) : null}
          <Button title={`שלח עכשיו (${items.length})`} icon="cloud-upload-outline" size="lg" loading={sending} onPress={() => void sendNow()} />
          {items.map((item) => {
            const local = isLocalId(item.auditId)
            const d = item.payload.generalDetails
            return (
              <Card key={item.id} style={{ gap: 8 }}>
                <View style={styles.head}>
                  <Icon name={local ? 'add-circle-outline' : 'create-outline'} color={colors.primary} />
                  <AppText variant="label" style={{ flex: 1, fontSize: 16 }} numberOfLines={1}>
                    {d.unitName || 'ללא שם יחידה'}
                  </AppText>
                  <AppText variant="caption" muted>
                    {local ? 'ביקורת חדשה' : 'עדכון'}
                  </AppText>
                </View>
                <AppText variant="caption" muted>
                  נשמר במכשיר {formatRelative(item.updatedAt)}
                  {d.rabbiName ? ` · ${d.rabbiName}` : ''}
                </AppText>
                {item.lastError ? (
                  <AppText variant="caption" color={colors.danger}>
                    ניסיון שליחה נכשל ({item.attempts}): {item.lastError}
                  </AppText>
                ) : null}
                <View style={styles.actions}>
                  <Button title="פתיחה" variant="outline" icon="open-outline" onPress={() => router.push({ pathname: '/audit/[id]', params: { id: item.auditId } })} style={{ flex: 1 }} />
                  <Button title="מחיקה" variant="ghost" icon="trash-outline" onPress={() => remove(item.id, local)} />
                </View>
              </Card>
            )
          })}
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
})
