const fs = require("node:fs"),
  path = require("node:path");
const read = (f) => fs.readFileSync(path.join(__dirname, "web", f), "utf8");
function templates() {
  const files = fs
    .readdirSync(path.join(__dirname, "web", "tex"))
    .filter((n) => n.endsWith(".tex"))
    .sort();
  return Object.fromEntries(
    files.map((n) => [n.slice(0, -4), read("tex/" + n)]),
  );
}
function build() {
  let page = read("index.html").replace("/* STYLES */", () =>
    read("style.css"),
  );
  const scripts = [
    "const universityList=" + read("universities.json") + ";",
    "const fragments=" + JSON.stringify(templates()) + ";",
    ...["engine", "zip", "copy", "colour", "schools", "client"].map((f) =>
      read(f + ".js"),
    ),
  ];
  return page.replace("/* APP */", () =>
    scripts.join("\n").replace(/<\/script/gi, "<\\/script"),
  );
}
if (require.main === module) {
  fs.mkdirSync("site-build", { recursive: true });
  fs.writeFileSync("site-build/index.html", build());
  for (const dir of ["slides", "assets", "examples"])
    fs.mkdirSync("site-build/" + dir, { recursive: true });
  const sources = {};
  for (const name of ["Same-Mean-Different-Spread", "Table-Layout"]) {
    sources[name] = fs.readFileSync("examples/" + name + ".tex", "utf8");
    for (const ext of [".tex", ".pdf"])
      fs.copyFileSync(
        "examples/" + name + ext,
        "site-build/examples/" + name + ext,
      );
  }
  for (const name of [
    "page-1",
    "page-2",
    "page-3",
    "page-4",
    "page-5",
    "page-6",
    "table-2",
  ])
    fs.copyFileSync(
      "docs/demo/" + name + ".png",
      "site-build/slides/" + name + ".png",
    );
  for (const file of [
    "lib/codemirror.js",
    "lib/codemirror.css",
    "mode/stex/stex.js",
    "LICENSE",
  ])
    fs.copyFileSync(
      "vendor/codemirror/" + file,
      "site-build/assets/" + path.basename(file),
    );
  const demo = read("demo.html").replace("DEMO_SOURCES", () =>
    JSON.stringify(sources).replaceAll("<", "\\u003c"),
  );
  fs.writeFileSync("site-build/editor.html", demo);
}
module.exports = { build, templates };
