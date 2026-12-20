import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
  renderIllustrationSvgString, SCENES, SceneIllustration,
} from '../components/illustrations/SceneIllustration'
import type { IllustrationId, MistakeItem, Question } from '../types/review'
import { categories, getQuestionCategory } from '../utils/category'
import { buildDailySessionPlan } from '../utils/scheduler'
import {
  ALL_QUESTIONS, DAILY_PLAN, DAILY_THEMES, READING_QUESTIONS, SENTENCE_QUESTIONS, UNITS, WORD_QUESTIONS,
} from './index'

const bank = new Map(ALL_QUESTIONS.map(q => [q.id, q]))
const unitIds = [1, 2, 3, 4, 5, 6, 7, 8]
const groups = READING_QUESTIONS.filter(q => q.type === 'reading-group')

function checkStrings(items: string[]) {
  expect(items.length).toBeGreaterThan(0)
  for (const item of items) expect(item.trim()).not.toBe('')
}

function unique(ids: string[]) {
  checkStrings(ids)
  expect(new Set(ids).size).toBe(ids.length)
}

describe('教材范围和题型契约', () => {
  it('八个单元各有课文、词表和三轨练习', () => {
    expect(UNITS.map(unit => unit.id)).toEqual(unitIds)
    for (const unit of UNITS) {
      unique(unit.vocabulary)
      checkStrings([...unit.lessons, ...unit.elements, ...unit.reviewTips, unit.color, unit.theme])
    }
    for (const questions of [WORD_QUESTIONS, SENTENCE_QUESTIONS, READING_QUESTIONS, groups]) {
      expect([...new Set(questions.map(q => q.unit))].sort()).toEqual(unitIds)
    }
    expect(WORD_QUESTIONS.every(q => q.track === 'words')).toBe(true)
    expect(SENTENCE_QUESTIONS.every(q => q.track === 'sentences')).toBe(true)
    expect(READING_QUESTIONS.every(q => q.track === 'reading')).toBe(true)
    for (const [type, min] of Object.entries({ 'pinyin-write': 8, choice: 12, 'word-fill': 12 })) {
      expect(WORD_QUESTIONS.filter(q => q.type === type).length).toBeGreaterThanOrEqual(min)
    }
    for (const [type, min] of Object.entries({ 'poem-dictation': 9, proofread: 8, 'sentence-write': 7, choice: 6 })) {
      expect(SENTENCE_QUESTIONS.filter(q => q.type === type).length).toBeGreaterThanOrEqual(min)
    }
    expect(READING_QUESTIONS.some(q => q.type === 'choice' && q.subType === 'book-match')).toBe(true)
  })

  it('题面、答案、解析、单元和课表不混入删篇', () => {
    const content = JSON.stringify([ALL_QUESTIONS, UNITS, DAILY_THEMES, DAILY_PLAN]).replace(/\s/g, '')
    expect(content).not.toMatch(/胡萝卜先生的长胡子|卖火柴的小女孩|去年的树|父亲、树林和鸟|带刺的朋友|灰雀|掌声/)
  })

  it('全库题目、小题、作答槽均有独立 ID，选项不空且答案有效', () => {
    const ids: string[] = []
    for (const q of ALL_QUESTIONS) {
      expect(q.estimatedMinutes).toBeGreaterThan(0)
      if (q.illustrationId) expect(Object.hasOwn(SCENES, q.illustrationId)).toBe(true)
      if (q.type === 'pinyin-write') {
        for (const part of q.contextSegments) if (part.type === 'slot') ids.push(part.id)
      }
      if ('blanks' in q) {
        expect(q.blanks.length).toBeGreaterThan(0)
        for (const blank of q.blanks) {
          ids.push(blank.id)
          expect(blank.answer).toMatch(/^\p{Script=Han}+$/u)
          expect(blank.charCount).toBe(blank.answer.length)
        }
      }
      for (const item of [q, ...(q.type === 'reading-group' ? q.subQuestions : [])]) {
        ids.push(item.id)
        if ('prompt' in item) expect(item.prompt.trim()).not.toBe('')
        if ('explanation' in item) expect(item.explanation.trim()).not.toBe('')
        if (item.type === 'choice') {
          unique(item.options.map(o => o.trim()))
          expect(item.options.length).toBeGreaterThanOrEqual(2)
          expect(Number.isInteger(item.correctIndex)).toBe(true)
          expect(item.correctIndex).toBeGreaterThanOrEqual(0)
          expect(item.correctIndex).toBeLessThan(item.options.length)
        }
        if ('referenceAnswers' in item) {
          checkStrings(item.referenceAnswers)
          checkStrings(item.rubricPoints)
        }
        if (item.type === 'sentence-write') expect(item.referenceAnswers.length).toBeGreaterThanOrEqual(2)
        if (item.type === 'proofread') {
          checkStrings([item.symbolGuide, item.correctedSentence])
          expect(item.originalSentence).not.toBe(item.correctedSentence)
          expect(item.illustrationId).toBe('proofread-guide')
        }
      }
    }
    unique(ids)
  })

  it('各单元都有情境拼写，每词来自本单元，每字一个音节且声调标在正确的元音上', () => {
    const diaries = WORD_QUESTIONS.filter(q => q.type === 'pinyin-write')
    expect([...new Set(diaries.map(q => q.unit))].sort()).toEqual(unitIds)
    expect(diaries.filter(q => !q.id.startsWith('w-diary-'))).toHaveLength(3)
    for (const q of diaries) {
      const slots = q.contextSegments.filter(p => p.type === 'slot')
      expect(slots.length).toBeGreaterThanOrEqual(q.id.startsWith('w-diary-') ? 4 : 2)
      expect(slots.length).toBeLessThanOrEqual(6)
      unique(slots.map(slot => slot.answer))
      for (const slot of slots) {
        expect(UNITS.find(u => u.id === q.unit)?.vocabulary).toContain(slot.answer)
        expect(slot.hint.trim()).not.toBe('')
        expect(slot.pinyin).toHaveLength(slot.answer.length)
        for (const py of slot.pinyin) {
          expect(py).toMatch(/^[a-zü]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][a-zü]*$/)
          const base = py.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC')
          const index = base.search(/[ae]|ou/)
          const lastVowel = Math.max(...Array.from('aeiouü', v => base.lastIndexOf(v)))
          expect(py.search(/[^a-zü]/), py).toBe(index < 0 ? lastVowel : index)
        }
      }
    }
  })

  it('十篇阅读保留课次、篇目、时长和段落层次', () => {
    expect(groups.map(q => q.id)).toEqual(['r-flowers', 'r-road', 'r-autumn', 'r-sea', 'r-music',
      'r-snail', 'r-rainbow', 'r-kapok', 'r-harbour', 'r-books'])
    for (const [type, min] of Object.entries({ 'in-class': 5, 'extra-curricular': 4, 'happy-reading': 1 })) {
      expect(groups.filter(q => q.sourceType === type)).toHaveLength(min)
    }
    const lessons = ['2 花的学校', '5 铺满金色巴掌的水泥道', '6 秋天的雨', '16 富饶的西沙群岛', '21 大自然的声音']
    for (const q of groups) {
      expect(q.illustrationId).toBeDefined()
      expect(q.estimatedMinutes).toBe(q.sourceType === 'in-class' ? 5 : 6)
      checkStrings(q.paragraphs)
      if (q.sourceType === 'in-class') {
        const lesson = q.sourceNote.match(/^第(\d+)课节选/)?.[1] + ' ' + q.title
        expect(lessons).toContain(lesson)
        expect(UNITS.find(u => u.id === q.unit)?.lessons).toContain(lesson)
        expect(q.id === 'r-autumn' ? [2, 3] : [3]).toContain(q.paragraphs.length)
        expect(q.subQuestions.every(sub => sub.type === 'choice')).toBe(true)
      } else {
        const length = q.paragraphs.join('').match(/\p{Script=Han}/gu)?.length ?? 0
        expect(length).toBeGreaterThanOrEqual(220)
        expect(length).toBeLessThanOrEqual(360)
      }
    }
  })

  it('每篇四题，至少八篇全选择，原句可点选，五大考点均有充分覆盖', () => {
    const subs = groups.flatMap(q => q.subQuestions)
    expect(subs.filter(sub => sub.type === 'highlight-sentence')).toHaveLength(0)
    expect(subs.filter(sub => sub.type === 'choice').length / subs.length).toBeGreaterThanOrEqual(.9)
    expect(groups.filter(q => q.subQuestions.every(sub => sub.type === 'choice')).length).toBeGreaterThanOrEqual(8)
    const core = ['word-meaning', 'rhetoric', 'key-sentence', 'writing-order', 'structure']
    for (const skill of core) {
      expect(subs.filter(sub => sub.skill === skill && sub.type === 'choice').length, skill).toBeGreaterThanOrEqual(5)
    }
    const singles = READING_QUESTIONS.filter(q => q.type === 'choice')
    expect(singles).toHaveLength(14)
    for (const item of [...subs, ...singles]) {
      expect(item.prompt).not.toMatch(/画出|画线|划线|抄写|摘录/)
      expect('explanation' in item && item.explanation?.length).toBeGreaterThan(15)
      if (item.type === 'choice') {
        expect(core).toContain(item.skill)
        expect([3, 4]).toContain(item.options.length)
      } else {
        expect(item.type).toBe('handwrite-short')
        expect(item.skill).toBe('expression')
      }
    }
    for (const q of groups) {
      expect(q.subQuestions).toHaveLength(4)
      expect(q.subQuestions.filter(s => s.type === 'choice').length).toBeGreaterThanOrEqual(3)
      expect(q.subQuestions.some(s => s.skill === 'key-sentence')).toBe(true)
      for (const sub of q.subQuestions) {
        if (sub.type !== 'choice' || sub.skill !== 'key-sentence') continue
        for (const option of sub.options) expect(q.paragraphs.join('\n'), q.title).toContain(option)
      }
    }
  })
})

