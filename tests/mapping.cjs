const fs = require("node:fs"),
  assert = require("node:assert/strict");
const m = Function(
  fs.readFileSync("web/source-map.js", "utf8") + ";return sourceMap",
)();
const { initial, makeTex, switchTheme } = require("../web/engine.js");
const { templates } = require("../build.cjs");
const split = (s) => ({
  head: s.split("% BEGIN CONTENT")[0],
  tail: s.split("% END CONTENT")[1],
});
const t = templates();
for (let lang of ["zh", "en"]) {
  for (let i = 0; i < 16; i++) {
    const settings = initial(lang);
    switchTheme(settings, i);
    const tex = makeTex(settings, t),
      map = (s) => m.describe({ "main.tex": s }, "main.tex");
    const { probe, entries } = map(tex);
    const update = (s, r, newText) =>
      s.slice(0, r.start) + newText + s.slice(r.end);
    assert.equal(entries.length, 20);
    assert(!tex.includes("TSobj"));
    assert(probe["main.tex"].includes("TSobj"));
    for (let r of entries) {
      assert.equal(tex.slice(r.start, r.end), r.raw);
      const moved = m.replacement(r, { dx: 15.5, dy: -8.7 });
      const dest = update(tex, r, moved);
      const next = map(dest).entries[r.id];
      assert.equal(next.inner, r.inner);
      assert.equal(next.dx, 15.5);
      assert.equal(next.dy, -8.7);
      assert.equal(m.replacement(next, { dx: 0, dy: 0 }), r.raw);
      if (r.kind === "title") {
        const edit = m.coverEdits(split(dest), split(tex));
        assert(edit);
        assert.equal(m.applyCover(split(tex).head, edit), split(dest).head);
      }
    }
    assert.equal(m.coverEdits(split("% custom\n" + tex), split(tex)), null);
  }
}
console.log("32 templates, 640 reversible source transforms");
