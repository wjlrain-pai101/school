import type {
  AppProgressState,
  DailyPlanEntry,
  DailySessionPlan,
  DailySessionRecord,
  GradeStatus,
  MistakeItem,
  Question,
  QuestionAttempt,
  SubjectTrack,
  UnitId,
} from '../types/review'

const tracks = ['words', 'sentences', 'reading'] as const
const units = [1, 2, 3, 4, 5, 6, 7, 8] as const
const maxSeconds = 15 * 60

function checkDay(day: number) {
  if (!Number.isSafeInteger(day) || day < 1) {
    throw new RangeError('学习日必须是从 1 开始的整数')
  }
}

export function getTrackForDay(dayNumber: number): SubjectTrack {
  checkDay(dayNumber)
  return tracks[(dayNumber - 1) % tracks.length]!
}

interface DailyPlanOptions {
  dayNumber: number
  allQuestions: readonly Question[]
  planTable?: readonly DailyPlanEntry[]
  mistakeQueue?: readonly MistakeItem[]
}

interface Selection {
  seconds: number
  questions: Question[]
  planned: number
  reserved: number
}

// 限时背包。相同题数与秒数优先保留当日计划，避免长题挡住后面的可行组合。
function selections(
  questions: Question[],
  scheduled = new Set<string>(),
  otherDays = new Set<string>(),
): Selection[] {
  const empty: Selection = { seconds: 0, questions: [], planned: 0, reserved: 0 }
  const byCount: Map<number, Selection>[] = [new Map([[0, empty]])]
  for (const question of [...questions].reverse()) {
    const cost = Math.ceil(question.estimatedMinutes * 60)
    if (!Number.isFinite(cost) || cost <= 0 || cost > maxSeconds) continue
    const isPlanned = scheduled.has(question.id)
    const isReserved = !isPlanned && otherDays.has(question.id)
    for (let count = byCount.length - 1; count >= 0; count--) {
      for (const chosen of byCount[count]!.values()) {
        const seconds = chosen.seconds + cost
        if (seconds > maxSeconds) continue
        const bucket = (byCount[count + 1] ??= new Map())
        const existing = bucket.get(seconds)
        const planned = chosen.planned + Number(isPlanned)
        const reserved = chosen.reserved + Number(isReserved)
        if (existing && (existing.planned > planned ||
          (existing.planned === planned && existing.reserved < reserved))) continue
        bucket.set(seconds, { seconds, questions: [question, ...chosen.questions], planned, reserved })
      }
    }
  }
  return byCount.flatMap(bucket => Array.from(bucket.values()))
}

function isBetter(score: number[], best: number[]): boolean {
  for (const [index, value] of score.entries()) {
    if (value !== best[index]) return value > (best[index] ?? -Infinity)
  }
  return false
}

export function buildDailySessionPlan({
  dayNumber, allQuestions, planTable = [], mistakeQueue = [],
}: DailyPlanOptions): DailySessionPlan {
  const track = getTrackForDay(dayNumber)
  const bank = new Map(allQuestions.map(q => [q.id, q]))
  const scheduled = new Set(planTable.find(day => day.dayNumber === dayNumber)?.questionIds)
  const otherDays = new Set(planTable.filter(day => day.dayNumber !== dayNumber).flatMap(day => day.questionIds))
  const queued = new Set(mistakeQueue.map(item => item.questionId))
  const fresh: Question[] = []
  for (const id of new Set([...scheduled, ...bank.keys()])) {
    const q = bank.get(id)
    if (q?.track === track && !queued.has(id)) fresh.push(q)
  }

  const dueIds = mistakeQueue
    .filter(item => item.nextReviewDay <= dayNumber)
    .sort((a, b) => a.nextReviewDay - b.nextReviewDay || b.wrongCount - a.wrongCount
      || a.updatedAt - b.updatedAt || a.questionId.localeCompare(b.questionId))
    .map(item => item.questionId)
  const due = Array.from(new Set(dueIds)).flatMap(id => bank.get(id) ?? [])
  const reviews = selections(due)
  const priority = new Map(due.map((q, index) => [q.id, due.length - index]))
  let bestScore: number[] = []
  let bestFresh: Question[] = []
  let bestReview: Question[] = []
  let seconds = 0
  const readingDay = track === 'reading' && [...scheduled].some(id => bank.get(id)?.type === 'reading-group')

  for (const next of selections(fresh, scheduled, otherDays)) {
    for (const review of reviews) {
      const total = next.seconds + review.seconds
      const count = next.questions.length + review.questions.length
      const reviewCount = review.questions.length
      if (total > maxSeconds || reviewCount * 10 > count * 3) continue
      if (scheduled.size > 0 && reviewCount > 2) continue

      // 阅读日保留整篇阅读，避免用多道短题替换长文来提高回炉比例。
      const score = [
        Number(total >= 600),
        Number(readingDay && (next.questions.some(q => q.type === 'reading-group')
          || review.questions.some(q => q.type === 'reading-group'))),
        reviewCount === 0 ? 0 : reviewCount * 5 >= count ? 2 : 1,
        ...review.questions.map(q => priority.get(q.id)!),
        0,
        next.planned,
        total >= 600 ? -next.reserved : 0,
        -Math.abs(720 - total),
      ]
      if (!isBetter(score, bestScore)) continue
      bestScore = score
      bestFresh = next.questions
      bestReview = review.questions
      seconds = total
    }
  }

  const items = bestFresh.map(question => ({ question, isReviewItem: false }))
  for (const [index, question] of bestReview.entries()) {
    const position = Math.floor((index + 1) * bestFresh.length / (bestReview.length + 1))
    items.splice(position + index, 0, { question, isReviewItem: true })
  }
  return { dayNumber, track, items, estimatedMinutes: seconds / 60 }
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
  type?: Question['type'],
): Question[] {
  return allQuestions.filter(q => q.unit === unit && (!type || q.type === type))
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
  const byTrack = {} as Record<SubjectTrack, MasteryBreakdown>
  for (const unit of units) byUnit[unit] = summarize(attempts.filter(a => a.unit === unit))
  for (const track of tracks) byTrack[track] = summarize(attempts.filter(a => a.track === track))
  return {
    completedDays: days.size,
    totalMinutes,
    byUnit,
    byTrack,
    pendingMistakes: progress.mistakeQueue.length,
    dueMistakes: progress.mistakeQueue.filter(m => m.nextReviewDay <= progress.currentDay).length,
  }
}
