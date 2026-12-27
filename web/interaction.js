// Each map belongs to exactly one successful PDF. The extra marked-content
// compilation is private and disposable. It never becomes the user's PDF.
const visual = (() => {
  const layer = el("targets"),
    stage = el("pageStage"),
    ghost = el("dragGhost"),
    toggle = el("visualToggle");
  const points = 72 / 25.4;
  let mode = new URLSearchParams(location.search).get("mode") === "move",
    firstLoad = true,
    selected = null,
    hitNodes = new Map(),
    drag = null,
    ctx = null,
    taskId = 0,
    pointId = 0,
    editing = false,
    focusAfter = null;
  const kind = (r) =>
    t(
      ...({
        title: ["Title", "封面标题"],
        subtitle: ["Subtitle", "副标题"],
        author: ["Presenter", "汇报人"],
        institute: ["Affiliation", "单位"],
        heading: ["Slide title", "页标题"],
        section: ["Section", "小节"],
        text: ["Text", "正文"],
        label: ["Label", "小标题"],
        item: ["List item", "列表文字"],
        credit: ["Source note", "来源说明"],
        math: ["Equation", "公式"],
        table: ["Table", "表格"],
        image: ["Image", "图片"],
      }[r?.kind] || ["Block", "区块"]),
    );
  const status = (s) => {
    el("mapStatus").textContent = s;
    el("mapStatus").title = s;
  };
  const current = (c) =>
    !!c &&
    ctx === c &&
    compiled === c.out &&
    epoch === c.epoch &&
    rev === c.out.rev &&
    currentPage === c.n &&
    visible();
  const ready = () => current(ctx) && !editing && !buildBusy;
  const byKey = (r, k) => r && k && r.file === k.file && r.start === k.start;
  const units = (v) =>
    Math.abs(v) < 0.04 ? "0" : (v > 0 ? "+" : "") + (v / points).toFixed(1);
  const offset = (x, y) => "X " + units(x) + " · Y " + units(y) + " mm";
  function info() {
    if (editing) {
      status(t("Checking change…", "正在验证修改…"));
      return;
    }
    if (!ctx || !current(ctx)) {
      status(
        compiled && compiled.rev !== rev
          ? t("Compile to locate", "更新预览后可定位")
          : "",
      );
      return;
    }
    if (ctx.pending) {
      status(t("Mapping objects…", "正在识别对象…"));
      return;
    }
    status(
      mode
        ? ctx.list.length
          ? t("Drag · arrows to nudge", "拖动调整 · 方向键微调")
          : t("Click to locate", "点击定位源码")
        : t("Click PDF to locate", "点击 PDF 定位源码"),
    );
  }
  function translate() {
    el("editTitle").textContent = t("Edit text", "修改文字");
    el("submitText").textContent = t("Apply", "应用");
    el("cancelText").textContent = t("Cancel", "取消");
    toggle.setAttribute("aria-pressed", mode);
    if (selected) controls();
    info();
  }
  function restrict() {
    return t(
      "The source has changed. Compile to locate or move.",
      "源码与预览尚未同步，请先编译。",
    );
  }
  function controls() {
    const r = selected;
    el("visualStrip").hidden = !(r && mode);
    if (!r || !mode) return;
    el("kindName").textContent = kind(r);
    el("offset").textContent = offset(r.dx, r.dy);
    el("editLabel").hidden = !r.editable;
    const font =
      [
        "label",
        "title",
        "subtitle",
        "author",
        "institute",
        "text",
        "heading",
        "item",
      ].includes(r.kind) && !/[\\$]/.test(r.inner);
    el("smaller").hidden = el("larger").hidden = !font;
    el("resetMove").disabled = editing || (!r.dx && !r.dy && !r.size);
    for (let id of ["editLabel", "smaller", "larger", "deselect"])
      el(id).disabled = editing;
  }
  function clear() {
    selected = null;
    controls();
    for (const d of hitNodes.values()) d.classList.remove("selected");
  }
  function cancelPointer() {
    if (drag && layer.hasPointerCapture(drag.id))
      layer.releasePointerCapture(drag.id);
    drag = null;
    ghost.hidden = true;
    layer.style.cursor = "";
  }
  function invalidate() {
    taskId++;
    pointId++;
    ctx = null;
    focusAfter = null;
    cancelPointer();
    clear();
    hitNodes.clear();
    layer.replaceChildren();
    layer.classList.add("stale");
    info();
  }
  function reset() {
    invalidate();
    mode = firstLoad && mode;
    firstLoad = false;
    toggle.setAttribute("aria-pressed", mode);
    layer.classList.toggle("moving", mode);
    if (el("editDialog").open) el("editDialog").close();
  }
  function drawing() {
    cancelPointer();
    pointId++;
    taskId++;
    if (ctx && (!current(ctx) || ctx.n !== currentPage)) clear();
    ctx = null;
    layer.replaceChildren();
    layer.classList.add("stale");
  }
  function setMode(v) {
    mode = v;
    toggle.setAttribute("aria-pressed", v);
    layer.classList.toggle("moving", v);
    if (!v) clear();
    controls();
    info();
  }
  const position = (node, rect, view) => {
    node.style.left = (100 * rect.x) / view.width + "%";
    node.style.top = (100 * rect.y) / view.height + "%";
    node.style.width = (100 * (rect.r - rect.x)) / view.width + "%";
    node.style.height = (100 * (rect.b - rect.y)) / view.height + "%";
  };
  function paintTargets(c) {
    if (!current(c) || drag) return;
    const prev = selected || focusAfter;
    hitNodes.clear();
    layer.replaceChildren();
    for (const r of c.list) {
      const d = document.createElement("div");
      d.className = "hit";
      d.dataset.kind = r.kind;
      d.dataset.line = String(
        project.files[r.file].slice(0, r.start).split("\n").length,
      );
      position(d, r, c.geo);
      layer.append(d);
      hitNodes.set(r.id, d);
    }
    const match = prev && c.list.find((r) => byKey(r, prev));
    if (match) {
      selected = match;
      focusAfter = null;
      hitNodes.get(match.id)?.classList.add("selected");
      controls();
    } else if (!c.pending && prev) {
      clear();
      focusAfter = null;
    }
    info();
  }
  function initProbe(out, map) {
    if (out.probe) return out.probe;
    const main = project.main;
    const valid = () => compiled === out && rev === out.rev && visible();
    out.probe = buildPDF(map.probe, main, valid)
      .then((probe) => {
        if (
          out !== compiled ||
          rev !== out.rev ||
          probe.doc.numPages !== out.doc.numPages
        ) {
          probe.doc.destroy();
          return null;
        }
        out.marked = probe.doc;
        return probe.doc;
      })
      .catch(() => null);
    return out.probe;
  }
  async function pageReady(out, page, n) {
    if (out !== compiled || n !== currentPage || out.rev !== rev || !visible())
      return;
    const c = (ctx = { out, page, n, epoch, list: [], pending: true });
    const stamp = ++taskId;
    layer.classList.remove("stale");
    info();
    try {
      const api = await pdfjs;
      if (!current(c)) return;
      out.map ??= sourceMap.describe(project.files, project.main);
      out.views ??= new Map();
      const map = out.map;
      const pics = map.entries.some((r) => r.kind === "image");
      if (!out.views.has(n)) {
        const geo = await visualMap.geometry(page, api, pics);
        if (!current(c)) return;
        const list = visualMap.immediate(map, geo, n, out.doc.numPages);
        out.views.set(n, { geo, list, final: false });
      }
      const view = out.views.get(n);
      c.geo = view.geo;
      c.list = view.list;
      c.pending = !view.final;
      paintTargets(c);
      if (view.final) return;
      if (
        !map.entries.length ||
        out.doc.numPages > 120 ||
        map.entries.length > 1400
      ) {
        c.pending = false;
        paintTargets(c);
        return;
      }
      await new Promise((r) => setTimeout(r, 120));
      if (!current(c) || stamp !== taskId) return;
      const probe = await initProbe(out, map);
      if (!current(c)) return;
      if (probe) {
        const marked = await visualMap.geometry(
          await probe.getPage(n),
          api,
          pics,
        );
        if (!current(c)) return;
        const mapped = visualMap.tagged(map, view.geo, marked);
        const ids = new Set(mapped.map((r) => r.id));
        view.list = [...mapped, ...view.list.filter((r) => !ids.has(r.id))];
      }
      view.final = true;
      c.pending = false;
      c.list = view.list;
      paintTargets(c);
    } catch {
      if (current(c)) {
        c.pending = false;
        info();
      }
    }
  }
  function selectRange(file, a, b, focus) {
    if (
      !Object.hasOwn(project.files, file) ||
      typeof project.files[file] !== "string"
    )
      return;
    el("edBody").classList.remove("wide");
    if (project.current !== file) showFile(file);
    cm.refresh();
    cm.setSelection(cm.posFromIndex(a), cm.posFromIndex(b), { scroll: false });
    const top = cm.heightAtLine(cm.posFromIndex(a).line, "local");
    const scroll = cm.getScrollInfo();
    if (top < scroll.top + 20 || top > scroll.top + scroll.clientHeight - 90)
      cm.scrollTo(0, Math.max(0, top - scroll.clientHeight * 0.32));
    if (focus) cm.focus();
    else stage.focus({ preventScroll: true });
  }
  function pick(r) {
    if (!r || !ready()) return;
    clear();
    selected = r;
    hitNodes.get(r.id)?.classList.add("selected");
    selectRange(
      r.file,
      r.start + r.wrap,
      r.start + r.wrap + r.inner.length,
      !mode,
    );
    controls();
    status(
      kind(r) +
        " · " +
        r.file +
        " " +
        t("line ", "第 ") +
        (cm.posFromIndex(r.start).line + 1) +
        t("", " 行"),
    );
  }
  function point(e, c) {
    const rect = layer.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.geo.width,
      y: ((e.clientY - rect.top) / rect.height) * c.geo.height,
    };
  }
  async function locate(c, p) {
    const id = ++pointId;
    try {
      status(t("Locating…", "定位中…"));
      const req = fetch("locate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          build: c.out.buildId,
          page: c.n,
          x: p.x,
          y: p.y,
        }),
      })
        .then((r) => r.json())
        .catch(() => ({}));
      // Beamer may report the closing line of an entire frame. Prefer exact object metadata.
      for (let i = 0; i < 65 && c.pending && current(c) && id === pointId; i++)
        await new Promise((r) => setTimeout(r, 90));
      const result = await req;
      if (!current(c) || id !== pointId) return;
      const exact = visualMap.nearest(c.list, p.x, p.y);
      if (exact) return pick(exact);
      if (result.expired) {
        note(
          t(
            "Recompile to refresh the source map.",
            "请重新编译以更新定位信息。",
          ),
        );
        return;
      }
      const str = project.files[result.file];
      if (typeof str === "string" && result.line > 0) {
        const lines = str.split("\n");
        let k = result.line - 1;
        let a = lines.slice(0, k).reduce((s, x) => s + x.length + 1, 0),
          b = a + (lines[k]?.length || 0);
        if (/\\end\s*\{frame\}/.test(lines[k])) {
          const open = str.lastIndexOf("\\begin{frame}", a);
          if (open >= 0) a = open;
        }
        clear();
        selectRange(result.file, a, b, true);
        status(
          "SyncTeX · " +
            result.file +
            " · " +
            t("near ", "附近行 ") +
            result.line,
        );
        return;
      }
      info();
      note(
        t(
          "No source at this point. Try the text itself.",
          "这个位置没有对应源码，请点击正文。",
        ),
      );
    } catch {
      if (current(c)) info();
    }
  }
  function hover(r) {
    for (const [k, el] of hitNodes) el.classList.toggle("over", k === r?.id);
    layer.style.cursor = r ? (mode ? "grab" : "pointer") : "";
  }
  function movedBox(r, x, y) {
    return {
      ...r,
      x: r.x + x,
      r: r.r + x,
      y: r.y + y,
      b: r.b + y,
      parts: r.parts.map((p) => ({
        ...p,
        x: p.x + x,
        r: p.r + x,
        y: p.y + y,
        b: p.b + y,
      })),
    };
  }
  function movePreview(x, y) {
    const r = drag.r,
      g = drag.c.geo;
    const dx = Math.min(g.width - r.r - 1, Math.max(1 - r.x, x - drag.x));
    const dy = Math.min(g.height - r.b - 1, Math.max(1 - r.y, y - drag.y));
    drag.dx = dx;
    drag.dy = dy;
    const b = movedBox(r, dx, dy);
    if (ghost.hidden) {
      const img = el("pdfPage"),
        sx = img.width / g.width,
        sy = img.height / g.height;
      const copy = ghost.querySelector("canvas");
      copy.width = Math.max(1, Math.round((r.r - r.x) * sx));
      copy.height = Math.max(1, Math.round((r.b - r.y) * sy));
      copy
        .getContext("2d")
        .drawImage(
          img,
          r.x * sx,
          r.y * sy,
          copy.width,
          copy.height,
          0,
          0,
          copy.width,
          copy.height,
        );
      ghost.hidden = false;
    }
    position(ghost, b, g);
    layer.style.cursor = "grabbing";
    ghost.classList.toggle("below", b.y < 25);
    ghost.classList.toggle("alignRight", b.x > g.width * 0.62);
    ghost.querySelector("span").textContent = offset(dx, dy);
  }
  function positionConfirmed(r, after, x, y) {
    // The candidate's text/image must actually land at the requested coordinates.
    const matches = r.parts.filter((b) =>
      after.boxes.some(
        (a) =>
          (b.image
            ? a.image && Math.abs(a.r - a.x - (b.r - b.x)) < 3
            : !a.image && a.text === b.text) &&
          Math.abs(a.x - b.x - x) < 1.8 &&
          Math.abs(a.y - b.y - y) < 1.8,
      ),
    );
    return matches.length >= Math.ceil(r.parts.length * 0.65);
  }
  async function commit(r, patch) {
    if (!ready() || !r) return;
    const c = ctx,
      src = project.files[r.file];
    if (src.slice(r.start, r.end) !== r.raw) return note(restrict());
    const replacement = sourceMap.replacement(r, patch);
    if (replacement === r.raw) return;
    const dx = (patch.dx ?? r.dx) - r.dx,
      dy = (patch.dy ?? r.dy) - r.dy;
    const shifted = patch.inner === undefined && patch.size === undefined;
    const content = src.slice(0, r.start) + replacement + src.slice(r.end);
    const before = epoch,
      version = rev;
    const valid = () =>
      project &&
      epoch === before &&
      rev === version &&
      compiled === c.out &&
      currentPage === c.n &&
      visible() &&
      !buildBusy;
    editing = true;
    stage.classList.add("verify");
    controls();
    info();
    let out;
    try {
      const files = { ...project.files, [r.file]: content };
      out = await buildPDF(files, project.main, valid);
      if (!valid()) return;
      if (out.doc.numPages !== c.out.doc.numPages)
        throw Error(
          t(
            "Page count changed. Edit the source instead.",
            "页数发生变化，请在源码中调整。",
          ),
        );
      const page = await out.doc.getPage(c.n),
        api = await pdfjs;
      const geometry = await visualMap.geometry(
        page,
        api,
        r.kind === "image" || c.geo.boxes.some((b) => b.image),
      );
      if (!valid()) return;
      if (shifted) {
        if (!positionConfirmed(r, geometry, dx, dy))
          throw Error(
            t(
              "The new position could not be verified.",
              "未能确认实际移动位置。",
            ),
          );
        const moved = movedBox(r, dx, dy);
        if (
          moved.x < -0.1 ||
          moved.y < -0.1 ||
          moved.r > geometry.width + 0.1 ||
          moved.b > geometry.height + 0.1
        )
          throw Error(t("Move would leave the page.", "移动范围超出页面。"));
        out.map = sourceMap.describe(files, project.main);
        const entries = out.map.entries;
        if (
          c.list.every(
            (hit) =>
              entries[hit.id]?.file === hit.file &&
              entries[hit.id].raw === (hit.id === r.id ? replacement : hit.raw),
          )
        ) {
          const list = visualMap.rebase(
            entries,
            c.list,
            geometry,
            r.id,
            dx,
            dy,
          );
          if (list)
            out.views = new Map([
              [c.n, { geo: geometry, list, final: !c.pending }],
            ]);
        }
      } else if (
        out.notes.includes("overflow") &&
        !c.out.notes.includes("overflow")
      ) {
        throw Error(
          t("The change caused an overflow.", "修改后出现排版溢出。"),
        );
      }
      if (!valid()) return;
      if (project.current !== r.file) showFile(r.file);
      cm.operation(() => {
        cm.replaceRange(
          replacement,
          cm.posFromIndex(r.start),
          cm.posFromIndex(r.end),
          "visual-edit",
        );
        cm.setSelection(
          cm.posFromIndex(r.start),
          cm.posFromIndex(r.start + replacement.length),
          { scroll: false },
        );
      });
      clearTimeout(autoTimer);
      queuedBuild = false;
      const prev = compiled;
      compiled = { ...out, rev };
      out = null;
      focusAfter = { file: r.file, start: r.start };
      if (compiled.notes.length)
        showIssue({
          warn: true,
          detail: compiled.notes
            .map((n) =>
              n === "refs"
                ? t("Check references.", "请核对引用。")
                : notice(n, cn),
            )
            .join(" · "),
        });
      updateBuildLabel();
      await draw();
      prev.marked?.destroy();
      prev.doc.destroy();
      if (mode) stage.focus({ preventScroll: true });
      note(t("Applied to source · ⌘Z to undo", "已写入源码 · ⌘Z 撤销"));
    } catch (e) {
      if (valid()) note(t("Original kept. ", "未改动原稿。") + errorText(e));
    } finally {
      if (out) out.doc.destroy();
      editing = false;
      stage.classList.remove("verify");
      controls();
      info();
    }
  }
  function openText() {
    const r = selected;
    if (!ready() || !r?.editable) return;
    el("editTitle").textContent = kind(r) + t(" · Edit text", " · 修改文字");
    el("labelText").value = r.inner;
    el("editDialog").showModal();
    el("labelText").select();
  }
  function resize(delta) {
    if (!selected || el("larger").hidden) return;
    const n = Math.min(
      40,
      Math.max(6, Math.round((selected.size || selected.pt) * 2) / 2 + delta),
    );
    commit(selected, { size: n });
  }
  function onKey(e) {
    if (!visible() || el("editDialog").open || el("edDialog").open) return;
    if (e.key === "Escape") {
      if (drag) cancelPointer();
      else if (selected) clear();
      else if (mode) setMode(false);
      return;
    }
    if (document.activeElement !== stage) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      e.shiftKey ? cm.redo() : cm.undo();
      return;
    }
    if (!ready() || !mode || !selected) return;
    const step = (e.shiftKey ? 2 : 0.5) * points;
    const v = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowDown: [0, step],
      ArrowUp: [0, -step],
    }[e.key];
    if (v) {
      e.preventDefault();
      commit(selected, { dx: selected.dx + v[0], dy: selected.dy + v[1] });
    } else if (e.key === "Enter") {
      e.preventDefault();
      openText();
    }
  }
  stage.tabIndex = 0;
  layer.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (!ready() || !ctx.geo) {
      note(
        editing
          ? t("Checking changes…", "正在验证修改…")
          : !compiled || compiled.rev !== rev
            ? restrict()
            : t("Preparing source map…", "正在准备定位信息…"),
      );
      return;
    }
    const c = ctx,
      p = point(e, c),
      r = visualMap.nearest(c.list, p.x, p.y);
    pointId++;
    if (e.pointerType === "touch" && !mode) return;
    e.preventDefault();
    drag = {
      ...p,
      startX: e.clientX,
      startY: e.clientY,
      id: e.pointerId,
      c,
      r,
      active: false,
      dx: 0,
      dy: 0,
    };
    layer.setPointerCapture(e.pointerId);
  });
  layer.addEventListener("pointermove", (e) => {
    if (!ready() || !ctx.geo) return;
    const p = point(e, ctx);
    if (!drag) {
      hover(visualMap.nearest(ctx.list, p.x, p.y));
      return;
    }
    if (e.pointerId !== drag.id || !drag.r) return;
    if (
      !drag.active &&
      Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4
    ) {
      drag.active = true;
      setMode(true);
      pick(drag.r);
    }
    if (drag.active) movePreview(p.x, p.y);
  });
  layer.addEventListener("pointerup", (e) => {
    if (e.pointerType === "touch" && !mode) {
      if (ready() && ctx.geo) {
        const p = point(e, ctx),
          r = visualMap.nearest(ctx.list, p.x, p.y);
        r ? pick(r) : locate(ctx, p);
      }
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    cancelPointer();
    if (!current(d.c)) return;
    paintTargets(d.c);
    if (!d.r) return locate(d.c, d);
    if (d.active) setMode(true);
    pick(d.r);
    if (d.active) commit(d.r, { dx: d.r.dx + d.dx, dy: d.r.dy + d.dy });
  });
  layer.addEventListener("pointercancel", cancelPointer);
  layer.addEventListener("lostpointercapture", () => {
    if (drag) cancelPointer();
  });
  layer.addEventListener("pointerleave", () => {
    if (!drag) hover(null);
  });
  layer.addEventListener("dblclick", (e) => {
    if (!ready() || !ctx.geo) return;
    const p = point(e, ctx),
      r = visualMap.nearest(ctx.list, p.x, p.y);
    if (!r?.editable) return;
    e.preventDefault();
    setMode(true);
    pick(r);
    openText();
  });
  toggle.onclick = () => {
    if (editing) return;
    if (!ready()) return note(restrict());
    setMode(!mode);
    if (mode) stage.focus({ preventScroll: true });
  };
  el("editLabel").onclick = openText;
  el("cancelText").onclick = () => el("editDialog").close();
  el("labelForm").onsubmit = (e) => {
    e.preventDefault();
    const raw = el("labelText").value.trim();
    if (!raw) return;
    el("editDialog").close();
    if (selected && raw !== selected.inner)
      commit(selected, { inner: esc(raw.replace(/[\r\n]+/g, " ")) });
  };
  el("smaller").onclick = () => resize(-1);
  el("larger").onclick = () => resize(1);
  el("resetMove").onclick = () => {
    if (selected)
      commit(selected, {
        dx: 0,
        dy: 0,
        ...(selected.size ? { size: null } : {}),
      });
  };
  el("deselect").onclick = clear;
  addEventListener("keydown", onKey);
  return { invalidate, reset, drawing, pageReady, translate };
})();
