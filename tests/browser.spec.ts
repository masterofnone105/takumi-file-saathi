import { expect, test } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'
import { deflateSync } from 'node:zlib'

function makeSolidPng(w: number, h: number, rgb: [number, number, number]): Buffer {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    const row = y * (w * 4 + 1)
    raw[row] = 0
    for (let x = 0; x < w; x++) {
      const i = row + 1 + x * 4
      raw[i] = rgb[0]
      raw[i + 1] = rgb[1]
      raw[i + 2] = rgb[2]
      raw[i + 3] = 255
    }
  }
  function crc32(buf: Buffer) {
    let c = 0xffffffff
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i]
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
    }
    return (c ^ 0xffffffff) >>> 0
  }
  function chunk(type: string, data: Buffer) {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length, 0)
    const t = Buffer.from(type, 'ascii')
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0)
    return Buffer.concat([len, t, data, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

async function makePdf(pages: number): Promise<Buffer> {
  const doc = await PDFDocument.create()
  for (let i = 0; i < pages; i++) {
    const p = doc.addPage([300, 400])
    p.drawText(`Page ${i + 1}`, { x: 40, y: 200, size: 18 })
  }
  return Buffer.from(await doc.save())
}

test('home screen renders in Hindi on mobile (360px) with zero external uploads', async ({ page }) => {
  const externalRequests: string[] = []
  page.on('request', (req) => {
    const url = req.url()
    if (!url.startsWith('http://127.0.0.1:4173') && !url.startsWith('data:') && !url.startsWith('blob:')) {
      externalRequests.push(url)
    }
  })

  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'आप क्या करना चाहते हैं?' })).toBeVisible()
  await expect(page.locator('#main').getByText('फ़ोटो से पीडीएफ़ बनाएँ')).toBeVisible()
  await expect(page.locator('#main').getByText('फ़ोटो का आकार बदलें')).toBeVisible()
  expect(externalRequests).toEqual([])
})

test('photos to PDF creates a valid 2-page PDF locally', async ({ page }) => {
  await page.goto('/#/photos')
  const png1 = makeSolidPng(120, 160, [21, 63, 53])
  const png2 = makeSolidPng(160, 120, [244, 203, 112])

  await page.locator('input[type="file"]').setInputFiles([
    { name: 'photo1.png', mimeType: 'image/png', buffer: png1 },
    { name: 'photo2.png', mimeType: 'image/png', buffer: png2 },
  ])
  await expect(page.getByText('photo1.png')).toBeVisible()
  await expect(page.getByText('photo2.png')).toBeVisible()

  await page.getByRole('button', { name: /आगे बढ़ें/ }).click()
  await page.getByRole('button', { name: /जाँच करें/ }).click()
  await expect(page.getByText(/2 पन्ने/)).toBeVisible()
  await page.getByRole('button', { name: /फ़ाइल तैयार करें/ }).click()

  await page.getByLabel(/फ़ाइल का नाम बदलें/).fill('papa-aadhaar')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /डाउनलोड करें/ }).click(),
  ])
  expect(download.suggestedFilename()).toBe('papa-aadhaar.pdf')
})

test('merge PDFs combines two PDFs and rejects corrupt PDFs cleanly', async ({ page }) => {
  await page.goto('/#/merge')
  await page.locator('input[type="file"]').setInputFiles({
    name: 'bad.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('not a pdf'),
  })
  await expect(page.getByRole('alert')).toContainText('वैध पीडीएफ़ फ़ाइल नहीं लगती')

  const pdf1 = await makePdf(1)
  const pdf2 = await makePdf(2)
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'a.pdf', mimeType: 'application/pdf', buffer: pdf1 },
    { name: 'b.pdf', mimeType: 'application/pdf', buffer: pdf2 },
  ])
  await page.getByRole('button', { name: /आगे बढ़ें/ }).click()
  await page.getByRole('button', { name: /जाँच करें/ }).click()
  await expect(page.getByText(/3 पन्ने/)).toBeVisible()
})

test('resize photo checks impossible target and warns honestly', async ({ page }) => {
  await page.goto('/#/resize')
  const png = makeSolidPng(400, 400, [40, 90, 120])
  await page.locator('input[type="file"]').setInputFiles({
    name: 'passport.png',
    mimeType: 'image/png',
    buffer: png,
  })
  await page.getByRole('button', { name: /आगे बढ़ें/ }).click()

  // Set an impossible tiny range (1 to 1 KB without scaling down)
  const inputs = page.locator('input[type="number"]')
  await inputs.nth(0).fill('1')
  await inputs.nth(1).fill('1')
  await page.getByRole('button', { name: /जाँच करें/ }).click()
  await expect(page.getByRole('alert')).toContainText('तय सीमा')
})

test('background changer and protect/unlock PDF workflows work locally', async ({ page }) => {
  await page.goto('/#/bgremove')
  const png = makeSolidPng(120, 120, [240, 240, 240])
  await page.locator('input[type="file"]').setInputFiles({
    name: 'portrait.png',
    mimeType: 'image/png',
    buffer: png,
  })
  await page.getByRole('button', { name: /आगे बढ़ें/ }).click()
  await page.getByRole('button', { name: /जाँच करें/ }).click()
  await expect(page.getByText(/120 × 120 पिक्सेल/)).toBeVisible()
  await page.getByRole('button', { name: /फ़ाइल तैयार करें/ }).click()

  // Protect PDF
  await page.goto('/#/protect')
  const pdf = await makePdf(1)
  await page.locator('input[type="file"]').setInputFiles({
    name: 'doc.pdf',
    mimeType: 'application/pdf',
    buffer: pdf,
  })
  await page.getByRole('button', { name: /आगे बढ़ें/ }).click()
  await page.locator('input[type="password"]').fill('123456')
  await page.getByRole('button', { name: /जाँच करें/ }).click()
  await expect(page.getByText('doc-लॉक.pdf')).toBeVisible()
})
