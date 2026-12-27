import {
  UserError,
  bounds,
  checkCanvas,
  cropRatio,
  rotatedSize,
  safeName,
  size,
  targetSearch,
  type Result,
  type Settings,
  type Source,
} from './model'

const MAX_IMAGE_BYTES = 45 * 1000 * 1000

async function decodeImage(file: File): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, dw: number, dh: number) => void; close: () => void }> {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new UserError('यह फ़ोटो बहुत बड़ी है (45 एमबी से अधिक)। कृपया छोटी फ़ोटो चुनें।')
  }
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.heic') || lower.endsWith('.heif') || file.type === 'image/heic' || file.type === 'image/heif') {
    if (typeof createImageBitmap === 'function') {
      try {
        const bmp = await createImageBitmap(file)
        return {
          width: bmp.width,
          height: bmp.height,
          draw: (ctx, sx, sy, sw, sh, dw, dh) => ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, dw, dh),
          close: () => bmp.close(),
        }
      } catch {
        throw new UserError('इस ब्राउज़र में HEIC फ़ोटो नहीं खुल सकी। कृपया जेपीईजी (JPEG) या पीएनजी (PNG) फ़ोटो चुनें।')
      }
    }
    throw new UserError('इस ब्राउज़र में HEIC फ़ोटो नहीं खुल सकी। कृपया जेपीईजी (JPEG) या पीएनजी (PNG) फ़ोटो चुनें।')
  }

  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file)
      return {
        width: bmp.width,
        height: bmp.height,
        draw: (ctx, sx, sy, sw, sh, dw, dh) => ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, dw, dh),
        close: () => bmp.close(),
      }
    } catch {
      // Fallback to HTMLImageElement
    }
  }

  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('decode'))
      el.src = url
    })
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw: (ctx, sx, sy, sw, sh, dw, dh) => ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh),
      close: () => URL.revokeObjectURL(url),
    }
  } catch {
    URL.revokeObjectURL(url)
    throw new UserError('यह फ़ोटो खुल नहीं सकी। कृपया जेपीईजी (JPEG) या पीएनजी (PNG) फ़ोटो चुनें।')
  }
}

export async function inspectImage(file: File, id: string): Promise<Source> {
  const decoded = await decodeImage(file)
  try {
    const maxEdge = 240
    const scale = Math.min(1, maxEdge / Math.max(decoded.width, decoded.height))
    const tw = Math.max(1, Math.round(decoded.width * scale))
    const th = Math.max(1, Math.round(decoded.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = tw
    canvas.height = th
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new UserError('ब्राउज़र में फ़ोटो तैयार नहीं हो सकी।')
    decoded.draw(ctx, 0, 0, decoded.width, decoded.height, tw, th)
    const thumb = canvas.toDataURL('image/jpeg', 0.78)
    return {
      id,
      file,
      pages: 1,
      width: decoded.width,
      height: decoded.height,
      thumb,
      rotation: 0,
    }
  } finally {
    decoded.close()
  }
}

export async function renderTransformedImage(
  source: Source,
  options: { width?: number; height?: number; crop?: string; offset?: number; mime?: 'image/jpeg' | 'image/png'; quality?: number } = {},
): Promise<{ blob: Blob; width: number; height: number }> {
  const decoded = await decodeImage(source.file)
  try {
    const rot = ((source.rotation % 360) + 360) % 360
    const rotCanvas = document.createElement('canvas')
    const rotSize = rotatedSize(source)
    checkCanvas(rotSize.w, rotSize.h)
    rotCanvas.width = rotSize.w
    rotCanvas.height = rotSize.h
    const rctx = rotCanvas.getContext('2d')
    if (!rctx) throw new UserError('फ़ोटो संसाधित नहीं हो सकी।')

    rctx.translate(rotSize.w / 2, rotSize.h / 2)
    rctx.rotate((rot * Math.PI) / 180)
    rctx.translate(-decoded.width / 2, -decoded.height / 2)
    decoded.draw(rctx, 0, 0, decoded.width, decoded.height, decoded.width, decoded.height)

    // Crop calculation on rotated canvas
    const targetRatio = cropRatio(options.crop ?? 'full', rotSize.w, rotSize.h)
    const srcRatio = rotSize.w / rotSize.h
    let sx = 0
    let sy = 0
    let sw = rotSize.w
    let sh = rotSize.h
    const off = Math.min(100, Math.max(0, options.offset ?? 50)) / 100
    if (Math.abs(targetRatio - srcRatio) > 0.005) {
      if (srcRatio > targetRatio) {
        sw = Math.max(1, Math.round(rotSize.h * targetRatio))
        sx = Math.round((rotSize.w - sw) * off)
      } else {
        sh = Math.max(1, Math.round(rotSize.w / targetRatio))
        sy = Math.round((rotSize.h - sh) * off)
      }
    }

    const outW = options.width ?? sw
    const outH = options.height ?? sh
    checkCanvas(outW, outH)

    const outCanvas = document.createElement('canvas')
    outCanvas.width = outW
    outCanvas.height = outH
    const octx = outCanvas.getContext('2d')
    if (!octx) throw new UserError('फ़ोटो का नया आकार नहीं बन सका।')
    octx.fillStyle = '#ffffff'
    octx.fillRect(0, 0, outW, outH)
    octx.imageSmoothingEnabled = true
    octx.imageSmoothingQuality = 'high'
    octx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outW, outH)

    const mime = options.mime ?? 'image/jpeg'
    const blob = await new Promise<Blob>((resolve, reject) => {
      outCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new UserError('फ़ोटो सहेजी नहीं जा सकी।'))),
        mime,
        mime === 'image/jpeg' ? (options.quality ?? 0.9) : undefined,
      )
    })
    return { blob, width: outW, height: outH }
  } finally {
    decoded.close()
  }
}

