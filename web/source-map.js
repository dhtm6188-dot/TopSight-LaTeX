// Match self-contained source ranges only. Offsets are UTF-16 indices, just like CodeMirror.
const sourceMap = (() => {
  const open =
    /\\special\{pdf:btrans matrix 1 0 0 1 (-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)\}/g;
  const close = "\\special{pdf:etrans}";
  const sizeStart = /^\{\\fontsize\{([\d.]+)\}\{[\d.]+\}\\selectfont /;
  const number = (v) => String(Math.round(v * 1000) / 1000);
  const mark = (id) => "\\special{pdf:literal direct /TSobj" + id + " BMC}";
  const endMark = "\\special{pdf:literal direct EMC}";
  function mask(src) {
    return src.replace(/(?<!\\)%[^\n]*/g, (m) => " ".repeat(m.length));
  }
  function matchingBrace(s, pos) {
    let d = 1;
    for (let i = pos + 1; i < s.length; i++) {
      if (s[i] === "\\") {
        i++;
        continue;
      }
      if (s[i] === "{") d++;
      if (s[i] === "}" && !--d) return i;
    }
    return -1;
  }
  function balanced(s) {
    let depth = 0;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === "\\") {
        i++;
        continue;
      }
      if (s[i] === "{") depth++;
      if (s[i] === "}" && --depth < 0) return false;
    }
    return depth === 0;
  }
  function clean(s) {
    return s
      .normalize("NFKC")
      .replace(/[\s\u200b·•]/g, "")
      .toLowerCase();
  }
  function plain(s) {
    return s
      .replace(/\\([#%&_$])/g, "$1")
      .replace(
        /\\(?:textbf|textit|emph|hl|alert|textrm|textsf|texttt|textnormal|smallgray)\s*\{/g,
        "",
      )
      .replace(/\\[A-Za-z]+(\[[^\]]*\])?/g, " ")
      .replace(/[{}$~]/g, "");
  }
  function describe(files, main) {
    const entries = [],
      probe = { ...files };
    let length = 0;
    const beamer = /\\documentclass(?:\[[^\]]*\])?\s*\{beamer\}/.test(
      mask(files[main]),
    );
    for (const file of Object.keys(files)) {
      if (!/\.(tex|ltx)$/i.test(file) || typeof files[file] !== "string")
        continue;
      const src = files[file];
      length += src.length;
      if (length > 1500000) break;
      const scans = mask(src);
      const lines = scans.split("\n"),
        all = [];
      let offset = 0;
      const begins = scans.indexOf("\\begin{document}");
      const head = begins < 0 ? 0 : begins;
      let startBody = head;
      function add(start, end, kind, frame = -1) {
        while (start < end && /\s/.test(scans[start])) start++;
        while (end > start && /\s/.test(scans[end - 1])) end--;
        if (
          end <= start ||
          end - start > 40000 ||
          entries.length + all.length >= 2200
        )
          return;
        const raw = src.slice(start, end);
        if (
          !balanced(scans.slice(start, end)) ||
          /\\(?:verb\b|footnote\b|label\b|hypertarget\b|href\b|pause\b|write\b|only\b|onslide\b|uncover\b)/.test(
            raw,
          )
        )
          return;
        let inner = raw,
          dx = 0,
          dy = 0,
          wrap = 0;
        const hit = inner.match(new RegExp("^" + open.source));
        if (hit && inner.endsWith(close)) {
          dx = Number(hit[1]);
          dy = -Number(hit[2]);
          wrap = hit[0].length;
          inner = inner.slice(wrap, -close.length);
        }
        if (/\\special\s*\{/.test(inner)) return;
        let leading = "",
          trailing = "";
        const bullet = inner.match(/^\\item(?:<[^>]*>)?(?:\[[^\]]*\])?\s*/);
        if (kind === "item" && bullet) {
          leading = bullet[0];
          inner = inner.slice(leading.length);
          wrap += leading.length;
        }
        if (
          kind === "credit" &&
          inner.startsWith("\\source{") &&
          inner.endsWith("}")
        ) {
          leading = "\\source{";
          trailing = "}";
          inner = inner.slice(leading.length, -1);
          wrap += leading.length;
        }
        let size = null;
        const sz = inner.match(sizeStart);
        if (sz && inner.endsWith("}")) {
          size = +sz[1];
          wrap += sz[0].length;
          inner = inner.slice(sz[0].length, -1);
        }
        if (!inner.trim()) return;
        if (/\\(?:includegraphics|fig)\*?(?:\[|\{)/.test(inner)) kind = "image";
        if (
          /\\(?:\[|begin\{(?:equation|displaymath|align|gather|multline)\*?\})/.test(
            inner,
          )
        )
          kind = "math";
        if (/\\begin\{(?:tabular|tabularx)\*?\}/.test(inner)) kind = "table";
        const text = plain(inner);
        const editable =
          !/[\\$#{}%&^_~]/.test(inner) &&
          !["math", "table", "image"].includes(kind);
        all.push({
          file,
          start,
          end,
          kind,
          raw,
          inner,
          dx,
          dy,
          wrap,
          leading,
          trailing,
          size,
          frame,
          editable,
          text,
        });
      }
      // Only the actual metadata command is editable, never a title-use macro.
      const metadata =
        /\\(title|subtitle|author|institute)(?:\[[^\]]*\])?\s*\{/g;
      for (const m of scans.slice(0, head).matchAll(metadata)) {
        const a = m.index + m[0].length - 1,
          b = matchingBrace(scans, a);
        if (b > a && b < head) add(a + 1, b, m[1], 0);
      }
      let frame = -1,
        inFrame = false,
        skip = "",
        endBlock = "",
        blockStart = 0,
        blockType = "";
      let para = null;
      function flush() {
        if (para) {
          add(para.start, para.end, "text", para.frame);
          para = null;
        }
      }
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i],
          trim = line.trim(),
          base = offset,
          a = base + line.search(/\S|$/),
          z = base + line.trimEnd().length;
        offset += line.length + 1;
        if (a < startBody) continue;
        if (skip) {
          if (trim.includes("\\end{" + skip + "}")) skip = "";
          continue;
        }
        if (endBlock) {
          if (trim.includes(endBlock)) {
            add(blockStart, z, blockType, frame);
            endBlock = "";
          }
          continue;
        }
        if (!trim || trim.startsWith("\\end{document}")) {
          flush();
          continue;
        }
        const env = trim.match(/^\\begin\{([^}]+)\}/);
        if (
          env &&
          /^(verbatim\*?|lstlisting|minted|tikzpicture|pgfpicture|axis|semiverbatim|filecontents\*?|comment)$/.test(
            env[1],
          )
        ) {
          flush();
          if (!trim.includes("\\end{" + env[1] + "}")) skip = env[1];
          continue;
        }
        if (env?.[1] === "frame") {
          flush();
          inFrame = true;
          frame++;
          if (trim.includes("\\end{frame}")) inFrame = false;
        }
        if (trim.startsWith("\\end{frame}")) {
          flush();
          inFrame = false;
          continue;
        }
        const title = trim.match(
          /^\\(?:begin\{frame\}|frametitle|framesubtitle|chapter|section|subsection|subsubsection|subhead|eqnote|formulanote)\*?(?:<[^>]+>)?(?:\[[^\]]*\])?\s*\{/,
        );
        if (title) {
          flush();
          const start = a + title[0].length - 1,
            b = matchingBrace(scans, start);
          if (b > start && b <= z) {
            add(
              start + 1,
              b,
              /\\(?:begin|frametitle|framesubtitle)/.test(title[0])
                ? "heading"
                : /\\(?:section|chapter|subsection|subsubsection)/.test(
                      title[0],
                    )
                  ? "section"
                  : "label",
              frame,
            );
          }
          continue;
        }
        if (beamer && file === main && !inFrame) continue;
        const strip = trim
          .replace(new RegExp("^" + open.source), "")
          .replace(sizeStart, "");
        if (/^\\source\{/.test(strip)) {
          flush();
          add(a, z, "credit", frame);
          continue;
        }
        const block = strip.match(
          /^\\begin\{(tabularx|tabular\*?|equation\*?|align\*?|gather\*?|displaymath|multline\*?)\}/,
        );
        if (block || strip.startsWith("\\[") || strip.startsWith("$$")) {
          flush();
          blockStart = a;
          blockType =
            block && block[1].startsWith("tabular") ? "table" : "math";
          endBlock = block
            ? "\\end{" + block[1] + "}"
            : strip.startsWith("$$")
              ? "$$"
              : "\\]";
          if (strip.includes(endBlock, 2)) {
            add(a, z, blockType, frame);
            endBlock = "";
          }
          continue;
        }
        if (
          /^\\(?:begin|end|documentclass|usepackage|set|new|renew|def|provide|input|include(?!graphics)|bibliography|bibliographystyle|vspace|hspace|vfill|centering|ragged|maketitle|titlepage|tableofcontents|label|toprule|bottomrule|midrule|caption|section|chapter|footnote|smallskip|bigskip|medskip|newpage|clearpage|pause|par\b)/.test(
            strip,
          )
        ) {
          flush();
          continue;
        }
        if (/^\\item\b/.test(strip)) {
          flush();
          const hit = strip.match(/^\\item(?:<[^>]*>)?(?:\[[^\]]*\])?\s*/);
          if (hit && hit[0].length < trim.length) add(a, z, "item", frame);
          continue;
        }
        if (/^\\(?:includegraphics|fig)(?:\*|\[|\{)/.test(strip)) {
          flush();
          add(a, z, "image", frame);
          continue;
        }
        if (
          (strip.startsWith("\\") &&
            !/^\\(?:hl|textbf|textit|emph|alert|textsf|textrm|texttt|smallgray|textnormal)\b/.test(
              strip,
            )) ||
          strip.startsWith("}") ||
          strip.startsWith("{") ||
          strip.includes("&") ||
          strip.includes("\\end{") ||
          strip.includes("\\begin{")
        ) {
          flush();
          continue;
        }
        if (para && para.end < base - 1) flush();
        if (!para) para = { start: a, end: z, frame };
        else para.end = z;
        if (
          trim.endsWith(close) ||
          trim.endsWith("\\\\") ||
          trim.endsWith("\\par") ||
          strip.startsWith("\\hl")
        )
          flush();
      }
      flush();
      let cursor = 0,
        out = "";
      for (const r of all.sort((a, b) => a.start - b.start)) {
        if (cursor > r.start) continue;
        r.id = entries.length;
        entries.push(r);
        out += src.slice(cursor, r.start) + mark(r.id) + r.raw + endMark;
        cursor = r.end;
      }
      probe[file] = out + src.slice(cursor);
    }
    return { entries, probe, beamer };
  }
  function replacement(
    r,
    { dx = r.dx, dy = r.dy, inner = r.inner, size = r.size } = {},
  ) {
    let text = inner;
    if (size)
      text =
        "{\\fontsize{" +
        number(size) +
        "}{" +
        number(size * 1.28) +
        "}\\selectfont " +
        text +
        "}";
    text = (r.leading || "") + text + (r.trailing || "");
    if (Math.abs(dx) < 0.005 && Math.abs(dy) < 0.005) return text;
    return (
      "\\special{pdf:btrans matrix 1 0 0 1 " +
      number(dx) +
      " " +
      number(-dy) +
      "}" +
      text +
      close
    );
  }
  // Allow only local, balanced visual wrappers or plain text in cover fields.
  // Other preamble differences keep the existing custom-source protection.
  function coverEdits(current, base) {
    if (!current || !base || current.tail !== base.tail) return null;
    if (current.head === base.head) return [];
    const fields = (head) =>
      describe({ "main.tex": head }, "main.tex").entries.filter(
        (r) => r.frame === 0,
      );
    const edits = [],
      before = fields(base.head),
      after = fields(current.head);
    if (before.length !== after.length) return null;
    let normalized = current.head;
    for (let i = before.length - 1; i >= 0; i--) {
      const a = before[i],
        b = after[i];
      if (
        a.kind !== b.kind ||
        !["title", "author", "subtitle", "institute"].includes(a.kind)
      )
        return null;
      if (a.raw === b.raw) continue;
      if (a.inner !== b.inner && !b.editable) return null;
      edits.push({ kind: b.kind, from: a.inner, to: b });
      normalized =
        normalized.slice(0, b.start) + a.raw + normalized.slice(b.end);
    }
    return normalized === base.head ? edits : null;
  }
  function applyCover(head, edits) {
    if (!edits?.length) return head;
    const vars = describe({ "main.tex": head }, "main.tex").entries.filter(
      (r) => r.frame === 0,
    );
    for (const r of vars.reverse()) {
      const v = edits.find((e) => e.kind === r.kind);
      if (!v) continue;
      const next = replacement(v.to, {
        inner: r.inner === v.from ? v.to.inner : r.inner,
      });
      head = head.slice(0, r.start) + next + head.slice(r.end);
    }
    return head;
  }
  return { describe, replacement, clean, coverEdits, applyCover };
})();
