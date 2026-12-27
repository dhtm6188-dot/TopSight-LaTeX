// Accept only structured settings. Never compile submitted TeX.
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  http = require("node:http");
const { randomBytes } = require("node:crypto"),
  { execFile } = require("node:child_process"),
  run = require("node:util").promisify(execFile);
const { makeTex } = require("./web/engine.js"),
  { build, templates: load } = require("./build.cjs");
const templates = load();
const html = build(),
  key = randomBytes(24).toString("hex");
let busy = false,
  lastRequest = Date.now(),
  addr,
  previous,
  previousResult;
async function compile(tex) {
  const cacheKey = tex;
  if (cacheKey === previous) return previousResult;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "topsight-preview-"));
  const options = {
    cwd: dir,
    timeout: 24000,
    env: {
      PATH: process.env.PATH,
      LANG: "en_US.UTF-8",
      HOME: dir,
      openin_any: "p",
      openout_any: "p",
      TEXMFOUTPUT: dir,
      TEXMFHOME: path.join(dir, "texmf"),
      TEXMFVAR: path.join(dir, "cache"),
    },
  };
  try {
    fs.writeFileSync(
      path.join(dir, "main.tex"),
      tex.replace(
        "\\begin{document}",
        "\\begin{document}\n\\renewcommand{\\inserttotalframenumber}{4}",
      ),
    );
    await run(
      "xelatex",
      [
        "-no-shell-escape",
        "-interaction=nonstopmode",
        "-halt-on-error",
        "main.tex",
      ],
      options,
    );
    const log = fs.readFileSync(path.join(dir, "main.log"), "utf8");
    // SVG keeps the compiled glyph paths sharp at any display scale.
    let format = "svg+xml",
      imgs = [];
    try {
      for (let page = 1; page <= 4; page++) {
        const file = "page-" + page + ".svg";
        await run(
          "pdftocairo",
          ["-svg", "-f", String(page), "-l", String(page), "main.pdf", file],
          options,
        );
        const svg = fs.readFileSync(path.join(dir, file));
        if (!svg.includes("<svg") || !svg.includes("</svg>"))
          throw Error("invalid svg");
        imgs.push(svg.toString("base64"));
      }
    } catch {
      format = "png";
      await run(
        "pdftoppm",
        ["-scale-to", "3200", "-png", "main.pdf", "p"],
        options,
      );
      imgs = fs
        .readdirSync(dir)
        .filter((f) => /^p-\d+\.png$/.test(f))
        .sort()
        .map((f) => fs.readFileSync(path.join(dir, f), "base64"));
    }
    if (imgs.length !== 4) throw Error("pages");
    const notes = [];
    if (/TOPSIGHT-FALLBACK-zh/.test(log)) notes.push("zh");
    if (/TOPSIGHT-FALLBACK-en/.test(log)) notes.push("en");
    if (/Missing character/.test(log)) notes.push("glyph");
    if (/Overfull \\[hv]box/.test(log)) notes.push("overflow");
    previous = cacheKey;
    previousResult = { imgs, notes, format };
    return previousResult;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const server = http.createServer(async (req, res) => {
  const reply = (status, msg, type = "text/plain") => {
    res.writeHead(status, {
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; font-src data:; base-uri 'none'; frame-ancestors 'none'",
    });
    res.end(msg);
  };
  if (req.headers.host !== addr || !req.url.startsWith("/" + key + "/"))
    return reply(404, "");
  if (req.method === "GET" && req.url.split("?")[0] === "/" + key + "/") {
    lastRequest = Date.now();
    return reply(
      200,
      html.replace('data-local="off"', 'data-local="on"'),
      "text/html",
    );
  }
  if (
    req.url !== "/" + key + "/preview" ||
    req.method !== "POST" ||
    req.headers.origin !== "http://" + addr ||
    req.headers["content-type"] !== "application/json"
  )
    return reply(403, "");
  if (busy) return reply(429, "");
  let text = "",
    src,
    model;
  try {
    for await (const chunk of req) {
      if (text.length + chunk.length > 16000) return reply(413, "");
      text += chunk.toString("latin1");
    }
    model = JSON.parse(Buffer.from(text, "latin1").toString("utf8"));
    src = makeTex(model, templates);
  } catch {
    return reply(400, "");
  }
  if (busy) return reply(429, "");
  busy = true;
  lastRequest = Date.now();
  try {
    reply(200, JSON.stringify(await compile(src)), "application/json");
  } catch (e) {
    console.warn("Preview failed", e.code || e.message.slice(0, 15));
    reply(422, "");
  } finally {
    busy = false;
  }
});
server.listen(0, "127.0.0.1", () => {
  addr = "127.0.0.1:" + server.address().port;
  const url = "http://" + addr + "/" + key + "/";
  console.log(url);
  console.log("Local preview only. Press Ctrl+C to stop.");
});
setInterval(() => {
  if (!busy && Date.now() - lastRequest > 2 * 60 * 60 * 1000) server.close();
}, 60000).unref();
