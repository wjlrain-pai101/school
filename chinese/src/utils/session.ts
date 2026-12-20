import { ALL_QUESTIONS, DAILY_PLAN, DAILY_THEMES } from '../data'
import type {
  AppProgressState, DailySessionRecord, GradeStatus, PlannedQuestion, Question, QuestionAttempt,
  ReadingSubQuestion, SubjectTrack,
} from '../types/review'
import { applyGradeToMistakes, buildDailySessionPlan } from './scheduler'

const bank = new Map(ALL_QUESTIONS.map(q => [q.id, q]))
export function questionFor(a: Pick<QuestionAttempt, 'questionId'>) {
  const q = bank.get(a.questionId)
  if (!q) throw new Error('这份记录中的题目已不在当前题库')
  return q
}

export const trackNames = { words: '字词', sentences: '句子', reading: '阅读', mixed: '综合' }
export const types = {
  'pinyin-write': '看拼音写词语', 'choice': '单项选择', 'word-fill': '词语填空',
  'poem-dictation': '古诗与名言默写', proofread: '修改病句', 'sentence-write': '练写句子',
  'reading-group': '阅读理解',
}
export const grades = { correct: '✓ 全对', partial: '△ 半对', wrong: '✗ 错了', ungraded: '待批改' }
export const circled = (i: number) => String.fromCharCode(9312 + i)
export const letter = (i: number) => String.fromCharCode(65 + i)
export const themeFor = (day: number) => DAILY_THEMES[(day - 1) % DAILY_THEMES.length]!
export function dailyTitle(day: number) {
  return themeFor(day).title.replace(/^第 \d+ 天/, '第 ' + day + ' 天')
}

export function dailyPlan(day: number, progress: AppProgressState) {
  const offset = day - themeFor(day).dayNumber
  const planTable = DAILY_PLAN.map(d => ({ ...d, dayNumber: d.dayNumber + offset }))
  const plan = buildDailySessionPlan({ dayNumber: day, allQuestions: ALL_QUESTIONS,
    planTable, mistakeQueue: progress.mistakeQueue })
  // 整个板块都在错题队列时也要能进入下一学习日。
  if (!plan.items.length) {
    const ids = planTable.find(d => d.dayNumber === day)!.questionIds
    plan.items = ids.map(questionId => ({ question: questionFor({ questionId }), isReviewItem: true }))
    plan.estimatedMinutes = plan.items.reduce((n, item) => n + item.question.estimatedMinutes, 0)
  }
  return plan
}

export function createSession(kind: DailySessionRecord['kind'], day: number, items: PlannedQuestion[],
  track: SubjectTrack | 'mixed' = 'mixed'): DailySessionRecord {
  const startedAt = Date.now()
  return {
    kind, dayNumber: day, id: kind + '-' + startedAt, startedAt, durationMinutes: 0, track,
    attempts: items.map(({ question, isReviewItem }) => ({
      questionId: question.id, unit: question.unit, track: question.track, isReviewItem,
      status: 'ungraded', inkBySlot: {}, textBySlot: {}, autoGraded: false,
    })),
  }
}

export function sessionTitle(s: DailySessionRecord) {
  if (s.kind === 'daily') return dailyTitle(s.dayNumber)
  if (s.attempts.every(a => a.isReviewItem)) return '错题重练'
  if (s.track !== 'mixed') return dailyTitle(s.dayNumber) + ' · 自选'
  return '第 ' + s.attempts[0]?.unit + ' 单元专项'
}

export function clock(minutes: number) {
  const seconds = Math.round(minutes * 60)
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
}

export function answered(a: QuestionAttempt) {
  return a.selectedIndex !== undefined || Object.keys(a.selectedBySubQuestion ?? {}).length > 0 ||
    Object.values(a.textBySlot).some(t => t.trim()) ||
    Object.values(a.inkBySlot).some(v => v.strokes.some(s => s.tool === 'pen'))
}

