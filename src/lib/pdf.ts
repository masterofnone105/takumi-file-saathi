import { PDFDocument, degrees } from 'pdf-lib'
import { AlreadyEncryptedError, encryptPDF } from '@pdfsmaller/pdf-encrypt-lite'
import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { renderTransformedImage } from './image'
import {
  UserError,
  positive,
  ranges,
  safeName,
  size,
  type PageItem,
  type Result,
  type Settings,
  type Source,
} from './model'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

const MAX_PDF_BYTES = 80 * 1000 * 1000

async function readPdfBytes(file: File): Promise<Uint8Array> {
  if (file.size > MAX_PDF_BYTES) {
    throw new UserError('यह पीडीएफ़ बहुत बड़ी है (80 एमबी से अधिक)। कृपया छोटी फ़ाइल चुनें।')
  }
  const buf = new Uint8Array(await file.arrayBuffer())
  if (buf.length < 5 || String.fromCharCode(...buf.slice(0, 5)) !== '%PDF-') {
    throw new UserError(`“${file.name}” वैध पीडीएफ़ फ़ाइल नहीं लगती। कृपया सही पीडीएफ़ चुनें।`)
  }
  return buf
}

async function openPdfJs(bytes: Uint8Array, password?: string) {
  try {
    const task = pdfjsLib.getDocument({ data: bytes.slice(), password })
    return await task.promise
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message.toLowerCase() : ''
    if (msg.includes('password') || msg.includes('incorrect')) {
      throw new UserError(
        password
          ? 'दिया गया पासवर्ड गलत है। कृपया सही पासवर्ड डालकर फिर कोशिश करें।'
          : 'यह पीडीएफ़ पासवर्ड से सुरक्षित है। पासवर्ड वाली फ़ाइल यहाँ नहीं खुल सकती।',
      )
    }
    throw new UserError('यह पीडीएफ़ खुल नहीं सकी। कृपया दूसरी फ़ाइल चुनें।')
  }
}

async function openPdfLib(bytes: Uint8Array) {
  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: false })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message.toLowerCase() : ''
    if (msg.includes('encrypted') || msg.includes('password')) {
      throw new UserError('यह पीडीएफ़ पासवर्ड या एन्क्रिप्शन से सुरक्षित है। पहले अनलॉक की हुई फ़ाइल चुनें।')
    }
    throw new UserError('यह पीडीएफ़ फ़ाइल खराब या असमर्थित है। कृपया दूसरी फ़ाइल चुनें।')
  }
}

export async function renderPdfPageThumb(
  file: File,
  pageNumber: number,
  maxEdge = 220,
  rotation = 0,
): Promise<string> {
  const bytes = await readPdfBytes(file)
  const doc = await openPdfJs(bytes)
  try {
    const page = await doc.getPage(pageNumber)
    const baseVp = page.getViewport({ scale: 1, rotation })
    const scale = Math.min(1.5, maxEdge / Math.max(baseVp.width, baseVp.height))
    const vp = page.getViewport({ scale, rotation })
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(vp.width))
    canvas.height = Math.max(1, Math.round(vp.height))
    const ctx = canvas.getContext('2d')
    if (!ctx) return ''
    await page.render({ canvasContext: ctx, viewport: vp }).promise
    return canvas.toDataURL('image/jpeg', 0.78)
  } finally {
    await doc.destroy()
  }
}

export async function inspectPdf(file: File, id: string, allowEncrypted = false): Promise<Source> {
  const bytes = await readPdfBytes(file)
  if (allowEncrypted) {
    try {
      await openPdfLib(bytes)
    } catch (err) {
      if (err instanceof UserError && err.message.includes('पासवर्ड')) {
        return {
          id,
          file,
          pages: 0,
          width: 0,
          height: 0,
          thumb: '',
          rotation: 0,
        }
      }
      throw err
    }
  } else {
    await openPdfLib(bytes)
  }
  const doc = await openPdfJs(bytes)
  try {
    const page = await doc.getPage(1)
    const vp = page.getViewport({ scale: 1 })
    const scale = Math.min(1, 240 / Math.max(vp.width, vp.height))
    const tvp = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(tvp.width))
    canvas.height = Math.max(1, Math.round(tvp.height))
    const ctx = canvas.getContext('2d')
    let thumb = ''
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport: tvp }).promise
      thumb = canvas.toDataURL('image/jpeg', 0.78)
    }
    return {
      id,
      file,
      pages: doc.numPages,
      width: Math.round(vp.width),
      height: Math.round(vp.height),
      thumb,
      rotation: 0,
    }
  } finally {
    await doc.destroy()
  }
}

