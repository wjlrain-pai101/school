import { useState } from 'react'
import { Keyboard, PenLine, ZoomIn } from 'lucide-react'
import type { InkCanvasData, QuestionAttempt } from '../../types/review'
import { cell, sheetWidth, writingHeight } from '../../utils/ink'
import { Dialog } from '../Dialog'
import { InkPad, Tools, usePen } from './InkPad'

export interface WritingProps {
  attempt: QuestionAttempt
  update: (patch: Partial<QuestionAttempt>) => void
  penOnly: boolean
}

export interface WordSlot {
  id: string
  count: number
  prefix?: string
  suffix?: string
  pinyin?: string[]
}

export function bindSlot({ attempt, update }: WritingProps, id: string) {
  return {
    value: attempt.inkBySlot[id],
    onChange: (data: InkCanvasData) => update({ inkBySlot: { ...attempt.inkBySlot, [id]: data } }),
  }
}

function Switch({ typing, toggle }: { typing: boolean; toggle: () => void }) {
  return <button className="quiet" onClick={toggle}>{typing ? <PenLine/> : <Keyboard/>}
    {typing ? '切换手写' : '切换键盘输入'}</button>
}

export function TianziWordPad({ slots, ...props }: WritingProps & { slots: WordSlot[] }) {
  const { attempt, update, penOnly } = props
  const [active, setActive] = useState(slots[0]!)
  const [zoom, setZoom] = useState<number>()
  const [typing, setTyping] = useState(Object.values(attempt.textBySlot).some(Boolean))
  const brush = usePen()
  const binding = bindSlot(props, active.id)
  const tools = <Tools brush={brush} {...binding}/>
  const inCell = (x: number) => zoom !== undefined && x >= zoom * cell && x < (zoom + 1) * cell
  const zoomValue = binding.value && {
    ...binding.value, strokes: binding.value.strokes.filter(s => inCell(s.points[0]?.x ?? -1)),
  }
  return <div className="word-pad">
    <div className="row wrap spread tool-row">
      {!typing && tools}
      <Switch typing={typing} toggle={() => setTyping(!typing)}/>
    </div>
    <div className="word-groups">
      {slots.map((s, i) =>
        <div key={s.id} className={'word-slot' + (active.id === s.id ? ' selected' : '')}>
          {s.prefix && <span className="font-kaiti">{s.prefix}</span>}
          <div className="cells" style={{ width: s.count * 100,
            maxWidth: s.suffix?.length === 1 ? 'calc(100% - 30px)' : '100%' }}>
            <div className="row cell-labels">{Array.from({ length: s.count }, (_, j) =>
              <div className="row" key={j}>
                <span>{s.pinyin?.[j]}</span>
                <button title="放大单字" aria-label={`放大第${i+1}空第${j+1}字`} onClick={() => {
                  setActive(s); setZoom(j)
                }}><ZoomIn/></button>
              </div>)}</div>
            {!typing || attempt.inkBySlot[s.id]?.strokes.length ?
              <InkPad {...bindSlot(props, s.id)} width={cell * s.count} height={cell} label={'第' + (i+1) + '空'}
                background="grid" pen={brush.pen} penOnly={penOnly} onFocusPad={() => setActive(s)}/> : null}
            {(typing || attempt.textBySlot[s.id]) &&
              <input type="text" aria-label={'第' + (i+1) + '空文字'} maxLength={s.count} value={attempt.textBySlot[s.id] ?? ''}
                onChange={e => update({ textBySlot: { ...attempt.textBySlot, [s.id]: e.target.value } })}/>}
          </div>
          {s.suffix && <span className="font-kaiti">{s.suffix}</span>}
        </div>)}
    </div>
    {zoom !== undefined && <Dialog title={'单字练习　' + (active.pinyin?.[zoom] ?? '第 ' + (zoom+1) + ' 字')}
      close={() => setZoom(undefined)}>
      <InkPad {...binding} width={cell * active.count} height={cell} zoomCell={zoom} background="grid"
        pen={brush.pen} penOnly={penOnly} label="单字田字格"/>
      <Tools brush={brush} value={zoomValue} onChange={data => {
        const keep = new Set(data.strokes)
        if (binding.value) binding.onChange({ ...binding.value, strokes: binding.value.strokes.filter(s =>
          !inCell(s.points[0]?.x ?? -1) || keep.has(s)) })
      }}/>
      <button className="primary" onClick={() => setZoom(undefined)}>写好了</button>
    </Dialog>}
  </div>
}

export function LinesPad({ id, ...props }: WritingProps & { id: string }) {
  const { attempt, update, penOnly } = props
  const binding = bindSlot(props, id)
  const text = attempt.textBySlot[id]
  const [typing, setTyping] = useState(!!text)
  const brush = usePen()
  return <div className="lines-pad">
    <div className="row wrap spread tool-row">
      {!typing && <Tools brush={brush} {...binding}/>}
      <Switch typing={typing} toggle={() => setTyping(!typing)}/>
    </div>
    {(!typing || !!binding.value?.strokes.length) &&
      <InkPad {...binding} label="横线书写区" width={sheetWidth} height={writingHeight}
        background="lined" pen={brush.pen} penOnly={penOnly}/>}
    {(typing || text) && <textarea rows={3} aria-label="文字作答" placeholder="在这里输入答案…" value={text ?? ''}
      onChange={e => update({ textBySlot: { ...attempt.textBySlot, [id]: e.target.value } })}/>}
  </div>
}
