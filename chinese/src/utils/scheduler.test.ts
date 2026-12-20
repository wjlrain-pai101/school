import { describe, expect, it } from 'vitest'
import { ALL_QUESTIONS, DAILY_PLAN, UNITS } from '../data'
import { categories, getQuestionCategory } from './category'
import type {
  ChoiceQuestion, DailySessionRecord, MistakeItem, Question, QuestionAttempt, SubjectTrack, UnitId,
} from '../types/review'
import {
  applyGradeToMistakes, buildDailySessionPlan, buildUnitPracticePlan,
  computeMasteryStats, buildCategorySpecialtyPlan, buildComprehensiveSessionPlan, minutesOf,
} from './scheduler'

function choice(id: string, estimatedMinutes = 3, track: SubjectTrack = 'words', unit: UnitId = 1): ChoiceQuestion {
  return {
    id, track, unit, estimatedMinutes, type: 'choice', subType: 'single',
    prompt: '选择正确的读音', options: ['shān', 'sān'], correctIndex: 0, explanation: '山读 shān。',
  }
}

function mistake(questionId: string, nextReviewDay = 4, wrongCount = 1): MistakeItem {
  return {
    questionId, nextReviewDay, wrongCount, unit: 1, track: 'words',
    intervalDays: 1, updatedAt: 0, lastStatus: 'wrong',
  }
}

const options = { allQuestions: ALL_QUESTIONS, planTable: DAILY_PLAN }
const coverage = new Set(categories)
function verify(plan: ReturnType<typeof buildDailySessionPlan>, queue: MistakeItem[]) {
  const qs = plan.items.map(i => i.question)
  const reviews = plan.items.filter(i => i.isReviewItem)
  expect(new Set(qs.map(q => q.id)).size).toBe(qs.length)
  expect(plan.estimatedMinutes).toBe(minutesOf(qs))
  expect(plan.estimatedMinutes).toBeGreaterThanOrEqual(10)
  expect(plan.estimatedMinutes).toBeLessThanOrEqual(15)
  expect(new Set(qs.map(getQuestionCategory))).toEqual(plan.mode === 'comprehensive' ? coverage : new Set([plan.mode]))
  expect(reviews.length / qs.length).toBeLessThanOrEqual(.3)
  const due = queue.filter(m => m.nextReviewDay <= plan.dayNumber).map(m => m.questionId)
  for (const r of reviews) expect(due).toContain(r.question.id)
  return qs.map(q => q.id).sort()
}

