import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native'
import type { Criterion, GeneralDetails, InspectorOption } from '@/api/types'
import { AppText, Card, Field, Icon, type IconName } from '@/components/ui'
import { formatDate } from '@/lib/format'
import { formatHebrewDate } from '@/lib/hebrew-date'
import { useAppTheme } from '@/theme/theme-context'

type Option = { value: string; label: string; icon: IconName; tone: 'success' | 'danger' | 'warning' }

const RADIO_OPTIONS: Option[] = [
  { value: 'תקין', label: 'תקין', icon: 'checkmark-circle', tone: 'success' },
  { value: 'לא תקין', label: 'לא תקין', icon: 'close-circle', tone: 'danger' },
  { value: 'לא רלוונטי', label: 'ל״ר', icon: 'remove-circle', tone: 'warning' },
]

const SCORE_OPTIONS: Option[] = [
  { value: 'תקין', label: 'תקין', icon: 'checkmark-circle', tone: 'success' },
  { value: 'תקין גבולי', label: 'תקין גבולי', icon: 'alert-circle', tone: 'warning' },
  { value: 'לא תקין', label: 'לא תקין', icon: 'close-circle', tone: 'danger' },
]

function OptionButtons({ options, value, onChange }: { options: Option[]; value: string | null | undefined; onChange: (v: string) => void }) {
  const { colors } = useAppTheme()
  const toneColor = { success: colors.success, danger: colors.danger, warning: colors.warning }
  const toneSoft = { success: colors.successSoft, danger: colors.dangerSoft, warning: colors.warningSoft }
  return (
    <View style={styles.options} accessibilityRole="radiogroup">
      {options.map((o) => {
        const active = value === o.value
        const c = toneColor[o.tone]
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={o.value}
            onPress={() => onChange(active ? '' : o.value)}
            style={({ pressed }) => [
              styles.option,
              {
                borderColor: active ? c : colors.border,
                backgroundColor: active ? c : pressed ? toneSoft[o.tone] : colors.card,
                transform: [{ scale: pressed ? 0.95 : 1 }],
              },
            ]}>
            <Icon name={o.icon} size={24} color={active ? '#fff' : c} />
            <AppText variant="label" color={active ? '#fff' : colors.text} style={{ textAlign: 'center' }}>
              {o.label}
            </AppText>
          </Pressable>
        )
      })}
    </View>
  )
}

export function CriterionField({
  criterion,
  value,
  comment,
  readOnly,
  onValue,
  onComment,
}: {
  criterion: Criterion
  value: string | null | undefined
  comment: string | null | undefined
  readOnly: boolean
  onValue: (v: string) => void
  onComment: (v: string) => void
}) {
  const { colors } = useAppTheme()
  const multilineStyle = [styles.textarea, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card }]

  return (
    <Card style={{ gap: 12 }}>
      <AppText variant="label" style={{ fontSize: 16 }}>
        {criterion.label}
      </AppText>

      {criterion.type === 'RADIO' || criterion.type === 'SCORE' ? (
        readOnly ? (
          <AppText muted>{value || '—'}</AppText>
        ) : (
          <OptionButtons options={criterion.type === 'RADIO' ? RADIO_OPTIONS : SCORE_OPTIONS} value={value} onChange={onValue} />
        )
      ) : readOnly ? (
        <AppText>{value || '—'}</AppText>
      ) : (
        <TextInput
          multiline
          value={value ?? ''}
          onChangeText={onValue}
          placeholder="הזן טקסט כאן…"
          placeholderTextColor={colors.textMuted}
          style={[...multilineStyle, { minHeight: 180 }]}
        />
      )}

      {criterion.type === 'RADIO' ? (
        readOnly ? (
          comment ? (
            <AppText muted>הערות: {comment}</AppText>
          ) : null
        ) : (
          <TextInput
            multiline
            value={comment ?? ''}
            onChangeText={onComment}
            placeholder="הוסף הערה…"
            placeholderTextColor={colors.textMuted}
            style={multilineStyle}
          />
        )
      ) : null}
    </Card>
  )
}

