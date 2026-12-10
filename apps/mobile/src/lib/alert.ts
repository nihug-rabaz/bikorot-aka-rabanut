import { Alert, Platform, ToastAndroid } from 'react-native'

/** Information dialog with a Hebrew close button (the system default is "OK"). */
export const notify = (title: string, message?: string) => Alert.alert(title, message, [{ text: 'סגירה' }])

/** Short confirmation at the bottom of the screen (Android toast; a dialog elsewhere). */
export const toast = (message: string) => {
  if (Platform.OS === 'android') ToastAndroid.show(message, ToastAndroid.SHORT)
  else Alert.alert(message)
}