export async function loadPdfPageThumbs(file: File, onProgress?: (done: number, total: number) => void): Promise<PageItem & { thumb: string }[] extends never ? never : Array<{ index: number; rotation: number; thumb: string }>> {
  const bytes = await readPdfBytes(file)
  const doc = await openPdfJs(bytes)
  const list: Array<{ index: number; rotation: number; thumb: string }> = []
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const vp0 = page.getViewport({ scale: 1 })
      const scale = Math.min(1, 180 / Math.max(vp0.width, vp0.height))
      const vp = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(vp.width))
      canvas.height = Math.max(1, Math.round(vp.height))
      const ctx = canvas.getContext('2d')
      let thumb = ''
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport: vp }).promise
        thumb = canvas.toDataURL('image/jpeg', 0.74)
      }
      list.push({ index: i - 1, rotation: 0, thumb })
      onProgress?.(i, doc.numPages)
    }
    return list
  } finally {
    await doc.destroy()
  }
}

export async function photosToPdf(
  sources: Source[],
  settings: Settings,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Result> {
  if (!sources.length) throw new UserError('कृपया कम से कम एक फ़ोटो चुनें।')
  const pdf = await PDFDocument.create()
  const marginMap = { none: 0, small: 20, large: 44 } as const
  const margin = marginMap[settings.margin as keyof typeof marginMap] ?? 20

  for (let i = 0; i < sources.length; i++) {
    if (signal?.aborted) throw new UserError('काम रोक दिया गया।')
    const src = sources[i]
    const { blob, width, height } = await renderTransformedImage(src, {
      mime: 'image/jpeg',
      quality: 0.9,
    })
    const imgBytes = new Uint8Array(await blob.arrayBuffer())
    const embedded = await pdf.embedJpg(imgBytes)

    let pageW: number
    let pageH: number
    if (settings.paper === 'a4') {
      const a4W = 595.28
      const a4H = 841.89
      const land = settings.orientation === 'landscape' || (settings.orientation === 'auto' && width > height)
      pageW = land ? a4H : a4W
      pageH = land ? a4W : a4H
    } else {
      pageW = width + margin * 2
      pageH = height + margin * 2
    }

    const page = pdf.addPage([pageW, pageH])
    const availW = Math.max(10, pageW - margin * 2)
    const availH = Math.max(10, pageH - margin * 2)
    const scale = Math.min(availW / width, availH / height)
    const drawW = width * scale
    const drawH = height * scale
    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    })
    onProgress?.(i + 1, sources.length)
  }

  const out = await pdf.save({ useObjectStreams: true })
  const base = sources.length === 1 ? sources[0].file.name : 'फोटो-संग्रह'
  const file = new File([out.slice()], safeName(base, 'pdf', 'pdf'), { type: 'application/pdf' })
  return { file, pages: sources.length }
}

