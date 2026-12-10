import * as SecureStore from 'expo-secure-store'

/** Small key/value persistence. Values here are tiny (token, preferences), well under SecureStore limits. */
export const storage = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
}

export const KEYS = {
  token: 'auth.token',
  themePref: 'prefs.theme',
} as const
