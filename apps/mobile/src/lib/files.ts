import { Directory, File, Paths } from 'expo-file-system'
import { Platform } from 'react-native'
import * as Sharing from 'expo-sharing'
import { ApiError, authHeader } from '@/api/client'
import { API_URL } from '@/api/config'
import { plainKv } from './kv'

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const SAVE_DIR_KEY = 'files:saveDir'
/** Android opens the folder picker in Documents (Android won't let apps pick the storage root or Download itself). */
const DOWNLOADS_URI =
  Platform.OS === 'android' ? 'content://com.android.externalstorage.documents/document/primary%3ADocuments' : undefined

export const safeFileName = (name: string, fallback = 'קובץ') =>
  (name || fallback).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || fallback

/** Downloads an authenticated /api/mobile file into the app cache. */
export async function downloadToCache(path: string, fileName: string) {
  const dest = new File(Paths.cache, fileName)
  if (dest.exists) dest.delete()
  const task = File.createDownloadTask(`${API_URL}/api/mobile${path}`, dest, { headers: authHeader() })
  const file = await task.downloadAsync().catch(() => null)
  if (!file || !file.exists || file.size === 0) throw new ApiError(500, 'הורדת הקובץ נכשלה. נסה שוב.')
  return file
}

/** System share sheet (WhatsApp, mail, Drive…). */
export async function shareFile(file: File, mimeType: string, dialogTitle: string) {
  if (!(await Sharing.isAvailableAsync())) throw new ApiError(0, 'שיתוף קבצים לא זמין במכשיר הזה.')
  await Sharing.shareAsync(file.uri, {
    mimeType,
    UTI: mimeType === DOCX_MIME ? 'org.openxmlformats.wordprocessingml.document' : undefined,
    dialogTitle,
  })
}

async function writeInto(dir: Directory, file: File, mimeType: string) {
  const target = dir.createFile(file.name, mimeType)
  await target.write(await file.bytes())
  return target
}

/**
 * Saves a copy on the device. The first time the user picks a folder (e.g. Downloads); the app remembers
 * it and saves straight there next time. Returns false if the user cancelled the folder picker.
 */
export async function saveFileToDevice(file: File, mimeType: string, { chooseFolder = false } = {}) {
  const remembered = chooseFolder ? null : await plainKv.get<string>(SAVE_DIR_KEY)
  if (remembered) {
    try {
      await writeInto(new Directory(remembered), file, mimeType)
      return true
    } catch {
      // Folder permission was revoked or the folder is gone: ask again.
    }
  }
  const dir = await Directory.pickDirectoryAsync(DOWNLOADS_URI).catch(() => null)
  if (!dir) return false
  await writeInto(dir, file, mimeType)
  await plainKv.set(SAVE_DIR_KEY, dir.uri)
  return true
}

export async function forgetSaveFolder() {
  await plainKv.remove(SAVE_DIR_KEY)
}