describe('每日综合与专项', () => {
  it.each([0, -1, 1.5, NaN, Infinity])('拒绝无效学习日 %s', dayNumber => {
    expect(() => buildDailySessionPlan({ ...options, dayNumber })).toThrow(RangeError)
  })

  it.each(categories)('%s 专项跨日轮换且换组有效，有无错题都达标', category => {
    const pool = ALL_QUESTIONS.filter(q => getQuestionCategory(q) === category)
    for (const dayNumber of [...DAILY_PLAN.map(d => d.dayNumber), 22, 365]) {
      const due = pool.slice(0, 5).map(q => mistake(q.id, dayNumber))
      for (const mistakeQueue of [[], [...due, mistake(pool[6]!.id, dayNumber + 1), mistake('lost', 1)]]) {
        let previous: string[] = []
        for (const seed of [0, 1, 2, 3, 4, 37]) {
          const plan = buildCategorySpecialtyPlan({ ...options, category, dayNumber, mistakeQueue, seed })
          expect(plan.mode).toBe(category)
          const ids = verify(plan, mistakeQueue)
          expect(ids).not.toEqual(previous)
          if (mistakeQueue.length) {
            expect(plan.items.some(i => i.isReviewItem)).toBe(true)
            expect(ids).not.toContain(pool[6]!.id)
            expect(ids.filter(id => due.some(m => id === m.questionId))).toHaveLength(plan.items.filter(i => i.isReviewItem).length)
          }
          previous = ids
        }
      }
    }
  })

  it.each(categories)('%s 无错题时相邻组新题互不重复，固定种子可复现', category => {
    const input = { ...options, dayNumber: 1, category }
    let previous = new Set<string>()
    for (let seed = 0; seed <= 40; seed++) {
      const plan = buildCategorySpecialtyPlan({ ...input, seed })
      const ids = verify(plan, [])
      expect(ids.every(id => !previous.has(id))).toBe(true)
      expect(buildCategorySpecialtyPlan({ ...input, seed })).toEqual(plan)
      previous = new Set(ids)
    }
    const nextDay = buildCategorySpecialtyPlan({ ...input, dayNumber: 2 })
    expect(verify(nextDay, [])).not.toEqual(verify(buildCategorySpecialtyPlan(input), []))
  })

  it('到期长文、预设重叠、重复与未知 ID 均能处理，保留能放下的计划题', () => {
    const mistakeQueue = [mistake('r-sea', 1), mistake('r-sea', 1), mistake('w-diary-1', 2), mistake('lost', 1)]
    const plan = buildComprehensiveSessionPlan({ ...options, dayNumber: 1, mistakeQueue })
    expect(verify(plan, mistakeQueue)).not.toContain('w-diary-1')
    expect(plan.items.filter(i => i.isReviewItem).map(i => i.question.id)).toEqual(['r-sea'])
    expect(plan.items.some(i => i.question.id === 's-person')).toBe(true)
  })

  it('同等条件优先最早到期且错得多的题，输入队列保持不变', () => {
    const mistakeQueue = [mistake('w-back', 3, 8), mistake('w-play', 2), mistake('w-house', 2, 3)]
    const plan = buildDailySessionPlan({ ...options, dayNumber: 3, mistakeQueue })
    verify(plan, mistakeQueue)
    expect(plan.items.filter(i => i.isReviewItem).map(i => i.question.id)).toEqual(['w-house'])
    expect(mistakeQueue[0]?.questionId).toBe('w-back')
  })

  it('队列覆盖全库时仍有完整练习，额外回炉最多三成', () => {
    for (const next of [1, 2]) {
      const mistakeQueue = ALL_QUESTIONS.map(q => mistake(q.id, next))
      const input = { ...options, dayNumber: 1, mistakeQueue }
      verify(buildDailySessionPlan(input), mistakeQueue)
      for (const category of categories) verify(buildCategorySpecialtyPlan({ ...input, category }), mistakeQueue)
    }
  })

  it.each(DAILY_PLAN)('第 $dayNumber 天多类同时到期，统计实际回炉题并校验时长', ({ dayNumber, questionIds }) => {
    const mistakeQueue = [...new Set([...questionIds, 'r-music', 'r-harbour', 'w-form', 's-action', 'w-trunk'])]
      .map(id => mistake(id, dayNumber))
    const plan = buildComprehensiveSessionPlan({ ...options, dayNumber, mistakeQueue })
    const ids = verify(plan, mistakeQueue)
    const scheduled = mistakeQueue.filter(m => ids.includes(m.questionId))
    expect(scheduled.length).toBeGreaterThan(0)
    expect(scheduled.length).toBeLessThanOrEqual(ids.length * .3)
    expect(ids.length - scheduled.length).toBeLessThanOrEqual(questionIds.length)
    expect(plan.items.filter(i => i.isReviewItem)).toHaveLength(scheduled.length)
  })

  it('空库、非法预计用时和单题超时不会生成无效题单', () => {
    const allQuestions = [0, NaN, -3, 15.01, Infinity].map(n => choice(String(n), n))
    expect(buildDailySessionPlan({ dayNumber: 1, allQuestions }).items).toEqual([])
    expect(buildDailySessionPlan({ dayNumber: 1, allQuestions: [] }).estimatedMinutes).toBe(0)
  })

  it('各单元筛选与全量、智能精选', () => {
    for (const u of UNITS) {
      const full = buildUnitPracticePlan(ALL_QUESTIONS, u.id)
      for (const category of categories) {
        expect(buildUnitPracticePlan(ALL_QUESTIONS, u.id, category))
          .toEqual(full.filter(q => getQuestionCategory(q) === category))
      }
      const smart = buildUnitPracticePlan(ALL_QUESTIONS, u.id, undefined, 'smart')
      expect(new Set(smart.map(getQuestionCategory))).toEqual(coverage)
      expect(minutesOf(smart)).toBeGreaterThanOrEqual(10)
      expect(minutesOf(smart)).toBeLessThanOrEqual(15)
      expect(minutesOf(full)).toBeGreaterThanOrEqual(minutesOf(smart))
    }
  })
})

