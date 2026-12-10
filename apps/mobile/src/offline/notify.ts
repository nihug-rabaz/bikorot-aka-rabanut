import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { Platform } from 'react-native'

/** Local (on-device) notifications: sync results and the test notification. */

let configured = false

function configure() {
  if (configured) return
  configured = true
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  })
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync('default', {
      name: 'עדכוני סנכרון',
      importance: AndroidImportance.DEFAULT,
    })
  }
}

/** Asks for permission when needed. Returns whether notifications may be shown. */
export async function ensureNotificationPermission() {
  configure()
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  if (!current.canAskAgain) return false
  return (await Notifications.requestPermissionsAsync()).granted
}

export async function showSystemNotification(title: string, body: string) {
  try {
    configure()
    if (!(await Notifications.getPermissionsAsync()).granted) return
    await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null })
  } catch {
    // Notifications are best-effort; the in-app inbox still has the message.
  }
}
