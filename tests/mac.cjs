const assert = require("node:assert/strict"),
  { makeTex, validate, initial } = require("../web/engine.js"),
  { build, templates } = require("../build-mac.cjs");
const source = templates();
for (let ui of ["en", "zh"]) {
  for (let i = 0; i < 16; i++) {
    const o = {
      ...initial(ui),
      theme: i,
      cover: ["band", "center", "left"][i % 3],
      body: 11,
      leading: 1.5,
      author: "A_B & #1",
      left: 13,
      right: 10,
    };
    const t = makeTex(o, source);
    assert.ok(t.includes("\\author{A\\_B \\& \\#1}"));
    assert.ok(t.includes("\\fontsize{11}{16.5}"));
    assert.ok(
      t.includes(
        "text margin left=" +
          (i === 11 ? 24 : 13) +
          "mm,text margin right=10mm",
      ),
    );
    assert.ok(t.includes(ui === "en" ? "A classroom question" : "课堂练习"));
    assert.equal(t.match(/\\begin\{frame\}/g).length, 4);
    if (i === 4)
      assert.ok(t.includes("frametitle right}{fg=white,bg=deepred}"));
  }
}
assert.equal(validate({ version: 1, pages: "10", lang: "英文" }).lang, "en");
for (let change of [
  { theme: 16 },
  { body: "11" },
  { zh: "custom", zhName: "invalid{font}" },
  { lang: "missing" },
  { pages: 99 },
])
  assert.throws(() => validate({ ...initial("en"), ...change }));
const page = build();
assert(!page.includes("/* APP */"));
assert(!/<(?:script|link)[^>]*(?:src|href)=["']https?:/i.test(page));
assert.equal(
  page,
  require("node:fs").readFileSync("studio.html", "utf8"),
);
console.log("32 template combinations and page build passed.");

const clean = validate({
  ...initial("zh"),
  schoolName: "Old name",
  logo: "obsolete",
  toneMode: "badge",
  university: "ruc",
  color: "#ae0b2a",
});
assert(!Object.hasOwn(clean, "logo") && !Object.hasOwn(clean, "schoolName"));
assert(!makeTex(clean, source).includes("Old name"));
assert(!page.includes("官网图") && !page.includes("campus-logo"));
const schools = require("../web/universities.json");
assert.equal(new Set(schools.map((u) => u.id)).size, 112);
for (const school of schools) assert.match(school.tone.hex, /^#[a-f0-9]{6}$/);
assert.equal(schools.find((u) => u.id === "ruc").tone.hex, "#ae0b2a");
assert.equal(schools.find((u) => u.id === "tsinghua").tone.hex, "#660874");

const englishDemo = makeTex({ ...initial("en"), theme: 10 }, {
  ...source,
  "example.en": source["demo.en"],
});
assert.equal(englishDemo.match(/\\begin\{frame\}/g).length, 6);
assert.doesNotMatch(englishDemo, /\p{Script=Han}/u);
assert.ok(englishDemo.includes("\\subhead{A classroom question}"));
assert.ok(englishDemo.includes("\\begin{tikzpicture}[x=0.275cm"));
assert.ok(englishDemo.includes("\\begin{tabular*}"));
