import type { DailyPlanEntry, IllustrationId, SubjectTrack } from '../types/review'
import { getTrackForDay } from '../utils/scheduler'

export interface DailyThemeMeta {
  dayNumber: number
  track: SubjectTrack
  title: string
  focus: string
  illustrationId: IllustrationId
}

// 同一天的标题、配图和题目一起维护。阅读日另配两道短题，方便穿插回炉题。
function day(dayNumber: number, name: string, illustrationId: IllustrationId, focus: string, ...questionIds: string[]) {
  const theme: DailyThemeMeta = {
    dayNumber, track: getTrackForDay(dayNumber), title: `第 ${dayNumber} 天 · ${name}`, illustrationId, focus,
  }
  return { theme, questionIds }
}

const days = [
  day(1, '校园字词热身', 'lianhua-mountain',
    '补写莲花山脚下的校园日记，再找出成语里藏着的身体部位。',
    'w-diary-1', 'w-back', 'w-body', 'w-feel'),
  day(2, '秋诗与病句小诊所', 'autumn-maple',
    '替牧童和枫林补上诗句，改两处语病，再写雨后的校园。',
    's-herd', 's-maple', 's-flag', 's-again', 's-person'),
  day(3, '花孩子的校园', 'flower-school',
    '读《花的学校》，找出写花儿动作的词，想象它们在草地上怎样玩耍。',
    'r-flowers', 'r-campus', 'r-ask'),
  day(4, '秋游明信片', 'golden-road',
    '读秋游小记，辨清“票”和“飘”，把描写四季的成语送回各自的季节。',
    'w-diary-2', 'w-form', 'w-seasons', 'w-stamp'),
  day(5, '湖光秋月入诗来', 'autumn-maple',
    '给洞庭湖和秋夜的画面配诗，再用一句比喻描绘莲花山。',
    's-lake', 's-night', 's-boat', 's-figure', 's-like', 's-wear'),
  day(6, '在落叶间读懂词语', 'golden-road',
    '读《铺满金色巴掌的水泥道》，从相邻的词里找线索，读懂“熨帖”。',
    'r-road', 'r-method', 'r-sound'),
  day(7, '老屋和童话里的多音字', 'fairy-tale',
    '给老屋续故事，辨清“几乎”和“几张”的读音，再把数字送回成语里。',
    'w-diary-3', 'w-house', 'w-garden', 'w-holiday', 'w-four'),
  day(8, '给童话人物加标点', 'proofread-guide',
    '给三种位置的提示语加标点。想一件能帮人的神奇物品，写两句童话。',
    's-team', 's-front', 's-middle', 's-end', 's-book', 's-scent', 's-fantasy'),
  day(9, '跟着蜗牛猜一猜', 'fairy-tale',
    '读《爱问问题的蜗牛》，先停在第二段猜一猜，再往下找证据。',
    'r-snail', 'r-roof', 'r-dog'),
  day(10, '从故事接龙到深圳湾观鸟', 'coastal-town',
    '跟着主人公去月亮上旅行，按意思给口字旁的字分组，再补写观鸟记录。',
    'w-diary-4', 'w-reply', 'w-mouth', 'w-seven', 'w-diary-5'),
  day(11, '写好动作和样子', 'nature-music',
    '写出水鸟觅食的三个动作，再用“得”写清风筝节上的一个场面。',
    's-watch', 's-action', 's-gorge', 's-degree'),
  day(12, '童话王国寻宝', 'fairy-tale',
    '读《在那奇妙的王国里》导读卡，选一件宝物，帮稻草人想办法。',
    'r-books', 'r-duck', 'r-ball'),
  day(13, '海滨到森林的词语卡', 'coastal-town',
    '记录盐田港的清晨，给“海参”选读音，用四字词语介绍小兴安岭。',
    'w-diary-6', 'w-sea', 'w-bloom', 'w-look', 'w-woods'),
  day(14, '山水诗和顶真句', 'nature-music',
    '背一背四首山水诗，再让前一句的末尾接上下句的开头，写三句顶真句。',
    's-forest', 's-river', 's-west', 's-lotus', 's-chain'),
  day(15, '西沙海底观察笔记', 'xisha-sea',
    '读《富饶的西沙群岛》，找出珊瑚的两种样子，想想怎样演出海参的动作。',
    'r-sea', 'r-grass', 'r-fruit'),
  day(16, '期末冲刺 · 自然观察词库', 'nature-music',
    '听仙湖植物园的合奏，按偏旁整理动物名，练写描绘样子的叠词。',
    'w-diary-7', 'w-play', 'w-fish', 'w-radical', 'w-abb'),
  day(17, '期末冲刺 · 古文与礼貌请教', 'simaguang',
    '读懂《司马光》的字义和停顿，找出两处语病，再向讲解员礼貌请教。',
    's-jar', 's-word', 's-pause', 's-kind', 's-chorus', 's-ask'),
  day(18, '期末冲刺 · 读出景物特点', 'nature-music',
    '读《大自然的声音》，想象竹林怎样唱歌，用两个词写出风声的变化。',
    'r-music', 'r-town', 'r-nature'),
  day(19, '期末冲刺 · 人物神态和用词', 'lianhua-mountain',
    '补写童第周的故事，分清“陆续”“连续”和“继续”，再用目字旁的字写神态。',
    'w-diary-8', 'w-time', 'w-eyes', 'w-eye', 'w-feel'),
  day(20, '期末冲刺 · 名言与中心句', 'hongkong-night',
    '从名言中读懂坚持与善意，再围绕一个意思，写一段维港夜景。',
    's-talk', 's-will', 's-ward', 's-doctor', 's-centre'),
  day(21, '期末冲刺 · 从言行读懂人物', 'lianhua-mountain',
    '默读《莲花山上的红棉与小鸟》，比较爷爷两次举手的用意，找出表现人物品质的细节。',
    'r-kapok', 'r-bowl', 'r-study'),
]

export const DAILY_PLAN: DailyPlanEntry[] = days.map(({ theme, questionIds }) => ({
  dayNumber: theme.dayNumber, questionIds,
}))
export const DAILY_THEMES: DailyThemeMeta[] = days.map(({ theme }) => theme)
