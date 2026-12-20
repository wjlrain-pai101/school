import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { Check, Eraser, PenLine, Trash2, Undo2 } from 'lucide-react'
import type { InkCanvasData, InkStroke } from '../../types/review'
import { blue, cell, drawLayer, drawStroke, grid, ink, lined, red, type Context } from '../../utils/ink'

interface Pen {
  color: string
  thin: boolean
  erasing: boolean
}
export function usePen(color = ink, thin = false) {
  const [pen, set] = useState<Pen>({ color, thin, erasing: false })
  return { pen, change: (v: Partial<Pen>) => set(p => ({ ...p, ...v })) }
}

interface Binding {
  value: InkCanvasData | undefined
  onChange: (data: InkCanvasData) => void
}

export function Tools({ value, onChange, brush: { pen, change } }: Binding & { brush: ReturnType<typeof usePen> }) {
  const remove = (all: boolean) => {
    if (value) onChange({ ...value, strokes: all ? [] : value.strokes.slice(0, -1) })
  }
  return <div className="tools row" role="group" aria-label="手写工具">
    <button className="icon" title="撤销" disabled={!value?.strokes.length} onClick={() => remove(false)}><Undo2/></button>
    <button className="icon" title={pen.erasing ? '切换画笔' : '橡皮擦'} aria-pressed={pen.erasing}
      onClick={() => change({ erasing: !pen.erasing })}>{pen.erasing ? <PenLine/> : <Eraser/>}</button>
    <i/>
    {[[ink, '墨黑'], [blue, '蓝色'], [red, '朱红']].map(([color, name]) =>
      <button title={name} key={color} className="swatch" aria-pressed={!pen.erasing && pen.color === color}
        onClick={() => change({ color: color!, erasing: false })}>
        <span style={{ background: color }}>{!pen.erasing && pen.color === color && <Check size={15}/>}</span>
      </button>)}
    <i/>
    <button title="切换粗细" className="weight" onClick={() => change({ thin: !pen.thin, erasing: false })}>
      <b style={{ height: pen.thin ? 2 : 4 }}/>{pen.thin ? '细' : '中'}
    </button>
    <button className="icon" title="清空" disabled={!value?.strokes.length} onClick={() => remove(true)}><Trash2/></button>
  </div>
}

interface PadProps extends Binding {
  width: number
  height: number
  label: string
  pen: Pen
  penOnly: boolean
  readOnly?: boolean
  background?: 'grid' | 'lined' | 'transparent'
  paintBase?: (ctx: Context) => void
  underlay?: InkCanvasData
  zoomCell?: number
  onFocusPad?: () => void
}

export function InkPad({ width, height, pen, value, onChange, label, onFocusPad, penOnly, readOnly,
  background = 'transparent', paintBase, underlay, zoomCell }: PadProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const base = useRef<HTMLCanvasElement>(null)
  const active = useRef<{ id: number; stroke: InkStroke } | null>(null)
  const viewWidth = zoomCell === undefined ? width : cell
  const offset = (zoomCell ?? 0) * cell
  const [px, setPixels] = useState(viewWidth)
  useLayoutEffect(() => {
    const el = canvas.current!
    const resize = () => setPixels(Math.max(1, Math.ceil(el.getBoundingClientRect().width * (window.devicePixelRatio || 1))))
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    window.addEventListener('resize', resize)
    return () => { observer.disconnect(); window.removeEventListener('resize', resize) }
  }, [])
  const py = Math.ceil(px * height / viewWidth)
  useLayoutEffect(() => {
    const ctx = base.current!.getContext('2d')!
    ctx.setTransform(px / viewWidth, 0, 0, py / height, 0, 0)
    ctx.clearRect(0, 0, viewWidth, height)
    ctx.save()
    ctx.translate(-offset, 0)
    if (background === 'grid') grid(ctx, 0, 0, cell, width / cell)
    if (background === 'lined') lined(ctx, width, height)
    paintBase?.(ctx)
    drawLayer(ctx, underlay, 0, 0, width, height)
    ctx.restore()
  }, [background, width, height, px, py, viewWidth, offset, paintBase, underlay])
  const frame = useRef(0)
  function redraw() {
    const ctx = canvas.current!.getContext('2d')!
    ctx.setTransform(px / viewWidth, 0, 0, py / height, -offset * px / viewWidth, 0)
    ctx.clearRect(offset, 0, viewWidth, height)
    if (value?.width && value.height) {
      ctx.save()
      ctx.scale(width / value.width, height / value.height)
      value.strokes.forEach(s => drawStroke(ctx, s))
      ctx.restore()
    }
    if (active.current) drawStroke(ctx, active.current.stroke)
  }
  useLayoutEffect(() => {
    redraw()
    return () => cancelAnimationFrame(frame.current)
  }, [value, px, py, offset, height, width])

  function sample(e: PointerEvent<HTMLCanvasElement>) {
    const current = active.current
    if (current?.id !== e.pointerId) return
    const rect = e.currentTarget.getBoundingClientRect()
    const events = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const point of events.length ? events : [e]) {
      const x = offset + Math.min(viewWidth, Math.max(0, (point.clientX - rect.left) * viewWidth / rect.width))
      const y = Math.min(height, Math.max(0, (point.clientY - rect.top) * height / rect.height))
      const last = current.stroke.points.at(-1)
      if (!last || last.x !== x || last.y !== y) current.stroke.points.push({ x, y, p: point.pressure })
    }
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(redraw)
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (readOnly || active.current || e.button !== 0 ||
      (penOnly && e.pointerType !== 'pen' && e.pointerType !== 'mouse')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    onFocusPad?.()
    active.current = { id: e.pointerId, stroke: {
      points: [], color: pen.color, tool: pen.erasing ? 'eraser' : 'pen',
      width: pen.erasing ? 22 : pen.thin ? 2.2 : 4,
    } }
    sample(e)
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (active.current?.id !== e.pointerId) return
    if (e.type === 'pointerup') sample(e)
    cancelAnimationFrame(frame.current)
    const { stroke } = active.current
    active.current = null
    onChange({ width, height, strokes: [...(value?.strokes ?? []), stroke] })
  }
  return <div className="pad" style={{ aspectRatio: viewWidth + '/' + height }}>
    <canvas ref={base} width={px} height={py} aria-hidden="true"/>
    <canvas ref={canvas} width={px} height={py} className={readOnly ? 'readonly' : 'ink-canvas'} aria-label={label}
      onPointerDown={start} onPointerMove={sample} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}/>
  </div>
}
