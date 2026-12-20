# 深圳小学三年级 · 每日复习中心

面向手机、iPad 和电脑浏览器的每日复习站点。首页与学科页使用系统字体和本地资源，无外部 CDN 依赖。

| 目录 | 内容 | GitHub Pages 路径 |
| --- | --- | --- |
| `/` | 静态学科入口 | [复习中心](https://wjlrain-pai101.github.io/school/) |
| `chinese/` | 2026 秋人教统编版三年级上册（2025 年 6 月第 1 版新修订） | [语文](https://wjlrain-pai101.github.io/school/chinese/) |
| `math/` | 北师大版，筹备中 | [数学](https://wjlrain-pai101.github.io/school/math/) |
| `english/` | 沪教牛津深圳版，筹备中 | [英语](https://wjlrain-pai101.github.io/school/english/) |

今日复习默认推荐综合练习，每天都练拼音、字词、阅读和写句子。也可以选一类做专项，在开始前查看题型、单元和时长，点「换一组题」更换组合。单元专项可按分类和题型筛选，超过 15 分钟时默认智能精选，也可选全量。做题时可用触屏、手写笔、鼠标或键盘，停笔后自动保存。批改台可在原迹上用红笔圈画。默认开启家长口算解锁，设置页可调整防误触与解锁开关，导入或导出 JSON 记录。

今日综合或专项批改完毕即可打卡。自选课表内容也按当前学习日打卡，记录中的 `planDay` 标明所选课表日期。同一学习日的其他草稿可继续作答，补交不会重复打卡。单元专项与错题重练只更新掌握度和错题队列。每 21 天循环使用课表主题，学习日序号继续增长。纯选择阅读自动评为全对、半对或错了，答对 1–3 小题计半对，漏选按错计。家长可修改评级。含短答的阅读逐题对照选择题，由家长给整组定级。

作答页导出空白练习卷，成绩单和历史答卷页导出带真实笔迹及批注的长图。超长卷自动分张，移动端可在预览中长按保存。A4 打印可选附带答案解析。口算解锁用于避免误点，设备上的记录和 JSON 备份请由家长妥善保管。

## 语文题库与插图

- `chinese/src/data/index.ts` 导出 `UNITS`、`ALL_QUESTIONS`、三轨题库、`DAILY_PLAN` 和 `DAILY_THEMES`。题目 ID 用于关联笔迹与错题记录，调整题序时应保留原 ID。
- 共 106 道题，按 `getQuestionCategory` 分为拼音 21 道、字词 23 道、阅读 24 道、写句子 38 道。阅读包括 14 道单选和 10 组短文，课内精读每组 5 分钟，课外短文和童话每组 6 分钟。每篇 4 小题，整组计时。组内共 39 道选择题和 1 道童话想象短答。词语理解、修辞手法、关键句或中心句、写作顺序、写作结构均有考点标签。合段节选按页面段号作答。
- 新完成的答卷用 `readingVersion: 2` 区分阅读题版本。旧版已完成的阅读记录保留选项字母、摘录、笔迹和家长评级，避免把旧选择套到新题面上。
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

- 第 1–15 天依次复习八个单元，第 16–21 天跨单元期末冲刺。综合预设每天 11–13 分钟。专项按学习日和换题次数轮换。`src/utils/scheduler.ts` 对两种练习都按 10–15 分钟选题，回炉题数上限为总题数的 30%。
- 优先使用到期错题和队列外的题。若队列外的题不足以组卷（例如整类都在队列），允许从队列补足基础练习，仍只将限额内优先级最高的到期题标为回炉。版本 1 备份兼容缺少 `mode` 的旧记录，四类掌握度按题目 ID 归类。
- 答错后隔 1 天，半对后隔 2 天。复习答对后进入 3 天、7 天档，7 天档再答对即移出。掌握度按每题最近一次已批改结果计算，半对计半分。
- `src/utils/storage.ts` 优先使用 IndexedDB，无法打开时降级到 localStorage。记录仅保存在当前浏览器和站点来源中。换设备可调用 `exportBackupJson()` 和 `importBackupJson(json)` 迁移，导入会校验并整体替换记录。

## 自动部署

首次发布时在仓库 **Settings → Pages → Build and deployment** 下将 **Source** 设为 **GitHub Actions**。推送到 `main` 或在 Actions 中手动运行 **Deploy GitHub Pages**，工作流会安装依赖、运行测试、构建语文站，组装并发布 `_site/`。
