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
      viewport: { width: 1340, height: 1070 },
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
      await p.waitForSelector("#grid button");
      assert.equal(
        await p.getAttribute("html", "lang"),
        lang === "en" ? "en" : "zh-CN",
      );
      assert.equal(await p.locator("#grid button").count(), 10);
      assert(
        (await p.textContent("#quick")).includes(
          lang === "en" ? "classroom question" : "课堂练习",
        ),
      );
      if (process.env.CAPTURE)
        await p.screenshot({
          path: "docs/studio-" + lang + ".png",
          fullPage: true,
        });
      await save("skill", lang + "-skill.zip");
      await save("zip", lang + "-bundle.zip");
      await save("tex", lang + ".tex");
      for (let i = 0; i < 10; i++) {
        await click("grid", i);
        await click("tabs", i % 4);
        assert.equal(await p.textContent("#counter"), (i % 4) + 1 + " / 4");
      }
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
        await p.setViewportSize({ width: w, height: 1070 });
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
      "Both languages, 10 layouts, exports, imports and mobile widths passed.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
