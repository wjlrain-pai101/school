import type { Question, QuestionAttempt, ReadingSkill, WritingBlank } from '../types/review'
import { blue, drawLayer, grid, ink, jade, kai, lined, original, proofHeight, sans,
  sheetWidth, writingHeight, type Context } from './ink'
import { choiceResult, circled, letter, skillNames } from './session'

// 批改底图和出图复用相同尺寸和换行。每题只有一个 parentInk，跨设备仍能对准所有词槽。
export interface Block {
  height: number
  paint: (ctx: Context) => void
}

export function textBlock(text: string, size = 22, color = ink, font = sans,
  width = sheetWidth, line = Math.ceil(size * 1.6)): Block {
  const lines = text.split('\n').flatMap(t => {
    const result: string[] = []
    let row = '', units = 0
    for (const char of t) {
      const advance = /[ -~]/.test(char) ? 0.59 : 1
      if ((units + advance) * size > width && !'，。、！？：；】”）》'.includes(char)) {
        result.push(row)
        row = ''
        units = 0
      }
      row += char
      units += advance
    }
    return [...result, row]
  })
  return { height: lines.length * line, paint(ctx) {
    ctx.fillStyle = color
    ctx.font = size + 'px ' + font
    lines.forEach((t, i) => ctx.fillText(t, 0, line * i + size * 1.12, width))
  } }
}

export function stack(blocks: Block[], gap = 8): Block {
  return {
    height: blocks.reduce((total, b) => total + b.height + gap, 0),
    paint(ctx) {
      ctx.save()
      for (const block of blocks) {
        ctx.save()
        block.paint(ctx)
        ctx.restore()
        ctx.translate(0, block.height + gap)
      }
      ctx.restore()
    },
  }
}

export function readingHeading(prompt: string, skill: ReadingSkill | undefined, width: number): Block {
  if (!skill) return textBlock(prompt, 19, ink, sans, width)
  const tag = skillNames[skill]
  const tagWidth = tag.length * 15 + 14
  const title = textBlock(prompt, 19, ink, sans, width - tagWidth - 10)
  return { height: title.height, paint(ctx) {
    ctx.fillStyle = '#E5F0EB'
    ctx.fillRect(0, 2, tagWidth, 25)
    ctx.fillStyle = jade
    ctx.font = 'bold 15px ' + sans
    ctx.fillText(tag, 7, 21)
    ctx.translate(tagWidth + 10, 0)
    title.paint(ctx)
  } }
}

// 选项字母单独占一列，长句换行后仍与首行文字对齐。
export function optionList(options: string[], width: number, selected?: number): Block {
  return stack(options.map((option, i) => {
    const color = selected === i ? blue : ink
    const content = textBlock(option, 18, color, sans, width - 36)
    return { height: content.height, paint(ctx) {
      ctx.fillStyle = color
      ctx.font = 'bold 17px ' + sans
      ctx.fillText(letter(i) + '.', 7, 20)
      if (selected === i) {
        ctx.strokeStyle = color
        ctx.beginPath()
        ctx.arc(15, 14, 13, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.translate(36, 0)
      content.paint(ctx)
    } }
  }), 2)
}

export function response(q: Question, a: QuestionAttempt, legacyReading = false): Block {
  const blocks: Block[] = []
  function written(id: string) {
    const text = a.textBySlot[id]
    if (text) blocks.push(textBlock(text, 24, ink, kai))
    const data = a.inkBySlot[id]
    if (!text || data?.strokes.length) blocks.push({
      height: writingHeight, paint(ctx) {
        lined(ctx, sheetWidth, writingHeight)
        drawLayer(ctx, data, 0, 0, sheetWidth, writingHeight)
      },
    })
  }
  if (legacyReading) {
    if (a.selectedIndex !== undefined) blocks.push(textBlock('选择 ' + letter(a.selectedIndex)))
    if (q.type === 'reading-group') q.subQuestions.forEach(({ id }, i) => {
      const selected = a.selectedBySubQuestion?.[id]
      const hasWriting = a.textBySlot[id] || a.inkBySlot[id]?.strokes.length
      if (selected === undefined && !hasWriting) return
      blocks.push(textBlock(circled(i) + (selected === undefined ? '' : ' 选择 ' + letter(selected)), 18, jade))
      if (hasWriting) written(id)
    })
    return stack(blocks.length ? blocks : [textBlock('未作答')])
  }
  switch (q.type) {
    case 'pinyin-write':
    case 'poem-dictation':
    case 'word-fill': {
      const slots: (WritingBlank & { pinyin?: string[] })[] = q.type === 'pinyin-write' ? q.contextSegments.flatMap(s =>
        s.type === 'slot' ? [{ ...s, prefix: '', suffix: '', charCount: s.pinyin.length }] : []) : q.blanks
      const columns = q.type === 'pinyin-write' ? 2 : 1
      for (let i = 0; i < slots.length; i += columns) {
        const group = slots.slice(i, i + columns)
        blocks.push({ height: columns === 2 ? 139 : 94, paint(ctx) {
          group.forEach(({ id, prefix, suffix, charCount, pinyin }, n) => {
            const x = n * sheetWidth / columns
            const y = pinyin ? 42 : 8
            const room = sheetWidth / columns - 12
            ctx.fillStyle = jade
            ctx.font = '21px ' + sans
            if (pinyin) ctx.fillText(circled(i+n) + ' ' + pinyin.join('  '), x, 29, room)
            ctx.font = '22px ' + kai
            const before = ctx.measureText(prefix).width
            const size = Math.min(80, (room - before - ctx.measureText(suffix).width) / charCount)
            const w = size * charCount
            const top = y + (80 - size) / 2
            ctx.fillText(prefix, x, y + 48)
            ctx.fillText(suffix, x + before + w, y + 48)
            grid(ctx, x + before, top, size, charCount)
            drawLayer(ctx, a.inkBySlot[id], x + before, top, w, size)
            const typed = a.textBySlot[id]
            if (typed) {
              ctx.fillStyle = ink
              ctx.font = size * .65 + 'px ' + kai
              Array.from(typed).slice(0, charCount).forEach((char, j) =>
                ctx.fillText(char, x + before + (j + .175) * size, top + size * .72))
            }
          })
        } })
      }
      break
    }
    case 'proofread': {
      const height = proofHeight(q.originalSentence)
      blocks.push({ height, paint(ctx) {
        original(ctx, q.originalSentence)
        drawLayer(ctx, a.inkBySlot[q.id], 0, 0, sheetWidth, height)
      } })
      const id = q.id + '-rewrite'
      if (a.textBySlot[id] || a.inkBySlot[id]?.strokes.length) written(id)
      break
    }
    case 'sentence-write': written(q.id); break
    case 'reading-group':
      q.subQuestions.forEach((sub, i) => {
        blocks.push(readingHeading(circled(i) + ' ' + sub.prompt, sub.skill, sheetWidth))
        if (sub.type === 'choice') blocks.push(optionList(sub.options, sheetWidth, a.selectedBySubQuestion?.[sub.id]))
        else written(sub.id)
      })
      break
    case 'choice': blocks.push(q.track === 'reading' ? optionList(q.options, sheetWidth, a.selectedIndex)
      : textBlock(choiceResult(q, a.selectedIndex).picked))
  }
  return stack(blocks)
}
