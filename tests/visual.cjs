const { chromium } = require("playwright");
const assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("node:path");
const root = process.env.V;
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
    headless: true,
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 885 } });
    p.setDefaultTimeout(25000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("requestfailed", (r) =>
      console.log(
        "Request failed",
        new URL(r.url()).pathname.split("/").pop(),
        r.failure().errorText,
      ),
    );
    const click = (id) => p.click("#" + id);
    const get = () =>
      p.evaluate(() =>
        document.querySelector(".CodeMirror").CodeMirror.getValue(),
      );
    const selection = () =>
      p.evaluate(() =>
        document.querySelector(".CodeMirror").CodeMirror.getSelection(),
      );
    async function wait() {
      await p.waitForFunction(
        () =>
          document.querySelector("#buildDot").dataset.state === "ok" &&
          document.querySelector(".hit") &&
          !document.querySelector("#pageStage").classList.contains("verify") &&
          !/Mapping|Checking|识别|正在验证/.test(
            document.querySelector("#mapStatus").textContent,
          ),
      );
    }
    const hit = async (kind, i = 0) => {
      const node = p.locator('#targets .hit[data-kind="' + kind + '"]').nth(i);
      await node.waitFor({ state: "attached" });
      return node.boundingBox();
    };
    async function pick(kind, i = 0, times = 1) {
      const box = await hit(kind, i);
      await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2, {
        clickCount: times,
      });
    }
    async function move(kind, x, y, n = 0) {
      await wait();
      const r = await hit(kind, n),
        before = await get(),
        X = r.x + r.width / 2,
        Y = r.y + r.height / 2;
      await p.mouse.move(X, Y);
      await p.mouse.down();
      await p.mouse.move(X + x, Y + y, { steps: 8 });
      assert(await p.isVisible("#dragGhost"));
      await p.mouse.up();
      await wait();
      assert.notEqual(
        await get(),
        before,
        "No source change: " + kind + " · " + (await p.textContent("#edNote")),
      );
      const q = await hit(kind, n);
      assert(Math.abs(q.x - r.x - x) < 2 && Math.abs(q.y - r.y - y) < 2, kind);
      console.log(kind, Math.round(q.x - r.x), Math.round(q.y - r.y));
    }
    await p.goto(process.env.TEST_URL + "?lang=zh&view=editor&mode=move");
    await wait();
    assert.equal(await p.getAttribute("#visualToggle", "aria-pressed"), "true");
    await pick("text");
    assert((await selection()).includes("平均分都是"));
    await p.mouse.move(1, 1);
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(root, "定位与拖动.png") });
    const src = await get();
    await move("text", 36, 5);
    await move("text", -9, 3);
    assert.equal((await get()).match(/btrans matrix/g).length, 1);
    await click("resetMove");
    await wait();
    assert.equal(await get(), src);
    await click("zoomIn");
    await click("zoomIn");
    await p.waitForTimeout(240);
    await wait();
    await move("item", 45, 3);
    await click("undo");
    await wait();
    assert.equal(await get(), src);
    await click("fit");
    await p.waitForTimeout(250);
    await wait();
    await pick("label");
    await click("editLabel");
    await p.fill("#labelText", "课堂提问");
    await click("submitText");
    await wait();
    assert((await get()).includes("课堂提问"));
    await pick("label");
    await click("larger");
    await wait();
    assert((await get()).includes("selectfont 课堂提问"));
    await click("nextPage");
    await wait();
    await move("math", 35, 3);
    await click("nextPage");
    await wait();
    await move("table", 28, 3);
    await click("exportProject");
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      p.locator("#edOptions .ed-menuItem").first().click(),
    ]);
    await dl.saveAs(path.join(root, "moved.pdf"));
    await p.uncheck("#autoBuild");
    await p.evaluate(() =>
      document
        .querySelector(".CodeMirror")
        .CodeMirror.replaceRange("% edit\n", { line: 0, ch: 0 }),
    );
    assert.equal(await p.locator("#targets .hit").count(), 0);
    await click("openProject");
    await p.locator("#edOptions .ed-menuItem").first().click();
    await p.setInputFiles("#inputProject", path.join(root, "multi.zip"));
    await p.waitForFunction(() =>
      document.querySelector("#buildStatus").textContent.includes("等待编译"),
    );
    await click("compile");
    await wait();
    await pick("text");
    assert.equal(await p.textContent("#filename"), "章节/结果.tex");
    assert.equal(await selection(), "测试附件。");
    await move("text", -12, 5);
    await move("image", 30, 6);
    assert.equal(await p.textContent("#filename"), "main.tex");
    await click("filesToggle");
    await p
      .locator("#fileList button")
      .filter({ hasText: "章节/结果.tex" })
      .click();
    await click("undo");
    assert.equal(await get(), "测试附件。");
    assert.deepEqual(errors, []);
    console.log("Visual regression passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