describe('错题间隔', () => {
  const q = choice('a')
  it('错误后 1 → 3 → 7 → 掌握，保留其他错题，输入不变', () => {
    const original = [mistake('b')]
    const wrong = applyGradeToMistakes(original, q, 'wrong', 1, 500)
    expect(original).toHaveLength(1)
    expect(wrong[1]).toMatchObject({ intervalDays: 1, nextReviewDay: 2, updatedAt: 500, wrongCount: 1 })
    const three = applyGradeToMistakes(wrong, q, 'correct', 2)
    expect(three[1]).toMatchObject({ intervalDays: 3, nextReviewDay: 5, lastStatus: 'correct' })
    const seven = applyGradeToMistakes(three, q, 'correct', 5)
    expect(seven[1]).toMatchObject({ intervalDays: 7, nextReviewDay: 12 })
    expect(applyGradeToMistakes(seven, q, 'correct', 12)).toEqual(original)
  })
  it('半对安排在两天后，再答对进入三天档，再错重置', () => {
    const partial = applyGradeToMistakes([mistake('a')], q, 'partial', 4)
    expect(partial[0]).toMatchObject({ intervalDays: 2, nextReviewDay: 6, wrongCount: 1 })
    const three = applyGradeToMistakes(partial, q, 'correct', 6)
    expect(three[0]?.intervalDays).toBe(3)
    const reset = applyGradeToMistakes(three, q, 'wrong', 9)
    expect(reset).toHaveLength(1)
    expect(reset[0]).toMatchObject({ intervalDays: 1, nextReviewDay: 10, wrongCount: 2 })
    expect(applyGradeToMistakes([], q, 'partial', 2)[0]?.nextReviewDay).toBe(4)
  })
  it('新题答对、未批改均不改变队列', () => {
    const queue = [mistake('b')]
    expect(applyGradeToMistakes(queue, q, 'correct', 1)).toEqual(queue)
    expect(applyGradeToMistakes(queue, choice('b'), 'ungraded', 1)).toEqual(queue)
  })
})

it('按单元和题型筛选专项练习', () => {
  const bank: Question[] = [
    choice('first'), choice('last', 2, 'words', 8),
    { id: 'write', unit: 8, track: 'words', type: 'pinyin-write', estimatedMinutes: 3,
      contextSegments: [{ type: 'slot', id: 's', pinyin: ['shān'], answer: '山', hint: '中竖长。' }] },
  ]
  expect(buildUnitPracticePlan(bank, 8)).toEqual(bank.slice(1))
  expect(buildUnitPracticePlan(bank, 8, 'pinyin-write')).toEqual(bank.slice(2))
  expect(buildUnitPracticePlan(bank, 4)).toEqual([])
})

it('去重完成日，按最近一次有效批改计算掌握度，区分队列和已到期题', () => {
  function attempt(questionId: string, status: QuestionAttempt['status']): QuestionAttempt {
    return {
      questionId, status, unit: 1, track: 'words', isReviewItem: false, autoGraded: false,
      inkBySlot: {}, textBySlot: {},
    }
  }
  const first: DailySessionRecord = {
    id: 'first', dayNumber: 1, kind: 'daily', track: 'words', startedAt: 0, completedAt: 100,
    durationMinutes: 10, attempts: [attempt('a', 'wrong'), attempt('b', 'partial')],
  }
  const sessions: DailySessionRecord[] = [
    { ...first, id: 'unit', dayNumber: 2, kind: 'unit', completedAt: 500,
      attempts: [attempt('a', 'correct'), attempt('b', 'ungraded')] },
    { ...first, id: 'repeat', completedAt: 300 },
    first,
    { id: 'draft', dayNumber: 3, kind: 'daily', track: 'reading', startedAt: 600,
      durationMinutes: 3, attempts: [attempt('c', 'wrong')] },
  ]
  const stats = computeMasteryStats(sessions, { currentDay: 2, mistakeQueue: [mistake('b', 2), mistake('c', 5)] })
  expect(stats).toMatchObject({ completedDays: 1, totalMinutes: 30, pendingMistakes: 2, dueMistakes: 1 })
  expect(stats.byUnit[1]).toEqual({ graded: 2, correct: 1, partial: 1, wrong: 0, percent: 75 })
  expect(stats.byTrack.words).toEqual(stats.byUnit[1])
  expect(stats.byUnit[8].percent).toBe(0)
  expect(stats.byTrack.reading.graded).toBe(0)
})