export async function mergePdfs(
  sources: Source[],
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Result> {
  if (sources.length < 2) throw new UserError('जोड़ने के लिए कम से कम दो पीडीएफ़ फ़ाइलें चुनें।')
  const merged = await PDFDocument.create()
  let totalPages = 0
  for (let i = 0; i < sources.length; i++) {
    if (signal?.aborted) throw new UserError('काम रोक दिया गया।')
    const bytes = await readPdfBytes(sources[i].file)
    const doc = await openPdfLib(bytes)
    const copied = await merged.copyPages(doc, doc.getPageIndices())
    copied.forEach((p) => merged.addPage(p))
    totalPages += copied.length
    onProgress?.(i + 1, sources.length)
  }
  const out = await merged.save({ useObjectStreams: true })
  const file = new File([out.slice()], safeName(sources[0].file.name, 'जुड़ी-हुई', 'pdf'), { type: 'application/pdf' })
  return {
    file,
    pages: totalPages,
    note: 'नोट: यदि किसी मूल पीडीएफ़ में फ़ॉर्म, बुकमार्क या डिजिटल हस्ताक्षर थे, तो जोड़ने के बाद वे बदल या अमान्य हो सकते हैं।',
  }
}

export async function splitPdf(
  source: Source,
  settings: Settings,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Result[]> {
  const bytes = await readPdfBytes(source.file)
  const doc = await openPdfLib(bytes)
  const total = doc.getPageCount()
  const groups =
    settings.split === 'each'
      ? Array.from({ length: total }, (_, i) => [i])
      : ranges(settings.ranges, total)

  const results: Result[] = []
  for (let i = 0; i < groups.length; i++) {
    if (signal?.aborted) throw new UserError('काम रोक दिया गया।')
    const g = groups[i]
    const outDoc = await PDFDocument.create()
    const copied = await outDoc.copyPages(doc, g)
    copied.forEach((p) => outDoc.addPage(p))
    const out = await outDoc.save({ useObjectStreams: true })
    const label = g.length === 1 ? `पन्ना-${g[0] + 1}` : `पन्ने-${g[0] + 1}-से-${g[g.length - 1] + 1}`
    const file = new File([out.slice()], safeName(source.file.name, label, 'pdf'), { type: 'application/pdf' })
    results.push({ file, pages: g.length })
    onProgress?.(i + 1, groups.length)
  }
  return results
}

export async function extractPdfPages(source: Source, pageIndices: number[]): Promise<Result> {
  if (!pageIndices.length) throw new UserError('कृपया कम से कम एक पन्ना चुनें।')
  const bytes = await readPdfBytes(source.file)
  const doc = await openPdfLib(bytes)
  const total = doc.getPageCount()
  const valid = pageIndices.filter((i) => i >= 0 && i < total)
  if (!valid.length) throw new UserError('चुने हुए पन्ने इस पीडीएफ़ में नहीं हैं।')
  const outDoc = await PDFDocument.create()
  const copied = await outDoc.copyPages(doc, valid)
  copied.forEach((p) => outDoc.addPage(p))
  const out = await outDoc.save({ useObjectStreams: true })
  const file = new File([out.slice()], safeName(source.file.name, 'चुने-पन्ने', 'pdf'), { type: 'application/pdf' })
  return { file, pages: valid.length }
}

export async function organizePdf(source: Source, items: PageItem[]): Promise<Result> {
  if (!items.length) throw new UserError('कम से कम एक पन्ना रखना ज़रूरी है।')
  const bytes = await readPdfBytes(source.file)
  const doc = await openPdfLib(bytes)
  const outDoc = await PDFDocument.create()
  const copied = await outDoc.copyPages(
    doc,
    items.map((x) => x.index),
  )
  copied.forEach((page, i) => {
    const rot = items[i].rotation
    if (rot) {
      const current = page.getRotation().angle
      page.setRotation(degrees((current + rot) % 360))
    }
    outDoc.addPage(page)
  })
  const out = await outDoc.save({ useObjectStreams: true })
  const file = new File([out.slice()], safeName(source.file.name, 'व्यवस्थित', 'pdf'), { type: 'application/pdf' })
  return { file, pages: items.length }
}

export async function compressPdf(
  source: Source,
  settings: Settings,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Result> {
  const bytes = await readPdfBytes(source.file)
  const originalSize = source.file.size

  // 1. Always try lossless structural optimization first
  const doc = await openPdfLib(bytes)
  const losslessBytes = await doc.save({ useObjectStreams: true, addDefaultPage: false })
  let bestBytes: Uint8Array = losslessBytes
  let usedRaster = false

  const targetBytes = settings.pdfMax
    ? positive(settings.pdfMax, 'अधिकतम आकार') * (settings.unit === 'mb' ? 1_000_000 : 1000)
    : Infinity

  if (settings.raster) {
    usedRaster = true
    const presets: Record<string, { scale: number; q: number }> = {
      high: { scale: 1.5, q: 0.85 },
      balanced: { scale: 1.2, q: 0.68 },
      compact: { scale: 0.95, q: 0.48 },
    }
    const chosen = presets[settings.quality] ?? presets.balanced
    const pdfJsDoc = await openPdfJs(bytes)
    try {
      const rasterPdf = await PDFDocument.create()
      for (let i = 1; i <= pdfJsDoc.numPages; i++) {
        if (signal?.aborted) throw new UserError('काम रोक दिया गया।')
        const page = await pdfJsDoc.getPage(i)
        const baseVp = page.getViewport({ scale: 1 })
        const vp = page.getViewport({ scale: chosen.scale })
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(vp.width))
        canvas.height = Math.max(1, Math.round(vp.height))
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new UserError('पन्ना संसाधित नहीं हो सका।')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        await page.render({ canvasContext: ctx, viewport: vp }).promise
        const blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(new UserError('पन्ना सहेजा नहीं जा सका।'))), 'image/jpeg', chosen.q),
        )
        const jpg = await rasterPdf.embedJpg(new Uint8Array(await blob.arrayBuffer()))
        const outPage = rasterPdf.addPage([baseVp.width, baseVp.height])
        outPage.drawImage(jpg, { x: 0, y: 0, width: baseVp.width, height: baseVp.height })
        onProgress?.(i, pdfJsDoc.numPages)
      }
      bestBytes = await rasterPdf.save({ useObjectStreams: true })
    } finally {
      await pdfJsDoc.destroy()
    }
  }

  const file = new File([bestBytes.slice()], safeName(source.file.name, 'हल्की', 'pdf'), { type: 'application/pdf' })
  const diffPct = Math.round(((originalSize - file.size) / originalSize) * 100)
  let warning: string | undefined

  if (file.size >= originalSize) {
    warning = `यह फ़ाइल पहले से ही काफी हल्की थी। नया आकार (${size(file.size)}) मूल आकार (${size(originalSize)}) से कम नहीं हो सका—चाहें तो मूल फ़ाइल ही रखें।`
  } else if (Number.isFinite(targetBytes) && file.size > targetBytes) {
    warning = `यह परिणाम (${size(file.size)}) आपके तय लक्ष्य (${size(targetBytes)}) से बड़ा है। अधिक घटाने के लिए "कम आकार" या पन्नों को तस्वीर बनाकर घटाने का विकल्प चुनें।`
  }

  const note = usedRaster
    ? `मूल: ${size(originalSize)} → नया: ${size(file.size)} (${diffPct > 0 ? `${diffPct}% कम` : 'कोई कमी नहीं'}) · नोट: पन्ने तस्वीर में बदले गए हैं, इसलिए टेक्स्ट चुनने की सुविधा नहीं रहेगी।`
    : `मूल: ${size(originalSize)} → नया: ${size(file.size)} (${diffPct > 0 ? `${diffPct}% कम` : 'लगभग समान'}) · टेक्स्ट और लिंक सुरक्षित हैं।`

  return { file, pages: doc.getPageCount(), warning, note }
}

