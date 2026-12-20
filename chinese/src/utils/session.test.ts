import { describe, expect, it } from 'vitest'
import { ALL_QUESTIONS, DAILY_PLAN } from '../data'
import type { AppProgressState, DailySessionRecord } from '../types/review'
import { paginate, paperTitle } from './exportPaper'
import { response } from './response'
import { categories, modeName } from './category'
import { computeMasteryStats } from './scheduler'
import { answered, autoGrade, clock, createSession, dailyPlan, dailyTitle, draftPlan, finish, isChoiceReading,
  isLegacyReading, prompt, questionFor, references, sessionLabel, startDaily, summarize } from './session'

const progress: AppProgressState = { currentDay: 1, updatedAt: 0, mistakeQueue: [] }
function practice(...ids: string[]) {
  return createSession('daily', 1, ids.map(questionId => ({ question: questionFor({ questionId }), isReviewItem: false })), 'words')
}

describe('练习、批改与错题', () => {
  it('空白作答和有手写、文字、选项的题目可以区分', () => {
    const [a] = practice('w-back').attempts
    expect(answered(a!)).toBe(false)
    expect(answered({ ...a!, selectedIndex: 0 })).toBe(true)
    expect(answered({ ...a!, selectedBySubQuestion: { r: 0 } })).toBe(true)
    expect(answered({ ...a!, textBySlot: { s: '学' } })).toBe(true)
    expect(answered({ ...a!, inkBySlot: { s: { width: 2, height: 3,
      strokes: [{ tool: 'pen', width: 1, color: '#222', points: [{ x: 1, y: 1 }] }] } } })).toBe(true)
  })
  it('选择题答对、答错和未选，自动判分不修改原卷', () => {
    const s = practice('w-back', 'w-form', 'w-sea', 's-herd')
    s.attempts[0]!.selectedIndex = 1
    s.attempts[1]!.selectedIndex = 0
    const marked = autoGrade(s)
    expect(marked.attempts.map(a => a.status)).toEqual(['correct', 'wrong', 'wrong', 'ungraded'])
    expect(s.attempts[0]!.status).toBe('ungraded')
    expect(marked.attempts[2]!.autoGraded).toBe(true)
    expect(marked.attempts[3]!.autoGraded).toBe(false)
  })
  it.each([[0, 'wrong'], [1, 'partial'], [2, 'partial'], [3, 'partial'], [4, 'correct']] as const)(
    '纯选择阅读答对 %i 道时自动评为 %s，并逐题显示选择与解析', (count, status) => {
      for (const q of ALL_QUESTIONS.filter(isChoiceReading)) {
        const s = practice(q.id)
        const a = s.attempts[0]!
        a.selectedBySubQuestion = Object.fromEntries(q.subQuestions.map((sub, i) =>
          [sub.id, i < count ? sub.correctIndex : (sub.correctIndex + 1) % sub.options.length]))
        const result = autoGrade(s).attempts[0]!
        expect(result).toMatchObject({ status, autoGraded: true })
        expect(a.status).toBe('ungraded')
        references(q, result).forEach((ref, i) => {
          const sub = q.subQuestions[i]!
          expect(ref.skill).toBe(sub.skill)
          expect(ref.choice?.correct).toBe(i < count)
          expect(ref.choice?.picked).toContain(sub.options[a.selectedBySubQuestion![sub.id]!]!)
          expect(ref.answer).toContain(sub.options[sub.correctIndex]!)
          expect(ref.detail).toEqual([sub.explanation])
        })
      }
    })
  it('漏选按错计，自动评过的阅读可重算，手动改判后保留家长评级', () => {
    const s = autoGrade(practice('r-flowers'))
    const a = s.attempts[0]!
    expect(a).toMatchObject({ status: 'wrong', autoGraded: true })
    expect(references(questionFor(a), a)[1]?.choice?.picked).toBe('未选择')
    a.selectedBySubQuestion = { 'r-flowers-1': 1 }
    expect(autoGrade(s).attempts[0]).toMatchObject({ status: 'partial', autoGraded: true })
    a.autoGraded = false
    a.status = 'correct'
    expect(autoGrade(s).attempts[0]).toMatchObject({ status: 'correct', autoGraded: false })
  })
  it('含短答的阅读自动对照选择题，整组仍由家长评定', () => {
    const s = practice('r-books')
    const a = s.attempts[0]!
    a.selectedBySubQuestion = { 'r-books-1': 1, 'r-books-2': 1, 'r-books-3': 2 }
    a.textBySlot['r-books-4'] = '魔镜叫主人赶走了飞蛾。'
    const result = autoGrade(s).attempts[0]!
    expect(result).toMatchObject({ status: 'ungraded', autoGraded: false })
    const refs = references(questionFor(a), result)
    expect(refs.map(r => r.choice?.correct)).toEqual([true, false, true, undefined])
    expect(refs[3]?.detail.length).toBeGreaterThan(0)
    expect(() => finish(autoGrade(s), progress)).toThrow()
  })
  it('手动修正选择题评级后再次进入批改可保留', () => {
    const s = practice('w-back')
    s.attempts[0]!.status = 'partial'
    expect(autoGrade(s).attempts[0]?.status).toBe('partial')
  })
  it('旧版已完成阅读按原记录展示，新答卷用新版本解析', () => {
    const s = practice('r-flowers')
    const a = s.attempts[0]!
    const q = questionFor(a)
    a.status = 'partial'
    a.textBySlot['r-flowers-2'] = '旧卷摘录'
    const old = { ...s, completedAt: 100 }
    expect(isLegacyReading(old, q)).toBe(true)
    expect(autoGrade(old)).toBe(old)
    expect(response(q, a, true).height).toBeGreaterThan(response(q, { ...a, textBySlot: {} }, true).height)
    expect(isLegacyReading(s, q)).toBe(false)
    expect(isLegacyReading(finish(s, progress).session, q)).toBe(false)
  })
  it('只在完整批改后推进学习日，半对计半分，重复提交被拒绝', () => {
    const s = practice('w-back', 'w-body', 'w-feel')
    expect(() => finish(s, progress)).toThrow()
    s.attempts[0]!.status = 'correct'
    s.attempts[1]!.status = 'partial'
    s.attempts[2]!.status = 'wrong'
    const result = finish(s, progress, 100)
    expect(result.progress.currentDay).toBe(2)
    expect(result.progress.mistakeQueue.map(m => m.nextReviewDay)).toEqual([3, 2])
    expect(summarize(result.session)).toEqual({ correct: 1, partial: 1, wrong: 1, percent: 50 })
    expect(result.session.completedAt).toBe(100)
    expect(() => finish(result.session, result.progress)).toThrow()
  })
  it('单元练习更新错题但不跳过今日任务', () => {
    const s: DailySessionRecord = { ...autoGrade(practice('w-back')), kind: 'unit' }
    const result = finish(s, progress)
    expect(result.progress.currentDay).toBe(1)
    expect(result.progress.mistakeQueue[0]?.wrongCount).toBe(1)
  })
  it('下一轮课表保留学习日序号和主题', () => {
    expect(dailyTitle(22)).toBe('第 22 天 · 莲花山下的校园')
    expect(dailyPlan(22, progress).items).toEqual(dailyPlan(1, progress).items)
  })
  it.each(['comprehensive', ...categories] as const)('%s 的 21 天课表及草稿恢复均为 10–15 分钟', mode => {
    for (const { dayNumber } of DAILY_PLAN) {
      const plan = dailyPlan(dayNumber, progress, mode)
      const restored = draftPlan(startDaily(plan))
      expect(restored.estimatedMinutes).toBe(plan.estimatedMinutes)
      expect(restored.estimatedMinutes).toBeGreaterThanOrEqual(10)
      expect(restored.estimatedMinutes).toBeLessThanOrEqual(15)
    }
  })
  it.each(['comprehensive', ...categories] as const)('%s 批改后打卡，保留原始卷、模式和标题', mode => {
    const plan = dailyPlan(1, progress, mode, 3)
    const session = startDaily(plan)
    expect(session).toMatchObject({ kind: 'daily', mode })
    expect(draftPlan(session)).toEqual(plan)
    expect(sessionLabel(session)).toBe(modeName(mode))
    for (const graded of [true, false]) expect(paperTitle(session, graded)).toContain(modeName(mode) + '卷')
    for (const attempt of session.attempts) attempt.status = 'correct'
    const next = finish(session, progress).progress
    expect(next.currentDay).toBe(2)
    expect(finish(session, next).progress.currentDay).toBe(2)
  })
  it('自选综合课表仍按当前学习日打卡', () => {
    const s = startDaily(dailyPlan(1, progress, 'comprehensive', 0, 21), 21)
    expect(s).toMatchObject({ dayNumber: 1, planDay: 21, kind: 'daily' })
    expect(s.attempts.map(a => a.questionId)).toEqual(DAILY_PLAN[20]!.questionIds)
    for (const a of s.attempts) a.status = 'partial'
    expect(finish(s, progress).progress.currentDay).toBe(2)
  })
  it('按原题 ID 拆分历史字词轨的拼音和字词，重复作答只看最新评级', () => {
    const s = practice('w-back', 'w-diary-1', 'w-body', 's-herd', 'r-flowers')
    for (const a of s.attempts) a.status = 'partial'
    const recent = practice('w-back', 'w-body')
    recent.attempts[0]!.status = 'correct'
    recent.attempts[1]!.status = 'wrong'
    const stats = computeMasteryStats([{ ...recent, completedAt: 9 }, { ...s, completedAt: 1 }], progress)
    expect(categories.map(c => stats.byCategory[c].percent)).toEqual([75, 0, 50, 50])
    expect(stats.byCategory.pinyin.graded).toBe(2)
    expect(stats.byTrack.words.graded).toBe(3)
  })
})

describe('制卷', () => {
  it('题库中每题都有题干、作答底图和参考答案', () => {
    for (const q of ALL_QUESTIONS) {
      const a = practice(q.id).attempts[0]!
      expect(prompt(q)).toBeTruthy()
      expect(response(q, a).height).toBeGreaterThan(0)
      expect(references(q, a).every(r => r.answer && r.detail.length)).toBe(true)
    }
  })
  it('练习和成绩文件区分命名，计时进位正确', () => {
    const s = practice('w-back')
    expect(paperTitle(s, false)).toBe('深圳三上语文-第1天-字词练习卷')
    expect(paperTitle(s, true)).toContain('答卷与成绩单')
    expect(clock(59.9 / 60)).toBe('01:00')
    expect(clock(12.5)).toBe('12:30')
  })
  it('按块分页，恰好放得下不多加空页', () => {
    const blocks = [2, 6, 3, 5].map(height => ({ height, paint: () => {} }))
    const pages = paginate(blocks, 8)
    expect(pages.map(p => p.length)).toEqual([2, 2])
    expect(pages.flat()).toEqual(blocks)
  })
})
