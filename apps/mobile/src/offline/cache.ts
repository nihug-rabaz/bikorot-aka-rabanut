import { ApiError } from '@/api/client'
import { secureKv } from '@/lib/kv'

/**
 * Read-through cache for server data, so screens keep working without a connection.
 * Every successful response is stored (encrypted); when the server can't be reached the
 * last stored copy is returned instead.
 */

type Entry<T> = { at: string; data: T }
const PREFIX = 'cache:'

export async function cached<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  try {
    const data = await fetcher()
    void secureKv.set(PREFIX + key, { at: new Date().toISOString(), data } satisfies Entry<T>)
    return data
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) {
      const hit = await secureKv.get<Entry<T>>(PREFIX + key)
      if (hit) return hit.data
    }
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) void secureKv.remove(PREFIX + key)
    throw e
  }
}

export async function readCache<T>(key: string) {
  return (await secureKv.get<Entry<T>>(PREFIX + key))?.data ?? null
}

export function writeCache<T>(key: string, data: T) {
  return secureKv.set(PREFIX + key, { at: new Date().toISOString(), data } satisfies Entry<T>)
}

export const removeCache = (key: string) => secureKv.remove(PREFIX + key)

/** Deletes every cached server response. The send queue is not touched. */
export const clearCache = () => secureKv.removePrefix(PREFIX)
