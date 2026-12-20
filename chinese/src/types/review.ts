export type SubjectTrack = 'words' | 'sentences' | 'reading'
export type PracticeCategory = 'pinyin' | 'vocab' | 'reading' | 'sentence'
export type DailyPracticeMode = 'comprehensive' | PracticeCategory
export type UnitId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
export type IllustrationId =
  | 'lianhua-mountain'
  | 'autumn-maple'
  | 'golden-road'
  | 'xisha-sea'
  | 'coastal-town'
  | 'flower-school'
  | 'simaguang'
  | 'nature-music'
  | 'fairy-tale'
  | 'hongkong-night'
  | 'proofread-guide'

interface QuestionBase {
  /** 跨版本保持稳定，供计划表、错题和历史记录引用。 */
  id: string
  unit: UnitId
  track: SubjectTrack
  estimatedMinutes: number
  illustrationId?: IllustrationId
}

export type ContextSegment =
  | { type: 'text'; text: string }
  | { type: 'slot'; id: string; pinyin: string[]; answer: string; hint: string }

export interface PinyinWriteQuestion extends QuestionBase {
  type: 'pinyin-write'
  contextSegments: ContextSegment[]
}

interface ChoiceFields {
  prompt: string
  options: string[]
  /** 从 0 开始。 */
  correctIndex: number
  explanation: string
}

export interface ChoiceQuestion extends QuestionBase, ChoiceFields {
  type: 'choice'
  skill?: ReadingSkill
  subType:
    | 'single'
    | 'polyphone'
    | 'character-form'
    | 'synonym'
    | 'punctuation'
    | 'classical-meaning'
    | 'book-match'
}

export interface WritingBlank {
  id: string
  prefix: string
  suffix: string
  answer: string
  charCount: number
}

export interface WordFillQuestion extends QuestionBase {
  type: 'word-fill'
  subType: 'idiom' | 'similar-characters' | 'radical' | 'collocation'
  prompt: string
  blanks: WritingBlank[]
  explanation: string
}

export interface PoemDictationQuestion extends QuestionBase {
  type: 'poem-dictation'
  contextPrompt: string
  sourceTitle: string
  author: string
  blanks: WritingBlank[]
  explanation: string
}

export type Correction = '增补' | '删除' | '改正'

export interface ProofreadQuestion extends QuestionBase {
  type: 'proofread'
  originalSentence: string
  errorType: Correction | [Correction, Correction, Correction?]
  correctedSentence: string
  symbolGuide: string
  explanation: string
}

interface WrittenResponse {
  prompt: string
  referenceAnswers: string[]
  rubricPoints: string[]
}

export interface SentenceWriteQuestion extends QuestionBase, WrittenResponse {
  type: 'sentence-write'
  exampleSentence: string
}

export type ReadingSkill =
  | 'word-meaning'
  | 'rhetoric'
  | 'key-sentence'
  | 'writing-order'
  | 'structure'
  | 'expression'

export type ReadingSubQuestion = { id: string; skill?: ReadingSkill } & (
  | ({ type: 'choice' } & ChoiceFields)
  | ({ type: 'handwrite-short'; explanation?: string } & WrittenResponse)
  | ({ type: 'highlight-sentence'; paragraphIndex?: number } & WrittenResponse)
)

export interface ReadingGroupQuestion extends QuestionBase {
  type: 'reading-group'
  sourceType: 'in-class' | 'extra-curricular' | 'happy-reading'
  title: string
  sourceNote: string
  paragraphs: string[]
  subQuestions: ReadingSubQuestion[]
}

export type Question =
  | PinyinWriteQuestion
  | ChoiceQuestion
  | WordFillQuestion
  | PoemDictationQuestion
  | ProofreadQuestion
  | SentenceWriteQuestion
  | ReadingGroupQuestion

export interface InkPoint {
  x: number
  y: number
  p?: number
}

export interface InkStroke {
  points: InkPoint[]
  color: string
  width: number
  tool: 'pen' | 'eraser'
}

export interface InkCanvasData {
  width: number
  height: number
  strokes: InkStroke[]
}

export type GradeStatus = 'ungraded' | 'correct' | 'partial' | 'wrong'

export interface QuestionAttempt {
  questionId: string
  unit: UnitId
  track: SubjectTrack
  isReviewItem: boolean
  /** 键为词槽、填空或阅读小题的 id，整题作答用题目 id。 */
  inkBySlot: Record<string, InkCanvasData>
  textBySlot: Record<string, string>
  selectedIndex?: number
  selectedBySubQuestion?: Record<string, number>
  parentInk?: InkCanvasData
  status: GradeStatus
  gradingNote?: string
  autoGraded: boolean
}

/** 时间戳均为 Unix 毫秒。dayNumber 是从 1 开始的学习日序号。 */
export interface DailySessionRecord {
  id: string
  kind: 'daily' | 'unit'
  mode?: DailyPracticeMode
  /** 自选课表时记录题目来源，打卡仍按 dayNumber 计。 */
  planDay?: number
  dayNumber: number
  track: SubjectTrack | 'mixed'
  startedAt: number
  completedAt?: number
  /** 已完成的旧卷无此标记，保留当时的作答和评级。 */
  readingVersion?: 2
  durationMinutes: number
  attempts: QuestionAttempt[]
}

export interface MistakeItem {
  questionId: string
  unit: UnitId
  track: SubjectTrack
  wrongCount: number
  intervalDays: 1 | 2 | 3 | 7
  nextReviewDay: number
  lastStatus: Exclude<GradeStatus, 'ungraded'>
  updatedAt: number
}

export interface AppProgressState {
  currentDay: number
  mistakeQueue: MistakeItem[]
  updatedAt: number
}

export interface DailyPlanEntry {
  dayNumber: number
  questionIds: readonly string[]
}

export interface PlannedQuestion {
  question: Question
  isReviewItem: boolean
}

export interface DailySessionPlan {
  dayNumber: number
  mode: DailyPracticeMode
  track: SubjectTrack | 'mixed'
  items: PlannedQuestion[]
  estimatedMinutes: number
}
