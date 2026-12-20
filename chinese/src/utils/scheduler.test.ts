import { describe, expect, it } from 'vitest'
import type {
  ChoiceQuestion, DailySessionRecord, MistakeItem, Question, QuestionAttempt, SubjectTrack, UnitId,
} from '../types/review'
import {
  applyGradeToMistakes, buildDailySessionPlan, buildUnitPracticePlan,
  computeMasteryStats, getTrackForDay,
} from './scheduler'

function choice(id: string, estimatedMinutes = 3, track: SubjectTrack = 'words', unit: UnitId = 1): ChoiceQuestion {
  return {
    id, track, unit, estimatedMinutes, type: 'choice', subType: 'single',
    prompt: '选择正确的读音', options: ['shān', 'sān'], correctIndex: 0, explanation: '山读 shān。',
  }
}

const words = Array.from({ length: 10 }, (_, i) => choice(`w${i}`))

function mistake(questionId: string, nextReviewDay = 4, wrongCount = 1): MistakeItem {
  return {
    questionId, nextReviewDay, wrongCount, unit: 1, track: 'words',
    intervalDays: 1, updatedAt: 0, lastStatus: 'wrong',
  }
}

describe('学习日轮换', () => {
  it('每三天循环，不受自然周影响', () => {
    expect([1, 2, 3, 4, 5, 6, 31].map(getTrackForDay)).toEqual([
      'words', 'sentences', 'reading', 'words', 'sentences', 'reading', 'words',
    ])
  })
  it.each([0, -1, 1.5, NaN, Infinity])('拒绝无效学习日 %s', day => {
    expect(() => getTrackForDay(day)).toThrow(RangeError)
  })
})

describe('每日题单', () => {
  it('按表选题并补足本轨，跳过未知、重复和其他轨的计划题', () => {
    const plan = buildDailySessionPlan({
      dayNumber: 4, allQuestions: [...words, choice('s', 2, 'sentences')],
      planTable: [{ dayNumber: 4, questionIds: ['w7', 'w6', 's', 'w6', 'missing'] }],
    })
    expect(plan.track).toBe('words')
    expect(plan.items.map(item => item.question.id)).toEqual(['w7', 'w6', 'w0', 'w1'])
    expect(plan.items.every(item => !item.isReviewItem)).toBe(true)
    expect(plan.estimatedMinutes).toBe(12)
  })

  it('同等条件优先用未编排的题补时，不为凑满 12 分钟提前用掉下次的题', () => {
    const planTable = [
      { dayNumber: 1, questionIds: ['a', 'b'] },
      { dayNumber: 4, questionIds: ['future', 'extra'] },
    ]
    const plan = buildDailySessionPlan({
      dayNumber: 1, planTable,
      allQuestions: [choice('a', 4), choice('b', 4), choice('future', 2), choice('extra', 2), choice('free', 2)],
    })
    expect(plan.items.map(item => item.question.id)).toEqual(['a', 'b', 'free'])
    expect(plan.estimatedMinutes).toBe(10)
  })

  it('优先最早到期、同日错得更多的题，跨轨插入，且不提前抽未到期的题', () => {
    const queue = [mistake('w0', 5), mistake('w1', 4, 9), mistake('w2', 3), mistake('r', 3, 2)]
    const plan = buildDailySessionPlan({
      dayNumber: 4, allQuestions: [...words, choice('r', 3, 'reading')],
      planTable: [{ dayNumber: 4, questionIds: ['w0', 'w1', 'w2', 'w3'] }],
      mistakeQueue: queue,
    })
    expect(plan.items.filter(i => i.isReviewItem).map(i => i.question.id)).toEqual(['r'])
    expect(plan.items.filter(i => !i.isReviewItem).map(i => i.question.id)).toEqual(['w3', 'w4', 'w5'])
    expect(queue[0]?.questionId).toBe('w0')
  })

  it('计划表与队列重复也只出一次，过滤题库中不存在的错题', () => {
    const plan = buildDailySessionPlan({
      dayNumber: 4, allQuestions: [...words, choice('w0')],
      planTable: [{ dayNumber: 4, questionIds: ['w0', 'w0', 'w1', 'w2', 'w3', 'w4'] }],
      mistakeQueue: [mistake('w0'), mistake('w0'), mistake('lost', 2)],
    })
    expect(plan.items).toHaveLength(5)
    expect(plan.items.filter(i => i.question.id === 'w0')).toEqual([{ question: words[0], isReviewItem: true }])
    expect(plan.estimatedMinutes).toBe(15)
  })

  it('长题不能挤占整天，必要时换用短题以满足回炉比例', () => {
    const plan = buildDailySessionPlan({
      dayNumber: 4,
      allQuestions: [choice('long', 14), choice('huge', 14), choice('short', 1.5), ...words],
      mistakeQueue: [mistake('huge', 2), mistake('short', 3)],
    })
    expect(plan.items.find(i => i.isReviewItem)?.question.id).toBe('short')
    expect(plan.estimatedMinutes).toBe(10.5)
    expect(plan.items).toHaveLength(4)
  })

  it('充足题库能选多道错题且保持 20%–30% 和 10–15 分钟', () => {
    for (const minutes of [1, 1.5, 2, 2.25, 3, 3.75]) {
      const allQuestions = Array.from({ length: 24 }, (_, i) => choice(String(i), minutes))
      const mistakeQueue = allQuestions.slice(0, 8).map(q => mistake(q.id))
      const { items, estimatedMinutes } = buildDailySessionPlan({ dayNumber: 4, allQuestions, mistakeQueue })
      const reviews = items.filter(i => i.isReviewItem).length
      if (minutes <= 2) expect(reviews).toBeGreaterThan(1)
      expect(reviews / items.length).toBeGreaterThanOrEqual(0.2)
      expect(reviews / items.length).toBeLessThanOrEqual(0.3)
      expect(estimatedMinutes).toBeGreaterThanOrEqual(10)
      expect(estimatedMinutes).toBeLessThanOrEqual(15)
      expect(new Set(items.map(i => i.question.id)).size).toBe(items.length)
    }
  })

  it('错题不足时仍满足时长，超出 30% 的大题留在队列中', () => {
    const few = buildDailySessionPlan({
      dayNumber: 4, allQuestions: words.map(q => choice(q.id, 1)), mistakeQueue: [mistake('w0')],
    })
    expect(few.estimatedMinutes).toBe(10)
    expect(few.items.filter(i => i.isReviewItem)).toHaveLength(1)
    const reading = buildDailySessionPlan({
      dayNumber: 3, allQuestions: [choice('read', 11, 'reading'), choice('w', 2)],
      mistakeQueue: [mistake('w', 3)],
    })
    expect(reading.items.map(i => i.question.id)).toEqual(['read'])
  })

  it('空库、非法预计用时和单题超时不会生成无效题单', () => {
    const allQuestions = [0, NaN, -3, 15.01, Infinity].map(n => choice(String(n), n))
    expect(buildDailySessionPlan({ dayNumber: 1, allQuestions }).items).toEqual([])
    expect(buildDailySessionPlan({ dayNumber: 1, allQuestions: [] }).estimatedMinutes).toBe(0)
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
