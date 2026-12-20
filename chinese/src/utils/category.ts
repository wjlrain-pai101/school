import type { DailyPracticeMode, PracticeCategory, Question, SubjectTrack } from '../types/review'

export const categories = ['pinyin', 'vocab', 'reading', 'sentence'] as const
export const categoryNames: Record<PracticeCategory, string> = {
  pinyin: '拼音', vocab: '字词', reading: '阅读', sentence: '写句子',
}

export function isCategory(value: unknown): value is PracticeCategory {
  return categories.some(c => c === value)
}

export function modeName(mode: DailyPracticeMode) {
  return mode === 'comprehensive' ? '综合练习' : categoryNames[mode] + '专项'
}

const trackCategories: Record<SubjectTrack, PracticeCategory> = {
  words: 'vocab', reading: 'reading', sentences: 'sentence',
}

export function getQuestionCategory(q: Question): PracticeCategory {
  switch (q.type) {
    case 'pinyin-write': return 'pinyin'
    case 'word-fill': return 'vocab'
    case 'reading-group': return 'reading'
    case 'choice': return q.subType === 'polyphone' ? 'pinyin' : trackCategories[q.track]
    case 'sentence-write':
    case 'proofread':
    case 'poem-dictation': return 'sentence'
  }
}
