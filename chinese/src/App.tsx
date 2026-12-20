import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Home } from './components/Home'
import { PracticeSessionView } from './components/PracticeSessionView'
import { GradingWorkbench, Report } from './components/GradingWorkbench'
import type { AppProgressState, DailySessionRecord, QuestionAttempt } from './types/review'
import { autoGrade, finish } from './utils/session'
import { listSessions, loadProgressState, saveCompletedSession, saveSession } from './utils/storage'

const activeKey = 'sz-chinese:active'
const draftKey = 'sz-chinese:pending'
const saveError = '未能保存。请检查本机存储空间后重试。'
function read(key: string, local = false) {
  try { return (local ? localStorage : sessionStorage).getItem(key) } catch { return null }
}
function write(key: string, value?: string, local = false) {
  try {
    const store = local ? localStorage : sessionStorage
    if (value === undefined) store.removeItem(key)
    else store.setItem(key, value)
  } catch { /* 浏览器禁用 Web Storage 时，仍可使用 IndexedDB。 */ }
}
function useSetting(name: string, initial: boolean) {
  const key = 'sz-chinese:' + name
  const [value, set] = useState(() => (read(key, true) ?? String(initial)) === 'true')
  return [value, () => { write(key, String(!value), true); set(!value) }] as const
}

interface Library { sessions: DailySessionRecord[]; progress: AppProgressState }
async function load(): Promise<Library> {
  // 页面在防抖期内刷新时，先恢复同一标签页最后一笔的同步快照。
  const pending = read(draftKey)
  const sessions = await listSessions()
  if (pending) {
    const draft: DailySessionRecord = JSON.parse(pending)
    if (!sessions.some(s => s.id === draft.id && s.completedAt !== undefined)) {
      await saveSession(draft)
    }
    write(draftKey)
  }
  return { sessions: pending ? await listSessions() : sessions, progress: await loadProgressState() }
}

function Workspace({ initial, progress, leave, protect, defaultPen }: {
  initial: DailySessionRecord; progress: AppProgressState; leave: (s: DailySessionRecord, p: AppProgressState) => void
  protect: boolean; defaultPen: boolean
}) {
  const [session, set] = useState(initial)
  const [index, jump] = useState(() => Number(read(activeKey)?.split('/')[1]) || 0)
  const [mode, show] = useState<'practice' | 'grade' | 'report'>(initial.completedAt ? 'grade' : 'practice')
  const [penOnly, togglePen] = useState(defaultPen)
  const [paused, pause] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const completed = useRef(progress)
  const pending = useRef(Promise.resolve())
  const saved = useRef<DailySessionRecord | undefined>(undefined)
  const readOnly = session.completedAt !== undefined
  useEffect(() => {
    if (paused || mode !== 'practice' || saving) return
    let previous = performance.now()
    const reset = () => { previous = performance.now() }
    document.addEventListener('visibilitychange', reset)
    const id = setInterval(() => {
      const now = performance.now()
      const delta = now - previous
      previous = now
      if (!document.hidden) set(s => ({ ...s, durationMinutes: s.durationMinutes + delta / 60000 }))
    }, 1000)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', reset) }
  }, [mode, paused, saving])

  function persist() {
    pending.current = pending.current.then(async () => {
      await saveSession(session)
      saved.current = session
      setError('')
    }).catch(() => setError(saveError))
    return pending.current
  }
  useLayoutEffect(() => {
    if (readOnly) return
    write(activeKey, session.id + '/' + index)
    const timer = saving ? undefined : setTimeout(persist, 125)
    function snapshot() {
      if (saved.current !== session) write(draftKey, JSON.stringify(session))
      else write(draftKey)
    }
    function hidden() {
      if (document.hidden) { snapshot(); if (!saving) void persist() }
      else write(draftKey)
    }
    window.addEventListener('pagehide', snapshot)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', snapshot)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [session, index, saving, readOnly])

  function update(i: number, patch: Partial<QuestionAttempt>) {
    set(s => ({ ...s, attempts: s.attempts.map((a, n) => i === n ? { ...a, ...patch } : a) }))
  }
  async function exit() {
    if (saving) return
    if (!readOnly) {
      setSaving(true)
      await persist()
      if (saved.current !== session) { setSaving(false); return }
    }
    write(activeKey)
    write(draftKey)
    leave(session, completed.current)
  }
  async function complete() {
    if (saving || readOnly) return
    setSaving(true)
    try {
      const result = finish(session, progress)
      await pending.current
      await saveCompletedSession(result.session, result.progress)
      write(activeKey)
      write(draftKey)
      completed.current = result.progress
      set(result.session)
      show('report')
      setError('')
    } catch { setError(saveError) }
    finally { setSaving(false) }
  }
  const common = { session, penOnly, togglePen: () => togglePen(!penOnly), update }
  return <>
    {error && <div role="alert">{error}</div>}
    <div className="workspace" inert={saving}>
      {mode === 'practice' ? <PracticeSessionView {...common} index={index} jump={jump} back={exit}
        grade={() => { set(autoGrade); show('grade'); window.scrollTo(0, 0) }}
        paused={paused} pause={() => pause(!paused)} protect={protect}/> :
        mode === 'grade' ? <GradingWorkbench {...common} finish={complete} saving={saving}
          back={readOnly ? exit : () => { show('practice'); window.scrollTo(0, 0) }}/> :
          <Report session={session} progress={completed.current} close={exit}/>}
    </div>
  </>
}

export default function App() {
  const [library, setLibrary] = useState<Library>()
  const [current, setCurrent] = useState<DailySessionRecord>()
  const [failed, setFailed] = useState(false)
  const [protect, toggleProtect] = useSetting('protect', true)
  const [penOnly, togglePen] = useSetting('penOnly', false)
  useEffect(() => {
    let cancelled = false
    load().then(data => {
      if (cancelled) return
      const id = read(activeKey)?.split('/')[0]
      const resume = data.sessions.find(s => s.id === id && !s.completedAt)
      if (!resume) write(activeKey)
      setLibrary(data)
      setCurrent(resume)
    }).catch(() => setFailed(true))
    return () => { cancelled = true }
  }, [])
  if (!library) return <p className="empty">{failed ? '无法打开记录，请允许浏览器存储后刷新。' : '正在翻开复习册…'}</p>
  if (current) return <Workspace initial={current} progress={library.progress} protect={protect} defaultPen={penOnly}
    leave={(s, progress) => {
      setLibrary({ progress, sessions: [s, ...library.sessions.filter(item => item.id !== s.id)] })
      setCurrent(undefined)
      window.scrollTo(0, 0)
    }}/>
  return <Home {...library} protect={protect} toggleProtect={toggleProtect} penOnly={penOnly} togglePen={togglePen}
    open={s => { setCurrent(s); window.scrollTo(0, 0) }}/>
}