export async function resizePhoto(source: Source, settings: Settings): Promise<Result> {
  const rotSize = rotatedSize(source)
  const ratio = cropRatio(settings.crop, rotSize.w, rotSize.h)
  const baseW = settings.crop === 'full' ? rotSize.w : ratio >= rotSize.w / rotSize.h ? rotSize.w : Math.round(rotSize.h * ratio)
  const baseH = settings.crop === 'full' ? rotSize.h : Math.round(baseW / ratio)
  const offset = Number(settings.offset) || 50

  let targetW = baseW
  let targetH = baseH
  const wantsPixels = settings.goal === 'pixels' || settings.goal === 'both'
  const wantsSize = settings.goal === 'size' || settings.goal === 'both'

  if (wantsPixels) {
    const wVal = settings.width ? Number(settings.width) : 0
    const hVal = settings.height ? Number(settings.height) : 0
    if (wVal > 0 && hVal > 0) {
      targetW = Math.round(wVal)
      targetH = Math.round(hVal)
    } else if (wVal > 0) {
      targetW = Math.round(wVal)
      targetH = Math.max(1, Math.round(targetW / ratio))
    } else if (hVal > 0) {
      targetH = Math.round(hVal)
      targetW = Math.max(1, Math.round(targetH * ratio))
    } else {
      throw new UserError('कृपया चौड़ाई या ऊँचाई पिक्सेल में लिखें।')
    }
    checkCanvas(targetW, targetH)
  }

  if (!wantsSize) {
    const { blob, width, height } = await renderTransformedImage(source, {
      width: targetW,
      height: targetH,
      crop: settings.crop,
      offset,
      mime: 'image/jpeg',
      quality: 0.92,
    })
    const file = new File([blob], safeName(source.file.name, `${width}x${height}`, 'jpg'), { type: 'image/jpeg' })
    return { file, width, height }
  }

  const [minBytes, maxBytes] = bounds(settings)
  const allowScaleDown = !wantsPixels && settings.reduce

  const { candidate, met } = await targetSearch(
    async (quality, scale) => {
      const w = Math.max(1, Math.round(targetW * scale))
      const h = Math.max(1, Math.round(targetH * scale))
      const { blob, width, height } = await renderTransformedImage(source, {
        width: w,
        height: h,
        crop: settings.crop,
        offset,
        mime: 'image/jpeg',
        quality,
      })
      return { blob, size: blob.size, width, height }
    },
    minBytes,
    maxBytes,
    allowScaleDown,
  )

  const file = new File(
    [candidate.blob],
    safeName(source.file.name, `${candidate.width}x${candidate.height}`, 'jpg'),
    { type: 'image/jpeg' },
  )

  let warning: string | undefined
  if (!met) {
    if (candidate.size > maxBytes) {
      warning = `तय सीमा (${size(maxBytes)}) के भीतर नहीं आ सका। सबसे छोटा वैध परिणाम ${size(candidate.size)} (${candidate.blob.size} बाइट) बना है। पिक्सेल घटाने या सीमा बढ़ाने पर देखें।`
    } else if (candidate.size < minBytes) {
      warning = `तय न्यूनतम सीमा (${size(minBytes)}) तक नहीं पहुँच सका। सबसे बड़ा वैध परिणाम ${size(candidate.size)} (${candidate.blob.size} बाइट) बना है।`
    }
  }

  return {
    file,
    width: candidate.width,
    height: candidate.height,
    warning,
    note: `माप: ${candidate.blob.size.toLocaleString('en-IN')} बाइट (${candidate.width} × ${candidate.height} पिक्सेल)`,
  }
}

