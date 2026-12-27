import fs from 'node:fs'
import path from 'node:path'
import { deflateSync } from 'node:zlib'

const dist = path.resolve('dist')
if (!fs.existsSync(dist)) {
  throw new Error('dist directory not found — run vite build first')
}

function walk(dir, base = '') {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const files = []
  for (const e of entries) {
    const rel = base ? `${base}/${e.name}` : e.name
    if (e.isDirectory()) {
      files.push(...walk(path.join(dir, e.name), rel))
    } else if (!e.name.endsWith('.map')) {
      files.push('/' + rel)
    }
  }
  return files
}

// Generate a solid #153f35 / #f4cb70 PNG icon without external dependencies
function makePng(size) {
  const width = size
  const height = size
  const raw = Buffer.alloc((width * 4 + 1) * height)
  const pad = Math.round(size * 0.16)
  for (let y = 0; y < height; y++) {
    const row = y * (width * 4 + 1)
    raw[row] = 0
    for (let x = 0; x < width; x++) {
      const idx = row + 1 + x * 4
      const inside = x >= pad && x < width - pad && y >= pad && y < height - pad
      if (inside) {
        // Warm gold folder badge (#f4cb70)
        raw[idx] = 0xf4
        raw[idx + 1] = 0xcb
        raw[idx + 2] = 0x70
        raw[idx + 3] = 0xff
      } else {
        // Deep teal background (#153f35)
        raw[idx] = 0x15
        raw[idx + 1] = 0x3f
        raw[idx + 2] = 0x35
        raw[idx + 3] = 0xff
      }
    }
  }

  function crc32(buf) {
    let c = 0xffffffff
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i]
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
    }
    return (c ^ 0xffffffff) >>> 0
  }
  function chunk(type, data) {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length, 0)
    const t = Buffer.from(type, 'ascii')
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0)
    return Buffer.concat([len, t, data, crc])
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const idat = deflateSync(raw)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

fs.writeFileSync(path.join(dist, 'icon-192.png'), makePng(192))
fs.writeFileSync(path.join(dist, 'icon-512.png'), makePng(512))

const manifest = {
  name: 'तक़ुमी (Takumi)',
  short_name: 'तक़ुमी',
  description: 'फ़ोटो और पीडीएफ़ की शांत कारीगरी, सीधे आपके फ़ोन पर।',
  start_url: '/',
  display: 'standalone',
  background_color: '#f8f9f5',
  theme_color: '#153f35',
  lang: 'hi',
  icons: [
    { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
  ],
}
fs.writeFileSync(path.join(dist, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2))

const assets = walk(dist).filter((f) => f !== '/sw.js')
const version = 'takumi-' + Date.now().toString(36)
const sw = `const CACHE = '${version}';
const ASSETS = ${JSON.stringify(assets)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
`
fs.writeFileSync(path.join(dist, 'sw.js'), sw)
console.log(`Generated PWA manifest, icons, and sw.js (${assets.length} app-shell assets, cache ${version})`)
