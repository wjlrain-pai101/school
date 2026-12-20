import type { DailySessionRecord, IllustrationId, Question, QuestionAttempt } from '../types/review'
import { blue, drawLayer, grid, ink, jade, kai, lined, original, proofHeight, red, sans, sheetWidth } from './ink'
import { optionList, readingHeading, response, stack, textBlock, type Block } from './response'
import { circled, clock, grades, isChoiceReading, isLegacyReading, legacyReadingTitle, prompt, questionFor,
  references, sessionLabel, sessionTopic, summarize, types } from './session'
import { categoryNames, getQuestionCategory } from './category'

const width = 800
const margin = 44
const inside = width - margin * 2
const scale = 2
const pageHeight = 1130
// 为移动浏览器限制单张位图的像素数，超长专项卷按内容分张。
const maxHeight = 4800
export interface PaperImage { blob: Blob; name: string }

export function paperTitle(session: DailySessionRecord, graded: boolean) {
  const topic = session.kind === 'daily' ? '第' + session.dayNumber + '天' : sessionTopic(session)
  return '深圳三上语文-' + topic + '-' + sessionLabel(session) + '卷' + (graded ? '-答卷与成绩单' : '')
}

export function paginate(blocks: Block[], limit: number) {
  const pages: Block[][] = []
  let used = 0
  for (const block of blocks) {
    if (!pages.length || used + block.height > limit) {
      pages.push([])
      used = 0
    }
    pages.at(-1)!.push(block)
    used += block.height
  }
  return pages
}

function fit(block: Block, factor: number): Block {
  return { height: block.height * factor, paint(ctx) {
    ctx.translate(inside * (1 - factor) / 2, 0)
    ctx.scale(factor, factor)
    block.paint(ctx)
  } }
}
function text(value: string, size = 20, color = ink, family = sans) {
  return textBlock(value, size, color, family, inside)
}
const rule: Block = { height: 14, paint(ctx) {
  ctx.fillStyle = '#CFDAD0'
  ctx.fillRect(0, 4, inside, 1.5)
} }
const lines: Block = { height: 144, paint: ctx => lined(ctx, inside, 144, 48) }

async function scene(id: IllustrationId): Promise<Block> {
  const { renderIllustrationSvgString } = await import('../components/illustrations/SceneIllustration')
  const svg = renderIllustrationSvgString(id).replace('width:100%;height:auto', 'width:1440px;height:720px')
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  const image = new Image()
  try {
    image.src = url
    await image.decode()
  } finally {
    URL.revokeObjectURL(url)
  }
  return { height: 160, paint: ctx => ctx.drawImage(image, (inside - 320) / 2, 0, 320, 160) }
}

function paperWork(q: Question, graded?: QuestionAttempt): Block[] {
  // 纯选择阅读按小题分页，含手写的题保留整张批注底图的坐标。
  if (graded && !isChoiceReading(q)) return [gradedAnswer(q, graded)]
  switch (q.type) {
    case 'pinyin-write': {
      const slots = q.contextSegments.flatMap(s => s.type === 'slot' ? [s] : [])
      const rows: Block[] = []
      for (let i = 0; i < slots.length; i += 3) {
        const row = slots.slice(i, i + 3)
        rows.push({ height: 105, paint(ctx) {
          row.forEach((s, j) => {
            const x = j * 238
            ctx.fillStyle = blue
            ctx.font = '19px ' + sans
            ctx.textAlign = 'center'
            s.pinyin.forEach((p, k) => ctx.fillText(p, x + 34 + k * 68, 22, 65))
            grid(ctx, x, 32, 68, s.pinyin.length)
          })
        } })
      }
      return rows
    }
    case 'word-fill':
    case 'poem-dictation': return q.blanks.map(b => ({
      height: 70, paint(ctx) {
        ctx.font = '22px ' + kai
        ctx.fillStyle = ink
        const x = ctx.measureText(b.prefix).width + 6
        ctx.fillText(b.prefix, 0, 41)
        const size = Math.min(64, (inside - x - ctx.measureText(b.suffix).width - 6) / b.charCount)
        grid(ctx, x, 32 - size / 2, size, b.charCount)
        ctx.fillText(b.suffix, x + b.charCount * size + 6, 41)
      },
    }))
    case 'choice': return [optionList(q.options, inside)]
    case 'proofread': return [{ height: proofHeight(q.originalSentence), paint(ctx) {
      ctx.translate((inside - sheetWidth) / 2, 0)
      original(ctx, q.originalSentence)
    } }, lines]
    case 'sentence-write': return [lines, lines]
    case 'reading-group': return q.subQuestions.map((sub, i) => stack([
      readingHeading(circled(i) + ' ' + sub.prompt, sub.skill, inside),
      sub.type === 'choice' ? optionList(sub.options, inside, graded?.selectedBySubQuestion?.[sub.id]) : lines,
    ], 3))
  }
}

function gradedAnswer(q: Question, a: QuestionAttempt, legacy = false): Block {
  const child = response(q, a, legacy)
  return { height: child.height, paint(ctx) {
    ctx.translate((inside - sheetWidth) / 2, 0)
    child.paint(ctx)
    drawLayer(ctx, a.parentInk, 0, 0, sheetWidth, child.height)
  } }
}

