const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path"),
  assert = require("node:assert/strict");
const base = process.env.TEST_URL;
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
    headless: true,
  });
  try {
    const p = await browser.newPage({
      viewport: { width: 1430, height: 910 },
      deviceScaleFactor: 1,
    });
    let errors = [];
    p.setDefaultTimeout(24000);
    p.on("console", (m) => {
      if (m.type() === "warning") console.log(m.text().slice(0, 160));
    });
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    const click = (s) => p.click("#" + s),
      text = (s) => p.textContent("#" + s);
    const opt = (i) =>
      p.locator("#edOptions button.ed-menuItem").nth(i).click();
    function ok() {
      return p.waitForFunction(
        () =>
          document.querySelector("#buildDot").dataset.state === "ok" &&
          !document.querySelector("#pdfPage").hidden,
      );
    }
    const source = () =>
      p.evaluate(() =>
        document.querySelector(".CodeMirror").CodeMirror.getValue(),
      );
    const set = (s) =>
      p.evaluate(
        (s) => document.querySelector(".CodeMirror").CodeMirror.setValue(s),
        s,
      );
    const save = async (index, n) => {
      await click("exportProject");
      let [d] = await Promise.all([p.waitForEvent("download"), opt(index)]);
      await d.saveAs(path.resolve(process.env.V, n));
    };
    const shot = (name) =>
      p.screenshot({ path: path.resolve(process.env.V, name + ".png") });
    const open = async (f) => {
      await click("openProject");
      await opt(0);
      await p.setInputFiles("#inputProject", path.resolve(process.env.V, f));
      await p.waitForFunction(() =>
        document.querySelector("#buildStatus").textContent.includes("等待编译"),
      );
    };
    await p.goto(base + "?lang=zh");
    await p.waitForSelector("#exact:visible");
    assert.equal(await text("name"), "书页");
    await click("toEditor");
    await ok();
    await shot("opened");
    assert.equal(await text("pageTotal"), "/ 4");
    await click("addFrame");
    console.log(
      "selection",
      await p.evaluate(() =>
        document.querySelector(".CodeMirror").CodeMirror.getSelection(),
      ),
    );
    await p.keyboard.insertText("第五页 · 结论");
    await ok();
    assert.equal(await text("pageTotal"), "/ 5");
    assert.equal(await p.inputValue("#pageNum"), "5");
    await shot("added");
    const before = await source();
    assert(before.includes("第五页 · 结论"));
    assert(before.includes("% END CONTENT"));
    await save(0, "five.pdf");
    await save(1, "five.zip");
    await save(2, "five.tex");
    console.log("five slides and exports OK");
    await click("navStudio");
    await p.waitForFunction(() =>
      document.querySelector("#info").textContent.startsWith("当前汇报"),
    );
    assert.equal(await text("draftNumber"), "5 / 5");
    await p.locator("#grid button").nth(12).click();
    await p.waitForFunction(() =>
      document.querySelector("#info").textContent.startsWith("当前汇报"),
    );
    await p.locator("#exact").evaluate((i) => i.decode());
    await shot("liveTheme");
    await click("toEditor");
    await opt(0);
    await ok();
    const after = await source();
    assert.notEqual(after, before);
    assert.equal(
      after.split("% BEGIN CONTENT")[1],
      before.split("% BEGIN CONTENT")[1],
    );
    await save(0, "styled.pdf");
    await save(1, "styled.zip");
    await shot("changed");
    console.log("restyle preserves source");
    await set(after.replace("在这里写入正文。", "\\UnrecognizedCommand"));
    await p.waitForFunction(
      () => document.querySelector("#buildDot").dataset.state === "error",
    );
    assert(await p.isVisible("#pdfPage"));
    await shot("failure");
    console.log(
      "compile error",
      await text("issueTitle"),
      await text("issueText"),
    );
    await click("exportProject");
    assert(
      await p.locator("#edOptions button.ed-menuItem").first().isDisabled(),
    );
    await click("dismiss");
    await click("goLine");
    await click("undo");
    await ok();
    assert.equal(await source(), after);
    console.log("PDF retained, line link and undo OK");
    await open("five.zip");
    assert.equal(await source(), before);
    await click("compile");
    await ok();
    await save(0, "reopened.pdf");
    console.log("zip roundtrip OK");
    await open("five.tex");
    await click("compile");
    await ok();
    assert.equal(await source(), before);
    await click("openProject");
    await opt(2);
    await ok();
    assert.equal(await text("pageTotal"), "/ 1");
    await shot("article");
    console.log("new article OK");
    await open("multi.zip");
    await click("compile");
    await ok();
    await click("filesToggle");
    await shot("files");
    await p
      .locator("#fileList button")
      .filter({ hasText: "章节/结果.tex" })
      .click();
    assert((await source()).includes("测试附件"));
    await set("来自新附件。");
    await click("compile");
    await ok();
    await save(1, "multi-out.zip");
    await save(0, "multi-out.pdf");
    console.log("multi-file OK");
    await click("saveProject");
    await p.waitForTimeout(700);
    await p.reload();
    await click("navEditor");
    await click("openProject");
    await p
      .locator("#edOptions .ed-menuItem")
      .filter({ hasText: "multi" })
      .first()
      .click();
    await p.waitForFunction(
      () => document.querySelector("#workName").value === "multi",
    );
    await click("compile");
    await ok();
    console.log("draft restore OK");
    await click("language");
    await p.waitForTimeout(300);
    assert.equal(await text("navStudio"), "Studio");
    for (const width of [320, 390, 820, 1280]) {
      await p.setViewportSize({ width, height: 810 });
      await p.waitForTimeout(270);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      console.log(
        "width",
        width,
        await p.evaluate(() => [
          document.documentElement.scrollWidth,
          document.getElementById("pdfPage").offsetWidth,
          document.querySelector(".ed-toolbar").scrollWidth,
        ]),
      );
    }
    assert.deepEqual(errors, []);
    console.log("editor tests complete");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
