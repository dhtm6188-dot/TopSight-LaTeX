// Shared by the offline editor and the optional loopback compiler.
// Appended indices preserve all previous template.json files.
const studioThemes = [
  {
    id: "folio",
    en: "texgyrepagella",
    name: "Folio",
    cn: "书页",
    color: "#873f30",
  },
  {
    id: "spine",
    en: "texgyreheros",
    name: "Spine",
    cn: "侧签",
    color: "#254e76",
  },
  { id: "halo", name: "Halo", cn: "晨弧", color: "#096e64" },
  {
    id: "balance",
    en: "texgyretermes",
    cover: "center",
    name: "Balance",
    cn: "中轴",
    color: "#634979",
  },
  {
    id: "marker",
    en: "texgyreheros",
    name: "Marker",
    cn: "标记",
    color: "#a53c12",
  },
  { id: "nocturne", name: "Nocturne", cn: "夜读", color: "#0b7585" },
];
function edition(i) {
  return studioThemes[i - 10];
}
function themePreset(index) {
  const d = edition(index);
  return {
    color: d?.color || palette[0],
    en: d?.en || "lmsans10",
    cover: d?.cover || "left",
  };
}
function switchTheme(o, theme) {
  const prev = themePreset(o.theme),
    next = themePreset(theme);
  for (const k of Object.keys(next))
    if (
      o[k] === prev[k] &&
      (k !== "color" || !o.toneMode || o.toneMode === "theme")
    )
      o[k] = next[k];
  o.theme = theme;
}
const palette = [
  "#7d2233", "#23538b", "#266b56", "#505d75",
  "#6e207c", "#006f91", "#906617",
];
const presets = {
  zh: ["FandolSong", "FandolHei", "FandolKai", "FandolFang", "custom"],
  en: [
    "lmsans10",
    "lmroman10",
    "texgyretermes",
    "texgyreheros",
    "texgyrepagella",
    "custom",
  ],
  cover: ["left", "center", "band"],
  lang: ["en", "zh", "both"],
  ui: ["en", "zh"],
};
const ranges = {
  body: [8, 13, 0.1, 10],
  heading: [10, 18, 0.5, 13],
  leading: [1.1, 2, 0.05, 1.45],
  left: [4, 22, 0.5, 9],
  right: [4, 22, 0.5, 9],
  top: [0, 15, 0.5, 4],
  bottom: [0, 15, 0.5, 4],
  coverSize: [13, 26, 0.5, 20],
  subSize: [8, 16, 0.5, 12],
  shift: [0, 30, 0.5, 13],
  gap: [1, 12, 0.5, 5],
  metaSize: [8, 13, 0.5, 10],
};
const limits = {
  title: 52,
  subtitle: 55,
  author: 25,
  org: 35,
  foot: 12,
  short: 20,
  zhName: 48,
  enName: 48,
  focus: 200,
  slug: 52,
};
const defaults = {
  version: 3,
  toneMode: "theme",
  university: "",
  ui: "en",
  theme: 0,
  color: palette[0],
  lang: "en",
  pages: 12,
  cover: "left",
  zh: presets.zh[0],
  en: presets.en[0],
  zhName: "",
  enName: "",
  author: "",
  org: "",
  foot: "",
  short: "",
  focus: "",
  slug: "topsight-beamer",
  title: "Same mean, different spread",
  subtitle: "A closer look at sample standard deviation",
  ...Object.fromEntries(Object.entries(ranges).map(([k, v]) => [k, v[3]])),
};
function initial(ui) {
  return ui === "zh"
    ? {
        ...defaults,
        ui,
        lang: ui,
        title: "平均分相同，差异在哪里？",
        subtitle: "用两组成绩理解样本标准差",
      }
    : { ...defaults };
}
function validate(v) {
  const fail = () => {
    throw Error("Invalid template settings");
  };
  if (!v || ![1, 2, 3].includes(v.version)) fail();
  const o = { ...defaults };
  for (const k of Object.keys(defaults)) if (Object.hasOwn(v, k)) o[k] = v[k];
  if (o.version < 3) {
    o.ui = "zh";
    o.version = 3;
    o.pages = Number(o.pages);
    o.lang = { 中文: "zh", 英文: "en", 中英双语: "both" }[o.lang] || o.lang;
  }
  if (
    !Number.isInteger(o.theme) ||
    o.theme < 0 ||
    o.theme >= 10 + studioThemes.length ||
    !Number.isInteger(o.pages) ||
    o.pages < 3 ||
    o.pages > 80 ||
    typeof o.color !== "string" ||
    !/^#[a-fA-F0-9]{6}$/.test(o.color)
  )
    fail();
  // Old drafts may contain an uploaded image. Only migrate the palette.
  if (o.toneMode === "badge") o.toneMode = "manual";
  if (!["theme", "school", "alternate", "manual"].includes(o.toneMode)) fail();
  if (
    typeof o.university !== "string" ||
    !/^[a-z0-9]{0,16}$/.test(o.university)
  )
    fail();
  for (const [k, a] of Object.entries(presets)) if (!a.includes(o[k])) fail();
  for (const [k, [a, b]] of Object.entries(ranges))
    if (!Number.isFinite(o[k]) || o[k] < a || o[k] > b) fail();
  for (const [k, n] of Object.entries(limits))
    if (
      typeof o[k] !== "string" ||
      o[k].length > n ||
      /[\x00-\x1f\x7f]/.test(o[k])
    )
      fail();
  for (const k of ["zh", "en"])
    if (
      o[k] === "custom" &&
      !/^[\p{L}\p{N}][\p{L}\p{N} -]{0,47}$/u.test(o[k + "Name"].trim())
    )
      throw Error("Invalid font name");
  return o;
}
function rgb(h) {
  return h
    .slice(1)
    .match(/../g)
    .map((z) => parseInt(z, 16));
}
function tint(c, x) {
  return (
    "#" +
    rgb(c)
      .map((z) =>
        Math.round(z * x)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
function lum(h) {
  return rgb(h)
    .map((z) => z / 255)
    .map((z) => (z <= 0.04045 ? z / 12.92 : ((z + 0.055) / 1.055) ** 2.4))
    .reduce((a, z, i) => a + z * [0.2126, 0.7152, 0.0722][i], 0);
}
function ink(c) {
  while (lum(c) > 0.17) c = tint(c, 0.94);
  return [c, c === palette[0] ? "#5c0c14" : tint(c, 0.71)];
}
function esc(v) {
  return v.replace(
    /[\\%&#_{}$^~]/g,
    (s) =>
      ({
        "\\": "\\textbackslash{}",
        "^": "\\textasciicircum{}",
        "~": "\\textasciitilde{}",
      })[s] || "\\" + s,
  );
}
function sample(o) {
  if (o.ui === "en")
    return {
      title: o.title || "Presentation title",
      subtitle: o.subtitle,
      author: o.author || "Presenter",
      org: o.org || "Statistics seminar",
      foot: o.foot || "Seminar",
      short: o.short || "Sample variation",
    };
  return {
    title: o.title || "汇报标题",
    subtitle: o.subtitle,
    author: o.author || "汇报人",
    org: o.org || "统计学课堂",
    foot: o.foot || "课堂汇报",
    short: o.short || "样本标准差",
  };
}
function fonts(o) {
  const zh = o.zh === "custom" ? "FandolSong" : o.zh,
    en = o.en === "custom" ? "lmsans10" : o.en;
  let s = "";
  for (const family of ["main", "sans"]) {
    for (const k of ["zh", "en"]) {
      const cn = k === "zh",
        nm = o[k + "Name"].trim(),
        cmd = "\\set" + (cn ? "CJK" : "") + family + "font";
      const standard = cn
        ? cmd + "[AutoFakeBold=2.5]{" + zh + "-Regular.otf}"
        : cmd +
          "[BoldFont=" +
          en +
          "-bold.otf,ItalicFont=" +
          en +
          "-" +
          (en === "lmsans10" ? "oblique" : "italic") +
          ".otf]{" +
          en +
          "-regular.otf}";
      s +=
        (o[k] === "custom"
          ? "\\IfFontExistsTF{" +
            nm +
            "}{" +
            cmd +
            (cn ? "[AutoFakeBold=2.5]" : "") +
            "{" +
            nm +
            "}}{\\typeout{TOPSIGHT-FALLBACK-" +
            k +
            "}" +
            standard +
            "}"
          : standard) + "\n";
    }
  }
  return s;
}
function makeTex(settings, templates) {
  const o = validate(settings),
    [a, d] = ink(o.color),
    x = sample(o),
    sz = (n) =>
      "\\fontsize{" +
      n +
      "}{" +
      Number((n * o.leading).toFixed(2)) +
      "}\\selectfont";
  const design = edition(o.theme);
  const left = o.left + (design?.id === "spine" ? 11 : 0);
  const stock = [
    "",
    "",
    "Madrid",
    "CambridgeUS",
    "Warsaw",
    "Berlin",
    "Darmstadt",
    "Singapore",
    "Pittsburgh",
    "Szeged",
  ][o.theme];
  const style = design
    ? "% TopSight / " + design.name
    : stock
      ? "\\usetheme{" + stock + "}"
      : templates.base;
  const extra = design
    ? [
        "\\newcommand{\\TSleft}{" +
          left +
          "mm}\\newcommand{\\TSright}{" +
          o.right +
          "mm}",
        templates.studio,
        templates[design.id],
      ]
    : stock
      ? [
          templates.stock,
          stock === "Warsaw"
            ? templates.warsaw
            : "\\setbeamercolor{frametitle}{fg=deepred,bg=footgray}",
          templates[
            [2, 3].includes(o.theme)
              ? "three"
              : [7, 8].includes(o.theme)
                ? "quiet"
                : "split"
          ],
        ]
      : [o.theme === 0 ? templates.classic : templates.minimal];
  let t = [
    "% !TEX program = xelatex",
    "% TopSight LaTeX | Run XeLaTeX twice.",
    templates.packages,
    style,
    "\\usefonttheme{professionalfonts}",
    fonts(o),
    templates.colors,
    ...extra,
    design
      ? templates.commands
          .replaceAll("{deepred}", "{tsaccent}")
          .replaceAll("{warmgray}", "{tsmute}")
          .replaceAll("{ink}", "{tstone}")
      : templates.commands,
  ].join("\n");
  const content = templates["example." + o.ui];
  const band = o.cover === "band",
    align = o.cover === "center" ? "\\centering" : "\\raggedright";
  t = t
    .replace("Venue / Year", "")
    .replace("[10pt,aspectratio", "[10pt,t,aspectratio")
    .replaceAll("{125,34,51}", "{" + rgb(a) + "}")
    .replaceAll("{92,12,20}", "{" + rgb(d) + "}")
    .replaceAll("\\fontsize{9.2}{13}\\selectfont", sz(o.body))
    .replace(
      /\\fontsize\{(15|11|12)\}\{(17|11|14)\}\\selectfont/g,
      sz(o.heading),
    )
    .replace(
      "text margin left=0.82cm,text margin right=0.82cm",
      "text margin left=" + left + "mm,text margin right=" + o.right + "mm",
    )
    .replace("\\hspace*{-0.82cm}%", "\\hspace*{-" + o.left + "mm}%")
    .replace("\\hspace*{-0.92cm}%", "\\hspace*{-" + (o.right + 1) + "mm}%")
    .replace(/at \(0\.(?:75|82)cm,\s*0.35cm\)/, "at (" + o.left + "mm,0.35cm)")
    .replace("\\linespread{1.02}", "\\linespread{1}")
    .replace("\\begin{itemize}\n", "\\begin{itemize}\n  " + sz(o.body) + "\n");
  t +=
    "\n% Typography and vertical content insets\n" +
    "\\setbeamerfont{itemize/enumerate body}{size=" +
    sz(o.body) +
    "}\n" +
    "\\addtobeamertemplate{frametitle}{}{\\vspace*{" +
    o.top +
    "mm}}\n" +
    "\\addtobeamertemplate{footline}{\\vskip" +
    o.bottom +
    "mm}{}\n" +
    "\\setbeamercolor{tsband}{fg=white,bg=deepred}\n\\date{}\n% END STYLE\n% METADATA\n";
  for (const k of ["title", "subtitle", "author", "institute"])
    t += "\\" + k + "{" + esc(x[k === "institute" ? "org" : k]) + "}\n";
  t +=
    "\\renewcommand{\\footerleft}{" +
    esc(x.foot) +
    "}\n\\renewcommand{\\footermid}{" +
    esc(x.short) +
    "}\n";
  t +=
    "% LOCKED COVER\n\\setbeamertemplate{title page}{%\n\\noindent\\begin{minipage}{\\linewidth}\n" +
    align +
    "\n";
  if (design) t += "\\TScover\n";
  if (band) t += "\\begin{beamercolorbox}[wd=\\linewidth,sep=3mm]{tsband}\n";
  const gap = "\\vspace*{" + o.gap + "mm}\n";
  const titleColor =
    o.university && !band
      ? design
        ? "\\color{tsaccent}"
        : "\\color{deepred}"
      : "";
  t += "{" + titleColor + sz(o.coverSize) + "\\bfseries\\inserttitle\\par}\n";
  if (x.subtitle) t += gap + "{" + sz(o.subSize) + "\\insertsubtitle\\par}\n";
  t += band
    ? "\\end{beamercolorbox}\n"
    : gap +
      (design ? "{\\color{tsaccent}\\rule{" : "{\\color{deepred}\\rule{") +
      (o.cover === "center" ? "0.3" : "1") +
      "\\linewidth}{0.7pt}\\par}\n";
  t +=
    gap +
    "{" +
    sz(o.metaSize) +
    "\\insertauthor\\par\\insertinstitute\\par}\n\\end{minipage}%\n}\n";
  t +=
    "\\begin{document}\n\\begin{frame}[plain,t]\n\\vspace*{" +
    o.shift +
    "mm}\n\\titlepage\n\\end{frame}\n\n";
  return t + content;
}
if (typeof module !== "undefined")
  module.exports = {
    makeTex,
    defaults,
    ranges,
    validate,
    initial,
    edition,
    studioThemes,
    themePreset,
    switchTheme,
  };
