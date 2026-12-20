import { ALL_QUESTIONS, DAILY_PLAN } from '../data'
import type {
  AppProgressState, DailyPlanEntry, DailyPracticeMode, DailySessionPlan, DailySessionRecord,
  GradeStatus, MistakeItem, PracticeCategory, Question, QuestionAttempt, SubjectTrack, UnitId,
} from '../types/review'
import { categories, getQuestionCategory, isCategory } from './category'

export { getQuestionCategory } from './category'

const tracks = ['words', 'sentences', 'reading'] as const
const units = [1, 2, 3, 4, 5, 6, 7, 8] as const
const categoryById = new Map(ALL_QUESTIONS.map(q => [q.id, getQuestionCategory(q)]))
const maxSeconds = 15 * 60
const minSeconds = 10 * 60

function checkDay(day: number) {
  if (!Number.isSafeInteger(day) || day < 1) {
    throw new RangeError('学习日必须是从 1 开始的整数')
  }
}

interface DailyPlanOptions {
  dayNumber: number
  allQuestions: readonly Question[]
  planTable?: readonly DailyPlanEntry[]
  mistakeQueue?: readonly MistakeItem[]
  seed?: number
}

export function minutesOf(questions: readonly Question[]) {
  return questions.reduce((sum, q) => sum + q.estimatedMinutes, 0)
}

interface Selection {
  questions: Question[]
  seconds: number
  planned: number
  reviews: number
  priority: number
  rank: number
  deferred: number
}

const empty: Selection = {
  questions: [], seconds: 0, planned: 0, reviews: 0, priority: 0, rank: 0, deferred: 0,
}

function better(score: number[], best: number[]) {
  for (const [index, value] of score.entries()) {
    if (value !== best[index]) return value > (best[index] ?? -Infinity)
  }
  return false
}

// 每次只保留同题数、时长、回炉数中最合适的一组。逐类扩展，进入下一类前
// 必须已在本类至少选过一题，避免短选择题挤掉某一类的全部练习。
function select(
  pools: Question[][], planned = new Set<string>(), due = new Map<string, number>(),
  queued = new Set<string>(), allowDeferred = false,
) {
  let previous = [empty]
  for (const pool of pools) {
    const byCount: Map<string, Selection>[] = []
    function add(base: Selection, q: Question, rank: number) {
      const seconds = base.seconds + Math.ceil(q.estimatedMinutes * 60)
      if (seconds > maxSeconds) return
      const reviews = base.reviews + Number(due.has(q.id))
      const count = base.questions.length + 1
      const bucket = (byCount[count] ??= new Map())
      const key = seconds + '/' + reviews
      const old = bucket.get(key)
      const scheduled = base.planned + Number(planned.has(q.id))
      const deferred = base.deferred + Number(queued.has(q.id) && !due.has(q.id))
      const priority = base.priority + (allowDeferred ? 0 : due.get(q.id) ?? 0)
      // 远处的题代价更高，避免为凑齐分钟数过早取走下一组的新题。
      const order = base.rank + rank * rank
      if (old && !better([-deferred, scheduled, priority, -order],
        [-old.deferred, old.planned, old.priority, -old.rank])) return
      bucket.set(key, { questions: [...base.questions, q], seconds, reviews,
        planned: scheduled, rank: order, priority, deferred })
    }
    for (const [rank, q] of pool.entries()) {
      if (!Number.isFinite(q.estimatedMinutes) || q.estimatedMinutes <= 0) continue
      if (queued.has(q.id) && !due.has(q.id) && !allowDeferred) continue
      for (let n = byCount.length - 1; n > 0; n--) {
        const bucket = byCount[n]
        if (bucket) for (const base of bucket.values()) add(base, q, rank)
      }
      for (const base of previous) add(base, q, rank)
    }
    previous = byCount.flatMap(bucket => [...bucket.values()])
  }

  let best: number[] = []
  let selected: Question[] = []
  for (const s of previous) {
    if (s.seconds < minSeconds) continue
    const count = s.questions.length
    const reviews = Math.min(s.reviews, Math.floor(count * .3))
    const excess = s.reviews - reviews
    if (excess && !allowDeferred) continue
    // 基础题数超过课表时优先换题，避免为多出一道到期题而塞入大量短题。
    const extra = Math.max(0, count - reviews - planned.size)
    const score = [
      Number(reviews > 0), -s.deferred - excess, -s.deferred,
      ...(planned.size ? [-extra, s.planned, -count + reviews, reviews, s.priority] : []),
      Number(s.seconds >= 660 && s.seconds <= 780), -s.rank, -Math.abs(s.seconds - 720), s.priority,
    ]
    if (better(score, best)) {
      best = score
      selected = s.questions
    }
  }
  return selected
}

