import { AudioLines, BookOpen, Feather, Layers, NotebookPen } from 'lucide-react'
import type { DailySessionRecord, PracticeCategory } from '../types/review'
import { categoryNames } from '../utils/category'
import { sessionLabel } from '../utils/session'

export const categoryIcons = { pinyin: AudioLines, vocab: Feather, reading: BookOpen, sentence: NotebookPen }

export function CategoryBadge({ category, count }: { category: PracticeCategory; count?: number }) {
  const Icon = categoryIcons[category]
  return <span className={'badge category ' + category}><Icon/>{categoryNames[category]}
    {count !== undefined && <b>{count}</b>}
  </span>
}

export function Track({ session }: { session: DailySessionRecord }) {
  const mode = session.mode
  const Icon = mode && mode !== 'comprehensive' ? categoryIcons[mode] : Layers
  return <span className={'badge practice-mode ' + (mode ?? session.track)}><Icon/>{sessionLabel(session)}</span>
}
