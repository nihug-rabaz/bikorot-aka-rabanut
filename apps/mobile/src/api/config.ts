/**
 * Server the app talks to. Override for local testing with EXPO_PUBLIC_API_URL
 * (e.g. EXPO_PUBLIC_API_URL=http://192.168.1.10:3000 npx expo start).
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://bikorot-aka.rabaz.co.il').replace(/\/+$/, '')
