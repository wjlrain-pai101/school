import { useMemo, useState } from 'react'
import { ArrowLeft, CheckCheck, PenLine, Trophy } from 'lucide-react'
import type { AppProgressState, DailySessionRecord, QuestionAttempt } from '../types/review'
import { red, sheetWidth } from '../utils/ink'
import { response } from '../utils/response'
import { circled, clock, grades, isChoiceReading, isLegacyReading, legacyReadingTitle, prompt, questionFor, references,
  sessionTitle, sessionTopic, summarize, types } from '../utils/session'
import { getQuestionCategory } from '../utils/category'
import { CategoryBadge, Track } from './Track'
import { Dialog } from './Dialog'
import { InkPad, Tools, usePen } from './handwriting/InkPad'
import { PaperActions } from './PaperActions'
import { SkillTag } from './Reading'
import type { SessionProps } from './PracticeSessionView'

interface CompareProps {
  a: QuestionAttempt; penOnly: boolean; change: (patch: Partial<QuestionAttempt>) => void; locked: boolean
}

function StudentPaper({ a, penOnly, change, locked, legacy = false }: CompareProps & { legacy?: boolean }) {
  const [marking, setMarking] = useState(false)
  const brush = usePen(red, true)
  const q = questionFor(a)
  const base = useMemo(() => response(q, a, legacy), [q, legacy, a.inkBySlot, a.selectedBySubQuestion, a.selectedIndex, a.textBySlot])
  const binding = { value: a.parentInk, onChange: (parentInk: NonNullable<QuestionAttempt['parentInk']>) => change({ parentInk }) }
  return <div className="student">
    <div className="row spread"><b>孩子的作答</b>
      {!locked && <button className="quiet grade-entry" aria-pressed={marking} onClick={() => setMarking(!marking)}>
        <PenLine/>{marking ? '收起红笔' : '红笔批注'}</button>}
    </div>
    {marking && <Tools brush={brush} {...binding}/>}
    <InkPad width={sheetWidth} height={base.height} paintBase={base.paint} {...binding} label="家长批注区"
      pen={brush.pen} readOnly={!marking} penOnly={penOnly}/>
  </div>
}

function Compare(props: CompareProps) {
  const { a } = props
  const q = questionFor(a)
  const objective = isChoiceReading(q)
  const refs = references(q, a)
  return <div className={objective ? 'reading-review' : 'compare'}>
    {!objective && <StudentPaper {...props}/>}
    <div className="reference stack">
      <b>标准答案与解析{objective && ` · 答对 ${refs.filter(ref => ref.choice?.correct).length} / ${refs.length} 题`}</b>
      {refs.map((ref, i) => <div key={i}>
        {(ref.title || ref.skill) && <h4><SkillTag skill={ref.skill}/>{ref.title}</h4>}
        {ref.choice && <strong className={ref.choice.correct ? 'correct' : 'wrong'}>
          {ref.choice.correct ? '✓ 正确' : '✗ 错误'} · 孩子作答　{ref.choice.picked}
        </strong>}
        <p className="font-kaiti">{ref.choice && '标准答案　'}{ref.answer}</p>
        <ul>{ref.detail.map(point => <li key={point}>{point}</li>)}</ul>
      </div>)}
    </div>
  </div>
}

export function GradingWorkbench({ session: s, penOnly, togglePen, update, back, finish, saving }: SessionProps & {
  finish: () => void; saving: boolean
}) {
  const remaining = s.attempts.filter(a => a.status === 'ungraded').length
  const locked = s.completedAt !== undefined
  return <main className="container session stack">
    <header className="row spread wrap">
      <button className="quiet" onClick={back}><ArrowLeft/>{locked ? '返回首页' : '返回作答'}</button>
      <h1>{locked ? '批改记录' : '亲子批改台'}</h1>
      {!locked && <label><input type="checkbox" checked={penOnly} onChange={togglePen}/>仅手写笔</label>}
    </header>
    <div className="row spread wrap">
      <div className="row wrap"><Track session={s}/><h3>{sessionTopic(s)}</h3></div>
      {locked ? <PaperActions session={s}/> : <small>选择题和纯选择阅读已自动判分，含手写的题目请家长评定。</small>}
    </div>
    {s.attempts.map((a, i) => {
      const q = questionFor(a)
      const legacy = isLegacyReading(s, q)
      const change = (patch: Partial<QuestionAttempt>) => update(i, patch)
      return <section className="card question stack" key={q.id} data-status={a.status}>
        <div className="row spread wrap">
          <div className="row wrap"><h2>{i+1} · {types[q.type]}</h2><CategoryBadge category={getQuestionCategory(q)}/>
            {a.isReviewItem && <span className="badge reading">回炉错题</span>}</div>
          <strong className={a.status}>{a.autoGraded && '自动判分　'}{grades[a.status]}</strong></div>
        <p className="prompt">{legacy ? legacyReadingTitle(q) : prompt(q)}</p>
        {!legacy && q.type === 'reading-group' && <details><summary>展开原文</summary>
          {q.paragraphs.map((p, n) => <p key={n}>{circled(n)} {p}</p>)}</details>}
        {legacy ? <StudentPaper a={a} change={change} penOnly={penOnly} locked legacy/> :
          <Compare a={a} change={change} penOnly={penOnly} locked={locked}/>}
        {locked ? a.gradingNote && <p>家长评语　{a.gradingNote}</p> :
          <div className="grade-row row wrap">
            {(['correct', 'partial', 'wrong'] as const).map(status =>
              <button key={status} aria-pressed={a.status === status} className={'secondary ' + status}
                onClick={() => change({ status, autoGraded: false })}>{grades[status]}
                {status !== 'correct' && <small>{status === 'partial' ? '再巩固一下' : '加入滚动复习'}</small>}
              </button>)}
            <input type="text" maxLength={150} placeholder="家长评语（选填）" value={a.gradingNote ?? ''}
              onChange={e => change({ gradingNote: e.target.value })}/>
          </div>}
      </section>
    })}
    {!locked && <footer className="grade-footer row spread">
      <span>{remaining ? '还剩 ' + remaining + ' 题' : '全部批改完毕'}</span>
      <button className="primary" disabled={saving} onClick={() => remaining ?
        document.querySelector('[data-status="ungraded"]')?.scrollIntoView({ behavior: 'smooth' }) : finish()}>
        <CheckCheck/>{remaining ? '批改下一道' : '完成批改并保存进度'}</button>
    </footer>}
  </main>
}

export function Report({ session: s, progress, close }: {
  session: DailySessionRecord; progress: AppProgressState; close: () => void
}) {
  const stats = summarize(s)
  return <Dialog title="今日复习成绩单" close={close} variant="report">
    <div className="score"><Trophy/><strong>{stats.percent}%</strong><p>得分率 · 用时 {clock(s.durationMinutes)}</p></div>
    <h3>{sessionTitle(s)}</h3>
    <div className="row spread"><b className="correct">全对 {stats.correct}</b>
      <b className="partial">半对 {stats.partial}</b><b className="wrong">错题 {stats.wrong}</b></div>
    <div className="schedule">
      {s.attempts.map((a, i) => {
        const item = progress.mistakeQueue.find(m => m.questionId === a.questionId)
        return item && <p key={i}>第 {i+1} 题 · {types[questionFor(a).type]}　→　第 {item.nextReviewDay} 天起回炉</p>
      })}
    </div>
    <PaperActions session={s}/>
    <button className="primary" onClick={close}>完成，返回首页</button>
  </Dialog>
}
