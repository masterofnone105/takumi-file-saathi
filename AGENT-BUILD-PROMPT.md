# Build prompt — Papa File Saathi

You are the implementation agent. Build and verify a complete standalone, mobile-first Hindi file utility website in this folder. Read `PRODUCT-PLAN.md` and `README.md` first. The intended user is the owner's father, who uses a phone and needs help with everyday photos and PDFs. Deliver a working application with real local file operations, tests and deployment instructions. Make reasonable implementation decisions independently and document important tradeoffs.

## Product contract

- All user-facing interface text must be natural, respectful Hindi in Devanagari. This includes labels, help, errors, empty states, validation, progress, dialogs, accessibility labels and download guidance. Familiar terms such as पीडीएफ़, फ़ोटो, केबी and पिक्सेल are fine. File extensions, filenames and numeric values can remain as they are. Avoid Roman Hindi and unexplained English jargon. Developer documentation and code may be English.
- Every selected file and its contents must remain on the user's device during processing. Do not add an upload endpoint, conversion service, cloud storage, account requirement, telemetry or analytics. Static hosting serves the application assets only. Explicit user-initiated sharing through a device app can send the result outside the browser, so explain that distinction.
- Prioritize confidence and ease of use. A person should be able to finish a task by following the next visible instruction. Never silently overwrite an original file or silently drop pages.
- Build real workflows. Do not ship fake processing, simulated success, placeholder controls or a server fallback for an unsupported operation. Clearly state limitations and offer a usable alternative.

## Architecture

Use React, TypeScript and Vite with a small, maintainable component and utility structure. Use an appropriate router or equivalent navigable tool routes, with browser back support. Keep file objects and temporary results in memory by default. Separate UI state from processing functions so algorithms can be tested independently. Prefer Web Workers for expensive work and support cancellation where feasible. Lazy-load heavy engines and tools.

Evaluate PDF.js for rendering and previews and pdf-lib for creating, merging and copying pages. Verify current documentation, compatibility and licenses before choosing dependencies. pdf-lib alone is not a general-purpose PDF compressor. Evaluate a browser-compatible optimization engine if needed. Document what it actually preserves. Use local browser image decoding and canvas or another suitable local encoder. Bundle workers and fonts with the app; avoid runtime CDN dependencies. Account for browsers with limited memory and canvas size limits.

Suggested folders are `src/components`, `src/features`, `src/lib`, `src/workers`, `src/i18n` and `tests`. Adapt these if a simpler structure is better. Keep Hindi strings centralized and reusable. Use strict TypeScript and consistent formatting.

## Design and navigation

Create a polished, warm and uncluttered mobile experience. Start at 320–360 CSS pixels wide. Use a warm light background, deep teal for primary actions, dark text and a restrained warning color. Use consistent icons accompanied by Hindi text. Choose a legible Devanagari font with a system fallback and verify matras and line heights. Make important buttons easy to tap, with at least 44 × 44 CSS pixel targets where possible. Respect safe-area insets and reduced-motion settings.

The home screen asks **आप क्या करना चाहते हैं?** Show large cards for the five core tools with a short example under each. Include a simple **कैसे इस्तेमाल करें** guide and a clear privacy explanation. Avoid overwhelming the home screen with advanced settings. Show the main tools first and additional tools in a clearly labeled section.

Use a shared four-stage flow:

1. **फ़ाइल चुनें** — prominent picker, selected file names or thumbnails, sizes and count. Add, remove or replace selections. On mobile use the native file picker and image picker where available. Do not force camera permission.
2. **सेटिंग चुनें** — offer sensible defaults, explain choices in one sentence, and hide optional advanced controls until expanded.
3. **जाँच करें** — show real previews, order and settings. Let the user go back without losing work. Generate a local candidate where necessary to show its actual size before the final save.
4. **फ़ाइल तैयार है** — show the real output name, size, page count or image dimensions. Offer **डाउनलोड करें** and **साझा करें** when available, plus **फिर से करें** and **मुख्य पृष्ठ**. For multiple outputs show individual downloads and a ZIP option when supported.

