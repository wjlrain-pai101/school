import { useMemo, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BookMarked, BookOpenText, CalendarDays, ChartNoAxesColumn, Check, ChevronLeft,
  ChevronRight, Clock3, Download, FilePenLine, GraduationCap, House, NotebookTabs, RotateCcw, Settings2, Trash2, Upload,
} from 'lucide-react'
import { ALL_QUESTIONS, UNITS } from '../data'
import type { AppProgressState, DailySessionRecord, Question, UnitId } from '../types/review'
import { buildUnitPracticePlan, computeMasteryStats } from '../utils/scheduler'
import { createSession, dailyPlan, dailyTitle, prompt, questionFor, sessionTitle, themeFor, trackNames, types } from '../utils/session'
import { clearAllData, exportBackupJson, importBackupJson } from '../utils/storage'
import { parseBackup } from '../utils/backup'
import { SceneIllustration } from './illustrations/IllustrationView'
import { Track, trackIcons } from './Track'
import { ParentGate } from './PaperActions'

const tabs = [
  { title: '今日复习', icon: House }, { title: '单元专项', icon: NotebookTabs },
  { title: '错题本', icon: BookMarked }, { title: '数据与设置', icon: Settings2 },
]
interface HomeProps {
  progress: AppProgressState
  sessions: DailySessionRecord[]
  open: (s: DailySessionRecord) => void
  protect: boolean
  toggleProtect: () => void
  penOnly: boolean
  togglePen: () => void
}
type Stats = ReturnType<typeof computeMasteryStats>
function Mastery({ stats, more }: { stats: Stats; more?: () => void }) {
  return <section className="card mastery">
    <div className="row spread"><h2><ChartNoAxesColumn/>掌握度</h2>
      {more && <button className="quiet" onClick={more}>查看数据<ChevronRight/></button>}</div>
    <div className="metrics">
      {(['words', 'sentences', 'reading'] as const).map(t => {
        const Icon = trackIcons[t]
        const s = stats.byTrack[t]
        return <div key={t} className={'row ' + t}>
          <Icon/><strong>{trackNames[t]}</strong>
          <progress aria-label={trackNames[t] + '掌握度'} value={s.percent} max={100}/>
          <b>{s.percent}%</b>
        </div>
      })}
    </div>
  </section>
}

function Today({ progress, sessions, open, stats, more }: Pick<HomeProps, 'progress' | 'sessions' | 'open'> & {
  stats: Stats; more: () => void
}) {
  const today = progress.currentDay
  const [day, select] = useState(today)
  const start = Math.floor((day-1) / 7) * 7 + 1
  const first = Math.floor((today-1) / 21) * 21 + 1
  const theme = themeFor(day)
  const plan = useMemo(() => dailyPlan(day, progress), [day, progress])
  const record = sessions.find(s => s.kind === 'daily' && s.dayNumber === day)
  const draft = record && record.completedAt === undefined ? record : undefined
  const reviewed = sessions.filter(s => s.kind === 'daily' && s.completedAt && s.dayNumber >= first).length
  const isToday = day === today
  const begin = () => open(draft ?? createSession(isToday ? 'daily' : 'unit', day, plan.items, plan.track))
  const minutes = draft ? draft.attempts.reduce((sum, a) => sum + questionFor(a).estimatedMinutes, 0) : plan.estimatedMinutes
  return <>
    <div className="page-heading row spread">
      <div className="row"><h1>今日复习</h1><span>2026 秋 · 三年级上册</span></div>
      <small className="row"><CalendarDays/>{new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}</small>
    </div>
    <section className="hero">
      <SceneIllustration className="landscape" id={theme.illustrationId}/>
      <div className="intro">
        <div className="row eyebrow"><Track track={theme.track}/>第 {day} 天<span/></div>
        <h2 className="font-kaiti">{dailyTitle(day).replace(/^第 \d+ 天 · /, '')}</h2>
        <p>{theme.focus}</p>
        <div className="row summary"><span><FilePenLine/>{draft?.attempts.length ?? plan.items.length} 道题</span>
          <span><Clock3/>约 {minutes} 分钟</span></div>
        <div className="row wrap"><button className="primary" onClick={begin}>
          {draft ? '继续今日练习' : isToday ? '开始今日练习' : '自选练习'}<ArrowRight/></button>
          {!isToday && <button className="quiet" onClick={() => select(today)}>回到今天</button>}
        </div>
      </div>
    </section>
    <div className="dashboard">
      <section className="card calendar">
        <div className="row spread">
          <h2><CalendarDays/>21 天复习计划</h2>
          <div className="row pages">
            <button className="icon" aria-label="上一周" disabled={start <= first} onClick={() => select(day-7)}><ChevronLeft/></button>
            <span>第 {(start-first)/7+1} 周</span>
            <button className="icon" aria-label="下一周" disabled={start >= first+14} onClick={() => select(day+7)}><ChevronRight/></button>
          </div>
        </div>
        <div className="week">{Array.from({ length: 7 }, (_, i) => {
          const n = i + start, track = themeFor(n).track
          const Icon = sessions.some(s => s.kind === 'daily' && s.completedAt && s.dayNumber === n) ? Check : trackIcons[track]
          return <button key={n} className={track} aria-pressed={n === day} aria-label={'第' + n + '天 ' + trackNames[track]}
            onClick={() => select(n)}><strong>{n === today ? '今天' : n}</strong><Icon/><span>{trackNames[track]}</span></button>
        })}</div>
        <div className="row calendar-foot"><span>已完成 <b>{reviewed}</b> / 21 天</span>
          <progress aria-label="本轮复习进度" max={21} value={reviewed}/></div>
      </section>
      <Mastery stats={stats} more={more}/>
    </div>
    <Records sessions={sessions.filter(s => s.completedAt === undefined && (s.kind !== 'daily' || s.dayNumber !== today))} open={open} title="继续未完成的练习"/>
  </>
}

