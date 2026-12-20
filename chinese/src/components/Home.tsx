import { useMemo, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BookMarked, BookOpenText, CalendarDays, ChartNoAxesColumn, Check, ChevronLeft,
  ChevronRight, Clock3, Download, FilePenLine, GraduationCap, House, Layers, NotebookTabs,
  RotateCcw, Settings2, Shuffle, Target, Trash2, Upload,
} from 'lucide-react'
import { ALL_QUESTIONS, DAILY_PLAN, UNITS, type UnitMeta } from '../data'
import type { AppProgressState, DailySessionPlan, DailySessionRecord, PracticeCategory, Question } from '../types/review'
import { buildUnitPracticePlan, computeMasteryStats, minutesOf } from '../utils/scheduler'
import { createSession, dailyPlan, dailyTitle, draftPlan, prompt, questionFor, sessionTitle, startDaily, themeFor, types } from '../utils/session'
import { clearAllData, exportBackupJson, importBackupJson } from '../utils/storage'
import { parseBackup } from '../utils/backup'
import { SceneIllustration } from './illustrations/IllustrationView'
import { categories, categoryNames, getQuestionCategory } from '../utils/category'
import { CategoryBadge, categoryIcons } from './Track'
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
      {categories.map(t => {
        const Icon = categoryIcons[t]
        const s = stats.byCategory[t]
        return <div key={t} className={'row ' + t}>
          <Icon/><strong>{categoryNames[t]}</strong>
          <progress aria-label={categoryNames[t] + '掌握度'} value={s.percent} max={100}/>
          <b>{s.percent}%</b>
        </div>
      })}
    </div>
  </section>
}

function Summary({ plan }: { plan: DailySessionPlan }) {
  return <div className="row summary">
    <span><FilePenLine/>{plan.items.length} 道题</span>
    <span><Clock3/>约 {plan.estimatedMinutes} 分钟</span>
    <span><RotateCcw/>回炉 {plan.items.filter(i => i.isReviewItem).length} 题</span>
  </div>
}

function Specialty({ progress, sessions, open, stats }: Pick<HomeProps, 'progress' | 'sessions' | 'open'> & { stats: Stats }) {
  const [category, choose] = useState<PracticeCategory>('pinyin')
  const [seeds, setSeeds] = useState<Partial<Record<PracticeCategory, number>>>({})
  const day = progress.currentDay
  const options = useMemo(() => categories.map(c => {
    const draft = seeds[c] ? undefined : sessions.find(s => s.kind === 'daily' && s.mode === c &&
      s.dayNumber === day && s.completedAt === undefined)
    const plan = draft ? draftPlan(draft) : dailyPlan(day, progress, c, seeds[c])
    return { category: c, draft, plan }
  }), [day, progress, sessions, seeds])
  const { draft, plan } = options.find(o => o.category === category)!
  const unitIds = [...new Set(plan.items.map(i => i.question.unit))].sort()
  const kinds = [...new Set(plan.items.map(({ question: q }) =>
    q.type === 'choice' && q.subType === 'polyphone' ? '多音字辨读' : types[q.type]))]

  function shuffle() {
    let seed = (seeds[category] ?? 0) + 1
    // 续做的卷子可能本身就是上次换过的组合。题量有限时跳过相同组合。
    const ids = new Set(plan.items.map(i => i.question.id))
    const poolSize = ALL_QUESTIONS.filter(q => getQuestionCategory(q) === category).length
    for (let i = 0; i < poolSize; i++, seed++) {
      const next = dailyPlan(day, progress, category, seed)
      if (next.items.length !== ids.size || next.items.some(i => !ids.has(i.question.id))) break
    }
    setSeeds({ ...seeds, [category]: seed })
  }

  return <section className="specialty">
    <div className="category-cards" role="group" aria-label="选择专项">
      {options.map(({ category: c, plan: p }) => {
        const Icon = categoryIcons[c]
        return <button className={c} key={c} aria-pressed={category === c}
          aria-label={categoryNames[c] + '专项'} onClick={() => choose(c)}>
          <strong className="row"><Icon/>{categoryNames[c]}{category === c && <Check/>}</strong>
          <span>掌握度 {stats.byCategory[c].percent}%</span>
          <small>{p.items.length} 题 · 10–15 分钟</small>
        </button>
      })}
    </div>
    <div className={'card specialty-plan ' + category} aria-live="polite">
      <div>
        <h2>第 {day} 天 · {categoryNames[category]}专项</h2>
        <p>{kinds.join(' · ')}</p>
        <p>第 {unitIds.join('、')} 单元</p>
        <Summary plan={plan}/>
      </div>
      <div className="row wrap">
        <button className="secondary" onClick={shuffle}><Shuffle/>换一组题</button>
        <button className="primary" onClick={() => open(draft ?? startDaily(plan))}>
          {draft ? '继续今日专项练习' : '开始今日专项练习'}<ArrowRight/></button>
      </div>
    </div>
  </section>
}

