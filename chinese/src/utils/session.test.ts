import { describe, expect, it } from 'vitest'
import { ALL_QUESTIONS } from '../data'
import type { AppProgressState, DailySessionRecord } from '../types/review'
import { paginate, paperTitle } from './exportPaper'
import { response } from './response'
import { answered, autoGrade, clock, createSession, dailyPlan, dailyTitle, finish, prompt, questionFor, references, summarize } from './session'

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
  it('阅读单选逐小题对照，手写部分保留给家长', () => {
    const a = autoGrade(practice('r-flowers')).attempts[0]!
    const q = questionFor(a)
    expect(references(q, a)[0]?.choice?.correct).toBe(false)
    a.selectedBySubQuestion = { 'r-flowers-1': 1 }
    const refs = references(q, a)
    expect(refs[0]?.choice).toMatchObject({ correct: true, picked: refs[0]?.answer })
    expect(refs[1]?.detail.length).toBeGreaterThan(0)
    expect(a.status).toBe('ungraded')
  })
  it('手动修正选择题评级后再次进入批改可保留', () => {
    const s = practice('w-back')
    s.attempts[0]!.status = 'partial'
    expect(autoGrade(s).attempts[0]?.status).toBe('partial')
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
  it('专项练习更新错题但不跳过今日任务', () => {
    const s: DailySessionRecord = { ...autoGrade(practice('w-back')), kind: 'unit' }
    const result = finish(s, progress)
    expect(result.progress.currentDay).toBe(1)
    expect(result.progress.mistakeQueue[0]?.wrongCount).toBe(1)
  })
  it('下一轮课表保留学习日序号和主题', () => {
    expect(dailyTitle(22)).toBe('第 22 天 · 校园字词热身')
    expect(dailyPlan(22, progress).items).toEqual(dailyPlan(1, progress).items)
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
    expect(paperTitle(s, false)).toBe('深圳三上语文-第1天练习卷')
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
