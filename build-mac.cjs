// Mac editor entry point. The static site is built separately by build.cjs.
const fs = require("node:fs"),
  path = require("node:path");
const file = (n) => fs.readFileSync(path.join(__dirname, n), "utf8");
const web = (f) => file("web/" + (["index.html", "client.js"].includes(f) ? "mac/" : "") + f);
function templates() {
  const files = fs
    .readdirSync(path.join(__dirname, "web/tex"))
    .filter((n) => n.endsWith(".tex"))
    .sort();
  return Object.fromEntries(
    files.map((n) => [n.slice(0, -4), web("tex/" + n)]),
  );
}
function build() {
  const cm = [
    "lib/codemirror",
    "mode/stex/stex",
    "addon/dialog/dialog",
    "addon/search/searchcursor",
    "addon/search/search",
    "addon/edit/matchbrackets",
    "addon/edit/closebrackets",
    "addon/selection/active-line",
    "addon/comment/comment",
  ];
  const scripts = [
    "const universityList=" + web("universities.json") + ";",
    "const fragments=" + JSON.stringify(templates()) + ";",
    ...[
      "engine",
      "zip",
      "copy",
      "colour",
      "schools",
      "source-map",
      "hitboxes",
      "editor",
      "client",
    ].map((n) =>
      n === "editor"
        ? web("editor.js")
            .replace("/* ASSISTANT */", () => web("assistant.js"))
            .replace("/* INTERACTION */", () => web("interaction.js"))
        : web(n + ".js"),
    ),
  ];
  return web("index.html")
    .replace('data-local="off"', 'data-local="on"')
    .replace(
      "/* STYLES */",
      () =>
        web("style.css") +
        "\n" +
        web("editor.css") +
        "\n" +
        web("interaction.css") +
        "\n" +
        web("assistant.css"),
    )
    .replace(
      "<style>",
      () =>
        ["lib/codemirror", "addon/dialog/dialog"]
          .map(
            (n) =>
              '<link rel="stylesheet" href="vendor/codemirror/' + n + '.css">',
          )
          .join("\n") + "<style>",
    )
    .replace(
      "<script>/* APP */</script>",
      () =>
        web("editor.html").replace("<!-- ASSISTANT -->", () =>
          web("assistant.html"),
        ) +
        web("assistant-dialog.html") +
        cm
          .map((n) => '<script src="vendor/codemirror/' + n + '.js"></script>')
          .join("\n") +
        "<script>" +
        scripts.join("\n").replace(/<\/script/gi, "<\\/script") +
        "</script>",
    );
}
if (require.main === module)
  fs.writeFileSync(path.join(__dirname, "studio.html"), build());
module.exports = { build, templates };