function Today({ progress, sessions, open, stats, more }: Pick<HomeProps, 'progress' | 'sessions' | 'open'> & {
  stats: Stats; more: () => void
}) {
  const today = progress.currentDay
  const [day, select] = useState(today)
  const [special, switchMode] = useState(false)
  const start = Math.floor((day-1) / 7) * 7 + 1
  const first = Math.floor((today-1) / 21) * 21 + 1
  const theme = themeFor(day)
  const draft = sessions.find(s => s.kind === 'daily' && s.mode === 'comprehensive' && s.dayNumber === today
    && (s.planDay ?? today) === day && s.completedAt === undefined)
  const plan = useMemo(() => draft ? draftPlan(draft) :
    dailyPlan(today, progress, 'comprehensive', 0, day), [today, day, progress, draft])
  const adjusted = DAILY_PLAN[theme.dayNumber - 1]!.questionIds.some(id => !plan.items.some(i => i.question.id === id))
  const completed = new Set(sessions.filter(s => s.kind === 'daily' && s.completedAt !== undefined &&
    s.dayNumber >= first && s.dayNumber < first + 21).map(s => s.dayNumber))
  function pick(n: number) {
    select(n)
    switchMode(false)
  }

  return <>
    <div className="page-heading today-heading">
      <div className="row"><h1>今日复习</h1><span>2026 秋 · 三年级上册</span></div>
      <div className="mode-switch" role="group" aria-label="练习模式">
        <button aria-pressed={!special} onClick={() => switchMode(false)}><Layers/>综合练习</button>
        <button aria-pressed={special} onClick={() => { select(today); switchMode(true) }}><Target/>专项练习</button>
      </div>
      <small className="row"><CalendarDays/>{new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}</small>
    </div>
    {special ? <Specialty {...{ progress, sessions, open, stats }}/> :
      <section className="hero">
        <SceneIllustration className="landscape" id={theme.illustrationId}/>
        <div className="intro">
          <div className="row eyebrow">第 {day} 天 · {day === today ? '今日推荐' : '自选课表'}<span/></div>
          <h2 className="font-kaiti">{dailyTitle(day).replace(/^第 \d+ 天 · /, '')}</h2>
          <p>{adjusted ? '已根据错题复习进度调整题目。今天也来练一练这四项吧！' : theme.focus}</p>
          <div className="row counts">{categories.map(c => <CategoryBadge key={c} category={c}
            count={plan.items.filter(i => getQuestionCategory(i.question) === c).length}/>)}</div>
          <Summary plan={plan}/>
          <div className="row wrap"><button className="primary" onClick={() => open(draft ?? startDaily(plan, day))}>
            {draft ? '继续今日综合练习' : day === today ? '开始今日综合练习' : '用这组题完成今日打卡'}<ArrowRight/></button>
            {day !== today && <button className="quiet" onClick={() => select(today)}>回到今天</button>}
          </div>
        </div>
      </section>}
    <div className="dashboard">
      <section className="card calendar">
        <div className="row spread">
          <h2><CalendarDays/>21 天复习计划</h2>
          <div className="row pages">
            <button className="icon" aria-label="上一周" disabled={start <= first} onClick={() => pick(day-7)}><ChevronLeft/></button>
            <span>第 {(start-first)/7+1} 周</span>
            <button className="icon" aria-label="下一周" disabled={start >= first+14} onClick={() => pick(day+7)}><ChevronRight/></button>
          </div>
        </div>
        <div className="week">{Array.from({ length: 7 }, (_, i) => {
          const n = i + start
          const Icon = completed.has(n) ? Check : Layers
          const label = themeFor(n).shortTitle
          return <button key={n} className="mixed" aria-pressed={n === day}
            aria-label={'第' + n + '天 ' + label + (completed.has(n) ? ' 已完成' : '')}
            onClick={() => pick(n)}><strong>{n === today ? '今天' : n}</strong><Icon/><span>{label}</span></button>
        })}</div>
        <div className="row calendar-foot"><span>已完成 <b>{completed.size}</b> / 21 天</span>
          <progress aria-label="本轮复习进度" max={21} value={completed.size}/></div>
      </section>
      <Mastery stats={stats} more={more}/>
    </div>
    <Records sessions={sessions.filter(s => s.completedAt === undefined)} open={open} title="继续未完成的练习"/>
  </>
}

