import type { ChoiceQuestion, SubjectTrack, UnitId, WritingBlank } from '../types/review'

export function choice(
  track: SubjectTrack, unit: UnitId, id: string, subType: ChoiceQuestion['subType'],
  prompt: string, options: string[], correctIndex: number, explanation: string,
): ChoiceQuestion {
  return { track, unit, id, type: 'choice', subType, estimatedMinutes: 1,
    prompt, options, correctIndex, explanation }
}

export type Gap = [prefix: string, answer: string, suffix: string]

export function blanks(id: string, gaps: Gap[]): WritingBlank[] {
  return gaps.map(([prefix, answer, suffix], i) => ({
    id: `${id}-${i + 1}`, prefix, suffix, answer, charCount: answer.length,
  }))
}
