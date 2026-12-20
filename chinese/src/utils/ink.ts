import type { InkCanvasData, InkStroke } from '../types/review'

export type Context = CanvasRenderingContext2D
export const ink = '#1F2937'
export const red = '#C84B31'
export const blue = '#2B5B84'
export const jade = '#1E6F5C'
export const kai = 'KaiTi, STKaiti, "Kaiti SC", serif'
export const sans = '"PingFang SC", "Microsoft YaHei", sans-serif'
export const cell = 120
export const sheetWidth = 512
export const lineHeight = 56
export const writingHeight = lineHeight * 5
export const proofLines = (sentence: string) => sentence.match(/.{1,13}/gu) ?? []
export const proofHeight = (sentence: string) => proofLines(sentence).length * 124

// 所有点都在固定纸面坐标系中。屏幕、放大格和导出只改变变换矩阵。
export function drawStroke(ctx: Context, stroke: InkStroke) {
  const { points, width, color, tool } = stroke
  const first = points[0], last = points.at(-1)
  if (!first || !last) return
  ctx.save()
  ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over'
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.strokeStyle = ctx.fillStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  if (points.length === 1) {
    ctx.arc(first.x, first.y, width / 2, 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.moveTo(first.x, first.y)
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i]!, b = points[i + 1]!
      ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2)
    }
    ctx.lineTo(last.x, last.y)
    ctx.stroke()
  }
  ctx.restore()
}

// 擦除只作用于一层。避免把下层的原句、格子或孩子的笔迹也擦掉。
export function drawLayer(ctx: Context, data: InkCanvasData | undefined, x: number, y: number, w: number, h: number) {
  if (!data?.strokes.length || !data.width || !data.height) return
  const buffer = document.createElement('canvas')
  const scale = Math.min(4, Math.abs(ctx.getTransform().a) || 1)
  buffer.width = Math.ceil(w * scale)
  buffer.height = Math.ceil(h * scale)
  const layer = buffer.getContext('2d')!
  layer.scale(buffer.width / data.width, buffer.height / data.height)
  data.strokes.forEach(s => drawStroke(layer, s))
  ctx.drawImage(buffer, x, y, w, h)
  buffer.width = buffer.height = 0
}

export function grid(ctx: Context, x: number, y: number, size: number, count: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / cell, size / cell)
  for (let i = 0; i < count; i++) {
    ctx.strokeStyle = '#DF9D88'
    ctx.lineWidth = 1.6
    ctx.setLineDash([])
    ctx.strokeRect(.8, .8, cell - 1.6, cell - 1.6)
    ctx.lineWidth = 1
    ctx.setLineDash([5, 5])
    ctx.strokeStyle = '#EDD5CA'
    ctx.beginPath()
    ctx.moveTo(0, 0); ctx.lineTo(cell, cell)
    ctx.moveTo(0, cell); ctx.lineTo(cell, 0)
    ctx.stroke()
    ctx.strokeStyle = '#E4AEA2'
    ctx.beginPath()
    ctx.moveTo(0, cell / 2); ctx.lineTo(cell, cell / 2)
    ctx.moveTo(cell / 2, 0); ctx.lineTo(cell / 2, cell)
    ctx.stroke()
    ctx.translate(cell, 0)
  }
  ctx.restore()
}

export function lined(ctx: Context, width: number, height: number, step = lineHeight) {
  ctx.fillStyle = '#B7CCC1'
  for (let i = step; i <= height; i += step) ctx.fillRect(0, i - 1, width, 1)
}

export function original(ctx: Context, sentence: string) {
  ctx.save()
  ctx.font = '34px ' + kai
  ctx.textAlign = 'center'
  ctx.fillStyle = ink
  proofLines(sentence).forEach((line, i) => ctx.fillText(line, sheetWidth / 2, 76 + i * 124))
  ctx.restore()
}