function UnitCard({ unit: u, stats, open, day }: {
  unit: UnitMeta; stats: Stats; open: HomeProps['open']; day: number
}) {
  const [category, choose] = useState<PracticeCategory>()
  const [type, setType] = useState('')
  const [full, setFull] = useState(false)
  const pool = buildUnitPracticePlan(ALL_QUESTIONS, u.id, category)
  const all = pool.filter(q => !type || q.type === type)
  const minutes = minutesOf(all)
  const selected = full ? all : buildUnitPracticePlan(all, u.id, category, 'smart')
  const begin = () => open(createSession('unit', day,
    selected.map(question => ({ question, isReviewItem: false })), 'mixed', category))
  return <section className="card stack">
    <div className="row spread"><h2 className="font-kaiti">第 {u.id} 单元 · {u.theme}</h2><small>掌握 {stats.byUnit[u.id].percent}%</small></div>
    <p>{u.lessons.join('　')}</p>
    <div className="tip">{u.elements.join(' · ')}</div>
    <div className="unit-filters" role="group" aria-label={'第' + u.id + '单元分类'}>
      {[undefined, ...categories].map(c =>
        <button key={c ?? 'all'} aria-pressed={category === c}
          onClick={() => { choose(c); setType(''); setFull(false) }}>{c ? categoryNames[c] : '全部'}</button>)}
    </div>
    <div className="row wrap spread">
      <select aria-label={'第' + u.id + '单元题型'} value={type}
        onChange={e => { setType(e.target.value); setFull(false) }}>
        <option value="">全部题型</option>
        {[...new Set(pool.map(q => q.type))].map(t => <option key={t} value={t}>{types[t]}</option>)}
      </select>
      {minutes > 15 && <label><input type="checkbox" checked={full} onChange={() => setFull(!full)}/>
        全量练习 · {minutes} 分钟</label>}
    </div>
    <button className="primary" onClick={begin} disabled={!selected.length}>
      {minutes > 15 && !full ? '开始精选' : '开始专项'} · {selected.length} 题 · 约 {minutesOf(selected)} 分钟<ArrowRight/></button>
  </section>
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
      {tab === 1 && <div className="units">{UNITS.map(unit =>
        <UnitCard key={unit.id} unit={unit} stats={stats} open={open} day={progress.currentDay}/>)}</div>}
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
            <div className="row spread wrap"><div className="row wrap"><h3>第 {m.unit} 单元 · {types[q.type]}</h3>
              <CategoryBadge category={getQuestionCategory(q)}/></div>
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
