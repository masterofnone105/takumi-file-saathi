# Product plan — Papa File Saathi

## 1. Purpose and user

Build a calm, welcoming mobile website for Dad, who may be unfamiliar with file formats, sizes, browser downloads and sharing menus. He should be able to finish a task without knowing what compression or resolution means. Use respectful, simple Hindi in Devanagari throughout the interface. Keep the language natural and explain technical terms in everyday Hindi.

The primary promise is that files stay on the device. The site is hosted as static web assets. Processing happens in the browser, and no file is sent to an application server. Sharing a result through an external app is a separate action initiated by the user.

## 2. Likely situations

- A form asks for one photo as a PDF, or several document photos in one PDF.
- A PDF has extra pages, needs to be split, or several PDFs must be joined.
- A government or job form requires a photo between 10 KB and 200 KB, possibly with exact pixel dimensions.
- A PDF is too large to send by email or upload to a portal.
- Dad picks the wrong file, selects photos in the wrong order, rotates a page accidentally, or cannot find a downloaded file.
- A phone may have limited memory, older browser support or intermittent connectivity. A file may be corrupt, encrypted, unusually large, or in an unsupported format.

## 3. Navigation and main tasks

The home screen asks **आप क्या करना चाहते हैं?** and offers large cards with an icon, a short explanation and a clear tap target.

Priority tools:

1. **फ़ोटो से पीडीएफ़ बनाएँ** — one or many photos, reorder, rotate, remove, choose page fit and margins.
2. **पीडीएफ़ जोड़ें** — select multiple PDFs, reorder whole files and optionally inspect pages.
3. **पीडीएफ़ बाँटें** — select page ranges or split into individual pages. Explain the difference with examples.
4. **पीडीएफ़ का आकार घटाएँ** — show the original size, offer quality presets and an optional maximum size, then preview and compare actual output.
5. **फ़ोटो का आकार बदलें** — target file size in KB and optional width/height in pixels, crop and rotate, preserve aspect ratio by default.

Useful next tools after the core works:

6. **पीडीएफ़ से फ़ोटो निकालें** — render selected pages to JPEG or PNG, download individually or as a locally generated ZIP.
7. **पीडीएफ़ के पन्ने चुनें** — extract selected pages into a new PDF.
8. **पन्ने व्यवस्थित करें** — rotate, reorder and remove PDF pages with confirmation before removing a page from the working copy.

Keep advanced features behind a simple expandable section. Password removal, OCR, editing PDF text and office-file conversion are outside the initial release. Explain unsupported files honestly.

## 4. Guided journey

Use the same four visible stages in each tool.

1. **फ़ाइल चुनें** — a large button opens the phone's file/photo picker. Show selected thumbnails or file names, count and size. Allow adding, replacing and removing. Drag and drop is optional on desktop.
2. **सेटिंग चुनें** — show only relevant choices, defaults and short examples. Give plain-language explanations and an expandable help link.
3. **जाँच करें** — show a real preview or page thumbnails, page order and settings. For size-targeted outputs, generate a local candidate and show its measured size before saving. Let Dad go back without losing selections.
4. **फ़ाइल तैयार है** — show filename, actual size, page count or dimensions and two prominent actions, **डाउनलोड करें** and **साझा करें** where supported. Offer **फिर से करें** and **मुख्य पृष्ठ**. Explain where downloads normally go on Android.

Use a visible progress indicator during processing, with cancel where feasible. Preserve the original files. On failure, explain what happened and offer a concrete recovery action.

## 5. Size and quality

Separate file size (KB/MB) from image dimensions (pixels). Offer common editable presets, including 10–200 KB, and custom minimum/maximum limits. Ask whether the form also specifies width and height. Do not claim that a KB target alone satisfies every form.

For photos, use local decoding and encoding. Try JPEG quality adjustments, then proportionally reduce dimensions if permitted. Measure the actual encoded bytes after each attempt. Keep a user-specified exact dimension fixed unless the user changes it. Warn if a minimum size, maximum size or required dimensions cannot all be met. Never add arbitrary padding or silently crop important content. Show actual dimensions and size before saving.

For PDFs, start with lossless optimization where supported. A useful compression mode may need a dedicated locally running engine. If a fallback rasterizes pages, explain that searchable text, links, forms and accessibility may be lost, obtain an explicit choice and show the quality tradeoff. Do not promise a specific reduction. Keep the original available.

## 6. Visual and interaction direction

Design for a narrow Android screen first. Use warm off-white surfaces, deep teal primary actions, dark ink text and restrained orange for warnings. Choose a clear Devanagari font with good shaping and a system fallback. Use generous spacing, readable type, large controls and consistent icons with text labels. Avoid decorative motion that competes with instructions.

Use a clear step indicator, a sticky primary action where it does not hide content, and gentle transitions respecting reduced-motion preferences. Use accessible focus states, screen-reader labels, keyboard support and high contrast. Aim for touch targets at least 44 by 44 CSS pixels. Provide tap-based move controls as an alternative to dragging.

## 7. Implementation approach

Create a standalone React + TypeScript + Vite app. Use PDF.js for local PDF rendering and previews, and evaluate pdf-lib for creation, merging and page operations. Verify capabilities and licenses before selecting dependencies. Use browser image APIs for resizing and encoding. Run expensive work in Web Workers where supported, with cancellation and memory-conscious processing. Use a separately evaluated browser-compatible engine for genuine PDF optimization if needed.

No application backend, accounts, analytics, remote file processing or external conversion APIs. Bundle fonts and worker assets locally where practical. Static hosting over HTTPS enables secure-context features. Native file sharing uses the Web Share API only when file sharing is supported; otherwise offer download and simple instructions for sharing the saved file. A browser cannot choose a specific destination app on the user's behalf.

Add an installable PWA and offline app-shell caching after the core workflows are reliable. Offline use requires an initial successful load and cached assets. Do not cache personal files by default.

## 8. Delivery stages

1. Build the Hindi mobile shell, reusable wizard and image-to-PDF workflow.
2. Add photo resizing and target-size validation, PDF merge, split and page previews.
3. Add PDF compression with measured results and clear limitations, plus download and native sharing fallback.
4. Add page extraction, PDF-to-image export and page organization. Improve offline support and accessibility.
5. Test on actual Android Chrome and iPhone Safari where available, plus desktop. Deploy the static build to an HTTPS host such as Vercel or Cloudflare Pages. Provide a short Hindi guide for Dad and deployment instructions for the maintainer.

## 9. Success criteria

Dad can independently choose photos, preview the order, create a PDF and save or share it. He can set a 10–200 KB photo constraint and see whether the output meets it. He can merge and split PDFs and understand the resulting files. No file contents leave the browser during processing. Unsupported and impossible requests produce actionable Hindi messages. The interface remains usable on a small phone and with larger text settings.

## Technical references

- PDF.js project: https://github.com/mozilla/pdf.js/
- pdf-lib project and documented capabilities: https://github.com/Hopding/pdf-lib
- Browser image encoding: https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob
- Native file sharing and limitations: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share
- Sharing capability detection: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare
