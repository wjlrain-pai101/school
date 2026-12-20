"""Run against npm run preview. Requires Python Playwright and installed Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse
import json
import re

out = Path("test-results")
out.mkdir(exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument("--url", default="http://127.0.0.1:4173/")
parser.add_argument("--engine", default="chromium", choices=["chromium", "webkit"])
parser.add_argument("--width", type=int)
parser.add_argument("--executable")
args = parser.parse_args()


def check(browser, w, h):
    name = f"{args.engine}-{w}x{h}"
    folder = out / name
    folder.mkdir(exist_ok=True)
    print("Testing", name, flush=True)
    errors, checks = [], []
    context = browser.new_context(viewport={"width": w, "height": h}, has_touch=w < 1200,
                                  is_mobile=w < 1200, device_scale_factor=2 if w < 1200 else 1,
                                  locale="zh-CN", accept_downloads=True)
    page = context.new_page()
    page.set_default_timeout(9000)
    page.on("console", lambda e: errors.append(e.text) if e.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""window.print = () => window.didPrint = true
        window.paperText = []
        const original = CanvasRenderingContext2D.prototype.fillText
        CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
            if (this.canvas.width === 1600) window.paperText.push(text)
            return original.call(this, text, ...args)
        }""")
    page.goto(args.url)
    find = page.locator

    def button(text):
        return page.get_by_role("button", name=text, exact=True)

    def snap(tag, screenshot=True):
        page.wait_for_timeout(140)
        excess = page.evaluate("document.documentElement.scrollWidth - innerWidth")
        if excess > 0:
            errors.append(f"{tag} overflow {excess}")
        checks.append(tag)
        if screenshot:
            page.screenshot(path=folder / (tag + ".png"), scale="css")

    def draw(canvas, kind="mouse"):
        canvas.evaluate("el=>el.scrollIntoView({block:'center'})")
        rect = canvas.bounding_box()
        x, y = rect["x"] + 8, rect["y"] + 35
        if kind == "mouse":
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x + 18, y + 20, steps=8)
            page.mouse.move(x + 57, y - 14, steps=10)
            page.mouse.up()
        else:
            cdp = context.new_cdp_session(page)
            if kind == "touch":
                for event, dx in [("touchStart", 0), ("touchMove", 24), ("touchEnd", 48)]:
                    cdp.send("Input.dispatchTouchEvent", dict(type=event,
                             touchPoints=[] if event == "touchEnd" else [dict(x=x + dx, y=y)]))
            else:
                for event, dx, dy in [("mousePressed", 0, 0), ("mouseMoved", 18, 20),
                                      ("mouseMoved", 57, -14), ("mouseReleased", 57, -14)]:
                    cdp.send("Input.dispatchMouseEvent", dict(type=event, x=x+dx, y=y+dy, pointerType="pen",
                             button="left", buttons=0 if event == "mouseReleased" else 1, force=.5))
            cdp.detach()

    def has_ink(canvas):
        return canvas.evaluate("""el=>el.getContext('2d').getImageData(0,0,el.width,el.height)
          .data.some((n,i)=>i%4===3 && n>0)""")

    def gate():
        values = re.findall(r"\d+", find(".sum").inner_text())
        page.get_by_label("口算结果").fill(str(sum(map(int, values))))
        button("确认解锁").click()

    def export(action, filename, title="综合练习卷"):
        page.evaluate("window.paperText = []")
        with page.expect_download(timeout=15000) as download:
            button(action).click()
        assert title in download.value.suggested_filename
        download.value.save_as(folder / filename)
        assert (folder / filename).read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"
        img = find(".preview img").first
        img.wait_for()
        img.evaluate("el=>el.decode()")
        assert img.evaluate("el=>el.naturalWidth") == 1600
        assert title in img.get_attribute("alt")
        assert find(".preview").evaluate("el=>el.scrollWidth <= el.clientWidth")
        if filename in ("blank.png", "report.png"):
            drawn = page.evaluate("window.paperText")
            assert all(tag in drawn for tag in skills)
            assert all(letter + "." in drawn for letter in "ABCD")
            assert not any("画出" in line or "摘录" in line for line in drawn)
            assert sum("孩子作答" in line for line in drawn) == (4 if filename == "report.png" else 0)
        snap(filename[:-4] + "-preview")
        find(".preview").get_by_role("button", name="关闭").click()

    def printing(graded):
        page.evaluate("window.didPrint=false")
        button("打印本卷 (A4)" if graded else "打印 A4").click()
        if not graded:
            page.get_by_text("打印时附带答案解析").click()
        button("开始打印").click()
        if not graded:
            gate()
        page.wait_for_function("window.didPrint")
        page.emulate_media(media="print")
        assert find(".print-only img").first.is_visible()
        if args.engine == "chromium":
            pages = find(".print-only img").count()
            pdf = page.pdf(prefer_css_page_size=True, path=folder / ("report.pdf" if graded else "blank-key.pdf"))
            assert len(re.findall(rb"/Type\s*/Page\b", pdf)) == pages
            assert pdf.count(b"/Width 1600") == pages
        page.emulate_media(media="screen")
        page.evaluate("window.dispatchEvent(new Event('afterprint'))")
        snap("printed" + str(graded), False)

    def estimate(section):
        return int(re.search(r"约 (\d+) 分钟", section.inner_text())[1])

    def check_mode(category, label, tag):
        button("专项练习").click()
        assert find(".category-cards button").count() == 4
        button(label + "专项").click()
        summary = find(".specialty-plan")
        assert label + "专项" in summary.inner_text() and "单元" in summary.inner_text()
        before = summary.inner_text()
        button("换一组题").click()
        assert before != summary.inner_text(), (category, before)
        minutes = estimate(summary)
        assert 10 <= minutes <= 15
        count = int(re.search(r"(\d+) 道题", summary.inner_text())[1])
        snap(tag + "-summary")
        button("开始今日专项练习").click()
        assert find(".practice-mode").inner_text() == label + "专项"
        assert estimate(find(".timer")) == minutes
        assert find(".steps button").count() == count
        snap(tag)
        for index in range(count):
            button(f"第{index+1}题").click()
            assert find(".question .category").inner_text() == label
            snap(f"{tag}-question-{index+1}", False)
        if category == "pinyin":
            export("导出练习卷 PNG", "pinyin-blank.png", "拼音专项卷")
        if category == "sentence":
            button("进入批改").click()
            gate()
            assert find(".practice-mode").inner_text() == label + "专项"
            assert find(".question .category").all_inner_texts() == [label] * count
            for i in range(count):
                find(".grade-row .correct").nth(i).click()
            button("完成批改并保存进度").click()
            find(".report").wait_for()
            snap("specialty-scorecard")
            export("导出答卷与成绩单长图 (PNG)", "sentence-report.png", "写句子专项卷")
            button("完成，返回首页").click()
            assert "第 3 天" in find(".eyebrow").inner_text()
        else:
            button("退出练习").click()
            assert "第 2 天" in find(".eyebrow").inner_text()
            button("专项练习").click()
            button(label + "专项").click()
            assert estimate(summary) == minutes
            button("继续今日专项练习").wait_for()
            button("综合练习").click()

    try:
        button("开始今日综合练习").wait_for()
        assert estimate(find(".hero")) == 13
        assert find(".counts .badge").count() == 4
        assert find(".metrics progress").count() == 4
        snap("home")
        button("下一周").click()
        button("下一周").click()
        button("第21天 红棉").click()
        assert "期末冲刺" in find(".hero").inner_text()
        snap("day21")
        button("回到今天").click()
        button("专项练习").click()
        snap("specialty")
        button("综合练习").click()
        button("开始今日综合练习").click()
        canvas = find(".ink-canvas").first
        canvas.wait_for()
        assert find(".practice-mode").inner_text() == "综合练习"
        assert find(".question .category").inner_text() == "拼音"
        snap("practice")
        button("暂停").click()
        paused = find(".timer").inner_text()
        page.wait_for_timeout(1050)
        assert paused == find(".timer").inner_text()
        button("继续").click()
        if args.engine == "chromium" and w < 1200:
            page.get_by_label("仅手写笔（防误触）").check()
            draw(canvas, "touch")
            assert not has_ink(canvas)
            draw(canvas, "pen")
        else:
            draw(canvas)
        assert has_ink(canvas)
        page.reload()
        canvas.wait_for()
        assert has_ink(canvas)
        button("放大第1空第2字").click()
        zoom = find("dialog .ink-canvas")
        draw(zoom)
        find("dialog [title='撤销']").click()
        assert not has_ink(zoom)
        draw(zoom)
        snap("zoom")
        button("写好了").click()
        page.wait_for_timeout(400)
        page.reload()
        canvas.wait_for()
        assert has_ink(canvas)
        snap("resumed")
        button("第2题").click()
        assert find(".question .category").inner_text() == "字词"
        draw(find(".ink-canvas").first)
        assert has_ink(find(".ink-canvas").first)
        button("切换键盘输入").click()
        page.get_by_label("第1空文字").fill("头")
        snap("vocab")
        button("第3题").click()
        assert find(".question .category").inner_text() == "写句子"
        draw(find(".composition .ink-canvas"))
        snap("composition")
        button("切换键盘输入").click()
        find("textarea").fill("春雨一来，小树就笑着招手。")
        page.reload()
        assert "小树" in find("textarea").input_value()
        assert has_ink(find(".composition .ink-canvas"))
        button("第4题").click()
        assert find(".question .category").inner_text() == "阅读"
        passage = find(".reading-layout > .passage")
        assert passage.locator("h2").inner_text() == "花的学校"
        assert passage.locator("p b").all_inner_texts() == list("①②③")
        assert passage.locator("button, .tip").count() == 0
        assert find(".question textarea, .question input, .question canvas").count() == 0
        assert "画线" not in find(".question").inner_text()
        skills = ["词语理解", "关键句/中心句", "修辞手法", "写作顺序"]
        parts = find(".sub-questions section")
        assert parts.count() == 4
        assert parts.locator("h3 .skill-tag").all_inner_texts() == skills
        if w > 740:
            assert passage.bounding_box()["x"] + passage.bounding_box()["width"] <= parts.first.bounding_box()["x"]
            assert not button("查看原文").is_visible()
        else:
            parts.first.evaluate("el=>el.scrollIntoView()")
            button("查看原文").click()
            assert find("dialog .passage p").all_inner_texts() == passage.locator("p").all_inner_texts()
            assert find("dialog .passage button").count() == 0
            snap("drawer")
            find("dialog").get_by_role("button", name="关闭").click()
        answers = [1, 2, 0, 1]
        for i, index in enumerate(answers):
            part = parts.nth(i)
            buttons = part.locator(".choices button")
            assert buttons.count() in (3, 4)
            assert buttons.evaluate_all("""bs=>bs.every(b=>b.offsetHeight >= 44 && b.scrollWidth <= b.clientWidth &&
              Math.abs(b.querySelector('strong').offsetTop-b.querySelector('span').offsetTop) <= 1)""")
            if i == 1:
                assert "在绿草上跳舞，狂欢" in buttons.nth(index).inner_text()
                assert buttons.nth(index).locator("span").evaluate(
                    "el=>el.offsetHeight > parseFloat(getComputedStyle(el).lineHeight)")
            part.evaluate("el=>el.scrollIntoView()")
            target = buttons.nth(index)
            before = part.bounding_box()["height"]
            if w < 1200:
                target.tap()
            else:
                target.click()
            assert target.get_attribute("aria-pressed") == "true"
            assert part.bounding_box()["height"] == before
            snap(f"reading-q{i+1}", i == 1)
        assert find(".steps .answered").count() == 4
        page.reload()
        find(".sub-questions").wait_for()
        assert parts.locator('button[aria-pressed=true] strong').all_inner_texts() == list("BCAB")
        parts.first.evaluate("el=>el.scrollIntoView()")
        snap("reading")
        if args.engine == "chromium" and w == 1440:
            page.wait_for_load_state("networkidle")
            context.set_offline(True)
        export("导出练习卷 PNG", "blank.png")
        context.set_offline(False)
        if w == 1440:
            printing(False)
        button("完成作答 · 请家长批改").click()
        snap("gate")
        page.get_by_label("口算结果").fill("0")
        button("确认解锁").click()
        assert find(".reference").count() == 0 and page.get_by_role("alert").is_visible()
        gate()
        assert find(".practice-mode").inner_text() == "综合练习"
        assert find(".question .category").all_inner_texts() == ["拼音", "字词", "写句子", "阅读"]
        reading = find(".question").nth(3)
        assert reading.get_attribute("data-status") == "correct"
        assert "自动判分" in reading.inner_text() and "答对 4 / 4 题" in reading.inner_text()
        assert reading.locator(".student, canvas, textarea").count() == 0
        assert reading.locator(".skill-tag").all_inner_texts() == skills
        assert reading.locator(".reference strong.correct").count() == 4
        assert reading.locator(".reference .font-kaiti").count() == 4
        assert reading.locator(".reference li").count() == 4
        reading.evaluate("el=>el.scrollIntoView()")
        snap("reading-grade")
        button("红笔批注").first.click()
        draw(find(".student .ink-canvas"))
        find(".question").first.evaluate("el=>el.scrollIntoView()")
        snap("grade")
        find(".grade-row .partial").first.click()
        find(".grade-row input").first.fill("注意笔顺")
        find(".grade-row .wrong").nth(1).click()
        find(".grade-row .correct").nth(2).click()
        button("完成批改并保存进度").click()
        page.get_by_text("63%").wait_for()
        snap("scorecard")
        export("导出答卷与成绩单长图 (PNG)", "report.png")
        if w == 1440:
            printing(True)
        button("完成，返回首页").click()
        page.get_by_text("榕树下的朗读声").wait_for()
        button("单元专项").click()
        snap("units")
        unit = find(".units .card").first
        assert 10 <= estimate(unit) <= 15
        unit.locator("input[type=checkbox]").check()
        assert estimate(unit) > 15
        for c in ["拼音", "字词", "阅读", "写句子", "全部"]:
            unit.get_by_role("button", name=c, exact=True).click()
            assert estimate(unit) > 0
        button("错题本").click()
        snap("mistakes")
        assert find(".card .wrong").count() == 2
        button("重练错题").click()
        page.get_by_text("回炉错题", exact=True).first.wait_for()
        button("退出练习").click()
        button("数据与设置").click()
        snap("settings")
        page.get_by_label("默认仅手写笔", exact=False).check()
        with page.expect_download() as backup:
            button("导出 JSON").click()
        data = json.loads(backup.value.path().read_text(encoding="utf-8"))
        graded = next(s for s in data["sessions"] if "completedAt" in s)
        assert graded["kind"] == "daily" and graded["mode"] == "comprehensive"
        assert graded["attempts"][1]["textBySlot"]["w-body-1"] == "头"
        assert all(a["inkBySlot"] for a in graded["attempts"][:3])
        flowers = graded["attempts"][3]
        assert flowers["autoGraded"] and flowers["status"] == "correct"
        assert not flowers["inkBySlot"] and not flowers["textBySlot"]
        assert flowers["selectedBySubQuestion"] == {f"r-flowers-{i+1}": a for i, a in enumerate(answers)}
        assert len(graded["attempts"][0]["inkBySlot"]["w-diary-1-1"]["strokes"]) == 2
        assert graded["attempts"][0]["parentInk"]["strokes"][0]["color"] == "#C84B31"
        assert data["progress"]["currentDay"] == 2
        assert sorted(m["nextReviewDay"] for m in data["progress"]["mistakeQueue"]) == [2, 3]
        button("单元专项").click()
        find(".units .card").first.get_by_role("button", name="写句子", exact=True).click()
        page.get_by_label("第1单元题型").select_option("proofread")
        find(".units .primary").first.click()
        assert page.get_by_label("仅手写笔（防误触）").is_checked()
        find("summary").click()
        draw(find(".ink-canvas").first)
        snap("proofread")
        button("退出练习").click()
        button("开始今日综合练习").click()
        find('.steps button[title="古诗与名言默写"]').first.click()
        find(".poem").wait_for()
        snap("poem")
        button("第1题").click()
        find(".choices button").first.click()
        button("进入批改").click()
        gate()
        assert "自动判分" in find(".question").first.inner_text()
        assert "全对" in find(".question").first.locator("strong").first.inner_text()
        snap("auto-grade")
        button("返回作答").click()
        button("退出练习").click()
        for cat, label in [("pinyin", "拼音"), ("vocab", "字词"), ("reading", "阅读"), ("sentence", "写句子")]:
            check_mode(cat, label, "specialty-" + cat)
        button("数据与设置").click()
        with page.expect_download() as updated:
            button("导出 JSON").click()
        saved = json.loads(updated.value.path().read_text(encoding="utf-8"))
        assert saved["progress"]["currentDay"] == 3
        assert {s["mode"] for s in saved["sessions"] if s["kind"] == "daily" and s["dayNumber"] == 2} == {
            "comprehensive", "pinyin", "vocab", "reading", "sentence"}
        assert any(s.get("mode") == "sentence" and s.get("completedAt") for s in saved["sessions"])
        page.get_by_label("家长防偷看", exact=False).click()
        gate()
        page.on("dialog", lambda dialog: dialog.accept())
        button("清空重来").click()
        page.get_by_text("莲花山下的校园", exact=True).wait_for()
        button("数据与设置").click()
        del graded["mode"]
        assert graded.pop("readingVersion") == 2
        flowers.update(autoGraded=False, status="partial", selectedBySubQuestion={"r-flowers-1": 1},
                       textBySlot={"r-flowers-2": "旧卷摘录"}, inkBySlot={"r-flowers-3": graded["attempts"][2]["inkBySlot"]["s-person"]})
        find('input[type=file]').set_input_files({"name":"backup.json", "mimeType":"application/json",
            "buffer":json.dumps(data).encode()})
        page.get_by_text("榕树下的朗读声").wait_for()
        button("数据与设置").click()
        find(".records button").filter(has_text="查看答卷").first.click()
        page.get_by_text("批改记录").wait_for()
        assert "旧版作答" in reading.inner_text() and reading.get_attribute("data-status") == "partial"
        assert reading.locator(".reading-review").count() == 0
        assert has_ink(reading.locator(".student canvas").first)
        reading.evaluate("el=>el.scrollIntoView()")
        snap("reading-legacy")
        button("返回首页").click()
        button("开始今日综合练习").click()
        button("进入批改").click()
        page.get_by_text("亲子批改台").wait_for()
        snap("unlocked-after-import", False)
        assert not errors, errors
    except Exception:
        page.screenshot(path=folder / "failure.png", scale="css")
        print(errors, page.locator("body").inner_text()[:500])
        raise
    finally:
        context.close()
    return {"viewport": name, "checks": checks, "errors": errors}


with sync_playwright() as pw:
    b = getattr(pw, args.engine).launch(executable_path=args.executable)
    results = []
    for w, h in [(390,844), (768,1024), (1024,768), (1440,900)]:
        if not args.width or w == args.width:
            results.append(check(b, w, h))
            print(results[-1], flush=True)
    b.close()
    (out / (args.engine + "-summary.json")).write_text(json.dumps(results, indent=2))