// 按各题型内的相对位置交错排题，使练写、修改、默写等题型分散到不同组。
function rotate(questions: Question[], day: number, seed: number) {
  if (questions.length < 2) return questions
  const groups = new Map<Question['type'], Question[]>()
  for (const q of questions) {
    const group = groups.get(q.type) ?? []
    group.push(q)
    groups.set(q.type, group)
  }
  const ordered = [...groups.values()].flatMap(group =>
    group.map((q, i) => ({ q, position: (i + .5) / group.length })))
    .sort((a, b) => a.position - b.position).map(item => item.q)
  // 步长与题数互质，避免每隔两三次就回到同一组。
  const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a
  let stride = Math.max(1, Math.floor(ordered.length * .4))
  while (gcd(stride, ordered.length) > 1) stride++
  const offset = ((day - 1 - seed) * stride) % ordered.length
  return [...ordered.slice(offset), ...ordered.slice(0, offset)]
}

function assemble(
  { dayNumber, allQuestions, mistakeQueue = [], seed = 0 }: DailyPlanOptions,
  mode: DailyPracticeMode, ids: readonly string[],
): DailySessionPlan {
  checkDay(dayNumber)
  const bank = new Map(allQuestions.map(q => [q.id, q]))
  const planned = new Set(ids)
  const queue = mistakeQueue.filter(m => bank.has(m.questionId))
  const queued = new Set(queue.map(m => m.questionId))
  const sorted = queue.filter(m => m.nextReviewDay <= dayNumber)
    .sort((a, b) => a.nextReviewDay - b.nextReviewDay || b.wrongCount - a.wrongCount
      || a.updatedAt - b.updatedAt || a.questionId.localeCompare(b.questionId))
  const due = new Map(sorted.map((m, i) => [m.questionId, sorted.length - i]))
  const required = mode === 'comprehensive' ? categories : [mode]
  const pools = required.map(c => {
    const pool = [...bank.values()].filter(q => getQuestionCategory(q) === c)
    const fresh = pool.filter(q => !queued.has(q.id))
    const waiting = pool.filter(q => queued.has(q.id))
    return [...rotate(fresh, dayNumber, seed), ...rotate(waiting, dayNumber, seed)]
  })
  let questions = select(pools, planned, due, queued)
  // 仅在可用题量不足时动用队列中的题补齐基础练习，单独标记优先级最高的回炉题。
  if (!questions.length && queued.size) questions = select(pools, planned, due, queued, true)
  const selected = new Set(questions.map(q => q.id))
  const reviews = new Set([...due.keys()].filter(id => selected.has(id)).slice(0, Math.floor(questions.length * .3)))
  if (mode === 'comprehensive') {
    const order = (q: Question) => planned.has(q.id) ? ids.indexOf(q.id) : ids.length
    questions.sort((a, b) => order(a) - order(b))
  }
  return {
    dayNumber, mode, track: mode === 'comprehensive' ? 'mixed' : questions[0]?.track ?? 'mixed',
    estimatedMinutes: minutesOf(questions),
    items: questions.map(question => ({ question, isReviewItem: reviews.has(question.id) })),
  }
}

export function buildComprehensiveSessionPlan(options: DailyPlanOptions): DailySessionPlan {
  const { planTable = DAILY_PLAN, dayNumber } = options
  const entry = planTable.find(p => p.dayNumber === dayNumber)
    ?? planTable.find(p => p.dayNumber === (dayNumber - 1) % DAILY_PLAN.length + 1)
  return assemble(options, 'comprehensive', entry?.questionIds ?? [])
}

