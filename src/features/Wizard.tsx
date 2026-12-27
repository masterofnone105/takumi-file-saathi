import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Download,
  FileArchive,
  FolderOpen,
  House,
  RotateCw,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react'
import { steps, type Tool } from '../catalog'
import { inspectImage, removeOrChangeBackground, resizePhoto } from '../lib/image'
import {
  defaults,
  message,
  moved,
  ranges,
  size,
  type PageItem,
  type Result,
  type Settings,
  type Source,
} from '../lib/model'
import {
  combineIdCard,
  compressPdf,
  exportPdfImages,
  extractPdfPages,
  inspectPdf,
  loadPdfPageThumbs,
  mergePdfs,
  organizePdf,
  photosToPdf,
  protectPdf,
  splitPdf,
  unlockPdf,
} from '../lib/pdf'
import { canShareFiles, createZipFile, downloadFile, shareFiles } from '../lib/save'

type Props = {
  tool: Tool
  mark: (dirty: boolean) => void
  home: () => void
}

type PageThumb = PageItem & { thumb: string; selected: boolean }

export default function Wizard({ tool, mark, home }: Props) {
  const [step, setStep] = useState(0)
  const [sources, setSources] = useState<Source[]>([])
  const [settings, setSettings] = useState<Settings>({ ...defaults })
  const [pageItems, setPageItems] = useState<PageThumb[]>([])
  const [results, setResults] = useState<Result[]>([])
  const [customNames, setCustomNames] = useState<Record<number, string>>({})
  const [previewUrls, setPreviewUrls] = useState<string[]>([])
  const [busyText, setBusyText] = useState('')
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const isImageTool = tool.id === 'photos' || tool.id === 'resize' || tool.id === 'bgremove' || tool.id === 'idcard'
  const isMultiFile = tool.id === 'photos' || tool.id === 'merge' || tool.id === 'idcard'
  const accept = isImageTool ? 'image/*' : 'application/pdf,.pdf'

  useEffect(() => {
    mark(sources.length > 0 && step < 3)
  }, [sources.length, step, mark])

  useEffect(() => {
    const urls = results.map((r) => URL.createObjectURL(r.file))
    setPreviewUrls(urls)
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [results])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  function updateSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }))
  }

  async function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files || [])
    e.target.value = ''
    if (!list.length) return
    setError('')
    setNotice('')
    setBusyText('फ़ाइल जाँची जा रही है…')
    setProgress({ done: 0, total: list.length })

    try {
      const inspected: Source[] = []
      for (let i = 0; i < list.length; i++) {
        const file = list[i]
        const id = `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`
        const item = isImageTool
          ? await inspectImage(file, id)
          : await inspectPdf(file, id, tool.id === 'unlock')
        inspected.push(item)
        setProgress({ done: i + 1, total: list.length })
      }

      const nextSources = isMultiFile ? [...sources, ...inspected] : [inspected[0]]
      setSources(nextSources)

      if (tool.id === 'organize' || tool.id === 'extract' || tool.id === 'split') {
        setBusyText('पन्नों की झलक तैयार हो रही है…')
        const thumbs = await loadPdfPageThumbs(inspected[0].file, (done, total) => setProgress({ done, total }))
        setPageItems(thumbs.map((t) => ({ ...t, selected: true })))
        if (tool.id === 'split') {
          updateSetting('ranges', `1-${inspected[0].pages}`)
        }
      } else if (tool.id === 'export') {
        updateSetting('ranges', `1-${inspected[0].pages}`)
      }
    } catch (err) {
      setError(message(err))
    } finally {
      setBusyText('')
      setProgress(null)
    }
  }

  function removeSource(id: string) {
    setSources((prev) => prev.filter((s) => s.id !== id))
    setError('')
  }

  function rotateSource(id: string) {
    setSources((prev) =>
      prev.map((s) => (s.id === id ? { ...s, rotation: (s.rotation + 90) % 360 } : s)),
    )
  }

  function moveSource(index: number, delta: number) {
    const to = index + delta
    if (to < 0 || to >= sources.length) return
    setSources((prev) => moved(prev, index, to))
  }

  function rotatePage(index: number) {
    setPageItems((prev) =>
      prev.map((p, i) => (i === index ? { ...p, rotation: (p.rotation + 90) % 360 } : p)),
    )
  }

  function movePage(index: number, delta: number) {
    const to = index + delta
    if (to < 0 || to >= pageItems.length) return
    setPageItems((prev) => moved(prev, index, to))
  }

  function removePage(index: number) {
    if (pageItems.length <= 1) {
      setError('कम से कम एक पन्ना रखना ज़रूरी है।')
      return
    }
    if (!confirm(`क्या आप पन्ना ${pageItems[index].index + 1} हटाना चाहते हैं? मूल फ़ाइल सुरक्षित रहेगी।`)) {
      return
    }
    setPageItems((prev) => prev.filter((_, i) => i !== index))
  }

  function togglePageSelected(index: number) {
    setPageItems((prev) => prev.map((p, i) => (i === index ? { ...p, selected: !p.selected } : p)))
  }

  async function buildCandidateAndGoToReview() {
    setError('')
    setNotice('')
    if (!sources.length) {
      setError('कृपया पहले कोई फ़ाइल चुनें।')
      return
    }
    if (tool.id === 'merge' && sources.length < 2) {
      setError('जोड़ने के लिए कम से कम दो पीडीएफ़ फ़ाइलें चुनें।')
      return
    }

    const ctrl = new AbortController()
    abortRef.current = ctrl
    setBusyText('जाँच के लिए फ़ाइल तैयार की जा रही है…')
    setProgress(null)

    try {
      let out: Result[] = []
      if (tool.id === 'photos') {
        out = [await photosToPdf(sources, settings, (done, total) => setProgress({ done, total }), ctrl.signal)]
      } else if (tool.id === 'merge') {
        out = [await mergePdfs(sources, (done, total) => setProgress({ done, total }), ctrl.signal)]
      } else if (tool.id === 'split') {
        out = await splitPdf(sources[0], settings, (done, total) => setProgress({ done, total }), ctrl.signal)
      } else if (tool.id === 'compress') {
        out = [await compressPdf(sources[0], settings, (done, total) => setProgress({ done, total }), ctrl.signal)]
      } else if (tool.id === 'resize') {
        out = [await resizePhoto(sources[0], settings)]
      } else if (tool.id === 'bgremove') {
        out = [await removeOrChangeBackground(sources[0], settings)]
      } else if (tool.id === 'idcard') {
        out = [await combineIdCard(sources, settings)]
      } else if (tool.id === 'protect') {
        out = [await protectPdf(sources[0], settings)]
      } else if (tool.id === 'unlock') {
        out = [await unlockPdf(sources[0], settings, (done, total) => setProgress({ done, total }), ctrl.signal)]
      } else if (tool.id === 'export') {
        out = await exportPdfImages(sources[0], settings, (done, total) => setProgress({ done, total }), ctrl.signal)
      } else if (tool.id === 'extract') {
        const chosen = pageItems.filter((p) => p.selected).map((p) => p.index)
        out = [await extractPdfPages(sources[0], chosen)]
      } else if (tool.id === 'organize') {
        out = [await organizePdf(sources[0], pageItems)]
      }
      setResults(out)
      setCustomNames(
        Object.fromEntries(out.map((r, i) => [i, r.file.name.replace(/\.[^.]+$/, '')])),
      )
      setStep(2)
    } catch (err) {
      setError(message(err))
    } finally {
      abortRef.current = null
      setBusyText('')
      setProgress(null)
    }
  }

  function confirmFinalSave() {
    if (!results.length) return
    setStep(3)
    mark(false)
  }

  function keepOriginalInstead() {
    if (!sources[0]) return
    setResults([{ file: sources[0].file, pages: sources[0].pages, note: 'मूल फ़ाइल बिना बदलाव के चुनी गई।' }])
    setStep(3)
    mark(false)
  }

  function namedFile(r: Result, idx: number): File {
    const extMatch = r.file.name.match(/(\.[^.]+)$/)
    const ext = extMatch ? extMatch[1] : ''
    const raw = (customNames[idx] ?? '').trim()
    const clean = raw
      .replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g, '-')
      .replace(/^[ .]+|[ .]+$/g, '')
      .slice(0, 80)
    const finalName = clean ? `${clean}${ext}` : r.file.name
    if (finalName === r.file.name) return r.file
    return new File([r.file], finalName, { type: r.file.type })
  }

  async function handleZipDownload() {
    if (results.length < 2) return
    const zipFile = await createZipFile(
      results.map((r, idx) => namedFile(r, idx)),
      sources[0]?.file.name || 'तक़ुमी',
    )
    downloadFile(zipFile)
    setNotice('ज़िप (ZIP) फ़ाइल डाउनलोड के लिए भेजी गई।')
  }

  async function handleShare(files: File[]) {
    const res = await shareFiles(files, tool.title)
    if (res === 'shared') {
      setNotice('चुने हुए ऐप से साझा किया गया।')
    } else if (res === 'unsupported') {
      setNotice('इस ब्राउज़र में सीधा साझा उपलब्ध नहीं है। पहले डाउनलोड करें, फिर फ़ोन के Files या Downloads ऐप से भेजें।')
    }
  }

  function resetAll() {
    abortRef.current?.abort()
    setStep(0)
    setSources([])
    setPageItems([])
    setResults([])
    setCustomNames({})
    setError('')
    setNotice('')
    setSettings({ ...defaults })
    mark(false)
  }

  const splitSummary = useMemo(() => {
    if (tool.id !== 'split' || !sources[0]) return ''
    if (settings.split === 'each') {
      return `कुल ${sources[0].pages} अलग-अलग पीडीएफ़ फ़ाइलें बनेंगी।`
    }
    try {
      const groups = ranges(settings.ranges, sources[0].pages)
      return `कुल ${groups.length} पीडीएफ़ फ़ाइलें बनेंगी।`
    } catch {
      return 'सही सीमा लिखें, जैसे 1–3, 5–7।'
    }
  }, [tool.id, sources, settings.split, settings.ranges])

  const allShareable = results.length > 0 && canShareFiles(results.map((r) => r.file))

  return (
    <div>
      <div className="wizhead">
        <div className="headingline">
          <span className={`tileicon ${tool.color}`}>
            <tool.icon />
          </span>
          <div>
            <h1>{tool.title}</h1>
            <p>{tool.desc}</p>
          </div>
        </div>
      </div>

      <ol className="stepper" aria-label="काम के चरण">
        {steps.map((label, idx) => (
          <li key={label} className={idx === step ? 'current' : idx < step ? 'done' : ''}>
            <i>{idx + 1}</i>
            <span>{label}</span>
          </li>
        ))}
      </ol>

      <div className="panel">
        <div role="status" aria-live="polite" className="sr">
          {busyText || notice || error || `चरण ${step + 1}: ${steps[step]}`}
        </div>

        {busyText && (
          <div className="busy notice">
            <span>{busyText}</span>
            {progress && <progress value={progress.done} max={progress.total} />}
            <button
              type="button"
              className="smallbtn"
              onClick={() => abortRef.current?.abort()}
            >
              रोकें
            </button>
          </div>
        )}

        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}

        {notice && <div className="notice">{notice}</div>}

        {/* STEP 1: फ़ाइल चुनें */}
        {step === 0 && (
          <section>
            <h2>1. {steps[0]}</h2>
            <p className="sub">
              {isImageTool
                ? 'फ़ोन या कंप्यूटर से साफ़ जेपीईजी (JPEG) या पीएनजी (PNG) फ़ोटो चुनें।'
                : 'अपने डिवाइस से पीडीएफ़ फ़ाइल चुनें।'}
            </p>

            <div className="picker">
              <Upload size={30} />
              <input
                ref={inputRef}
                type="file"
                accept={accept}
                multiple={isMultiFile}
                className="sr"
                aria-label={isImageTool ? 'फ़ोटो चुनें' : 'पीडीएफ़ चुनें'}
                onChange={handleFiles}
              />
              <button
                type="button"
                className="primary"
                onClick={() => inputRef.current?.click()}
              >
                <FolderOpen size={18} />
                {sources.length
                  ? isMultiFile
                    ? 'और फ़ाइलें जोड़ें'
                    : 'दूसरी फ़ाइल चुनें'
                  : isImageTool
                    ? 'फ़ोटो चुनें'
                    : 'पीडीएफ़ चुनें'}
              </button>
              <p>
                {isMultiFile
                  ? 'आप एक साथ कई फ़ाइलें चुन सकते हैं या बाद में और जोड़ सकते हैं।'
                  : 'एक बार में एक फ़ाइल चुनें। मूल फ़ाइल में कोई बदलाव नहीं होगा।'}
              </p>
            </div>

            {sources.length > 0 && (
              <>
                <p className="sub">
                  चुनी गई फ़ाइलें: <strong>{sources.length}</strong>
                  {isMultiFile && sources.length > 1
                    ? ' — इसी क्रम में जुड़ेंगी। क्रम बदलने के लिए ‘ऊपर’ या ‘नीचे’ दबाएँ।'
                    : ''}
                </p>
                <div className="filelist">
                  {sources.map((s, idx) => (
                    <div key={s.id} className="fileitem">
                      {s.thumb && (
                        <img
                          src={s.thumb}
                          alt={s.file.name}
                          style={{ transform: `rotate(${s.rotation}deg)` }}
                        />
                      )}
                      <div className="fileinfo">
                        <strong>
                          {isMultiFile ? `${idx + 1}. ` : ''}
                          {s.file.name}
                        </strong>
                        <small>
                          आकार: {size(s.file.size)}
                          {isImageTool
                            ? ` · ${s.width} × ${s.height} पिक्सेल`
                            : s.pages > 0
                              ? ` · ${s.pages} पन्ने`
                              : ' · पासवर्ड से सुरक्षित'}
                          {s.rotation ? ` · ${s.rotation}° घुमाया` : ''}
                        </small>
                      </div>
                      <div className="toolsrow">
                        {isImageTool && (
                          <button
                            type="button"
                            className="smallbtn"
                            aria-label={`${s.file.name} घुमाएँ`}
                            onClick={() => rotateSource(s.id)}
                          >
                            <RotateCw size={15} /> घुमाएँ
                          </button>
                        )}
                        {isMultiFile && (
                          <>
                            <button
                              type="button"
                              className="smallbtn"
                              disabled={idx === 0}
                              aria-label={`${s.file.name} ऊपर ले जाएँ`}
                              onClick={() => moveSource(idx, -1)}
                            >
                              <ArrowUp size={15} /> ऊपर
                            </button>
                            <button
                              type="button"
                              className="smallbtn"
                              disabled={idx === sources.length - 1}
                              aria-label={`${s.file.name} नीचे ले जाएँ`}
                              onClick={() => moveSource(idx, 1)}
                            >
                              <ArrowDown size={15} /> नीचे
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="smallbtn"
                          aria-label={`${s.file.name} हटाएँ`}
                          onClick={() => removeSource(s.id)}
                        >
                          <Trash2 size={15} /> हटाएँ
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            <div className="actions">
              <button type="button" className="secondary" onClick={home}>
                <ArrowLeft size={16} /> मुख्य पृष्ठ
              </button>
              <button
                type="button"
                className="primary"
                disabled={!sources.length || Boolean(busyText)}
                onClick={() => setStep(1)}
              >
                आगे बढ़ें <ArrowRight size={16} />
              </button>
            </div>
          </section>
        )}

        {/* STEP 2: सेटिंग चुनें */}
        {step === 1 && (
          <section>
            <h2>2. {steps[1]}</h2>

            {tool.id === 'photos' && (
              <>
                <p className="sub">पन्ने का आकार और किनारे चुनें। डिफ़ॉल्ट रूप से पूरी फ़ोटो बिना कटे पन्ने में समा जाती है।</p>
                <div className="fieldgrid">
                  <label className="field">
                    पन्ने का आकार
                    <select value={settings.paper} onChange={(e) => updateSetting('paper', e.target.value)}>
                      <option value="a4">A4 (फ़ॉर्म व प्रिंट के लिए मानक)</option>
                      <option value="fit">फ़ोटो के बराबर पन्ना</option>
                    </select>
                  </label>
                  <label className="field">
                    पन्ने की दिशा
                    <select value={settings.orientation} onChange={(e) => updateSetting('orientation', e.target.value)}>
                      <option value="portrait">खड़ा (Portrait)</option>
                      <option value="landscape">आड़ा (Landscape)</option>
                      <option value="auto">फ़ोटो के अनुसार अपने-आप</option>
                    </select>
                  </label>
                  <label className="field">
                    किनारे की जगह (Margin)
                    <select value={settings.margin} onChange={(e) => updateSetting('margin', e.target.value)}>
                      <option value="small">हल्का किनारा</option>
                      <option value="none">कोई किनारा नहीं</option>
                      <option value="large">बड़ा किनारा</option>
                    </select>
                  </label>
                </div>
              </>
            )}

            {tool.id === 'merge' && (
              <>
                <p className="sub">फ़ाइलें ऊपर से नीचे इसी क्रम में जुड़ेंगी। चाहें तो क्रम बदलें।</p>
                <div className="filelist">
                  {sources.map((s, idx) => (
                    <div key={s.id} className="fileitem">
                      <div className="fileinfo">
                        <strong>{idx + 1}. {s.file.name}</strong>
                        <small>{s.pages} पन्ने · {size(s.file.size)}</small>
                      </div>
                      <div className="toolsrow">
                        <button type="button" className="smallbtn" disabled={idx === 0} onClick={() => moveSource(idx, -1)} aria-label="ऊपर ले जाएँ">
                          <ArrowUp size={15} /> ऊपर
                        </button>
                        <button type="button" className="smallbtn" disabled={idx === sources.length - 1} onClick={() => moveSource(idx, 1)} aria-label="नीचे ले जाएँ">
                          <ArrowDown size={15} /> नीचे
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="formhint">
                  चेतावनी: यदि किसी पीडीएफ़ पर डिजिटल हस्ताक्षर या फ़ॉर्म हैं, तो जोड़ने के बाद वे बदल सकते हैं।
                </p>
              </>
            )}

            {tool.id === 'split' && (
              <>
                <p className="sub">हर पन्ने की अलग फ़ाइल बनाएँ या पन्नों की सीमा लिखें (जैसे 1–3, 5–7)।</p>
                <div className="fieldgrid">
                  <label className="field">
                    बाँटने का तरीका
                    <select value={settings.split} onChange={(e) => updateSetting('split', e.target.value)}>
                      <option value="each">हर पन्ने की अलग फ़ाइल</option>
                      <option value="ranges">पन्नों की सीमा चुनें</option>
                    </select>
                  </label>
                  {settings.split === 'ranges' && (
                    <label className="field">
                      पन्नों की सीमा (उदाहरण: 1–3, 5–7)
                      <input
                        type="text"
                        value={settings.ranges}
                        onChange={(e) => updateSetting('ranges', e.target.value)}
                        placeholder="1–3, 5–7"
                      />
                    </label>
                  )}
                </div>
                <p className="notice">{splitSummary}</p>
              </>
            )}

            {tool.id === 'compress' && (
              <>
                <p className="sub">
                  मूल आकार: <strong>{size(sources[0].file.size)}</strong> ({sources[0].pages} पन्ने)। पहले बिना गुणवत्ता खोए आकार घटाया जाता है।
                </p>
                <div className="fieldgrid">
                  <label className="field">
                    गुणवत्ता का स्तर
                    <select value={settings.quality} onChange={(e) => updateSetting('quality', e.target.value)}>
                      <option value="high">अच्छी गुणवत्ता</option>
                      <option value="balanced">संतुलित (सुझाव)</option>
                      <option value="compact">कम आकार</option>
                    </select>
                  </label>
                  <label className="field">
                    अधिकतम लक्ष्य (वैकल्पिक)
                    <input
                      type="number"
                      min="1"
                      placeholder="जैसे 200"
                      value={settings.pdfMax}
                      onChange={(e) => updateSetting('pdfMax', e.target.value)}
                    />
                  </label>
                  <label className="field">
                    इकाई
                    <select value={settings.unit} onChange={(e) => updateSetting('unit', e.target.value)}>
                      <option value="kb">केबी (KB)</option>
                      <option value="mb">एमबी (MB)</option>
                    </select>
                  </label>
                </div>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={settings.raster}
                    onChange={(e) => updateSetting('raster', e.target.checked)}
                  />
                  <span>यदि सामान्य तरीके से आकार कम न हो, तो पन्नों को तस्वीर बनाकर घटाएँ (इसमें टेक्स्ट कॉपी व लिंक हट जाएँगे)</span>
                </label>
                <p className="formhint">
                  हर पीडीएफ़ तय सीमा तक नहीं घट सकती। जाँच वाले चरण में वास्तविक आकार दिखाया जाएगा।
                </p>
              </>
            )}

            {tool.id === 'resize' && (
              <>
                <p className="sub">
                  मूल फ़ोटो: <strong>{size(sources[0].file.size)}</strong> · {sources[0].width} × {sources[0].height} पिक्सेल।
                  केबी फ़ाइल की जगह बताता है और पिक्सेल तस्वीर की चौड़ाई-ऊँचाई।
                </p>
                <div className="fieldgrid">
                  <label className="field">
                    आपको क्या बदलना है?
                    <select value={settings.goal} onChange={(e) => updateSetting('goal', e.target.value)}>
                      <option value="size">केवल फ़ाइल का आकार (केबी)</option>
                      <option value="pixels">केवल पिक्सेल (चौड़ाई × ऊँचाई)</option>
                      <option value="both">केबी और पिक्सेल दोनों</option>
                    </select>
                  </label>

                  {(settings.goal === 'size' || settings.goal === 'both') && (
                    <>
                      <label className="field">
                        न्यूनतम आकार (केबी)
                        <input type="number" min="1" value={settings.min} onChange={(e) => updateSetting('min', e.target.value)} />
                      </label>
                      <label className="field">
                        अधिकतम आकार (केबी)
                        <input type="number" min="1" value={settings.max} onChange={(e) => updateSetting('max', e.target.value)} />
                      </label>
                    </>
                  )}

                  {(settings.goal === 'pixels' || settings.goal === 'both') && (
                    <>
                      <label className="field">
                        चौड़ाई (पिक्सेल)
                        <input type="number" min="1" placeholder="जैसे 300" value={settings.width} onChange={(e) => updateSetting('width', e.target.value)} />
                      </label>
                      <label className="field">
                        ऊँचाई (पिक्सेल)
                        <input type="number" min="1" placeholder="जैसे 400" value={settings.height} onChange={(e) => updateSetting('height', e.target.value)} />
                      </label>
                    </>
                  )}
                </div>

                {settings.goal === 'size' && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={settings.reduce}
                      onChange={(e) => updateSetting('reduce', e.target.checked)}
                    />
                    <span>तय केबी में लाने के लिए ज़रूरत पड़ने पर तस्वीर का पिक्सेल आकार भी अनुपात में छोटा करें</span>
                  </label>
                )}

                <details open={showAdvanced} onToggle={(e) => setShowAdvanced((e.target as HTMLDetailsElement).open)}>
                  <summary>अतिरिक्त विकल्प (क्रॉप व तय केबी)</summary>
                  <div className="fieldgrid">
                    <label className="field">
                      सटीक लक्ष्य (केबी, वैकल्पिक)
                      <input type="number" min="1" placeholder="खाली छोड़ें या लिखें" value={settings.exact} onChange={(e) => updateSetting('exact', e.target.value)} />
                    </label>
                    <label className="field">
                      काट-छाँट (Crop)
                      <select value={settings.crop} onChange={(e) => updateSetting('crop', e.target.value)}>
                        <option value="full">पूरी फ़ोटो (बिना कटे)</option>
                        <option value="square">चौकोर (1:1)</option>
                        <option value="portrait">पासपोर्ट (3:4)</option>
                      </select>
                    </label>
                  </div>
                </details>
              </>
            )}

            {tool.id === 'bgremove' && (
              <>
                <p className="sub">नया बैकग्राउंड चुनें। यह सादे या एक-रंग के बैकग्राउंड (दीवार/पर्दे) पर सबसे अच्छा काम करता है।</p>
                <div className="fieldgrid">
                  <label className="field">
                    बैकग्राउंड का रंग
                    <select value={settings.bgColor} onChange={(e) => updateSetting('bgColor', e.target.value)}>
                      <option value="white">सफ़ेद (पासपोर्ट फ़ॉर्म के लिए)</option>
                      <option value="blue">हल्का नीला (आधिकारिक फ़ोटो)</option>
                      <option value="cream">क्रीम (हल्का गर्म रंग)</option>
                      <option value="transparent">पारदर्शी (PNG)</option>
                    </select>
                  </label>
                  <label className="field">
                    किनारे की सहनशीलता ({settings.bgTolerance})
                    <input
                      type="range"
                      min="12"
                      max="80"
                      value={settings.bgTolerance}
                      onChange={(e) => updateSetting('bgTolerance', e.target.value)}
                    />
                  </label>
                </div>
              </>
            )}

            {tool.id === 'idcard' && (
              <>
                <p className="sub">आगे और पीछे की फ़ोटो एक A4 पन्ने पर रखने का तरीका चुनें। (अधिकतम 2 फ़ोटो)</p>
                <div className="fieldgrid">
                  <label className="field">
                    पन्ने पर जमावट
                    <select value={settings.idLayout} onChange={(e) => updateSetting('idLayout', e.target.value)}>
                      <option value="vertical">ऊपर और नीचे (सुझाव)</option>
                      <option value="horizontal">बाएँ और दाएँ</option>
                    </select>
                  </label>
                </div>
              </>
            )}

            {(tool.id === 'protect' || tool.id === 'unlock') && (
              <>
                <p className="sub">
                  {tool.id === 'protect'
                    ? 'ऐसा पासवर्ड लिखें जिसे आप आसानी से याद रख सकें।'
                    : 'इस पीडीएफ़ को खोलने वाला सही पासवर्ड लिखें (जैसे बैंक स्टेटमेंट या आधार का पासवर्ड)।'}
                </p>
                <div className="fieldgrid">
                  <label className="field">
                    {tool.id === 'protect' ? 'नया पासवर्ड' : 'पीडीएफ़ का पासवर्ड'}
                    <input
                      type="password"
                      value={settings.pdfPassword}
                      onChange={(e) => updateSetting('pdfPassword', e.target.value)}
                      placeholder="पासवर्ड लिखें…"
                    />
                  </label>
                </div>
              </>
            )}

            {tool.id === 'export' && (
              <>
                <p className="sub">कुल {sources[0].pages} पन्ने हैं। चुनें कि कौन-से पन्ने किस फ़ॉर्मेट में निकालने हैं।</p>
                <div className="fieldgrid">
                  <label className="field">
                    पन्नों की सीमा (जैसे 1–3, 5)
                    <input type="text" value={settings.ranges} onChange={(e) => updateSetting('ranges', e.target.value)} />
                  </label>
                  <label className="field">
                    फ़ोटो फ़ॉर्मेट
                    <select value={settings.format} onChange={(e) => updateSetting('format', e.target.value)}>
                      <option value="jpeg">जेपीईजी (JPEG — कम आकार)</option>
                      <option value="png">पीएनजी (PNG — साफ़ टेक्स्ट)</option>
                    </select>
                  </label>
                </div>
              </>
            )}

            {(tool.id === 'extract' || tool.id === 'organize') && (
              <>
                <p className="sub">
                  {tool.id === 'extract'
                    ? 'जिन पन्नों को नई पीडीएफ़ में रखना है, उन पर सही का निशान लगाएँ।'
                    : 'पन्नों को घुमाएँ, ऊपर-नीचे करें या अनावश्यक पन्ना हटाएँ।'}
                </p>
                <div className="pagelist">
                  {pageItems.map((p, idx) => (
                    <div key={`${p.index}-${idx}`} className="pagebox">
                      {p.thumb && (
                        <img
                          src={p.thumb}
                          alt={`पन्ना ${p.index + 1}`}
                          style={{ transform: `rotate(${p.rotation}deg)` }}
                        />
                      )}
                      <span className="ordername">
                        <strong>पन्ना {p.index + 1}</strong>
                        {p.rotation ? ` (${p.rotation}° घुमाया)` : ''}
                      </span>
                      {tool.id === 'extract' ? (
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={p.selected}
                            onChange={() => togglePageSelected(idx)}
                          />
                          <span>शामिल करें</span>
                        </label>
                      ) : (
                        <div className="toolsrow">
                          <button type="button" className="smallbtn" onClick={() => rotatePage(idx)}>
                            <RotateCw size={15} /> घुमाएँ
                          </button>
                          <button type="button" className="smallbtn" disabled={idx === 0} onClick={() => movePage(idx, -1)} aria-label="ऊपर ले जाएँ">
                            <ArrowUp size={15} /> ऊपर
                          </button>
                          <button type="button" className="smallbtn" disabled={idx === pageItems.length - 1} onClick={() => movePage(idx, 1)} aria-label="नीचे ले जाएँ">
                            <ArrowDown size={15} /> नीचे
                          </button>
                          <button type="button" className="smallbtn" onClick={() => removePage(idx)}>
                            <Trash2 size={15} /> हटाएँ
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}

            <div className="actions">
              <button type="button" className="secondary" onClick={() => setStep(0)}>
                <ArrowLeft size={16} /> पीछे जाएँ
              </button>
              <button type="button" className="primary" disabled={Boolean(busyText)} onClick={buildCandidateAndGoToReview}>
                जाँच करें <ArrowRight size={16} />
              </button>
            </div>
          </section>
        )}

        {/* STEP 3: जाँच करें */}
        {step === 2 && (
          <section>
            <h2>3. {steps[2]}</h2>
            <p className="sub">सहेजने से पहले बना हुआ परिणाम और उसका वास्तविक आकार देखें।</p>

            {results.map((r, idx) => (
              <div key={r.file.name + idx} className="resultitem" style={{ marginTop: 12 }}>
                <strong>{r.file.name}</strong>
                <small>
                  मापा गया आकार: <strong>{size(r.file.size)}</strong> ({r.file.size.toLocaleString('en-IN')} बाइट)
                  {r.pages ? ` · ${r.pages} पन्ने` : ''}
                  {r.width && r.height ? ` · ${r.width} × ${r.height} पिक्सेल` : ''}
                </small>
                {r.note && <p className="sub" style={{ marginTop: 6 }}>{r.note}</p>}
                {r.warning && (
                  <div className="warn" role="alert">
                    {r.warning}
                  </div>
                )}
                {r.file.type.startsWith('image/') && previewUrls[idx] && (
                  <div className="previewbox">
                    <img src={previewUrls[idx]} alt={r.file.name} />
                  </div>
                )}
              </div>
            ))}

            <div className="actions">
              <button type="button" className="secondary" onClick={() => setStep(1)}>
                <ArrowLeft size={16} /> सेटिंग बदलें
              </button>
              <div className="controls">
                {tool.id === 'compress' && results[0]?.file.size >= (sources[0]?.file.size ?? 0) && (
                  <button type="button" className="secondary" onClick={keepOriginalInstead}>
                    मूल फ़ाइल रखें
                  </button>
                )}
                <button type="button" className="primary" onClick={confirmFinalSave}>
                  <CheckCircle2 size={16} /> फ़ाइल तैयार करें
                </button>
              </div>
            </div>
          </section>
        )}

        {/* STEP 4: फ़ाइल तैयार है */}
        {step === 3 && (
          <section>
            <h2>4. {steps[3]}</h2>
            <p className="sub">शशि जी, आपकी फ़ाइल आपके डिवाइस पर ही तैयार हुई है। नीचे से डाउनलोड करें या साझा करें।</p>

            <div className="resultlist">
              {results.map((r, idx) => {
                const ext = r.file.name.match(/(\.[^.]+)$/)?.[1] ?? ''
                const finalFile = namedFile(r, idx)
                return (
                  <div key={r.file.name + idx} className="resultitem">
                    <strong>{finalFile.name}</strong>
                    <small>
                      आकार: {size(r.file.size)}
                      {r.pages ? ` · ${r.pages} पन्ने` : ''}
                      {r.width && r.height ? ` · ${r.width} × ${r.height} पिक्सेल` : ''}
                    </small>
                    <label className="field" style={{ marginTop: 10, maxWidth: 420 }}>
                      फ़ाइल का नाम बदलें (अंत में {ext} अपने-आप रहेगा)
                      <input
                        type="text"
                        value={customNames[idx] ?? ''}
                        placeholder={r.file.name.replace(/\.[^.]+$/, '')}
                        onChange={(e) => setCustomNames((prev) => ({ ...prev, [idx]: e.target.value }))}
                      />
                    </label>
                    {r.warning && <div className="warn">{r.warning}</div>}
                    <div className="controls">
                      <button type="button" className="primary" onClick={() => downloadFile(finalFile)}>
                        <Download size={16} /> डाउनलोड करें
                      </button>
                      {canShareFiles([finalFile]) && (
                        <button type="button" className="secondary" onClick={() => handleShare([finalFile])}>
                          <Share2 size={16} /> साझा करें
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {results.length > 1 && (
              <div className="controls" style={{ marginTop: 14 }}>
                <button type="button" className="primary" onClick={handleZipDownload}>
                  <FileArchive size={16} /> सभी फ़ाइलें ZIP में डाउनलोड करें
                </button>
                {allShareable && (
                  <button type="button" className="secondary" onClick={() => handleShare(results.map((r, idx) => namedFile(r, idx)))}>
                    <Share2 size={16} /> सभी साझा करें
                  </button>
                )}
              </div>
            )}

            <div className="notice" style={{ marginTop: 16 }}>
              <strong>फ़ोन में फ़ाइल कहाँ मिलेगी?</strong>
              <p style={{ marginTop: 4 }}>
                डाउनलोड दबाने के बाद ब्राउज़र की डाउनलोड सूची या फ़ोन के <strong>Files / Downloads</strong> ऐप में देखें। वहां से आप इसे किसी भी ऐप में भेज सकते हैं।
              </p>
            </div>

            <div className="actions">
              <button type="button" className="secondary" onClick={resetAll}>
                फिर से करें
              </button>
              <button type="button" className="primary" onClick={home}>
                <House size={16} /> मुख्य पृष्ठ
              </button>
            </div>
          </section>
        )}

        <div className="worknote">
          <ShieldCheck size={16} />
          <span>आपकी फ़ाइलें किसी सर्वर पर नहीं भेजी जातीं। सारा काम इसी डिवाइस पर होता है।</span>
        </div>
      </div>
    </div>
  )
}
