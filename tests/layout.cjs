const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1536, height: 870 } });
    const errors = [];
    p.on("pageerror", (error) => errors.push(error.message));
    await p.goto(process.env.TEST_URL + "?demo=english");
    await p.waitForFunction(
      () =>
        document.querySelector("#buildDot").dataset.state === "ok" &&
        !document.querySelector("#pdfPage").hidden,
    );
    const measure = () =>
      p.evaluate(() => {
        const el = (s) => document.querySelector(s);
        const w = (s) => Math.round(el(s).getBoundingClientRect().width);
        return [
          w("#sourcePane"),
          w("#pdfPane"),
          w("#aiPane"),
          w("#pdfPage"),
          document.documentElement.scrollWidth,
          el(".pdfTools").scrollWidth - el(".pdfTools").clientWidth,
        ];
      });
    // Quick actions and the composer must fit together even on short windows.
    for (const language of ["en", "zh"]) {
      if (language === "zh") await p.click("#language");
      for (const [width, height] of [
        [1512, 768],
        [1280, 720],
        [1024, 600],
        [320, 568],
        [1180, 540],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForFunction(
          () => document.querySelector("#aiDemo").clientHeight > 0,
        );
        const fits = await p.evaluate(() => {
          const rect = (s) => document.querySelector(s).getBoundingClientRect();
          const history = document.querySelector("#aiHistory");
          const icon = rect(".aiSeal");
          const label = rect("#aiWelcome h3 [data-t]");
          return (
            icon.width > 0 &&
            icon.right < label.left &&
            icon.bottom > label.top &&
            history.scrollHeight <= history.clientHeight + 1 &&
            rect("#aiSend").bottom <= innerHeight &&
            rect("#aiPrompt").height >= 52
          );
        });
        assert(
          fits,
          "Assistant overflow " + [language, width, height].join(" "),
        );
      }
      await p.setViewportSize({ width: 1536, height: 870 });
    }
    await p.click("#language");
    const drag = async (x) => {
      const box = await p.locator("#divider").boundingBox();
      await p.mouse.move(box.x + 3, box.y + 100);
      await p.mouse.down();
      await p.mouse.move(x, box.y + 100, { steps: 5 });
      await p.mouse.up();
    };
    const check = async (source) =>
      assert(Math.abs((await measure())[0] - source) < 2);
    const toggle = () => p.click("#aiToggle");
    const reset = () => p.dblclick("#divider");
    const cursorVisible = async () => {
      await p.waitForTimeout(130);
      assert(
        await p.evaluate(() => {
          const cm = document.querySelector(".CodeMirror").CodeMirror;
          const rect = cm.getWrapperElement().getBoundingClientRect();
          const pos = cm.cursorCoords(null, "window");
          return pos.bottom > rect.top && pos.top < rect.bottom;
        }),
        "The selected source row should remain on screen",
      );
    };
    await check(378);
    await cursorVisible();
    if (process.env.V) {
      await p.waitForTimeout(500);
      await p.screenshot({ path: path.join(process.env.V, "en-editor.png") });
    }
    await toggle();
    await cursorVisible();
    await toggle();
    await cursorVisible();
    await drag(505);
    await check(505);
    await toggle();
    await check(768);
    await drag(685);
    await check(685);
    await toggle();
    await check(505);
    await reset();
    await check(378);
    await toggle();
    await check(685);
    await reset();
    await check(768);
    await toggle();
    await check(378);
    await p.locator("#divider").press("ArrowRight");
    await check(401);
    await reset();
    await p.click("#expand");
    await check(0);
    await p.click("#expand");
    await check(378);
    for (const width of [
      1536, 2048, 1920, 1580, 1440, 1280, 1150, 1021, 1020, 840, 820, 390,
    ]) {
      await p.setViewportSize({ width, height: width === 1536 ? 870 : 970 });
      await p.waitForTimeout(440);
      const [source, pdf, ai, canvas, total, overflow] = await measure();
      console.log(width, source, pdf, ai, canvas, total, overflow);
      assert(total <= width && overflow <= 1);
      if (width >= 1280) {
        assert(Math.abs(ai - width / 4) <= 1 && Math.abs(pdf - width / 2) <= 1);
        assert(Math.abs(canvas - (pdf - 42)) <= 2);
      } else if (width >= 1021) assert(source >= 292 && pdf >= 407);
      else if (width > 830) assert(Math.abs(source - width / 2) <= 1);
      else assert.equal(source, width);
    }
    await p.setViewportSize({ width: 1536, height: 870 });
    await p.goto(process.env.TEST_URL + "?lang=zh&view=editor&ai=1");
    await p.waitForFunction(
      () => document.querySelector("#buildDot").dataset.state === "ok",
    );
    await check(378);
    await p.click("#nextPage");
    await p.waitForTimeout(650);
    if (process.env.V)
      await p.screenshot({ path: path.join(process.env.V, "zh-layout.png") });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
