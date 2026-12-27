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
}
module.exports = { build, templates };
