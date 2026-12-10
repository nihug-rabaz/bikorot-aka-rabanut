import { prefsStore } from '@/offline/state'
import { API_URL } from './config'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public field?: string,
  ) {
    super(message)
  }
}

let currentToken: string | null = null
let onUnauthorized: (() => void) | null = null

export function setApiToken(token: string | null) {
  currentToken = token
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

export function authHeader(): Record<string, string> {
  return currentToken ? { Authorization: `Bearer ${currentToken}` } : {}
}

export const OFFLINE_MODE_MESSAGE = 'מצב אופליין ידני פעיל. כבה אותו בהגדרות כדי להתחבר לשרת.'
const NETWORK_MESSAGE = 'אין חיבור לשרת. בדוק את החיבור לאינטרנט ונסה שוב.'

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  // Manual offline mode: behave exactly like having no connection (screens fall back to the device copy).
  if (prefsStore.get().manualOffline) throw new ApiError(0, OFFLINE_MODE_MESSAGE)
  let res: Response
  try {
    res = await fetch(`${API_URL}/api/mobile${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(init.body !== undefined && { 'Content-Type': 'application/json' }),
        ...authHeader(),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE)
  }

  if (res.status === 401) {
    onUnauthorized?.()
    throw new ApiError(401, 'פג תוקף ההתחברות. יש להתחבר מחדש.')
  }

  const data = (await res.json().catch(() => null)) as (T & { error?: string; field?: string }) | null
  if (!res.ok) {
    const message =
      res.status === 404
        ? 'הביקורת לא נמצאה או שאין לך הרשאה אליה.'
        : res.status === 403
          ? 'אין לך הרשאה לפעולה הזו.'
          : res.status === 409
            ? 'הביקורת נעולה לעריכה.'
            : (data?.error && !/^[a-z_]+$/.test(data.error) ? data.error : 'הפעולה נכשלה. נסה שוב.')
    throw new ApiError(res.status, message, data?.field)
  }
  return data as T
}
