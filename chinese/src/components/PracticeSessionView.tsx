import { useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, Clock3, ListChecks, Pause, Play, RotateCw } from 'lucide-react'
import type { DailySessionRecord, Question, QuestionAttempt } from '../types/review'
import { answered, clock, isChoiceReading, questionFor, sessionTopic, types } from '../utils/session'
import { getQuestionCategory, minutesOf } from '../utils/scheduler'
import { ProofreadPad } from './handwriting/ProofreadPad'
import { LinesPad, TianziWordPad, type WritingProps } from './handwriting/TianziWordPad'
import { SceneIllustration } from './illustrations/IllustrationView'
import { PaperActions, ParentGate } from './PaperActions'
import { Choices, Reading, SkillTag } from './Reading'
import { CategoryBadge, Track } from './Track'

function Task({ question: q, ...props }: WritingProps & { question: Question }) {
  switch (q.type) {
    case 'pinyin-write': return <>
      <div className="context row">
        {q.illustrationId && <SceneIllustration id={q.illustrationId}/>}
        <p className="font-kaiti">{q.contextSegments.map((s, i) => s.type === 'text' ? s.text :
          <b key={i}>{s.pinyin.join(' ')}</b>)}</p>
      </div>
      <TianziWordPad {...props} slots={q.contextSegments.flatMap(s => s.type === 'text' ? [] :
        [{ id: s.id, pinyin: s.pinyin, count: s.pinyin.length }])}/>
    </>
    case 'choice': return <>
      <h3><SkillTag skill={q.skill}/>{q.prompt}</h3>
      <Choices options={q.options} selected={props.attempt.selectedIndex} choose={selectedIndex => props.update({ selectedIndex })}/>
    </>
    case 'poem-dictation':
    case 'word-fill': return <>
      {q.type === 'poem-dictation' ?
        <div className="poem"><h2 className="font-kaiti">《{q.sourceTitle}》</h2>
          <small>{q.author}</small><p>{q.contextPrompt}</p></div> : <h3>{q.prompt}</h3>}
      <TianziWordPad {...props} slots={q.blanks.map(b => ({ ...b, count: b.charCount }))}/>
    </>
    case 'sentence-write': return <div className="composition stack">
      <blockquote><small>例句</small><p className="font-kaiti">{q.exampleSentence}</p></blockquote>
      <h3>{q.prompt}</h3>
      <LinesPad {...props} id={q.id}/>
    </div>
    case 'proofread': return <ProofreadPad {...props} question={q}/>
    case 'reading-group': return <Reading {...props} question={q}/>
  }
}

export interface SessionProps {
  session: DailySessionRecord
  update: (index: number, patch: Partial<QuestionAttempt>) => void
  penOnly: boolean
  togglePen: () => void
  back: () => void
}

export function PracticeSessionView({ session: s, update, penOnly, togglePen, back, index, jump,
  paused, pause, grade, protect }: SessionProps & {
    index: number; jump: (i: number) => void; paused: boolean; pause: () => void; grade: () => void; protect: boolean
  }) {
  const [gate, setGate] = useState(false)
  const a = s.attempts[index]!
  const q = questionFor(a)
  const askGrade = () => protect ? setGate(true) : grade()
  const go = (i: number) => { jump(i); window.scrollTo(0, 0) }
  return <main className="container session stack">
    <header className="row wrap spread">
      <div className="row wrap"><button className="icon" aria-label="退出练习" onClick={back}><ArrowLeft/></button>
        <Track session={s}/><h1>{sessionTopic(s)}</h1></div>
      <div className="row timer"><Clock3/>{clock(s.durationMinutes)} <small>/ 约 {minutesOf(s.attempts.map(questionFor))} 分钟</small>
        <button className="quiet" onClick={pause}>{paused ? <><Play/>继续</> : <><Pause/>暂停</>}</button>
      </div>
    </header>
    <div className="row wrap spread">
      <div className="row wrap steps" aria-label="题目进度">
        {s.attempts.map((item, i) => <button key={i} aria-label={'第' + (i+1) + '题'}
          title={types[questionFor(item).type]} aria-current={index === i ? 'step' : undefined}
          className={answered(item) ? 'answered' : ''} onClick={() => go(i)}>
          {i + 1}{item.isReviewItem && <RotateCw aria-label="回炉错题"/>}</button>)}
      </div>
      <div className="row wrap actions">
        <PaperActions session={s} protect={protect}/>
        <button className="secondary grade-entry" onClick={askGrade}><ListChecks/>进入批改</button>
      </div>
    </div>
    <section className="card question stack" key={q.id}>
      <div className="row wrap spread question-title">
        <div className="row wrap"><b className={q.track}>{index + 1} / {s.attempts.length}</b><h2>{types[q.type]}</h2>
          <CategoryBadge category={getQuestionCategory(q)}/>
          {a.isReviewItem && <span className="badge reading">回炉错题</span>}</div>
        {q.type !== 'choice' && !isChoiceReading(q) &&
          <label><input type="checkbox" checked={penOnly} onChange={togglePen}/>仅手写笔（防误触）</label>}
      </div>
      <Task question={q} attempt={a} penOnly={penOnly}
        update={patch => update(index, isChoiceReading(q) && a.status !== 'ungraded' && !a.autoGraded
          ? patch : { ...patch, status: 'ungraded', autoGraded: false })}/>
    </section>
    <footer className="row spread">
      <button className="secondary" onClick={() => go(index-1)} disabled={!index}><ChevronLeft/>上一题</button>
      {index < s.attempts.length - 1 ?
        <button className="primary" onClick={() => go(index+1)}>下一题<ChevronRight/></button> :
        <button className="primary" onClick={askGrade}>完成作答 · 请家长批改</button>}
    </footer>
    {gate && <ParentGate pass={grade} close={() => setGate(false)}/>}
  </main>
}
