import { BookOpen, Feather, NotebookPen, Layers } from 'lucide-react'
import type { DailySessionRecord } from '../types/review'
import { trackNames } from '../utils/session'

export const trackIcons = { words: Feather, sentences: NotebookPen, reading: BookOpen, mixed: Layers }
export function Track({ track }: Pick<DailySessionRecord, 'track'>) {
  const Icon = trackIcons[track]
  return <span className={'badge ' + track}><Icon/>{trackNames[track]}</span>
}