function due(q: Question, day: number): MistakeItem {
  return { questionId: q.id, unit: q.unit, track: q.track, nextReviewDay: day,
    intervalDays: 1, lastStatus: 'wrong', wrongCount: 2, updatedAt: 1 }
}

describe('21 天预设和错题回炉', () => {
  it('日期连续且主题一一对应', () => {
    const days = Array.from({ length: 21 }, (_, i) => i + 1)
    expect(DAILY_PLAN.map(p => p.dayNumber)).toEqual(days)
    expect(DAILY_THEMES.map(t => t.dayNumber)).toEqual(days)
    expect(new Set(DAILY_PLAN.flatMap(p => p.questionIds))).toEqual(new Set(bank.keys()))
    unique(DAILY_THEMES.map(t => t.title))
    for (const t of DAILY_THEMES) {
      expect(t.focus.trim()).not.toBe('')
      if (t.dayNumber >= 16) expect(t.title).toContain('期末冲刺')
      expect(SCENES[t.illustrationId]).toBeDefined()
    }
  })

  it('所有题目归入唯一类别，八个单元均可独立筛选四类题', () => {
    const totals = categories.map(c => ALL_QUESTIONS.filter(q => getQuestionCategory(q) === c).length)
    expect(totals).toEqual([21, 23, 24, 38])
    for (const id of unitIds) {
      expect(new Set(ALL_QUESTIONS.filter(q => q.unit === id).map(getQuestionCategory))).toEqual(new Set(categories))
    }
    for (const q of ALL_QUESTIONS) {
      const category = getQuestionCategory(q)
      if (q.type === 'choice') {
        expect(category).toBe(q.subType === 'polyphone' ? 'pinyin' :
          q.track === 'words' ? 'vocab' : q.track === 'reading' ? 'reading' : 'sentence')
        expect(q.estimatedMinutes).toBeGreaterThanOrEqual(1)
        expect(q.estimatedMinutes).toBeLessThanOrEqual(1.5)
      } else {
        expect(category).toBe(q.type === 'pinyin-write' ? 'pinyin' :
          q.type === 'word-fill' ? 'vocab' : q.type === 'reading-group' ? 'reading' : 'sentence')
        if (q.type !== 'reading-group') expect([2, 3]).toContain(q.estimatedMinutes)
      }
    }
  })

  it.each(DAILY_PLAN)('第 $dayNumber 天四类齐全，预设 11–13 分钟，含回炉 10–15 分钟', ({ dayNumber, questionIds }) => {
    unique([...questionIds])
    const preset = questionIds.map(id => bank.get(id)!)
    expect(new Set(preset.map(getQuestionCategory))).toEqual(new Set(categories))
    const minutes = preset.reduce((sum, q) => sum + q.estimatedMinutes, 0)
    expect(minutes).toBeGreaterThanOrEqual(11)
    expect(minutes).toBeLessThanOrEqual(13)
    const mistakes = ALL_QUESTIONS.filter(q => q.type === 'choice' && !questionIds.includes(q.id))
      .slice(0, 4).map(q => due(q, dayNumber))
    for (const mistakeQueue of [[], mistakes]) {
      const plan = buildDailySessionPlan({ dayNumber, allQuestions: ALL_QUESTIONS, planTable: DAILY_PLAN, mistakeQueue })
      const ids = plan.items.map(i => i.question.id)
      unique(ids)
      expect(plan.track).toBe('mixed')
      expect(plan.mode).toBe('comprehensive')
      expect(new Set(plan.items.map(i => getQuestionCategory(i.question)))).toEqual(new Set(categories))
      expect(plan.estimatedMinutes).toBeGreaterThanOrEqual(10)
      expect(plan.estimatedMinutes).toBeLessThanOrEqual(15)
      expect(plan.estimatedMinutes).toBe(plan.items.reduce((sum, i) => sum + i.question.estimatedMinutes, 0))
      const reviews = plan.items.filter(i => i.isReviewItem)
      if (mistakeQueue.length === 0) {
        expect(reviews).toHaveLength(0)
        expect(ids).toEqual(questionIds)
      } else {
        expect(reviews.length).toBeGreaterThanOrEqual(1)
        expect(reviews.length / ids.length).toBeLessThanOrEqual(.3)
        for (const review of reviews) expect(mistakes.some(m => m.questionId === review.question.id)).toBe(true)
      }
    }
  })

  it('长文与当日题重叠到期时也不会重复或超时', () => {
    for (const { dayNumber, questionIds } of DAILY_PLAN) {
      const mistakeQueue = [groups[0]!, bank.get(questionIds[0]!)!, WORD_QUESTIONS[0]!].map(q => due(q, dayNumber))
      const plan = buildDailySessionPlan({ dayNumber, allQuestions: ALL_QUESTIONS, planTable: DAILY_PLAN, mistakeQueue })
      unique(plan.items.map(item => item.question.id))
      expect(new Set(plan.items.map(i => getQuestionCategory(i.question)))).toEqual(new Set(categories))
      expect(plan.estimatedMinutes).toBeGreaterThanOrEqual(10)
      expect(plan.estimatedMinutes).toBeLessThanOrEqual(15)
    }
  })
})

it('11 幅插图都有独立内联图形，导出包含尺寸和无障碍说明，无外部资源', () => {
  const ids = Object.keys(SCENES) as IllustrationId[]
  expect(ids).toHaveLength(11)
  expect(new Set(ids.map(id => SCENES[id].paint)).size).toBe(11)
  for (const id of ids) {
    const svg = renderIllustrationSvgString(id)
    expect(svg).toMatch(/^<svg .*viewBox="0 0 720 360".*<\/svg>$/s)
    expect(svg).toContain('<title>')
    expect(svg).toContain('<path')
    expect(svg).not.toMatch(/<image|<script|href=|url\((?!#)|NaN|undefined/)
    expect(renderToStaticMarkup(createElement(SceneIllustration, { id, caption: '情境图', className: 'scene' })))
      .toContain('<figcaption>情境图</figcaption>')
  }
  for (const name of ['改正号', '增补号', '删除号']) expect(renderIllustrationSvgString('proofread-guide')).toContain(name)
})
