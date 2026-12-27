const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const base = process.env.STUDIO_URL || "http://127.0.0.1:49181/";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
  });
  try {
    const p = await browser.newPage({ viewport: { width: 1480, height: 865 } });
    const problems = [];
    p.on("pageerror", (e) => problems.push(e.message));
    p.on("response", (res) => {
      if (res.status() >= 400) problems.push(res.url());
    });
    p.on("request", (r) => {
      if (
        r.method() !== "GET" ||
        new URL(r.url()).origin !== new URL(base).origin
      )
        problems.push(r.method() + " " + r.url());
    });
    p.setDefaultTimeout(12000);
    for (const zh of [false, true]) {
      await p.goto(base + (zh ? "?lang=zh" : ""));
      const href = await p.locator("#editorDemo").getAttribute("href");
      assert.equal(href, "./editor.html" + (zh ? "?lang=zh" : ""));
      await p.goto(new URL(href, base).href);
      await p.waitForSelector(".CodeMirror");
      const click = (id) => p.click("#" + id);
      const shot = async (n) => {
        if (process.env.CAPTURE)
          await p.screenshot({ path: process.env.V + "/public-" + n + ".png" });
      };
      const slide = async (n) => {
        await p.waitForFunction(
          (n) =>
            document.querySelector("#count").textContent === n + " / 6" &&
            document.querySelector("#slide").naturalWidth > 900,
          n,
        );
        assert.equal((await p.locator(".current").count()) > 0, true);
      };
      await slide(2);
      await shot(zh ? "zh" : "en");
      assert.equal(
        await p.locator("html").getAttribute("lang"),
        zh ? "zh-CN" : "en",
      );
      await click("prev");
      await slide(1);
      for (let i = 2; i <= 6; i++) {
        await click("next");
        await slide(i);
      }
      await click("compare");
      await click("apply");
      await slide(2);
      assert.match(await p.getAttribute("#slide", "src"), /table-2/);
      for (const type of ["tex", "pdf"]) {
        const [d] = await Promise.all([
          p.waitForEvent("download"),
          click(type),
        ]);
        assert.deepEqual(
          fs.readFileSync(await d.path()),
          fs.readFileSync("examples/Table-Layout." + type),
        );
      }
      await click("undo");
      await slide(2);
      assert.match(await p.getAttribute("#pdf", "href"), /Same-Mean/);
      await click("language");
      await click("language");
      for (const width of [1024, 820, 390, 320, 1480]) {
        await p.setViewportSize({ width, height: 865 });
        await p.waitForTimeout(150);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          "Overflow " + width,
        );
        if (width === 390) {
          await p.evaluate(() => scrollTo(0, 0));
          await shot(zh ? "zh-mobile" : "en-mobile");
        }
      }
    }
    assert.deepEqual(problems, []);
    console.log(
      "Editor demo pages, change, undo, English/Chinese, downloads and widths passed.",
    );
  } finally {
    await browser.close();
  }
})();