export async function exportPdfImages(
  source: Source,
  settings: Settings,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Result[]> {
  const bytes = await readPdfBytes(source.file)
  const doc = await openPdfJs(bytes)
  const mime = settings.format === 'png' ? 'image/png' : 'image/jpeg'
  const ext = settings.format === 'png' ? 'png' : 'jpg'
  try {
    const groups = ranges(settings.ranges || `1-${doc.numPages}`, doc.numPages)
    const pages = groups.flat()
    const results: Result[] = []
    for (let i = 0; i < pages.length; i++) {
      if (signal?.aborted) throw new UserError('काम रोक दिया गया।')
      const pageNum = pages[i] + 1
      const page = await doc.getPage(pageNum)
      const vp = page.getViewport({ scale: 1.75 })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(vp.width))
      canvas.height = Math.max(1, Math.round(vp.height))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new UserError('पन्ना फ़ोटो में नहीं बदल सका।')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport: vp }).promise
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new UserError('फ़ोटो सहेजी नहीं जा सकी।'))),
          mime,
          mime === 'image/jpeg' ? 0.9 : undefined,
        ),
      )
      const file = new File([blob], safeName(source.file.name, `पन्ना-${pageNum}`, ext), { type: mime })
      results.push({ file, width: canvas.width, height: canvas.height })
      onProgress?.(i + 1, pages.length)
    }
    return results
  } finally {
    await doc.destroy()
  }
}