export const buildDailySessionPlan = buildComprehensiveSessionPlan

export function buildCategorySpecialtyPlan(options: DailyPlanOptions & { category: PracticeCategory }): DailySessionPlan {
  return assemble(options, options.category, [])
}

export function applyGradeToMistakes(
  queue: readonly MistakeItem[],
  question: Pick<Question, 'id' | 'unit' | 'track'>,
  status: GradeStatus,
  currentDay: number,
  updatedAt = Date.now(),
): MistakeItem[] {
  checkDay(currentDay)
  const previous = queue.find(item => item.questionId === question.id)
  if (status === 'ungraded' || (status === 'correct' && !previous)) return [...queue]
  const rest = queue.filter(item => item.questionId !== question.id)
  if (status === 'correct' && previous?.intervalDays === 7) return rest

  let intervalDays: MistakeItem['intervalDays']
  if (status === 'wrong') intervalDays = 1
  else if (status === 'partial') intervalDays = 2
  else intervalDays = previous?.intervalDays === 3 ? 7 : 3

  return [...rest, {
    questionId: question.id,
    unit: question.unit,
    track: question.track,
    wrongCount: (previous?.wrongCount ?? 0) + Number(status === 'wrong'),
    intervalDays,
    nextReviewDay: currentDay + intervalDays,
    lastStatus: status,
    updatedAt,
  }]
}

export function buildUnitPracticePlan(
  allQuestions: readonly Question[],
  unit: UnitId,
  filter?: PracticeCategory | Question['type'],
  size: 'full' | 'smart' = 'full',
): Question[] {
  const questions = allQuestions.filter(q => q.unit === unit &&
    (!filter || (isCategory(filter) ? getQuestionCategory(q) === filter : q.type === filter)))
  if (size === 'full' || minutesOf(questions) <= 15) return questions
  const pools = categories.map(c => questions.filter(q => getQuestionCategory(q) === c)).filter(pool => pool.length)
  const balanced = select(pools)
  return balanced.length ? balanced : select([questions])
}

export interface MasteryBreakdown {
  graded: number
  correct: number
  partial: number
  wrong: number
  percent: number
}

function summarize(attempts: QuestionAttempt[]): MasteryBreakdown {
  const graded = attempts.length
  const correct = attempts.filter(a => a.status === 'correct').length
  const partial = attempts.filter(a => a.status === 'partial').length
  const percent = graded ? Math.round(100 * (correct + partial / 2) / graded) : 0
  return { graded, correct, partial, wrong: graded - correct - partial, percent }
}

export function computeMasteryStats(
  sessions: readonly DailySessionRecord[],
  progress: Pick<AppProgressState, 'currentDay' | 'mistakeQueue'>,
) {
  const completed = sessions.filter(s => s.completedAt !== undefined)
    .sort((a, b) => a.completedAt! - b.completedAt!)
  const days = new Set<number>()
  const latest = new Map<string, QuestionAttempt>()
  let totalMinutes = 0
  for (const session of completed) {
    if (session.kind === 'daily') days.add(session.dayNumber)
    totalMinutes += session.durationMinutes
    for (const attempt of session.attempts) {
      if (attempt.status !== 'ungraded') latest.set(attempt.questionId, attempt)
    }
  }
  const attempts = Array.from(latest.values())
  const byUnit = {} as Record<UnitId, MasteryBreakdown>
  const byCategory = {} as Record<PracticeCategory, MasteryBreakdown>
  for (const category of categories) {
    byCategory[category] = summarize(attempts.filter(a => categoryById.get(a.questionId) === category))
  }
  const byTrack = {} as Record<SubjectTrack, MasteryBreakdown>
  for (const unit of units) byUnit[unit] = summarize(attempts.filter(a => a.unit === unit))
  for (const track of tracks) byTrack[track] = summarize(attempts.filter(a => a.track === track))
  return {
    completedDays: days.size,
    totalMinutes,
    byUnit,
    byTrack,
    byCategory,
    pendingMistakes: progress.mistakeQueue.length,
    dueMistakes: progress.mistakeQueue.filter(m => m.nextReviewDay <= progress.currentDay).length,
  }
}
