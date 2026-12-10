import AsyncStorage from '@react-native-async-storage/async-storage'
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'

/**
 * Encrypted JSON storage for audit data kept on the device (offline cache, send queue).
 * Values are sealed with AES-256-GCM; the key lives in the OS keystore (SecureStore),
 * so the files in app storage are unreadable on their own.
 */

const KEY_NAME = 'kv.aes-key'
let keyPromise: Promise<AESEncryptionKey> | null = null

function getKey() {
  keyPromise ??= (async () => {
    const saved = await SecureStore.getItemAsync(KEY_NAME)
    if (saved) return AESEncryptionKey.import(saved, 'base64')
    const key = await AESEncryptionKey.generate()
    await SecureStore.setItemAsync(KEY_NAME, await key.encoded('base64'))
    return key
  })().catch((e) => {
    keyPromise = null
    throw e
  })
  return keyPromise
}

// Hermes has no TextDecoder guarantee: tiny UTF-8 codec.
function utf8Encode(s: string): Uint8Array {
  const out: number[] = []
  for (const ch of s) {
    const c = ch.codePointAt(0)!
    if (c < 0x80) out.push(c)
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63))
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63))
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63))
  }
  return Uint8Array.from(out)
}

function utf8Decode(b: Uint8Array): string {
  let s = ''
  for (let i = 0; i < b.length; ) {
    const c = b[i++]
    let cp: number
    if (c < 0x80) cp = c
    else if (c < 0xe0) cp = ((c & 31) << 6) | (b[i++] & 63)
    else if (c < 0xf0) cp = ((c & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63)
    else cp = ((c & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63)
    s += String.fromCodePoint(cp)
  }
  return s
}

const PREFIX = 'enc:'

export const secureKv = {
  async get<T>(key: string): Promise<T | null> {
    const raw = await AsyncStorage.getItem(PREFIX + key)
    if (!raw) return null
    try {
      const sealed = AESSealedData.fromCombined(raw)
      const bytes = await aesDecryptAsync(sealed, await getKey())
      return JSON.parse(utf8Decode(bytes)) as T
    } catch {
      // Unreadable (key reset after reinstall, corrupted): drop it.
      await AsyncStorage.removeItem(PREFIX + key)
      return null
    }
  },
  async set(key: string, value: unknown) {
    const sealed = await aesEncryptAsync(utf8Encode(JSON.stringify(value)), await getKey())
    await AsyncStorage.setItem(PREFIX + key, await sealed.combined('base64'))
  },
  remove: (key: string) => AsyncStorage.removeItem(PREFIX + key),
  async removePrefix(prefix: string) {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX + prefix))
    if (keys.length) await AsyncStorage.multiRemove(keys)
    return keys.length
  },
}

/** Plain JSON storage for non-sensitive app state (preferences, sync timestamps). */
export const plainKv = {
  async get<T>(key: string): Promise<T | null> {
    const raw = await AsyncStorage.getItem(key)
    if (!raw) return null
    try {
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  },
  set: (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value)),
  remove: (key: string) => AsyncStorage.removeItem(key),
}

/** Minimal observable store for state read both inside and outside React. */
export function createStore<T>(initial: T) {
  let state = initial
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    set(next: T | ((prev: T) => T)) {
      state = typeof next === 'function' ? (next as (prev: T) => T)(state) : next
      listeners.forEach((l) => l())
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
