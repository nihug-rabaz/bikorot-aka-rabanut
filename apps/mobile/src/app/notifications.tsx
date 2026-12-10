import { useFocusEffect } from 'expo-router'
import { useCallback } from 'react'
import { Alert, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppText, Button, Card, EmptyState } from '@/components/ui'
import { formatRelative } from '@/lib/format'
import { clearInbox, markAllRead, useInbox } from '@/offline/inbox'
import { useAppTheme } from '@/theme/theme-context'

export default function NotificationsScreen() {
  const { colors } = useAppTheme()
  const insets = useSafeAreaInsets()
  const items = useInbox()

  // Opening the box marks everything read (when leaving, so new items still stand out now).
  useFocusEffect(
    useCallback(() => {
      return () => void markAllRead()
    }, []),
  )

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
      {items.length === 0 ? (
        <EmptyState icon="notifications-outline" title="אין הודעות" subtitle="כאן יופיעו עדכוני שליחה וסנכרון." />
      ) : (
        <>
          {items.map((n) => (
            <Card key={n.id} style={{ gap: 4 }}>
              <View style={styles.head}>
                {!n.read ? <View style={[styles.dot, { backgroundColor: colors.primary }]} /> : null}
                <AppText variant="label" style={{ flex: 1 }}>
                  {n.title}
                </AppText>
                <AppText variant="caption" muted>
                  {formatRelative(n.at)}
                </AppText>
              </View>
              <AppText muted>{n.body}</AppText>
            </Card>
          ))}
          <Button
            title="ניקוי כל ההודעות"
            variant="ghost"
            icon="trash-outline"
            onPress={() =>
              Alert.alert('לנקות את כל ההודעות?', undefined, [
                { text: 'ביטול', style: 'cancel' },
                { text: 'ניקוי', style: 'destructive', onPress: () => void clearInbox() },
              ])
            }
          />
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
})
