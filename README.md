# 深圳小学三年级 · 每日复习中心

面向手机、iPad 和电脑浏览器的每日复习站点。首页与学科页使用系统字体和本地资源，无外部 CDN 依赖。

| 目录 | 内容 | GitHub Pages 路径 |
| --- | --- | --- |
| `/` | 静态学科入口 | [复习中心](https://wjlrain-pai101.github.io/school/) |
| `chinese/` | 2026 秋人教统编版三年级上册（2025 年 6 月第 1 版新修订） | [语文](https://wjlrain-pai101.github.io/school/chinese/) |
| `math/` | 北师大版，筹备中 | [数学](https://wjlrain-pai101.github.io/school/math/) |
| `english/` | 沪教牛津深圳版，筹备中 | [英语](https://wjlrain-pai101.github.io/school/english/) |

语文应用可直接开始今日复习、按单元或题型练习、重练错题。做题时可用触屏、手写笔、鼠标或键盘，停笔后自动保存。批改台可在原迹上用红笔圈画。默认开启家长口算解锁，设置页可调整防误触与解锁开关，导入或导出 JSON 记录。

完成当天的批改才会推进学习日。自选日期、单元专项与错题重练只更新掌握度和错题队列。每 21 天循环使用课表主题，学习日序号继续增长。选择题自动判分，阅读组内的选择小题单独对照，家长结合手写回答给整组定级。

作答页导出空白练习卷，成绩单和历史答卷页导出带真实笔迹及批注的长图。超长卷自动分张，移动端可在预览中长按保存。A4 打印可选附带答案解析。口算解锁用于避免误点，设备上的记录和 JSON 备份请由家长妥善保管。

## 语文题库与插图

- `chinese/src/data/index.ts` 导出 `UNITS`、`ALL_QUESTIONS`、三轨题库、`DAILY_PLAN` 和 `DAILY_THEMES`。题目 ID 用于关联笔迹与错题记录，调整题序时应保留原 ID。
- 题库有 32 道字词题、38 道句子与积累题、10 组阅读和 14 道阅读短题。阅读组内的 34 道小题独立作答，整组计时。7 个阅读日各安排一篇和两道短题，另三篇可在单元练习中选用。画线题的 `paragraphIndex` 从 0 开始。
- 题目按项目指定的修订版篇目编写。课内节选标注课次，课外短文为原创。情境设计参考了[宝安区期末卷公开题面](https://max.book118.com/html/2026/0828/7053164105011145.shtm)和[福田区期中卷公开题面](https://appsj.szxuexiao.com/html/7157.html)。
- `chinese/src/components/illustrations/SceneIllustration.tsx` 导出 `SceneIllustration` 组件和 `renderIllustrationSvgString(id)`。只显示插图的页面可从同目录的 `IllustrationView.tsx` 直接引入组件，避免加载试卷导出所需的渲染器。

## 本地开发

使用 Node.js 22（22.12 以上）和 npm。从仓库根目录进入语文工程。

```sh
cd chinese
npm ci
npm run dev
```

在 `chinese/` 下执行检查和生产预览。

```sh
npx tsc --noEmit
npm run test
npm run build
npm run preview
```

Vite 使用相对资源路径。可将 `chinese/dist/` 的内容放到静态服务器根目录或任意子目录。预览整个站点时，按工作流的 **Assemble site** 步骤在仓库根目录组装 `_site/`，再用静态服务器提供该目录。

### 浏览器验证

保持生产预览服务运行，在另一个终端进入 `chinese/`，用已安装 Python Playwright 的环境执行下列命令。脚本使用独立浏览器上下文，截图、样卷和结果摘要在 `test-results/` 中。预览地址有变化时可传入 `--url`。

```sh
python -m playwright install chromium webkit
python tests/browser.py
python tests/browser.py --engine webkit
```

## 调度与记录

- 学习日从 1 开始，依次轮换字词、句子与积累、阅读理解。`src/utils/scheduler.ts` 按当日计划优先选题，从同板块题库补足，跨板块插入到期错题。
- 每天目标 10–15 分钟，错题占题数的 20%–30%。预设课表每天最多插入两道错题，阅读日优先保留整篇阅读。题库不足时允许低于下限。单题过长或比例无法满足时，保持 15 分钟和 30% 上限，未排入的错题继续留队。
- 答错后隔 1 天，半对后隔 2 天。复习答对后进入 3 天、7 天档，7 天档再答对即移出。掌握度按每题最近一次已批改结果计算，半对计半分。
- `src/utils/storage.ts` 优先使用 IndexedDB，无法打开时降级到 localStorage。记录仅保存在当前浏览器和站点来源中。换设备可调用 `exportBackupJson()` 和 `importBackupJson(json)` 迁移，导入会校验并整体替换记录。

## 自动部署

首次发布时在仓库 **Settings → Pages → Build and deployment** 下将 **Source** 设为 **GitHub Actions**。推送到 `main` 或在 Actions 中手动运行 **Deploy GitHub Pages**，工作流会安装依赖、运行测试、构建语文站，组装并发布 `_site/`。