Use a visible step indicator with text, a clear primary action and a secondary back action. A sticky action area must not cover content. Make focus visible, announce meaningful status changes with live regions, and provide accessible names for icon buttons. Provide move-up/move-down controls alongside drag reordering. Verify keyboard navigation, screen reader labels, contrast, zoom and large text. Use confirmation before discarding a working session with unsaved changes.

## Core tools

### 1. Photos to PDF — फ़ोटो से पीडीएफ़ बनाएँ

- Accept one or multiple supported images. Show thumbnails, page numbers and the count. Allow adding more, removing, rotating and reordering each photo.
- Offer page size choices such as A4 and fit to image, orientation and a simple margin setting. Default to fitting the whole image without cropping. Preserve aspect ratio and make any crop explicit.
- Show a preview of the resulting pages. Generate a valid PDF locally in the selected order. Display actual output size and page count.
- Handle image decoding failure and unsupported formats such as HEIC on browsers that cannot decode them. Explain how to choose a supported JPEG or PNG. Do not imply universal HEIC support.

### 2. Merge PDFs — पीडीएफ़ जोड़ें

- Accept multiple PDFs, show names, sizes and page counts, and allow reordering whole files. Preview pages and remove an unwanted file before merging.
- Copy pages locally in the selected order. Preserve content as far as the library supports. Explain limitations for forms, bookmarks, attachments and digital signatures. Warn that modifying a signed document can invalidate its signature.
- Reject unreadable or unsupported encrypted files with an actionable Hindi message. Never silently skip a failed file.

### 3. Split PDFs — पीडीएफ़ बाँटें

- Show page thumbnails and total count. Offer **हर पन्ने की अलग फ़ाइल** and **पन्नों की सीमा चुनें**. Explain a range using an example such as 1–3 and 5–7.
- Validate one-based page numbers, reversed ranges, out-of-bounds values, empty selections and overlaps. Clearly show which output files will be produced. Let the user select pages visually when practical.
- Produce valid separate PDFs locally. Offer individual downloads and a ZIP for multiple results. Also support extracting selected pages into one new PDF as a separate action.

### 4. Compress PDF — पीडीएफ़ का आकार घटाएँ

- Show the original size and offer clear quality presets such as **अच्छी गुणवत्ता**, **संतुलित**, **कम आकार**. Offer an optional maximum size in KB or MB. Explain that exact targets may be impossible.
- Use a real local optimization strategy. Measure output size and report original size, final size and percentage change. A file may already be optimized or may grow. In that case explain the result and let the user keep the original.
- Prefer preserving selectable text, links, forms and vector content. If an image-based fallback is necessary, explain that these features can be lost, ask the user to opt in, and preview the visual impact. Render pages sequentially to control memory. Never silently rasterize the entire document.
- If the target cannot be met, show the closest valid result and offer a quality adjustment. Never claim the target was achieved without checking bytes.

### 5. Resize photo — फ़ोटो का आकार बदलें

- This is a central workflow for application forms. Ask whether the user needs a file size in KB, pixel dimensions, or both. Explain the difference with a short example.
- Offer an editable 10–200 KB preset, custom minimum and maximum KB, and an optional exact target. Provide width and height in pixels, an aspect-ratio lock, rotation and an explicit crop tool. Show the original and proposed dimensions and size.
- Validate positive values and minimum ≤ maximum. Define KB consistently in the UI and code, preferably 1 KB = 1,000 bytes, and show measured bytes when a boundary matters. If a form uses 1,024 bytes per KB, explain the convention in help or allow precise byte limits.
- Encode locally to JPEG for size targeting where appropriate. Check actual output MIME type and encoded byte length. Search quality settings, then reduce dimensions proportionally only if the user allows it. Bound attempts and preserve fixed dimensions when specified. An exact byte count or minimum size may be impossible. Do not add arbitrary padding, silently crop, stretch or misrepresent success.
- Preview the actual encoded candidate and display measured size and dimensions. If all constraints cannot be satisfied, explain which failed and offer specific adjustments. Do not label an out-of-range file as ready for the requested form. Allow an explicit choice to save the noncompliant candidate with a warning.