const GENERAL_FIELDS: { key: keyof GeneralDetails; label: string; placeholder: string; numeric?: boolean }[] = [
  { key: 'unitName', label: 'שם היחידה', placeholder: 'הזן שם יחידה' },
  { key: 'rabbiName', label: 'שם המבוקר', placeholder: 'הזן שם מבוקר' },
  { key: 'rabbiRank', label: 'דרגת המבוקר', placeholder: 'הזן דרגת מבוקר' },
  { key: 'rabbiSeniority', label: 'ותק המבוקר', placeholder: '0', numeric: true },
  { key: 'rabbiIdNumber', label: 'מ.א. המבוקר', placeholder: 'הזן מ.א.' },
  { key: 'ncoName', label: 'שם נגד/אזרח מכ״ש', placeholder: 'הזן שם' },
  { key: 'ncoRank', label: 'דרגת נגד/אזרח מכ״ש', placeholder: 'הזן דרגה' },
  { key: 'ncoSeniority', label: 'ותק נגד/אזרח מכ״ש', placeholder: '0', numeric: true },
  { key: 'ncoIdNumber', label: 'מ.א. נגד/אזרח מכ״ש', placeholder: 'הזן מ.א.' },
]

export function GeneralDetailsSection({
  details,
  onChange,
  inspectors,
  selectedInspectorIds,
  onToggleInspector,
  readOnly,
}: {
  details: GeneralDetails
  onChange: (patch: Partial<GeneralDetails>) => void
  inspectors: InspectorOption[]
  selectedInspectorIds: string[]
  onToggleInspector: (id: string) => void
  readOnly: boolean
}) {
  const { colors, scheme } = useAppTheme()
  const date = new Date(details.date)

  const openAndroidPicker = () =>
    DateTimePickerAndroid.open({
      value: date,
      mode: 'date',
      onValueChange: (_e, d) => onChange({ date: d.toISOString() }),
    })

  return (
    <View style={{ gap: 14 }}>
      <Card style={{ gap: 14 }}>
        <AppText variant="label">תאריך הביקורת</AppText>
        {readOnly ? (
          <AppText>{formatDate(details.date)}</AppText>
        ) : Platform.OS === 'ios' ? (
          <DateTimePicker
            value={date}
            mode="date"
            display="compact"
            locale="he-IL"
            themeVariant={scheme}
            onValueChange={(_e, d) => onChange({ date: d.toISOString() })}
            style={{ alignSelf: 'flex-start' }}
          />
        ) : (
          <Pressable
            onPress={openAndroidPicker}
            style={({ pressed }) => [styles.dateButton, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
            <Icon name="calendar-outline" color={colors.primary} />
            <AppText>{formatDate(details.date)}</AppText>
          </Pressable>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -6 }}>
          <Icon name="moon-outline" size={14} color={colors.textMuted} />
          <AppText variant="caption" muted>
            {formatHebrewDate(details.date)}
          </AppText>
        </View>

        {GENERAL_FIELDS.map((f) => (
          <Field
            key={f.key}
            label={f.label}
            placeholder={f.placeholder}
            editable={!readOnly}
            keyboardType={f.numeric ? 'number-pad' : 'default'}
            value={f.numeric ? String(details[f.key] || '') : String(details[f.key] ?? '')}
            onChangeText={(t) => onChange({ [f.key]: f.numeric ? Number(t.replace(/\D/g, '')) || 0 : t } as Partial<GeneralDetails>)}
          />
        ))}
      </Card>

      <Card style={{ gap: 12 }}>
        <AppText variant="label">מבקרים בביקורת</AppText>
        <View style={styles.chips}>
          {inspectors.map((i) => {
            const active = selectedInspectorIds.includes(i.id)
            if (readOnly && !active) return null
            return (
              <Pressable
                key={i.id}
                disabled={readOnly}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: active }}
                onPress={() => onToggleInspector(i.id)}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.card,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}>
                {active ? <Icon name="checkmark" size={14} color={colors.primary} /> : null}
                <AppText variant="label" color={active ? colors.primary : colors.text}>
                  {i.name}
                </AppText>
              </Pressable>
            )
          })}
        </View>
      </Card>
    </View>
  )
}

const styles = StyleSheet.create({
  options: { flexDirection: 'row', gap: 8 },
  option: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 12, borderRadius: 12, borderWidth: 2 },
  textarea: { minHeight: 80, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 16, textAlign: 'right', textAlignVertical: 'top' },
  dateButton: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 12, padding: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
})
