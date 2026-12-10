import { Alert } from 'react-native'

/** Information dialog with a Hebrew close button (the system default is "OK"). */
export const notify = (title: string, message?: string) => Alert.alert(title, message, [{ text: 'סגירה' }])
