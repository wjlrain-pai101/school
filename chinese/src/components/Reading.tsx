import { useState } from 'react'
import { BookOpen, Check } from 'lucide-react'
import type { ReadingGroupQuestion } from '../types/review'
import { circled, letter } from '../utils/session'
import { Dialog } from './Dialog'
import { SceneIllustration } from './illustrations/IllustrationView'
import { LinesPad, type WritingProps } from './handwriting/TianziWordPad'

export function Choices({ options, selected, choose }: {
  options: string[]; selected: number | undefined; choose: (i: number) => void
}) {
  return <div className="choices stack">{options.map((option, i) =>
    <button key={i} aria-pressed={selected === i} onClick={() => choose(i)}>
      <strong>{letter(i)}</strong><span>{option}</span>{selected === i && <Check/>}
    </button>)}</div>
}

export function Reading({ question: q, ...props }: WritingProps & { question: ReadingGroupQuestion }) {
  const { attempt: a, update } = props
  const [drawer, setDrawer] = useState(false)
  const target = q.subQuestions.find(s => s.type === 'highlight-sentence')
  const article = <article className="passage">
    {q.illustrationId && <SceneIllustration id={q.illustrationId}/>}
    <h2 className="font-kaiti">{q.title}</h2>
    <small>{q.sourceNote}</small>
    {target && <div className="tip">点选原文中的句子，摘录到画线题。</div>}
    {q.paragraphs.map((p, i) => <p key={i}><b>{circled(i)}</b>
      {target ? p.match(/[^。！？]+[。！？]*[”’]?/gu)?.map((sentence, n) =>
        <button key={n} aria-pressed={a.textBySlot[target.id] === sentence} onClick={() => {
          update({ textBySlot: { ...a.textBySlot, [target.id]: a.textBySlot[target.id] === sentence ? '' : sentence } })
          setDrawer(false)
        }}>{sentence}</button>) : p}
    </p>)}
  </article>
  return <div className="reading-layout">
    {article}
    <div className="sub-questions stack">{q.subQuestions.map((sub, i) =>
      <section className="stack" key={sub.id}>
        <h3>{circled(i)} {sub.prompt}</h3>
        {sub.type === 'choice' ?
          <Choices options={sub.options} selected={a.selectedBySubQuestion?.[sub.id]}
            choose={v => update({ selectedBySubQuestion: { ...a.selectedBySubQuestion, [sub.id]: v } })}/> :
          <LinesPad {...props} id={sub.id}/>}
      </section>)}
    </div>
    <button className="original-toggle primary" onClick={() => setDrawer(true)}><BookOpen/>查看原文</button>
    {drawer && <Dialog title="查看原文" variant="drawer" close={() => setDrawer(false)}>{article}</Dialog>}
  </div>
}