function Units({ stats, practice }: { stats: Stats; practice: (questions: Question[]) => void }) {
  const [choices, setChoices] = useState<Partial<Record<UnitId, Question['type'] | ''>>>({})
  return <div className="units">{UNITS.map(u => {
    const all = buildUnitPracticePlan(ALL_QUESTIONS, u.id)
    const type = choices[u.id] || undefined
    const selected = buildUnitPracticePlan(all, u.id, type)
    return <section key={u.id} className="card stack">
      <div className="row spread"><h2 className="font-kaiti">第 {u.id} 单元 · {u.theme}</h2><small>掌握 {stats.byUnit[u.id].percent}%</small></div>
      <p>{u.lessons.join('　')}</p>
      <div className="tip">{u.elements.join(' · ')}</div>
      <div className="row wrap">
        <select aria-label={'第' + u.id + '单元题型'} value={type ?? ''}
          onChange={e => setChoices({ ...choices, [u.id]: e.target.value })}>
          <option value="">全部题型</option>
          {[...new Set(all.map(q => q.type))].map(t => <option key={t} value={t}>{types[t]}</option>)}
        </select>
        <button className="primary" onClick={() => practice(selected)}>开始专项 · {selected.length} 题</button>
      </div>
    </section>
  })}</div>
}

function Records({ sessions, open, title }: Pick<HomeProps, 'sessions' | 'open'> & { title: string }) {
  return sessions.length ? <section className="card records">
    <h2>{title}</h2>
    {sessions.map(s => <button key={s.id} className="row spread" onClick={() => open(s)}>
      <span>{sessionTitle(s)} · {s.attempts.length} 题</span>
      <small>{new Date(s.startedAt).toLocaleDateString('zh-CN')} {s.completedAt ? '查看答卷' : '继续作答'}</small><ChevronRight/>
    </button>)}
  </section> : null
}

function Settings({ sessions, open, protect, toggleProtect, penOnly, togglePen, stats }: Omit<HomeProps, 'progress'> & { stats: Stats }) {
  const [error, setError] = useState('')
  async function manage(action: 'import' | 'export' | 'clear', file?: File) {
    setError('')
    try {
      if (action === 'export') {
        const json = await exportBackupJson()
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
        a.download = '三上语文-复习备份.json'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 30000)
        return
      }
      if (action === 'import' && file) {
        const json = await file.text()
        const data = parseBackup(json)
        data.sessions.forEach(s => s.attempts.forEach(questionFor))
        data.progress.mistakeQueue.forEach(questionFor)
        if (!confirm('用备份中的 ' + data.sessions.length + ' 份练习覆盖本机全部语文进度和笔迹？')) return
        await importBackupJson(json)
      } else if (action === 'clear') {
        if (!confirm('清空本机所有语文练习、笔迹和错题，从第 1 天重新开始？此操作不可撤销。')) return
        await clearAllData()
      }
      location.reload()
    } catch { setError('操作未完成，请检查备份格式和本机存储空间。') }
  }
  return <div className="stack">
    <div className="dashboard">
      <section className="card stack">
        <h2><GraduationCap/>学习记录</h2>
        <div className="stat-list row spread">
          <span><b>{stats.completedDays}</b>完成天数</span>
          <span><b>{Math.round(stats.totalMinutes)}</b>练习分钟</span>
          <span><b>{stats.pendingMistakes}</b>待巩固题</span>
        </div>
        <small>按最近一次批改计算掌握度，半对计半分。</small>
      </section>
      <Mastery stats={stats}/>
    </div>
    <section className="card settings">
      <h2><Settings2/>作答与批改</h2>
      <label>家长防偷看 · 查看答案前口算解锁<input type="checkbox" checked={protect} onChange={toggleProtect}/></label>
      <label>默认仅手写笔 · iPad 防手掌误触<input type="checkbox" checked={penOnly} onChange={togglePen}/></label>
    </section>
    <section className="card stack">
      <h2>数据管理</h2><p>记录仅保存在当前浏览器。换设备或清空前，请先导出备份。</p>
      <div className="row wrap">
        <button className="secondary" onClick={() => manage('export')}><Download/>导出 JSON</button>
        <label className="secondary"><Upload/>导入 JSON<input type="file" className="sr-only" accept=".json,application/json"
          onChange={e => { const f = e.target.files?.[0]; if (f) manage('import', f); e.target.value = '' }}/></label>
        <button className="secondary wrong" onClick={() => manage('clear')}><Trash2/>清空重来</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
    <Records sessions={sessions} open={open} title="练习历史"/>
  </div>
}