export async function combineIdCard(sources: Source[], settings: Settings): Promise<Result> {
  if (!sources.length || sources.length > 2) {
    throw new UserError('पहचान पत्र के लिए 1 या 2 फ़ोटो (आगे और पीछे) चुनें।')
  }
  const pdf = await PDFDocument.create()
  const pageW = 595.28
  const pageH = 841.89
  const margin = 34
  const gap = 24
  const page = pdf.addPage([pageW, pageH])
  const horizontal = settings.idLayout === 'horizontal'

  for (let i = 0; i < sources.length; i++) {
    const { blob, width, height } = await renderTransformedImage(sources[i], {
      mime: 'image/jpeg',
      quality: 0.92,
    })
    const img = await pdf.embedJpg(new Uint8Array(await blob.arrayBuffer()))
    const slotW = horizontal && sources.length === 2 ? (pageW - margin * 2 - gap) / 2 : pageW - margin * 2
    const slotH = !horizontal && sources.length === 2 ? (pageH - margin * 2 - gap) / 2 : pageH - margin * 2
    const scale = Math.min(slotW / width, slotH / height)
    const drawW = width * scale
    const drawH = height * scale

    const boxX = horizontal && sources.length === 2 ? margin + i * (slotW + gap) : margin
    const boxY = !horizontal && sources.length === 2 ? pageH - margin - slotH - i * (slotH + gap) : margin

    page.drawImage(img, {
      x: boxX + (slotW - drawW) / 2,
      y: boxY + (slotH - drawH) / 2,
      width: drawW,
      height: drawH,
    })
  }

  const out = await pdf.save({ useObjectStreams: true })
  const file = new File([out.slice()], safeName(sources[0].file.name, 'पहचान-पत्र', 'pdf'), { type: 'application/pdf' })
  return { file, pages: 1 }
}

export async function protectPdf(source: Source, settings: Settings): Promise<Result> {
  const pwd = settings.pdfPassword.trim()
  if (!pwd) throw new UserError('कृपया पीडीएफ़ के लिए पासवर्ड लिखें।')
  const bytes = await readPdfBytes(source.file)
  try {
    const encrypted = await encryptPDF(bytes, pwd, pwd)
    const file = new File([encrypted.slice()], safeName(source.file.name, 'लॉक', 'pdf'), { type: 'application/pdf' })
    return {
      file,
      pages: source.pages,
      note: 'यह फ़ाइल अब पासवर्ड से सुरक्षित है। पासवर्ड याद रखें—खोलने के लिए यही पासवर्ड लगेगा।',
    }
  } catch (err) {
    if (err instanceof AlreadyEncryptedError) {
      throw new UserError('इस पीडीएफ़ पर पहले से ही पासवर्ड लगा हुआ है।')
    }
    throw new UserError('इस पीडीएफ़ पर पासवर्ड नहीं लग सका। कृपया दूसरी फ़ाइल चुनें।')
  }
}

export async function unlockPdf(
  source: Source,
  settings: Settings,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Result> {
  const pwd = settings.pdfPassword
  if (!pwd) throw new UserError('कृपया इस पीडीएफ़ को खोलने वाला सही पासवर्ड लिखें।')
  const bytes = await readPdfBytes(source.file)
  const doc = await openPdfJs(bytes, pwd)
  try {
    const outPdf = await PDFDocument.create()
    for (let i = 1; i <= doc.numPages; i++) {
      if (signal?.aborted) throw new UserError('काम रोक दिया गया।')
      const page = await doc.getPage(i)
      const baseVp = page.getViewport({ scale: 1 })
      const vp = page.getViewport({ scale: 2.0 })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(vp.width))
      canvas.height = Math.max(1, Math.round(vp.height))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new UserError('पन्ना संसाधित नहीं हो सका।')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvasContext: ctx, viewport: vp }).promise
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new UserError('पन्ना सहेजा नहीं जा सका।'))), 'image/jpeg', 0.92),
      )
      const jpg = await outPdf.embedJpg(new Uint8Array(await blob.arrayBuffer()))
      const p = outPdf.addPage([baseVp.width, baseVp.height])
      p.drawImage(jpg, { x: 0, y: 0, width: baseVp.width, height: baseVp.height })
      onProgress?.(i, doc.numPages)
    }
    const out = await outPdf.save({ useObjectStreams: true })
    const file = new File([out.slice()], safeName(source.file.name, 'अनलॉक', 'pdf'), { type: 'application/pdf' })
    return {
      file,
      pages: doc.numPages,
      note: 'पासवर्ड हटाकर नई अनलॉक पीडीएफ़ बनाई गई है।',
    }
  } finally {
    await doc.destroy()
  }
}
