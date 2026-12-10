import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'
import type { AuditRow } from '@/api/types'
import { AuditRowCard } from '@/components/audit-row'
import { Screen, SkeletonList } from '@/components/screen'
import { Button, EmptyState, ErrorBanner, Icon, Segmented } from '@/components/ui'
import { fromRow, useAuditActions } from '@/features/audit-actions'
import { isOpen } from '@/lib/format'
import { useFocusData } from '@/lib/use-async'
import { useUser } from '@/auth/auth-context'
import { useOutbox, withPending } from '@/offline/outbox'
import { useAppTheme } from '@/theme/theme-context'

type Tab = 'drafts' | 'sent' | 'all'

/** Shared by "הביקורות שלי" (own audits) and "היסטוריה" (all audits for admins). */
export function AuditListScreen({
  title,
  subtitle,
  load,
  initialTab = 'drafts',
}: {
  title: string
  subtitle: string
  load: () => Promise<AuditRow[]>
  initialTab?: Tab
}) {
  const { colors } = useAppTheme()
  const { data: serverData, error, refreshing, refresh } = useFocusData(load)
  const outbox = useOutbox()
  const user = useUser()
  // Saves still waiting on this device show up in the list right away.
  const data = useMemo(
    () => (serverData || outbox.length ? withPending(serverData ?? [], outbox, user.name) : null),
    [serverData, outbox, user.name],
  )
  const auditActions = useAuditActions({ onChanged: () => refresh(), onDeleted: () => refresh() })
  const [tab, setTab] = useState<Tab>(initialTab)
  const [query, setQuery] = useState('')

  const counts = useMemo(() => {
    const list = data ?? []
    return { drafts: list.filter(isOpen).length, sent: list.filter((a) => !isOpen(a)).length, all: list.length }
  }, [data])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (data ?? [])
      .filter((a) => (tab === 'drafts' ? isOpen(a) : tab === 'sent' ? !isOpen(a) : true))
      .filter(
        (a) =>
          !q ||
          a.unitName.toLowerCase().includes(q) ||
          a.rabbiName.toLowerCase().includes(q) ||
          a.inspectors.some((i) => i.name.toLowerCase().includes(q)),
      )
      .sort((a, b) =>
        tab === 'drafts'
          ? new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          : new Date(b.date).getTime() - new Date(a.date).getTime(),
      )
  }, [data, tab, query])

  return (
    <Screen
      title={title}
      subtitle={subtitle}
      refreshing={refreshing}
      onRefresh={refresh}
      action={<Button icon="add" size="icon" onPress={() => router.push({ pathname: '/audit/[id]', params: { id: 'new' } })} />}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { id: 'drafts', label: 'טיוטות', count: counts.drafts },
          { id: 'sent', label: 'נשלחו', count: counts.sent },
          { id: 'all', label: 'הכל', count: counts.all },
        ]}
      />
      <View style={[styles.search, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Icon name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="חיפוש לפי יחידה, רב או מבקר"
          placeholderTextColor={colors.textMuted}
          style={{ flex: 1, color: colors.text, fontSize: 16, textAlign: 'right', paddingVertical: 10 }}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      </View>

      {error && !data ? <ErrorBanner message={error} onRetry={refresh} /> : null}
      {!data && !error ? (
        <SkeletonList />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={query ? 'search-outline' : tab === 'drafts' ? 'create-outline' : 'file-tray-outline'}
          title={query ? 'לא נמצאו ביקורות תואמות' : tab === 'drafts' ? 'אין טיוטות פתוחות' : 'אין ביקורות להצגה'}
          subtitle={query ? 'נסה חיפוש אחר.' : undefined}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {visible.map((a) => {
            const target = fromRow(a, user.isAdmin)
            return (
              <AuditRowCard
                key={a.id}
                audit={a}
                showUpdated={tab === 'drafts'}
                actions={{
                  canDelete: target.canDelete,
                  busy: auditActions.busy?.id === a.id ? auditActions.busy.action : null,
                  onAction: (action) => auditActions.handlers[action](target),
                  onMenu: () => auditActions.openMenu(target),
                }}
              />
            )
          })}
        </View>
      )}
      {auditActions.sheets}
    </Screen>
  )
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 },
})