async function paperBlocks(s: DailySessionRecord, graded: boolean, answers: boolean) {
  const stats = summarize(s)
  const heading = [
    text('深圳三年级语文 · ' + sessionLabel(s) + '卷' + (graded ? ' · 答卷与成绩单' : ''), 30, jade, kai),
    text(sessionTopic(s), 24, ink, kai),
    text(graded ? `得分率 ${stats.percent}%　全对 ${stats.correct}　半对 ${stats.partial}　错题 ${stats.wrong}　用时 ${clock(s.durationMinutes)}　${new Date(s.completedAt ?? s.startedAt).toLocaleDateString('zh-CN')}`
      : '姓名 ____________　　 日期 ____________　　 用时 ______ 分钟', 18),
  ]
  const blocks: Block[] = [stack(heading)]
  for (const [i, a] of s.attempts.entries()) {
    const q = questionFor(a)
    const label = text((i + 1) + '　【' + categoryNames[getQuestionCategory(q)] + '】' +
      types[q.type] + (a.isReviewItem ? ' · 回炉' : ''), 23, jade)
    const top: Block = { height: label.height, paint(ctx) {
      label.paint(ctx)
      if (!graded) return
      ctx.translate(inside - 110, 2)
      ctx.rotate(-.06)
      ctx.strokeStyle = ctx.fillStyle = a.status === 'correct' ? jade : red
      ctx.lineWidth = 2
      ctx.font = 'bold 21px ' + sans
      ctx.strokeRect(0, 0, 106, 36)
      ctx.fillText(grades[a.status], 13, 26)
    } }
    if (isLegacyReading(s, q)) {
      blocks.push(stack([rule, top, text(legacyReadingTitle(q)), gradedAnswer(q, a, true)]))
      if (a.gradingNote) blocks.push(text('家长评语　' + a.gradingNote, 20, red, kai))
      continue
    }
    const lead = [rule, top, q.type === 'choice' && q.skill
      ? readingHeading(q.prompt, q.skill, inside) : text(prompt(q), 22, ink, kai)]
    if (q.illustrationId && q.type !== 'proofread') lead.push(await scene(q.illustrationId))
    if (q.type === 'reading-group') q.paragraphs.forEach((p, n) => lead.push(text(circled(n) + ' ' + p, 20, ink, kai)))
    const work = paperWork(q, graded ? a : undefined)
    const details = answers ? references(q, a).map((ref, n) => stack([
      text('参考答案 ' + (ref.title ? circled(n) : '') + '　' + ref.answer, 21, jade, kai),
      ...(graded && ref.choice ? [text((ref.choice.correct ? '✓ 正确' : '✗ 错误') + '　孩子作答　' +
        ref.choice.picked, 17, ref.choice.correct ? jade : red)] : []),
      ...ref.detail.map(d => text('· ' + d, 17, blue)),
    ], 3)) : []
    if (answers && isChoiceReading(q)) {
      work.forEach((part, n) => { work[n] = stack([part, details[n]!], 4) })
      details.length = 0
    }
    if (graded && a.gradingNote) details.push(text('家长评语　' + a.gradingNote, 20, red, kai))
    // 题干与第一块作答区尽量同页，阅读长文和整幅批注底图可各占一页。
    const first = work[0]
    if (first && stack([...lead, first]).height <= pageHeight - 2 * margin) {
      lead.push(first)
      work.shift()
    }
    blocks.push(stack(lead), ...work.map(b => stack([b])), ...details)
  }
  return blocks
}

async function render(s: DailySessionRecord, graded: boolean, answers: boolean, print: boolean) {
  await document.fonts.ready
  const limit = (print ? pageHeight : maxHeight) - 2 * margin
  const content = await paperBlocks(s, graded, answers)
  const pages = paginate(content.map(b => b.height > limit ? fit(b, limit / b.height) : b), limit)
  const results: PaperImage[] = []
  for (const [i, page] of pages.entries()) {
    const body = stack(page, 0)
    const height = print ? pageHeight : Math.ceil(body.height + 2 * margin)
    const canvas = document.createElement('canvas')
    canvas.width = scale * width
    canvas.height = scale * height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('请关闭其他标签页后重试出图')
    ctx.scale(scale, scale)
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, width, height)
    ctx.translate(margin, margin)
    body.paint(ctx)
    ctx.fillStyle = '#727C74'
    ctx.font = '14px ' + sans
    ctx.fillText('三年级上册 · 2026 秋　' + sessionLabel(s) + '卷　　　　' + (i + 1) + ' / ' + pages.length, 0, height - margin - 16)
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b =>
      b ? resolve(b) : reject(new Error('图片过大，无法生成')), 'image/png'))
    canvas.width = canvas.height = 0
    results.push({ blob, name: paperTitle(s, graded) + (pages.length > 1 ? '-' + (i + 1) : '') + '.png' })
  }
  return results
}

export function download(url: string, name: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
}

async function exportPng(s: DailySessionRecord, graded: boolean) {
  const images = await render(s, graded, graded, false)
  for (const image of images) {
    const url = URL.createObjectURL(image.blob)
    download(url, image.name)
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
  return images
}

export const exportBlankPaperPng = (s: DailySessionRecord) => exportPng(s, false)
export const exportGradedReportPng = (s: DailySessionRecord) => exportPng(s, true)
export const printPages = (s: DailySessionRecord, graded: boolean, answers: boolean) => render(s, graded, answers, true)
