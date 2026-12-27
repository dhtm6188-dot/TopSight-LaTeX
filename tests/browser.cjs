const { chromium } = require("playwright"),
  { pathToFileURL } = require("node:url"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const base =
  process.env.STUDIO_URL ||
  pathToFileURL(path.resolve("site-build/index.html")).href;
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
    headless: true,
  });
  const folder =
    process.env.EXPORT_DIR ||
    fs.mkdtempSync(path.join(os.tmpdir(), "beamer-check-"));
  fs.mkdirSync(folder, { recursive: true });
  try {
    const p = await browser.newPage({
      viewport: { width: 1340, height: 940 },
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(12000);
    async function click(id, i) {
      await p
        .locator("#" + id + " button")
        .nth(i)
        .click();
    }
    async function save(id, file) {
      if (id === "save") await p.click("#resume summary");
      else await p.click("#export");
      const [d] = await Promise.all([
        p.waitForEvent("download"),
        p.click("#" + id),
      ]);
      await d.saveAs(path.join(folder, file));
    }
    for (let lang of ["en", "zh"]) {
      let url = new URL(base);
      if (lang === "zh") url.searchParams.set("lang", "zh");
      await p.goto(url.href);
      await p.waitForSelector("#grid button:visible");
      assert.equal(await p.locator(".intro").count(), 0);
      assert.equal(
        await p.locator("header nav a.repo").getAttribute("href"),
        "https://github.com/dhtm6188-dot/TopSight-LaTeX",
      );
      const zh = lang === "zh";
      assert.equal(await p.textContent("#options .on"), zh ? "排版" : "Type");
      assert.equal(await p.textContent("#name"), zh ? "书页" : "Folio");
      assert.equal(await p.textContent("#tabs .on"), zh ? "正文" : "Body");
      assert.equal(
        await p
          .locator("#grid button:visible")
          .first()
          .getAttribute("aria-pressed"),
        "true",
      );
      assert(await p.locator("#type").isVisible());
      if (process.env.CAPTURE) {
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({
          path: "docs/studio-" + lang + ".png",
          fullPage: true,
        });
        await p.click("#export");
        await p
          .locator("#dlg")
          .screenshot({ path: "docs/export-" + lang + ".png" });
        await p.click("#close");
      }
      assert.equal(await p.locator("#swatches .swatch").count(), 7);
      for (const [n, hex] of ["#6E207C", "#006F91", "#906617"].entries()) {
        await click("swatches", n + 4);
        assert.equal(await p.textContent("#hex"), hex);
        assert.equal(
          await p
            .locator("#quick")
            .evaluate((el) =>
              el.style.getPropertyValue("--accent").toUpperCase(),
            ),
          hex,
        );
        await save("tex", lang + "-palette-" + n + ".tex");
      }
      await click("options", 3);
      assert.deepEqual(
        await p.locator("#lang").evaluate((el) => {
          const css = getComputedStyle(el);
          return [css.appearance, css.backgroundPositionX, css.paddingRight];
        }),
        ["none", "calc(100% - 11px)", "29px"],
      );
      await click("options", 4);
      await click("tabs", 1);
      assert.equal(
        await p.getAttribute("html", "lang"),
        lang === "en" ? "en" : "zh-CN",
      );
      assert.equal(await p.locator("#grid button").count(), 16);
      assert(
        (await p.textContent("#quick")).includes(
          lang === "en" ? "classroom question" : "课堂练习",
        ),
      );
      assert.equal(await p.locator("header button:visible").count(), 2);
      assert.equal(
        await p.locator('input[type=file][accept*="image"]').count(),
        0,
      );
      await p.fill("#univSearch", zh ? "清华" : "Tsinghua");
      await p.locator(".result").first().click();
      assert.equal(await p.textContent("#toneValue"), "#660874");
      assert.equal(await p.locator("#grid button:visible").count(), 6);
      await click("tabs", 3);
      if (process.env.CAPTURE) {
        await p.waitForSelector("#status", { state: "hidden" });
        await p.mouse.move(1, 1);
        await p.screenshot({
          path: "docs/colors-" + lang + ".png",
          fullPage: true,
        });
      }
      await p.fill("#univSearch", "人大");
      await p.locator(".result").first().click();
      assert.equal(await p.textContent("#toneValue"), "#AE0B2A");
      await click("tabs", 0);
      assert(!(await p.textContent("#quick")).includes("中国人民大学"));
      await p.click("#removeSchool");
      await p.reload();
      await p.waitForSelector("#type:visible");
      await save("skill", lang + "-skill.zip");
      await save("aiFile", lang + "-AI.txt");
      await save("tex", lang + ".tex");
      for (let i = 0; i < 16; i++) {
        if (i === 0 || i === 10) await click("collections", i === 0 ? 1 : 0);
        await click("grid", i);
        await click("tabs", i % 4);
        assert.equal(await p.textContent("#counter"), (i % 4) + 1 + " / 4");
      }
      await click("collections", 1);
      await click("grid", 4);
      await click("tabs", 3);
      assert.equal(
        await p
          .locator("#quick .head")
          .evaluate((el) => getComputedStyle(el).color),
        "rgb(255, 255, 255)",
      );
      await click("options", 1);
      await p.check("#lock");
      await p.fill("#nleft", "14");
      assert.equal(await p.inputValue("#right"), "14");
      await click("options", 2);
      await click("layouts", 2);
      await p.fill("#author", "Lin & Co");
      await p.click("#language");
      assert.equal(await p.inputValue("#author"), "Lin & Co");
      await p.click("#language");
      await click("options", 3);
      await p.fill("#pages", "19");
      await p.click(".skillAdvanced summary");
      await p.fill("#slug", "my-seminar");
      await save("skill", lang + "-custom.zip");
      await save("save", "template.json");
      await p.reload();
      await p.setInputFiles("#file", path.join(folder, "template.json"));
      await p.waitForFunction(
        () => document.querySelector("#author").value === "Lin & Co",
      );
      assert.equal(await p.inputValue("#pages"), "19");
      for (let w of [320, 390, 815, 1080, 1340]) {
        await p.setViewportSize({ width: w, height: 940 });
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          "Overflow " + w,
        );
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      "Both languages, 16 layouts, exports, imports and mobile widths passed.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
