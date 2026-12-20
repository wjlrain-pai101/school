import type { DailyPlanEntry, IllustrationId } from '../types/review'

export interface DailyThemeMeta {
  dayNumber: number
  title: string
  shortTitle: string
  focus: string
  illustrationId: IllustrationId
}

function day(dayNumber: number, shortTitle: string, name: string, illustrationId: IllustrationId, focus: string, ...questionIds: string[]) {
  const theme: DailyThemeMeta = {
    dayNumber, shortTitle, title: `第 ${dayNumber} 天 · ${name}`, illustrationId, focus,
  }
  return { theme, questionIds }
}

// 前十五天依次走过八个单元，穿插前面学过的题。最后六天跨单元复习。
const days = [
  day(1, '校园', '莲花山下的校园', 'lianhua-mountain',
    '补写雨后的校园日记，再读《花的学校》，让笔下的花儿也跳起舞来。',
    'w-diary-1', 'w-body', 's-person', 'r-flowers'),
  day(2, '朗读', '榕树下的朗读声', 'flower-school',
    '读准树干的“干”，帮广播站选字，再听听牧童和同学们的声音。',
    'w-trunk', 'w-school', 'w-feel', 's-flag', 's-herd', 'r-campus', 'r-ask'),
  day(3, '落叶', '梧桐叶铺的小路', 'golden-road',
    '给落叶明信片配上《山行》，从上下文读懂“熨帖”。',
    'w-diary-2', 'w-stamp', 's-maple', 'r-road'),
  day(4, '秋色', '梧桐山的秋色', 'autumn-maple',
    '给四季展板补成语，学着用比喻写出深圳的秋天。',
    'w-postcard', 'w-seasons', 's-like', 'r-autumn'),
  day(5, '月光', '月光里的秋声', 'autumn-maple',
    '从梧叶的声音读到洞庭湖的月色，给秋游日记挑挑错。',
    'w-fallen', 'w-form', 's-night', 's-lake', 's-again', 's-figure', 'r-sound', 'r-method'),
  day(6, '老屋', '龙华故事接龙', 'fairy-tale',
    '给老屋续故事，试着从前面的情节猜一猜接下来会发生什么。',
    'w-diary-3', 'w-garden', 's-book', 's-front', 'r-dog', 'r-roof', 'w-back'),
  day(7, '蜗牛', '小花园里的月亮', 'fairy-tale',
    '陪小蜗牛去找月亮，读到第二段先停一停，说说你的猜想。',
    'w-house', 'w-sprout', 's-team', 's-middle', 'r-snail'),
  day(8, '奇遇', '图书馆奇遇记', 'fairy-tale',
    '听一颗豆子讲旅行，给童话人物配标点，帮故事找到自己的书。',
    'w-diary-4', 'w-four', 's-end', 's-scent', 'w-mouth', 'r-duck', 'r-ball'),
  day(9, '童话', '童话王国的礼物', 'fairy-tale',
    '读三张导读卡，挑一件神奇的宝物，帮稻草人想想办法。',
    'w-holiday', 'w-reply', 'w-seven', 's-fantasy', 'r-books'),
  day(10, '观鸟', '深圳湾观鸟日记', 'coastal-town',
    '补写翠鸟的观察记录，想想怎样记下草地和果子的变化。',
    'w-diary-5', 'w-look', 's-watch', 'r-grass', 'r-fruit', 's-wear'),
  day(11, '彩虹', '西湾雨后的彩桥', 'coastal-town',
    '跟小画家一起看彩虹，再用三个连贯的动作写一写水鸟觅食。',
    'w-meadow', 'w-field', 's-action', 'r-rainbow'),
  day(12, '西沙', '从盐田港到西沙', 'xisha-sea',
    '听码头的汽笛，潜入海底，找出珊瑚的两种样子。',
    'w-diary-6', 'w-flock', 's-degree', 'r-sea'),
  day(13, '星光', '海湾里的星光', 'hongkong-night',
    '坐上夜晚的渡轮，找一找能概括整段意思的那句话。',
    'w-sea', 'w-woods', 's-gorge', 'r-harbour', 'r-town'),
  day(14, '仙湖', '仙湖里的音乐会', 'nature-music',
    '听树林合奏，给小动物分组，用山水诗为眼前的美景配音。',
    'w-diary-7', 'w-radical', 'w-fish', 's-forest', 's-river', 'r-nature'),
  day(15, '人物', '校园人物故事会', 'simaguang',
    '讲童第周的故事，读懂司马光的举动，从细节里认识人物。',
    'w-diary-8', 'w-eye', 's-jar', 's-word', 'r-study', 'r-bowl', 'w-eyes'),
  day(16, '风声', '期末冲刺 · 风的歌', 'nature-music',
    '重听林中风声，用叠词描绘样子，再让顶真句把歌声传下去。',
    'w-bloom', 'w-abb', 's-chain', 'r-music'),
  day(17, '暖心', '期末冲刺 · 暖心话', 'simaguang',
    '读准“兴奋”和“重担”，想想怎样用一句好话鼓励伙伴。',
    'w-volunteer', 'w-time', 's-ward', 's-pause', 's-doctor', 's-kind', 's-talk', 'r-study', 'r-ask'),
  day(18, '湖光', '期末冲刺 · 湖光', 'flower-school',
    '从洪湖公园的倒影想到西湖和荷塘，找一找秋雨送来的颜色。',
    'w-pond', 'w-ant', 's-west', 's-lotus', 'r-autumn'),
  day(19, '观察', '期末冲刺 · 看与听', 'coastal-town',
    '找出彩虹的颜色秘密，再到红树林观察站练习礼貌请教。',
    'w-play', 'w-secure', 's-chorus', 's-ask', 'r-rainbow'),
  day(20, '夜航', '期末冲刺 · 夜航', 'hongkong-night',
    '给水中的灯影配诗，围绕一个意思写出维港的夜色。',
    'w-reply', 'w-stamp', 's-boat', 's-centre', 'r-town', 'r-ball', 'w-eyes'),
  day(21, '红棉', '期末冲刺 · 红棉', 'lianhua-mountain',
    '带着“爷爷为什么两次举手”默读故事，找出藏在动作里的关爱。',
    'w-back', 'w-garden', 's-will', 'r-kapok'),
]

export const DAILY_PLAN: DailyPlanEntry[] = days.map(({ theme, questionIds }) => ({
  dayNumber: theme.dayNumber, questionIds,
}))
export const DAILY_THEMES: DailyThemeMeta[] = days.map(({ theme }) => theme)
