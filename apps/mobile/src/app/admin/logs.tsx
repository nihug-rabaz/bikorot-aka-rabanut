import { Stack } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { AdminHero, SectionLabel, StackScroll } from '@/components/admin-ui'
import { AppText, Button, Card, Icon, Segmented } from '@/components/ui'
import { notify, toast } from '@/lib/alert'
import { downloadToCache, forgetSaveFolder, saveFileToDevice, shareFile } from '@/lib/files'
import { canReachServer } from '@/offline/state'
import { useAppTheme } from '@/theme/theme-context'

type Days = '1' | '7' | '14' | '30'
type Format = 'csv' | 'jsonl'

const MIME: Record<Format, string> = { csv: 'text/csv', jsonl: 'application/x-ndjson' }

export default function AdminLogsScreen() {
  const { colors } = useAppTheme()
  const [days, setDays] = useState<Days>('30')
  const [format, setFormat] = useState<Format>('csv')
  const [busy, setBusy] = useState<'save' | 'share' | null>(null)

  const run = async (mode: 'save' | 'share', chooseFolder = false) => {
    if (!canReachServer()) {
      notify('אין חיבור לשרת', 'הורדת לוגים דורשת חיבור לאינטרנט.')
      return
    }
    setBusy(mode)
    try {
      const stamp = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date())
      const file = await downloadToCache(`/admin/logs?days=${days}&format=${format}`, `app-logs-${days}d-${stamp}.${format}`)
      if (mode === 'share') await shareFile(file, MIME[format], 'שיתוף קובץ הלוגים')
      else if (await saveFileToDevice(file, MIME[format], { chooseFolder })) toast('קובץ הלוגים נשמר במכשיר')
    } catch (e) {
      notify('ההורדה נכשלה', e instanceof Error ? e.message : 'נסה שוב.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'הורדת לוגים' }} />
      <StackScroll>
        <AdminHero icon="document-attach" title="הורדת לוגים" subtitle="יומן הפעולות במערכת: התחברויות, שמירות, שינויים וחסימות. נשמר עד 30 יום." />

        <SectionLabel>טווח זמן</SectionLabel>
        <Segmented
          value={days}
          onChange={setDays}
          options={[
            { id: '1', label: 'יום' },
            { id: '7', label: 'שבוע' },
            { id: '14', label: 'שבועיים' },
            { id: '30', label: '30 יום' },
          ]}
        />

        <SectionLabel>פורמט</SectionLabel>
        <Segmented
          value={format}
          onChange={setFormat}
          options={[
            { id: 'csv', label: 'CSV (אקסל)' },
            { id: 'jsonl', label: 'JSONL (טכני)' },
          ]}
        />

        <Card style={{ gap: 10, marginTop: 4 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <Icon name="information-circle-outline" color={colors.primary} />
            <AppText variant="caption" muted style={{ flex: 1 }}>
              {format === 'csv'
                ? 'קובץ CSV נפתח באקסל ובגוגל שיטס, עם עמודות: זמן, רמה, אירוע, סטטוס, משתמש, ישות והודעה.'
                : 'JSONL — שורת JSON לכל אירוע, לניתוח טכני.'}
            </AppText>
          </View>
        </Card>

        <Button title="הורדה למכשיר" icon="download-outline" size="lg" loading={busy === 'save'} disabled={!!busy} onPress={() => void run('save')} />
        <Button title="ייצוא ושיתוף" icon="share-social-outline" size="lg" variant="outline" loading={busy === 'share'} disabled={!!busy} onPress={() => void run('share')} />
        <Button
          title="שמירה לתיקייה אחרת…"
          icon="folder-open-outline"
          variant="ghost"
          disabled={!!busy}
          onPress={() => {
            void forgetSaveFolder()
            void run('save', true)
          }}
        />
      </StackScroll>
    </>
  )
}
