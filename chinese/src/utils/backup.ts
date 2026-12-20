import type {
  AppProgressState, DailySessionRecord, InkCanvasData, MistakeItem, QuestionAttempt,
} from '../types/review'
import { isCategory } from './category'

export interface Backup {
  version: 1
  progress: AppProgressState
  sessions: DailySessionRecord[]
}

type Fields = Record<string, unknown>

function object(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function index(value: unknown): value is number {
  return nonnegative(value) && Number.isSafeInteger(value)
}

function positiveInt(value: unknown): value is number {
  return index(value) && value > 0
}

function track(value: unknown) {
  return value === 'words' || value === 'sentences' || value === 'reading'
}

function graded(value: unknown) {
  return value === 'correct' || value === 'partial' || value === 'wrong'
}

function questionRef(value: Fields) {
  return typeof value.questionId === 'string' && value.questionId.length > 0
    && positiveInt(value.unit) && value.unit <= 8 && track(value.track)
}

function ink(value: unknown): value is InkCanvasData {
  return object(value) && nonnegative(value.width) && nonnegative(value.height)
    && Array.isArray(value.strokes) && value.strokes.every((stroke: unknown) =>
      object(stroke) && typeof stroke.color === 'string' && nonnegative(stroke.width)
      && (stroke.tool === 'pen' || stroke.tool === 'eraser')
      && Array.isArray(stroke.points) && stroke.points.every((point: unknown) =>
        object(point) && Number.isFinite(point.x) && Number.isFinite(point.y)
        && (point.p === undefined || Number.isFinite(point.p))))
}

function attempt(value: unknown): value is QuestionAttempt {
  return object(value) && questionRef(value)
    && typeof value.isReviewItem === 'boolean' && typeof value.autoGraded === 'boolean'
    && (graded(value.status) || value.status === 'ungraded')
    && object(value.inkBySlot) && Object.values(value.inkBySlot).every(ink)
    && object(value.textBySlot) && Object.values(value.textBySlot).every(v => typeof v === 'string')
    && (value.parentInk === undefined || ink(value.parentInk))
    && (value.gradingNote === undefined || typeof value.gradingNote === 'string')
    && (value.selectedIndex === undefined || index(value.selectedIndex))
    && (value.selectedBySubQuestion === undefined
      || (object(value.selectedBySubQuestion) && Object.values(value.selectedBySubQuestion).every(index)))
}

function session(value: unknown): value is DailySessionRecord {
  return object(value) && typeof value.id === 'string' && value.id.length > 0
    && positiveInt(value.dayNumber) && (value.kind === 'daily' || value.kind === 'unit')
    && (track(value.track) || value.track === 'mixed')
    && (value.mode === undefined || value.mode === 'comprehensive' || isCategory(value.mode))
    && (value.planDay === undefined || positiveInt(value.planDay))
    && nonnegative(value.startedAt) && nonnegative(value.durationMinutes)
    && (value.completedAt === undefined || nonnegative(value.completedAt))
    && (value.readingVersion === undefined || value.readingVersion === 2)
    && Array.isArray(value.attempts) && value.attempts.every(attempt)
}

function mistake(value: unknown): value is MistakeItem {
  return object(value) && questionRef(value) && index(value.wrongCount)
    && positiveInt(value.intervalDays) && [1, 2, 3, 7].includes(value.intervalDays)
    && positiveInt(value.nextReviewDay) && graded(value.lastStatus) && nonnegative(value.updatedAt)
}

function progress(value: unknown): value is AppProgressState {
  return object(value) && positiveInt(value.currentDay) && nonnegative(value.updatedAt)
    && Array.isArray(value.mistakeQueue) && value.mistakeQueue.every(mistake)
    && new Set(value.mistakeQueue.map(item => item.questionId)).size === value.mistakeQueue.length
}

export function parseBackup(json: string): Backup {
  const data: unknown = JSON.parse(json)
  if (!object(data) || data.version !== 1 || !progress(data.progress)
    || !Array.isArray(data.sessions) || !data.sessions.every(session)
    || new Set(data.sessions.map(s => s.id)).size !== data.sessions.length) {
    throw new Error('备份版本不支持、记录重复或数据格式错误')
  }
  return { version: 1, progress: data.progress, sessions: data.sessions }
}