export async function removeOrChangeBackground(source: Source, settings: Settings): Promise<Result> {
  const decoded = await decodeImage(source.file)
  try {
    const rotSize = rotatedSize(source)
    const maxWork = 1400
    const scale = Math.min(1, maxWork / Math.max(rotSize.w, rotSize.h))
    const w = Math.max(1, Math.round(rotSize.w * scale))
    const h = Math.max(1, Math.round(rotSize.h * scale))
    checkCanvas(w, h)

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new UserError('फ़ोटो संसाधित नहीं हो सकी।')

    const rot = ((source.rotation % 360) + 360) % 360
    ctx.translate(w / 2, h / 2)
    ctx.rotate((rot * Math.PI) / 180)
    const dw = rot % 180 ? h : w
    const dh = rot % 180 ? w : h
    ctx.translate(-dw / 2, -dh / 2)
    decoded.draw(ctx, 0, 0, decoded.width, decoded.height, dw, dh)
    ctx.setTransform(1, 0, 0, 1, 0, 0)

    const imgData = ctx.getImageData(0, 0, w, h)
    const data = imgData.data

    // Sample corners to estimate dominant backdrop color
    const samples: Array<[number, number]> = [
      [2, 2],
      [Math.max(0, w - 3), 2],
      [Math.floor(w / 2), 2],
      [2, Math.max(0, h - 3)],
      [Math.max(0, w - 3), Math.max(0, h - 3)],
    ]
    let sr = 0
    let sg = 0
    let sb = 0
    for (const [sx, sy] of samples) {
      const idx = (sy * w + sx) * 4
      sr += data[idx]
      sg += data[idx + 1]
      sb += data[idx + 2]
    }
    const bgR = sr / samples.length
    const bgG = sg / samples.length
    const bgB = sb / samples.length

    const tol = Math.min(95, Math.max(10, Number(settings.bgTolerance) || 34))
    const softTol = tol + 18
    const visited = new Uint8Array(w * h)
    const queue = new Int32Array(w * h)
    let head = 0
    let tail = 0

    const pushIfBg = (x: number, y: number) => {
      const p = y * w + x
      if (visited[p]) return
      const i = p * 4
      const dist = Math.hypot(data[i] - bgR, data[i + 1] - bgG, data[i + 2] - bgB)
      if (dist <= softTol) {
        visited[p] = 1
        queue[tail++] = p
      }
    }

    for (let x = 0; x < w; x++) {
      pushIfBg(x, 0)
      pushIfBg(x, h - 1)
    }
    for (let y = 0; y < h; y++) {
      pushIfBg(0, y)
      pushIfBg(w - 1, y)
    }

    while (head < tail) {
      const p = queue[head++]
      const x = p % w
      const y = (p - x) / w
      const i = p * 4
      const dist = Math.hypot(data[i] - bgR, data[i + 1] - bgG, data[i + 2] - bgB)
      const alphaFactor = dist <= tol ? 0 : (dist - tol) / (softTol - tol)
      data[i + 3] = Math.round(data[i + 3] * Math.min(1, Math.max(0, alphaFactor)))

      if (x > 0) pushIfBg(x - 1, y)
      if (x + 1 < w) pushIfBg(x + 1, y)
      if (y > 0) pushIfBg(x, y - 1)
      if (y + 1 < h) pushIfBg(x, y + 1)
    }

    ctx.putImageData(imgData, 0, 0)

    const outCanvas = document.createElement('canvas')
    outCanvas.width = w
    outCanvas.height = h
    const octx = outCanvas.getContext('2d')
    if (!octx) throw new UserError('फ़ोटो सहेजी नहीं जा सकी।')

    const fillMap: Record<string, string | null> = {
      transparent: null,
      white: '#ffffff',
      blue: '#dbeafe',
      cream: '#fdf8ee',
    }
    const fill = fillMap[settings.bgColor] ?? '#ffffff'
    if (fill) {
      octx.fillStyle = fill
      octx.fillRect(0, 0, w, h)
    }
    octx.drawImage(canvas, 0, 0)

    const isPng = fill === null
    const mime = isPng ? 'image/png' : 'image/jpeg'
    const ext = isPng ? 'png' : 'jpg'
    const blob = await new Promise<Blob>((resolve, reject) =>
      outCanvas.toBlob((b) => (b ? resolve(b) : reject(new UserError('फ़ोटो सहेजी नहीं जा सकी।'))), mime, isPng ? undefined : 0.92),
    )

    const file = new File([blob], safeName(source.file.name, `bg-${settings.bgColor}`, ext), { type: mime })
    return {
      file,
      width: w,
      height: h,
      note: 'नोट: यह सादे या एक-रंग के बैकग्राउंड (दीवार/पर्दे) पर सबसे अच्छा काम करता है। किनारे साफ़ न हों तो सहनशीलता (Tolerance) बदलें।',
    }
  } finally {
    decoded.close()
  }
}

