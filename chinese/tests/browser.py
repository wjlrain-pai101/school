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
    page.add_init_script("window.print = () => window.didPrint = true")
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

    def export(action, filename):
        with page.expect_download(timeout=15000) as download:
            button(action).click()
        download.value.save_as(folder / filename)
        assert (folder / filename).read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"
        img = find(".preview img").first
        img.wait_for()
        img.evaluate("el=>el.decode()")
        assert img.evaluate("el=>el.naturalWidth") == 1600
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

    try:
        button("开始今日练习").wait_for()
        snap("home")
        button("开始今日练习").click()
        canvas = find(".ink-canvas").first
        canvas.wait_for()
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
        find(".choices button").nth(1).click()
        button("第3题").click()
        button("切换键盘输入").click()
        page.get_by_label("第1空文字").fill("头")
        button("第4题").click()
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
        assert "自动判分" in find(".question").nth(1).inner_text()
        assert "全对" in find(".question").nth(1).locator("strong").first.inner_text()
        assert "头" == page.evaluate("""async()=>{let db=await new Promise(r=>{let o=indexedDB.open('sz-g3-chinese-db');o.onsuccess=()=>r(o.result)})
          let all=await new Promise(r=>{let t=db.transaction('sessions').objectStore('sessions').getAll();t.onsuccess=()=>r(t.result)})
          db.close();return all[0].attempts[2].textBySlot['w-body-1']}""")
        button("红笔批注").first.click()
        draw(find(".student .ink-canvas"))
        find(".question").first.evaluate("el=>el.scrollIntoView()")
        snap("grade")
        find(".grade-row .partial").first.click()
        find(".grade-row input").first.fill("注意笔顺")
        find(".grade-row .wrong").nth(2).click()
        find(".grade-row .correct").nth(3).click()
        button("完成批改并保存进度").click()
        page.get_by_text("63%").wait_for()
        snap("scorecard")
        export("导出答卷与成绩单长图 (PNG)", "report.png")
        if w == 1440:
            printing(True)
        button("完成，返回首页").click()
        page.get_by_text("秋诗与病句小诊所").wait_for()
        button("单元专项").click()
        snap("units")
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
        assert len(graded["attempts"][0]["inkBySlot"]["w-diary-1-1"]["strokes"]) == 2
        assert graded["attempts"][0]["parentInk"]["strokes"][0]["color"] == "#C84B31"
        assert data["progress"]["currentDay"] == 2
        assert sorted(m["nextReviewDay"] for m in data["progress"]["mistakeQueue"]) == [2, 3]
        button("单元专项").click()
        page.get_by_label("第1单元题型").select_option("proofread")
        find(".units .primary").first.click()
        assert page.get_by_label("仅手写笔（防误触）").is_checked()
        find("summary").click()
        draw(find(".ink-canvas").first)
        snap("proofread")
        button("退出练习").click()
        button("单元专项").click()
        page.get_by_label("第1单元题型").select_option("reading-group")
        find(".units .primary").first.click()
        find(".choices button").nth(1).click()
        if w < 740:
            button("查看原文").click()
            snap("drawer")
            find("dialog .passage p button").first.click()
        else:
            find(".passage p button").first.click()
        assert "狂欢" in find("textarea").first.input_value()
        page.evaluate("window.scrollTo(0,0)")
        snap("reading")
        button("进入批改").click()
        gate()
        page.get_by_text("✓ 正确", exact=False).first.wait_for()
        snap("reading-grade", False)
        button("返回作答").click()
        button("退出练习").click()
        button("开始今日练习").click()
        find(".poem").wait_for()
        snap("poem")
        find('.steps button[title="练写句子"]').first.click()
        find(".composition").wait_for()
        draw(find(".composition .ink-canvas"))
        snap("composition")
        button("切换键盘输入").click()
        find("textarea").fill("春雨一来，小树就笑着招手。")
        page.reload()
        assert "小树" in find("textarea").input_value()
        assert has_ink(find(".composition .ink-canvas"))
        button("退出练习").click()
        button("数据与设置").click()
        page.get_by_label("家长防偷看", exact=False).click()
        gate()
        page.on("dialog", lambda dialog: dialog.accept())
        button("清空重来").click()
        page.get_by_text("校园字词热身", exact=True).wait_for()
        button("数据与设置").click()
        find('input[type=file]').set_input_files({"name":"backup.json", "mimeType":"application/json",
            "buffer":json.dumps(data).encode()})
        page.get_by_text("秋诗与病句小诊所").wait_for()
        button("开始今日练习").click()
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