export function Home(props: HomeProps) {
  const { progress, sessions, open } = props
  const stats = useMemo(() => computeMasteryStats(sessions, progress), [sessions, progress])
  const [tab, setTab] = useState(0)
  const [pending, setPending] = useState<() => void>()
  const queue = [...progress.mistakeQueue].sort((a, b) => a.nextReviewDay - b.nextReviewDay)
  const practice = (questions: Question[], review = false) => open(createSession('unit', progress.currentDay,
    questions.map(question => ({ question, isReviewItem: review }))))
  function guard(action: () => void) {
    if (props.protect) setPending(() => action)
    else action()
  }
  return <>
    <header className="site-header">
      <div className="container row spread">
        <div className="brand row"><BookOpenText/><b className="font-kaiti">语文复习册</b><span>三上</span></div>
        <nav>{tabs.map(({ icon: Icon, title }, i) =>
          <button key={i} aria-current={i === tab ? 'page' : undefined} onClick={() => { setTab(i); window.scrollTo(0, 0) }}>
            <Icon/>{title}</button>)}</nav>
        <a className="row" aria-label="返回学科首页" href="../"><ArrowLeft/>学科首页</a>
      </div>
    </header>
    <main className="container home stack">
      {tab !== 0 && <div className="page-heading row spread"><h1>{tabs[tab]!.title}</h1>
        <small>{tab === 1 ? '2026 秋 · 人教统编版' : '第 ' + progress.currentDay + ' 学习日'}</small></div>}
      {tab === 0 && <Today {...props} stats={stats} more={() => setTab(3)}/>}
      {tab === 1 && <Units stats={stats} practice={practice}/>}
      {tab === 2 && <>
        <section className="card row wrap spread">
          <div><h2>待巩固 {queue.length} 题 · 今日到期 {stats.dueMistakes} 题</h2>
            <p>滚动间隔　错题 1 天 · 半对 2 天 · 复习答对 3 天、7 天</p></div>
          <button className="primary" disabled={!queue.length} onClick={() => practice(queue.map(questionFor), true)}><RotateCcw/>重练错题</button>
        </section>
        {!queue.length && <div className="empty"><BookMarked/><h2>还没有需要巩固的题目</h2><p>批改后，半对和答错的题会出现在这里。</p></div>}
        {queue.map(m => {
          const q = questionFor(m)
          return <section className="card stack" key={m.questionId}>
            <div className="row spread wrap"><h3>第 {m.unit} 单元 · {types[q.type]}</h3>
              <b className="wrong">错 {m.wrongCount} 次 · 间隔 {m.intervalDays} 天 · 第 {m.nextReviewDay} 天复习</b></div>
            <p>{q.type === 'proofread' ? q.originalSentence : prompt(q)}</p>
            <button className="quiet" onClick={() => practice([q], true)}>练这一题<ArrowRight/></button>
          </section>
        })}
      </>}
      {tab === 3 && <Settings {...props} stats={stats} toggleProtect={() => guard(props.toggleProtect)}
        open={s => s.completedAt ? guard(() => open(s)) : open(s)}/>}
    </main>
    {pending && <ParentGate close={() => setPending(undefined)} pass={() => { setPending(undefined); pending() }}/>}
  </>
}
