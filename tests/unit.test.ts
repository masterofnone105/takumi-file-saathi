import assert from 'node:assert/strict'
import test from 'node:test'
import { PDFDocument } from 'pdf-lib'
import {
  UserError,
  bounds,
  checkCanvas,
  defaults,
  moved,
  ranges,
  safeName,
  size,
  targetSearch,
} from '../src/lib/model.ts'

test('ranges parses valid ranges, single pages, and Devanagari digits', () => {
  assert.deepEqual(ranges('1-3, 5', 6), [[0, 1, 2], [4]])
  assert.deepEqual(ranges('१–२, ४', 5), [[0, 1], [3]])
})

test('ranges rejects reversed, overlapping, empty, and out-of-bounds ranges', () => {
  assert.throws(() => ranges('3-1', 5), UserError)
  assert.throws(() => ranges('1-3, 2-4', 5), UserError)
  assert.throws(() => ranges('0-2', 5), UserError)
  assert.throws(() => ranges('1-7', 5), UserError)
  assert.throws(() => ranges('', 5), UserError)
})

test('bounds validates min <= max and exact target', () => {
  assert.deepEqual(bounds({ ...defaults, min: '10', max: '200', exact: '' }), [10000, 200000])
  assert.deepEqual(bounds({ ...defaults, min: '10', max: '200', exact: '50' }), [50000, 50000])
  assert.throws(() => bounds({ ...defaults, min: '300', max: '200' }), UserError)
  assert.throws(() => bounds({ ...defaults, min: '10', max: '200', exact: '250' }), UserError)
})

test('safeName strips unsafe characters and keeps extension', () => {
  assert.equal(safeName('photo:1/2?.jpg', '100x100', 'jpg'), 'photo-1-2--100x100.jpg')
  assert.equal(safeName('...', 'pdf', 'pdf'), 'फ़ाइल-pdf.pdf')
})

test('targetSearch meets reachable target and reports met=false on impossible target', async () => {
  const ok = await targetSearch(async (q) => ({ size: Math.round(q * 100000) }), 20000, 50000, false)
  assert.equal(ok.met, true)
  assert.ok(ok.candidate.size >= 20000 && ok.candidate.size <= 50000)

  const impossible = await targetSearch(async (q) => ({ size: Math.round(q * 100000) }), 100, 500, false)
  assert.equal(impossible.met, false)
  assert.equal(impossible.candidate.size, 7000)
})

test('moved, checkCanvas, and size formatting', () => {
  assert.deepEqual(moved(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a'])
  assert.doesNotThrow(() => checkCanvas(1000, 1000))
  assert.throws(() => checkCanvas(9000, 100), UserError)
  assert.equal(size(500), '500 बाइट')
  assert.equal(size(12500), '12.5 केबी')
})

test('pdf-lib creates and merges PDFs with exact page counts', async () => {
  const a = await PDFDocument.create()
  a.addPage([200, 200])
  const b = await PDFDocument.create()
  b.addPage([200, 200])
  b.addPage([200, 200])

  const merged = await PDFDocument.create()
  for (const doc of [a, b]) {
    const pages = await merged.copyPages(doc, doc.getPageIndices())
    pages.forEach((p) => merged.addPage(p))
  }
  const bytes = await merged.save()
  const reopened = await PDFDocument.load(bytes)
  assert.equal(reopened.getPageCount(), 3)
})
