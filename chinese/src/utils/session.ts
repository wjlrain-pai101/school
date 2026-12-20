import { ALL_QUESTIONS, DAILY_PLAN, DAILY_THEMES } from '../data'
import type {
  AppProgressState, DailySessionRecord, GradeStatus, PlannedQuestion, Question, QuestionAttempt,
  DailyPracticeMode, DailySessionPlan, ReadingGroupQuestion, ReadingSkill, ReadingSubQuestion, SubjectTrack,
} from '../types/review'
import { applyGradeToMistakes, buildCategorySpecialtyPlan, buildComprehensiveSessionPlan, minutesOf } from './scheduler'
import { modeName } from './category'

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
export const skillNames: Record<ReadingSkill, string> = {
  'word-meaning': '词语理解', rhetoric: '修辞手法', 'key-sentence': '关键句/中心句',
  'writing-order': '写作顺序', structure: '写作结构', expression: '想象表达',
}
export const circled = (i: number) => String.fromCharCode(9312 + i)
export const letter = (i: number) => String.fromCharCode(65 + i)
export const themeFor = (day: number) => DAILY_THEMES[(day - 1) % DAILY_THEMES.length]!
export function dailyTitle(day: number) {
  return themeFor(day).title.replace(/^第 \d+ 天/, '第 ' + day + ' 天')
}

export function dailyPlan(dayNumber: number, progress: AppProgressState,
  mode: DailyPracticeMode = 'comprehensive', seed = 0, planDay = dayNumber) {
  const options = { dayNumber, allQuestions: ALL_QUESTIONS, mistakeQueue: progress.mistakeQueue, seed }
  if (mode !== 'comprehensive') return buildCategorySpecialtyPlan({ ...options, category: mode })
  const preset = DAILY_PLAN[(planDay - 1) % DAILY_PLAN.length]!
  return buildComprehensiveSessionPlan({ ...options, planTable: [{ ...preset, dayNumber }] })
}

export function startDaily(plan: DailySessionPlan, planDay = plan.dayNumber): DailySessionRecord {
  const session = createSession('daily', plan.dayNumber, plan.items, plan.track, plan.mode)
  if (planDay !== plan.dayNumber) session.planDay = planDay
  return session
}

export function draftPlan(s: DailySessionRecord): DailySessionPlan {
  if (!s.mode) throw new Error('旧版练习请从历史记录继续作答')
  const items = s.attempts.map(a => ({ question: questionFor(a), isReviewItem: a.isReviewItem }))
  return { dayNumber: s.dayNumber, mode: s.mode, track: s.track, items,
    estimatedMinutes: minutesOf(items.map(i => i.question)) }
}

export function createSession(kind: DailySessionRecord['kind'], day: number, items: PlannedQuestion[],
  track: SubjectTrack | 'mixed' = 'mixed', mode?: DailyPracticeMode): DailySessionRecord {
  const startedAt = Date.now()
  return {
    kind, dayNumber: day, id: kind + '-' + startedAt, startedAt, durationMinutes: 0, track,
    ...(mode && { mode }),
    attempts: items.map(({ question, isReviewItem }) => ({
      questionId: question.id, unit: question.unit, track: question.track, isReviewItem,
      status: 'ungraded', inkBySlot: {}, textBySlot: {}, autoGraded: false,
    })),
  }
}

export function sessionLabel(s: DailySessionRecord) {
  if (s.mode) return modeName(s.mode)
  if (s.kind === 'unit' && s.attempts.every(a => a.isReviewItem)) return '错题重练'
  if (s.kind === 'unit' && s.track === 'mixed') return '单元专项'
  return trackNames[s.track] + '练习'
}

export function sessionTopic(s: DailySessionRecord) {
  if (s.kind === 'unit') {
    if (s.attempts.every(a => a.isReviewItem)) return '错题本'
    if (s.track !== 'mixed' && !s.mode) return '第 ' + s.dayNumber + ' 天 · 自选'
    return '第 ' + s.attempts[0]?.unit + ' 单元'
  }
  if (s.planDay) return '第 ' + s.dayNumber + ' 天 · 自选' + dailyTitle(s.planDay)
  return s.mode === 'comprehensive' ? dailyTitle(s.dayNumber) : '第 ' + s.dayNumber + ' 天'
}

export function sessionTitle(s: DailySessionRecord) {
  return sessionTopic(s) + ' · ' + sessionLabel(s)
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
type ChoiceReading = Omit<ReadingGroupQuestion, 'subQuestions'> & {
  subQuestions: Extract<ReadingSubQuestion, { type: 'choice' }>[]
}

export function isChoiceReading(q: Question): q is ChoiceReading {
  return q.type === 'reading-group' && q.subQuestions.length > 0 && q.subQuestions.every(sub => sub.type === 'choice')
}

// 旧备份只存作答和题号。旧卷的选项序号不能按新题面解释。
export function isLegacyReading(s: DailySessionRecord, q: Question) {
  return q.track === 'reading' && s.completedAt !== undefined && s.readingVersion === undefined
}

export function legacyReadingTitle(q: Question) {
  return (q.type === 'reading-group' ? '《' + q.title + '》' : '') + '旧版作答 · 保留原评级'
}

export function choiceResult(q: Choice, selected?: number) {
  const describe = (i?: number) => i === undefined || q.options[i] === undefined ? '未选择' : letter(i) + '. ' + q.options[i]
  return { correct: q.correctIndex === selected, picked: describe(selected), answer: describe(q.correctIndex) }
}

export function autoGrade(s: DailySessionRecord): DailySessionRecord {
  if (s.completedAt !== undefined) return s
  return { ...s, attempts: s.attempts.map(a => {
    if (a.status !== 'ungraded' && !a.autoGraded) return a
    const q = questionFor(a)
    if (isChoiceReading(q)) {
      const correct = q.subQuestions.filter(sub => a.selectedBySubQuestion?.[sub.id] === sub.correctIndex).length
      return { ...a, autoGraded: true, status: correct === q.subQuestions.length ? 'correct' : correct ? 'partial' : 'wrong' }
    }
    if (q.type !== 'choice') return a
    return { ...a, autoGraded: true, status: choiceResult(q, a.selectedIndex).correct ? 'correct' : 'wrong' }
  }) }
}

export interface Reference {
  title?: string
  skill?: ReadingSkill | undefined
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
      const heading = { title: circled(i) + ' ' + sub.prompt, skill: sub.skill }
      if (sub.type === 'choice') {
        const choice = choiceResult(sub, a.selectedBySubQuestion?.[sub.id])
        return { ...heading, choice, answer: choice.answer, detail: [sub.explanation] }
      }
      const detail = sub.type === 'handwrite-short' && sub.explanation
        ? [sub.explanation, ...sub.rubricPoints] : sub.rubricPoints
      return { ...heading, answer: sub.referenceAnswers.join('\n'), detail }
    })
    case 'sentence-write': return [{ answer: q.referenceAnswers.join('\n'), detail: q.rubricPoints }]
    case 'choice': {
      const choice = choiceResult(q, a.selectedIndex)
      return [{ skill: q.skill, choice, answer: choice.answer, detail: [q.explanation] }]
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
    session: { ...s, completedAt: now, readingVersion: 2 as const },
    progress: { currentDay: day + Number(s.kind === 'daily' && day === s.dayNumber), updatedAt: now, mistakeQueue },
  }
}
