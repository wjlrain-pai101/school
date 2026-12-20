import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, ImageDown, LockKeyhole, Printer } from 'lucide-react'
import type { DailySessionRecord } from '../types/review'
import { Dialog } from './Dialog'

export function ParentGate({ close, pass }: { close: () => void; pass: () => void }) {
  const [a] = useState(() => 13 + Math.floor(Math.random() * 17))
  const [b] = useState(() => 7 + Math.floor(Math.random() * 12))
  const [error, setError] = useState(false)
  return <Dialog title="家长解锁" close={close}>
    <p>请把设备交给家长，算一算再查看答案。</p>
    <form className="stack" onSubmit={e => {
      e.preventDefault()
      if (Number(new FormData(e.currentTarget).get('result')) === a + b) pass()
      else setError(true)
    }}>
      <label className="row sum">{a} + {b} = <input name="result" inputMode="numeric" aria-label="口算结果" autoComplete="off" required/></label>
      {error && <p role="alert">再算一次吧。</p>}
      <button className="primary"><LockKeyhole/>确认解锁</button>
    </form>
  </Dialog>
}

type Preview = { url: string; name: string }
export function PaperActions({ session, protect = false }: { session: DailySessionRecord; protect?: boolean }) {
  const graded = session.completedAt !== undefined
  const [preview, setPreview] = useState<Preview[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [print, setPrint] = useState(false)
  const [unlock, setUnlock] = useState(false)
  const [answers, setAnswers] = useState(graded)
  const [sheets, setSheets] = useState<Preview[]>([])
  const printing = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // 进入答卷后再预热出图模块，网络中断时仍可在当前页面制卷。
    void import('../utils/exportPaper').then(() => import('./illustrations/SceneIllustration')).catch(() => {})
  }, [])
  useEffect(() => () => preview.forEach(p => URL.revokeObjectURL(p.url)), [preview])
  useEffect(() => {
    if (!sheets.length) return
    let cancelled = false
    function cleanup() { setSheets([]); setBusy(false) }
    window.addEventListener('afterprint', cleanup)
    const images = printing.current!.querySelectorAll('img')
    Promise.all([...images].map(img => img.decode())).then(() => {
      if (!cancelled) {
        setBusy(false)
        window.print()
      }
    }).catch(() => {
      if (!cancelled) { setError('无法载入打印页，请重试。'); cleanup() }
    })
    return () => {
      cancelled = true
      window.removeEventListener('afterprint', cleanup)
      sheets.forEach(p => URL.revokeObjectURL(p.url))
    }
  }, [sheets])

  async function generate(forPrint = false) {
    setPrint(false)
    setUnlock(false)
    setError('')
    setBusy(true)
    try {
      const paper = await import('../utils/exportPaper')
      const images = forPrint ? await paper.printPages(session, graded, answers)
        : graded ? await paper.exportGradedReportPng(session) : await paper.exportBlankPaperPng(session)
      const urls = images.map(img => ({ name: img.name, url: URL.createObjectURL(img.blob) }))
      if (forPrint) setSheets(urls)
      else { setPreview(urls); setBusy(false) }
    } catch {
      setError('出图失败，请检查浏览器可用空间后重试。')
      setBusy(false)
    }
  }

  return <>
    <button className="secondary" disabled={busy} onClick={() => generate()}><ImageDown/>
      {busy ? '正在制卷…' : graded ? '导出答卷与成绩单长图 (PNG)' : '导出练习卷 PNG'}</button>
    <button className="secondary" disabled={busy} onClick={() => setPrint(true)}><Printer/>{graded ? '打印本卷 (A4)' : '打印 A4'}</button>
    {error && <p role="alert">{error}</p>}
    {!!preview.length && <Dialog title="高清图片预览" variant="preview" close={() => setPreview([])}>
      <p>已请求下载。手机或 iPad 可长按下方图片保存。</p>
      {preview.map(p => <div key={p.url}>
        <a href={p.url} className="quiet" download={p.name}><Download/>{p.name}</a>
        <img src={p.url} alt={p.name}/>
      </div>)}
    </Dialog>}
    {print && <Dialog title="打印 A4" close={() => setPrint(false)}>
      <label><input type="checkbox" checked={answers} onChange={e => setAnswers(e.target.checked)}/>打印时附带答案解析</label>
      <button className="primary" onClick={() => {
        if (protect && answers) { setPrint(false); setUnlock(true) } else generate(true)
      }}><Printer/>开始打印</button>
    </Dialog>}
    {unlock && <ParentGate close={() => setUnlock(false)} pass={() => generate(true)}/>}
    {!!sheets.length && createPortal(<div ref={printing} className="print-only">
      {sheets.map(p => <img key={p.url} src={p.url} alt="A4 试卷"/>)}
    </div>, document.body)}
  </>
}
