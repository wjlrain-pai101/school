import type { Question } from '../types/review'
import { READING_QUESTIONS } from './readingQuestions'
import { SENTENCE_QUESTIONS } from './sentenceQuestions'
import { WORD_QUESTIONS } from './wordQuestions'

export { DAILY_PLAN, DAILY_THEMES, type DailyThemeMeta } from './dailyPlan'
export { UNITS, type UnitMeta } from './units'
export { WORD_QUESTIONS, SENTENCE_QUESTIONS, READING_QUESTIONS }

export const ALL_QUESTIONS: Question[] = [
  ...WORD_QUESTIONS, ...SENTENCE_QUESTIONS, ...READING_QUESTIONS,
]
