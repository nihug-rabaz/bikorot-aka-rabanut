/**
 * Hebrew (Jewish) calendar date, computed here because Hermes on Android does not reliably support
 * Intl's "hebrew" calendar. Arithmetic follows Reingold & Dershowitz, "Calendrical Calculations".
 * Output matches the website (lib/hebrew-date.ts): "א בטבת התשפ״ז".
 */

const HEBREW_EPOCH = -1373427 // fixed (R.D.) day of 1 Tishrei, year 1
const RD_UNIX_EPOCH = 719163 // fixed day of 1970-01-01

const isLeapYear = (y: number) => (7 * y + 1) % 19 < 7

function elapsedDays(y: number) {
  const months = Math.floor((235 * y - 234) / 19)
  const parts = 12084 + 13753 * months
  const day = months * 29 + Math.floor(parts / 25920)
  return (3 * (day + 1)) % 7 < 3 ? day + 1 : day
}

function yearDelay(y: number) {
  const ny0 = elapsedDays(y - 1)
  const ny1 = elapsedDays(y)
  const ny2 = elapsedDays(y + 1)
  if (ny2 - ny1 === 356) return 2
  if (ny1 - ny0 === 382) return 1
  return 0
}

const newYear = (y: number) => HEBREW_EPOCH + elapsedDays(y) + yearDelay(y)

/** Month names in civil order starting from Tishrei; the Adar months depend on the year. */
function monthsOf(y: number): { name: string; days: number }[] {
  const yearLength = newYear(y + 1) - newYear(y)
  const longCheshvan = yearLength % 10 === 5
  const shortKislev = yearLength % 10 === 3
  const adar = isLeapYear(y)
    ? [
        { name: 'אדר א׳', days: 30 },
        { name: 'אדר ב׳', days: 29 },
      ]
    : [{ name: 'אדר', days: 29 }]
  return [
    { name: 'תשרי', days: 30 },
    { name: 'חשוון', days: longCheshvan ? 30 : 29 },
    { name: 'כסלו', days: shortKislev ? 29 : 30 },
    { name: 'טבת', days: 29 },
    { name: 'שבט', days: 30 },
    ...adar,
    { name: 'ניסן', days: 30 },
    { name: 'אייר', days: 29 },
    { name: 'סיוון', days: 30 },
    { name: 'תמוז', days: 29 },
    { name: 'אב', days: 30 },
    { name: 'אלול', days: 29 },
  ]
}

/** Calendar date in Israel (the Hebrew date changes at midnight here, like the website). */
function israelYmd(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(date)
    .split('-')
    .map(Number)
  return { y: parts[0], m: parts[1], d: parts[2] }
}

export function toHebrewDate(date: Date) {
  const { y: gy, m: gm, d: gd } = israelYmd(date)
  const fixed = Math.floor(Date.UTC(gy, gm - 1, gd) / 86400000) + RD_UNIX_EPOCH
  let year = Math.floor((fixed - HEBREW_EPOCH) / 365.2468) + 1
  while (newYear(year + 1) <= fixed) year++
  while (newYear(year) > fixed) year--
  let day = fixed - newYear(year) + 1
  for (const month of monthsOf(year)) {
    if (day <= month.days) return { day, month: month.name, year }
    day -= month.days
  }
  return { day, month: 'אלול', year }
}

/** Hebrew numerals (gematria) with gershayim, e.g. 787 → תשפ״ז, 15 → ט״ו. */
export function hebrewNumeral(num: number) {
  let n = num % 1000
  if (n <= 0) return ''
  const units = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט']
  const tens = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ']
  const hundreds = ['', 'ק', 'ר', 'ש', 'ת']
  let out = ''
  let h = Math.floor(n / 100)
  while (h > 4) {
    out += 'ת'
    h -= 4
  }
  out += hundreds[h]
  n %= 100
  if (n === 15) out += 'טו'
  else if (n === 16) out += 'טז'
  else out += tens[Math.floor(n / 10)] + units[n % 10]
  return out.length > 1 ? `${out.slice(0, -1)}״${out.slice(-1)}` : out
}

/** "א בטבת התשפ״ז" */
export function formatHebrewDate(date: Date | string) {
  const h = toHebrewDate(new Date(date))
  return `${hebrewNumeral(h.day)} ב${h.month} ה${hebrewNumeral(h.year)}`
}

const WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר']

/** "יום שישי · 11 בדצמבר 2026" (Israel time). */
export function formatLongGregorian(date: Date | string) {
  const d = new Date(date)
  const { y, m, d: day } = israelYmd(d)
  const weekday = new Date(Date.UTC(y, m - 1, day)).getUTCDay()
  return `יום ${WEEKDAYS[weekday]} · ${day} ב${MONTHS[m - 1]} ${y}`
}
