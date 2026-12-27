# Papa File Saathi (पापा फ़ाइल साथी)

A mobile-first, Hindi-language file utility web app built with React, TypeScript, Vite, `pdf-lib`, `pdfjs-dist`, and `fflate`. All file processing happens locally in the browser—no uploads, no backend, no accounts, and no telemetry.

## Setup & Commands

```bash
npm install
npm run dev          # Local dev server (http://localhost:5173)
npm run typecheck    # Strict TypeScript check
npm test             # Unit tests (tests/unit.test.ts)
npm run build        # Typecheck + Vite production build + PWA app-shell script
npm run preview      # Preview production build
npm run test:browser # Playwright E2E browser tests
```

## Deployment (Vercel / Cloudflare Pages)

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **HTTPS:** Required for Web Share API (`navigator.share`) and Service Worker offline caching outside `localhost`.

## पापा के लिए त्वरित मार्गदर्शिका (Quick-Start Guide for Dad)

1. मुख्य पृष्ठ पर **आप क्या करना चाहते हैं?** के नीचे अपना काम चुनें (जैसे *फ़ोटो से पीडीएफ़ बनाएँ*, *पीडीएफ़ जोड़ें*, *पीडीएफ़ बाँटें*, *पीडीएफ़ का आकार घटाएँ*, या *फ़ोटो का आकार बदलें*)।
2. **फ़ाइल चुनें** दबाकर फ़ोन से फ़ोटो या पीडीएफ़ खोलें।
3. **सेटिंग चुनें** में ज़रूरत के अनुसार पन्नों का क्रम, केबी आकार या गुणवत्ता चुनें।
4. **जाँच करें** में बनी हुई फ़ाइल का असली आकार और झलक देखें, फिर **फ़ाइल तैयार है** पर **डाउनलोड करें** या **साझा करें** दबाएँ।

## Documents

- [PRODUCT-PLAN.md](PRODUCT-PLAN.md)
- [AGENT-BUILD-PROMPT.md](AGENT-BUILD-PROMPT.md)
- [AI-AGENT-HANDOFF.md](AI-AGENT-HANDOFF.md)