## Additional tools

After the core flows work, implement PDF-to-image export for selected pages, with JPEG/PNG choice, and PDF page organization for rotate, reorder and remove. Use the same preview and save flow. Support ZIP for multiple images. Keep these tools discoverable without crowding the home screen. OCR, office-document conversion, password bypass and editing existing PDF text are outside the initial scope. Explain unsupported inputs gracefully.

## Save and share behavior

- Use a real Blob/File and a descriptive safe filename with the correct extension. Offer a download using a browser-supported mechanism. Release object URLs when no longer needed without breaking downloads or previews.
- For sharing, feature-detect `navigator.share` and check `navigator.canShare({ files: [file] })`. Invoke sharing directly from a user tap over HTTPS. The device chooses which apps appear. Never promise WhatsApp or another specific destination. Handle cancellation quietly and recover from unsupported or denied sharing.
- When native file sharing is unavailable, show **डाउनलोड करें** and a short guide to sharing the saved file from the phone's Files/Downloads app. Explain that the download location depends on the browser. Do not imply that a file was saved to a specific folder if the browser cannot confirm it.

## Reliability and privacy

Validate file signatures where practical, as well as type and extension. Set reasonable documented limits for file count, bytes, page count and image dimensions based on testing. Avoid loading all rendered pages at full resolution. Handle malformed PDFs, encrypted PDFs, memory exhaustion, unsupported image types, empty selections and worker failures. Show actual progress when measurable and an indeterminate indicator otherwise. Provide cancellation where supported and clean up workers, object URLs, canvases and temporary buffers.

Keep personal files out of localStorage, IndexedDB, service-worker caches and logs by default. No file content in error reports. Do not use remote fonts or third-party scripts at runtime. Explain that sharing sends the file to the chosen external app. Reset clears in-memory working data; do not claim secure erasure from device storage.

Provide helpful Hindi messages, for example **यह फ़ाइल खुल नहीं सकी। दूसरी फ़ाइल चुनें।** and **तय आकार में फ़ोटो साफ़ नहीं रह पा रही है। पिक्सेल या आकार की सीमा बदलकर देखें।** Include a retry or next action where appropriate. Avoid raw exception text in the UI.

## Hosting and offline use

Produce a static build that works on an HTTPS static host. Provide local development, build and preview commands, plus deployment steps for Vercel or Cloudflare Pages. Configure route fallback and worker asset paths as needed. Do not require backend secrets. Explain that HTTPS is needed for native sharing and service workers outside localhost.

If adding an installable PWA, provide a manifest, icons and versioned app-shell caching. Cache application assets only, never selected documents or generated files. Explain that offline operation requires a prior successful load and cached assets. Ensure updates do not strand the user on stale worker versions. Test online and offline behavior.

## Verification and handoff

Write unit tests for page range parsing, size validation, filename handling and image target-search logic. Add integration or browser tests for the main journeys using synthetic fixtures. Cover multiple photos in order, merge, split, page extraction, a 10–200 KB image request, impossible constraints, PDF compression outcomes, malformed and encrypted files, cancellation, download and share fallback. Test actual PDF outputs by reopening them and checking page counts and order. Verify actual encoded bytes and dimensions for images.

Run type checking, tests and a production build. Inspect the interface at narrow phone widths and desktop, including larger text, long Hindi labels, errors and the final save screen. Test Android Chrome and iPhone Safari on real devices if available. Clearly distinguish tests actually run from device checks still outstanding. Verify in browser developer tools that selecting and processing files causes no file uploads.

Deliver the source, a concise README with setup and deployment commands, a Hindi quick-start guide for Dad, and a short record of limitations and test results. Review the completed flows for dead ends and misleading success messages. Finish with the working app and an honest summary of any remaining limitations.