export function prompt(q: Question) {
  switch (q.type) {
    case 'pinyin-write': return q.contextSegments.map(s => s.type === 'text' ? s.text : '【' + s.pinyin.join(' ') + '】').join('')
    case 'poem-dictation': return '《' + q.sourceTitle + '》 ' + q.author + '　' + q.contextPrompt
    case 'proofread': return '用修改符号改正下面的句子。'
    case 'sentence-write': return '例句　' + q.exampleSentence + '\n' + q.prompt
    case 'reading-group': return '《' + q.title + '》　' + q.sourceNote
    default: return q.prompt
  }
}

type Choice = Extract<Question | ReadingSubQuestion, { type: 'choice' }>
export function choiceResult(q: Choice, selected?: number) {
  const describe = (i?: number) => i === undefined ? '未选择' : letter(i) + '. ' + q.options[i]
  return { correct: q.correctIndex === selected, picked: describe(selected), answer: describe(q.correctIndex) }
}

export function autoGrade(s: DailySessionRecord): DailySessionRecord {
  return { ...s, attempts: s.attempts.map(a => {
    const q = questionFor(a)
    if (q.type !== 'choice' || (a.status !== 'ungraded' && !a.autoGraded)) return a
    return { ...a, autoGraded: true, status: choiceResult(q, a.selectedIndex).correct ? 'correct' : 'wrong' }
  }) }
}

export interface Reference {
  title?: string
  answer: string
  detail: string[]
  choice?: ReturnType<typeof choiceResult>
}
export function references(q: Question, a: QuestionAttempt): Reference[] {
  switch (q.type) {
    case 'pinyin-write': return q.contextSegments.flatMap(s =>
      s.type === 'text' ? [] : [{ answer: s.answer, detail: [s.hint] }])
    case 'word-fill':
    case 'poem-dictation': return [{ answer: q.blanks.map(b => b.prefix + '【' + b.answer + '】' + b.suffix).join('　'), detail: [q.explanation] }]
    case 'proofread': return [{ answer: q.correctedSentence, detail: [q.symbolGuide, q.explanation] }]
    case 'reading-group': return q.subQuestions.map((sub, i) => {
      const title = circled(i) + ' ' + sub.prompt
      if (sub.type === 'choice') {
        const choice = choiceResult(sub, a.selectedBySubQuestion?.[sub.id])
        return { title, choice, answer: choice.answer, detail: [sub.explanation] }
      }
      return { title, answer: sub.referenceAnswers.join('\n'), detail: sub.rubricPoints }
    })
    case 'sentence-write': return [{ answer: q.referenceAnswers.join('\n'), detail: q.rubricPoints }]
    case 'choice': {
      const choice = choiceResult(q, a.selectedIndex)
      return [{ choice, answer: choice.answer, detail: [q.explanation] }]
    }
  }
}

export function summarize(s: DailySessionRecord) {
  const count = (status: GradeStatus) => s.attempts.filter(a => a.status === status).length
  const correct = count('correct'), partial = count('partial'), wrong = count('wrong')
  return { correct, partial, wrong, percent: Math.round((correct + partial / 2) * 100 / (s.attempts.length || 1)) }
}

export function finish(s: DailySessionRecord, progress: AppProgressState, now = Date.now()) {
  if (s.completedAt !== undefined || !s.attempts.length || s.attempts.some(a => a.status === 'ungraded')) {
    throw new Error('请先完成每道题的批改，已完成的练习不能重复提交。')
  }
  const day = progress.currentDay
  const mistakeQueue = s.attempts.reduce((queue, a) =>
    applyGradeToMistakes(queue, questionFor(a), a.status, day, now), progress.mistakeQueue)
  return {
    session: { ...s, completedAt: now },
    progress: { currentDay: day + Number(s.kind === 'daily' && day === s.dayNumber), updatedAt: now, mistakeQueue },
  }
}
