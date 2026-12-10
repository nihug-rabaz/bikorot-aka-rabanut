import type { sendBlocker } from './state'

type Blocker = ReturnType<typeof sendBlocker>

export function blockerText(blocker: Blocker): string | null {
  switch (blocker) {
    case 'manualOffline':
      return 'מצב אופליין ידני פעיל — הכל נשמר במכשיר ולא נשלח.'
    case 'paused':
      return 'השליחה לשרת מושהית — הכל נשמר מוצפן במכשיר עד לביטול.'
    case 'noConnection':
      return 'אין חיבור לאינטרנט — הפעולות יישלחו כשהחיבור יחזור.'
    case 'wrongNetwork':
      return 'החיבור הנוכחי לא מותר לסנכרון לפי ההגדרות — ממתין לרשת המתאימה.'
    default:
      return null
  }
}
