import { zipSync } from 'fflate'
import { safeName } from './model'

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export async function createZipFile(files: File[], baseName = 'तक़ुमी'): Promise<File> {
  const entries: Record<string, Uint8Array> = {}
  for (const f of files) {
    entries[f.name] = new Uint8Array(await f.arrayBuffer())
  }
  const zipped = zipSync(entries, { level: 6 })
  return new File([zipped.slice()], safeName(baseName, 'संग्रह', 'zip'), { type: 'application/zip' })
}

export function canShareFiles(files: File[]): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false
  if (typeof navigator.canShare !== 'function') return false
  try {
    return navigator.canShare({ files })
  } catch {
    return false
  }
}

export async function shareFiles(files: File[], title = 'पापा फ़ाइल साथी'): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canShareFiles(files)) return 'unsupported'
  try {
    await navigator.share({ files, title })
    return 'shared'
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
    return 'unsupported'
  }
}
