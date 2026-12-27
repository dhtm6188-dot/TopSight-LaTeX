const editor = (() => {
  const el = (id) => document.getElementById(id);
  const icons = {
    spark:
      "M10 3c0 5-3 8-8 9 5 1 8 4 8 9 1-5 4-8 9-9-5-1-8-4-9-9ZM19 2v5m-2.5-2.5h5M19 17v5m-2.5-2.5h5",
    gear: "M10 3h4l.6 2.2 2 .9 2.1-1.1 2 3.5-1.8 1.6v3.8l1.8 1.6-2 3.5-2.1-1.1-2 .9L14 21h-4l-.6-2.2-2-.9-2.1 1.1-2-3.5 1.8-1.6v-3.8L3.3 8.5l2-3.5 2.1 1.1 2-.9L10 3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
    layout: "M3 4h18v16H3zM3 9h18m-11 0v11",
    text: "M4 5h16M4 10h12M4 15h16M4 20h9",
    wrench:
      "M20 10a6 6 0 0 1-7 2L6 20a2 2 0 0 1-3-3l8-7a6 6 0 0 1 7-7l-4 4 3 3 4-4z",
    move: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3",
    folder: "M3 19V5h7l2 3h9v11Z M3 11h18",
    save: "M4 4h13l3 3v13H4z M8 4v6h8V4 M8 20v-6h8v6",
    download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    upload: "M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5",
    left: "M15 5l-7 7 7 7",
    right: "M9 5l7 7-7 7",
    arrow: "M4 12h16m-6-6 6 6-6 6",
    add: "M12 4v16M4 12h16",
    minus: "M4 12h16",
    x: "M6 6l12 12M6 18 18 6",
    play: "M6 4v16l13-8z",
    undo: "M4 5v7h7M4 12a8 8 0 1 1 3 7",
    redo: "M20 5v7h-7m7 0a8 8 0 1 0-3 7",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
    expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
    document: "M5 3h9l5 5v13H5z M14 3v6h5M9 13h6M9 17h5",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2",
    tex: "M8 5l-6 7 6 7m8-14 6 7-6 7M14 4l-4 16",
    archive: "M3 4h18v5H3zM5 9v11h14V9m-10 4h6",
    trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  };
  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
      path = document.createElementNS(svg.namespaceURI, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("stroke-width", "1.7");
    path.setAttribute("d", icons[name]);
    svg.append(path);
    return svg;
  }
  let useDraft = false,
    draftIndex = 1,
    draftTick = 0,
    draftTimer,
    draftRender,
    draftStamp = "";
  let studio,
    cn,
    project = null,
    cm = null,
    rev = 0,
    epoch = 0,
    compiled = null,
    currentPage = 1,
    ratio = 1;
  let issue = null,
    saveTimer,
    autoTimer,
    toastTimer,
    drawTicket = 0,
    activeTask,
    buildBusy = false,
    queuedBuild = false,
    pendingView = false,
    loading = false,
    studioKey,
    studioOutput;
  const t = (en, zh) => (cn ? zh : en);
  el("localHelp").hidden = location.protocol !== "file:";
  const visible = () => document.body.classList.contains("in-editor");
  const pdfjs = import("./vendor/pdfjs/pdf.min.mjs").then((api) => {
    api.GlobalWorkerOptions.workerSrc = new URL(
      "vendor/pdfjs/pdf.worker.min.mjs",
      document.baseURI,
    ).href;
    return api;
  });
  function note(text) {
    clearTimeout(toastTimer);
    el("edNote").textContent = text;
    el("edNote").hidden = false;
    toastTimer = setTimeout(() => (el("edNote").hidden = true), 3500);
  }
  function errorText(e) {
    const errors = {
      failed: [
        "Build failed. Check the main file and TeX installation.",
        "编译失败，请检查主文件和 TeX 环境。",
      ],
      network: [
        "Local service unavailable. Restart the launcher.",
        "无法连接本机服务，请重新启动本地版。",
      ],
      sandbox: [
        "Compilation requires the macOS sandbox.",
        "编译需要 macOS 隔离环境。",
      ],
      missingTex: [
        "Install MacTeX including XeLaTeX to compile.",
        "请安装包含 XeLaTeX 的 MacTeX。",
      ],
      archive: ["Could not read ZIP file.", "无法读取 ZIP 文件。"],
      limit: [
        "Up to 32 MB, 450 files and 2.5 MB per text file.",
        "项目上限 32 MB、450 个文件，单个文本文件上限 2.5 MB。",
      ],
      output: [
        "PDF missing or larger than 32 MB.",
        "没有生成 PDF，或文件超过 32 MB。",
      ],
      encoding: [
        "Text must use UTF-8 or GB18030.",
        "请使用 UTF-8 或 GB18030 编码。",
      ],
      path: [
        "Unsupported file path, link or encrypted file.",
        "文件路径、链接或加密文件不受支持。",
      ],
      duplicate: ["Conflicting file paths.", "文件路径重复。"],
      unsupported: ["Unsupported file type.", "该文件类型暂不支持。"],
      timeout: ["Compilation timed out.", "编译超时。"],
      busy: [
        "Compiler is busy. Please retry shortly.",
        "编译器正忙，请稍后再试。",
      ],
      noTex: ["Select a main .tex document.", "请选择项目中的 .tex 主文件。"],
      compile: ["Compilation failed.", "编译失败。"],
      pdf: ["Could not render PDF.", "PDF 预览失败。"],
      storage: [
        "Could not save the draft. Export your project ZIP.",
        "浏览器无法保存草稿，请导出 ZIP 备份。",
      ],
    };
    const item = errors[e?.error];
    return item
      ? t(...item) + (e.detail ? " " + e.detail : "")
      : String(e?.message || e);
  }
  function failure(error, detail) {
    return Object.assign(new Error(detail || error), { error, detail });
  }
  async function post(op, blob, main, stillCurrent = () => true) {
    if (location.protocol === "file:") throw failure("network");
    for (let i = 0; i < 55; i++) {
      if (!stillCurrent()) throw failure("busy");
      let r;
      try {
        r = await fetch(op, {
          method: "POST",
          headers: {
            "Content-Type": "application/zip",
            "X-Main": encodeURIComponent(main || "main.tex"),
          },
          body: blob,
          cache: "no-store",
        });
      } catch {
        throw failure("network");
      }
      if (r.status === 429) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      if (!r.ok) {
        let o = await r.json().catch(() => ({}));
        throw Object.assign(failure(o.error || "failed", o.detail), o);
      }
      return r;
    }
    throw failure("busy");
  }
  async function buildPDF(files, main, valid) {
    const res = await post("compile", zip(files), main, valid);
    const data = await res.arrayBuffer(),
      blob = new Blob([data], { type: "application/pdf" });
    const api = await pdfjs;
    const doc = await api.getDocument({
      data: new Uint8Array(data),
      isEvalSupported: false,
      useWasm: false,
      enableXfa: false,
      cMapUrl: new URL("vendor/pdfjs/cmaps/", document.baseURI).href,
      cMapPacked: true,
      standardFontDataUrl: new URL(
        "vendor/pdfjs/standard_fonts/",
        document.baseURI,
      ).href,
    }).promise;
    return {
      doc,
      blob,
      buildId: res.headers.get("X-Build"),
      ms: Number(res.headers.get("X-Time")),
      cached: res.headers.get("X-Cache") === "1",
      notes: (res.headers.get("X-Notes") || "").split(",").filter(Boolean),
    };
  }
  function paintPDF(page, canvas, width) {
    const orig = page.getViewport({ scale: 1 });
    const scale = Math.min(
      width / orig.width,
      Math.sqrt(16000000 / (orig.width * orig.height)),
      8000 / Math.max(orig.width, orig.height),
    );
    const vp = page.getViewport({ scale });
    canvas.width = Math.ceil(vp.width);
    canvas.height = Math.ceil(vp.height);
    return page.render({
      canvasContext: canvas.getContext("2d", { alpha: false }),
      viewport: vp,
    });
  }
  async function studioPreview(source, valid) {
    if (studioKey === source && studioOutput) return studioOutput;

    return (async () => {
      const out = await buildPDF({ "main.tex": source }, "main.tex", valid);
      try {
        const imgs = [];
        for (let j = 1; j <= out.doc.numPages; j++) {
          if (!valid()) return null;
          const page = await out.doc.getPage(j),
            canvas = document.createElement("canvas");
          await paintPDF(page, canvas, 1820).promise;
          imgs.push(canvas.toDataURL("image/png").split(",")[1]);
          canvas.width = 0;
        }
        if (imgs.length === 4) {
          studioKey = source;
          studioOutput = {
            imgs,
            format: "png",
            notes: out.notes.filter((n) => n !== "refs"),
          };
          return studioOutput;
        }
        return null;
      } finally {
        await out.doc.destroy();
      }
    })();
  }
  function translate() {
    document
      .querySelectorAll("#workspace [data-t],#edDialog [data-t]")
      .forEach((n) => (n.textContent = t(...n.dataset.t.split("|"))));
    document.querySelectorAll("[data-icon]").forEach((n) => {
      if (!n.querySelector("svg")) n.prepend(icon(n.dataset.icon));
    });
    document.querySelectorAll("[data-tip]").forEach((n) => {
      n.title = t(...n.dataset.tip.split("|"));
      n.setAttribute("aria-label", n.title);
    });
    el("workName").title = t("Project name", "项目名称");
    el("workName").setAttribute("aria-label", el("workName").title);
  }
  function updateHeader() {
    el("navStudio").classList.toggle("on", !visible());
    el("navEditor").classList.toggle("on", visible());
    el("workspace").hidden = !visible();
    el("workName").value = project?.name || "";
    document.title = visible()
      ? (project?.name || "") + " · TopSight LaTeX"
      : t("TopSight LaTeX · Beamer Studio", "顶见 LaTeX · 模板工坊");
  }
  function connect(api) {
    studio = api;
    cn = api.lang() === "zh";
    translate();
    visual.translate();
    assistantUI.translate();
    draftStamp = "";
    draftTick++;
    el("previewSource").onclick = () => {
      useDraft = !useDraft;
      draftStamp = "";
      studio.refresh();
    };
    el("draftBack").onclick = () => {
      draftIndex = Math.max(1, draftIndex - 1);
      studio.refresh();
    };
    el("draftNext").onclick = () => {
      draftIndex++;
      studio.refresh();
    };

    el("navStudio").onclick = leave;
    el("navEditor").onclick = () => (project ? enter() : fromStudio());
    el("toEditor").append(icon("arrow"));
    el("toEditor").onclick = fromStudio;
    el("openProject").onclick = openMenu;
    el("saveProject").onclick = () => saveNow(true);
    el("exportProject").onclick = exportMenu;
    el("workName").oninput = (e) => {
      if (!project) return;
      project.name = e.target.value;
      deferSave();
    };
    el("workName").onchange = () => {
      project.name = project.name.trim() || "main";
      updateHeader();
      deferSave();
    };
    updateHeader();
    if (project) {
      updateInfo();
      refreshFiles();
      showIssue(issue);
      updateBuildLabel();
      el("saveStatus").textContent = project.saved
        ? t("Saved locally", "已保存到本机")
        : t("Unsaved", "未保存");
    }
  }
  function menu(title, sub = "") {
    const dlg = el("edDialog");
    el("dialogTitle").textContent = title;
    el("edOptions").replaceChildren();
    if (sub) {
      const p = document.createElement("p");
      p.textContent = sub;
      el("edOptions").append(p);
    }
    if (!dlg.open) dlg.showModal();
  }
  function close() {
    el("edDialog").close();
  }
  function option(pic, title, desc, act, accent = false) {
    let b = document.createElement("button");
    b.className = "ed-menuItem" + (accent ? " primary" : "");
    let block = document.createElement("span"),
      strong = document.createElement("strong"),
      small = document.createElement("small");
    strong.textContent = title;
    small.textContent = desc;
    block.append(strong, small);
    b.append(icon(pic), block);
    b.onclick = async () => {
      close();
      try {
        await act();
      } catch (e) {
        note(errorText(e));
      }
    };
    el("edOptions").append(b);
    return b;
  }
  function choice(title, desc, yes, act) {
    menu(title, desc);
    option("arrow", yes, "", act, true);
    option("x", t("Cancel", "取消"), "", () => {});
  }
  function download(name, content) {
    const blob = content instanceof Blob ? content : new Blob([content]);
    const a = document.createElement("a");
    a.download = name;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 15000);
  }
  function database(mode, request) {
    return new Promise((resolve, reject) => {
      const fail = () => reject(failure("storage"));
      const open = indexedDB.open("topsight-latex-v3", 1);
      open.onerror = fail;
      open.onupgradeneeded = () =>
        open.result.createObjectStore("projects", { keyPath: "id" });
      open.onsuccess = () => {
        const db = open.result;
        try {
          let tx = db.transaction("projects", mode),
            req = request(tx.objectStore("projects"));
          tx.oncomplete = () => {
            resolve(req.result);
            db.close();
          };
          tx.onabort = () => {
            db.close();
            fail();
          };
        } catch {
          db.close();
          fail();
        }
      };
    });
  }
  function deferSave() {
    if (!project) return;
    project.saved = false;
    project.sequence++;
    el("dirtyDot").hidden = false;
    el("saveStatus").textContent = t("Saving…", "正在保存…");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveNow(false), 450);
  }
  async function saveNow(manual = false) {
    if (!project) return true;
    clearTimeout(saveTimer);
    const target = project,
      serial = project.sequence;
    try {
      const record = { ...project, saved: true, modified: Date.now() };
      await database("readwrite", (s) => s.put(record));
      if (project === target && serial === project.sequence) {
        project.saved = true;
        el("dirtyDot").hidden = true;
        el("saveStatus").textContent = t("Saved locally", "已保存到本机");
        if (manual)
          note(
            t(
              "Draft saved in this browser. Find it under Open.",
              "草稿已保存在当前浏览器，可从“打开”恢复。",
            ),
          );
      }
      return true;
    } catch (e) {
      el("saveStatus").textContent = t(
        "Save failed · export ZIP",
        "保存失败，请导出 ZIP",
      );
      if (manual) note(errorText(e));
      return false;
    }
  }
  function fresh(name, files, main, settings = null) {
    return {
      id: crypto.randomUUID(),
      name,
      files,
      main,
      current: main,
      settings,
      sequence: 0,
      saved: false,
      modified: Date.now(),
    };
  }
  function englishDemo() {
    if (cn) studio.swapLanguage();
    const settings = {
      ...initial("en"),
      title: "Same Mean, Different Spread",
      subtitle: "What the average hides about test scores",
      author: "TopSight LaTeX",
      org: "Introductory statistics",
      short: "Test scores",
      foot: "Statistics",
      pages: 6,
    };
    switchTheme(settings, 10);
    const source = makeTex(settings, {
      ...fragments,
      "example.en": fragments["demo.en"],
    });
    return load(fresh(settings.title, { "main.tex": source }, "main.tex", settings), true, 2);
  }
  function studioDoc() {
    const s = studio.settings();
    return fresh(
      s.title || t("Untitled", "未命名"),
      { "main.tex": makeTex(s, fragments) },
      "main.tex",
      s,
    );
  }
  // A safe retheme only splices the single delimited body of an unmodified studio scaffold.
  function boundary(s) {
    const begin = [...s.matchAll(/^% BEGIN CONTENT\b[^\n]*\n/gm)],
      end = [...s.matchAll(/^% END CONTENT[ \t]*$/gm)];
    if (begin.length !== 1 || end.length !== 1 || begin[0].index > end[0].index)
      return null;
    let pos = begin[0].index + begin[0][0].length;
    return {
      head: s.slice(0, pos),
      content: s.slice(pos, end[0].index),
      tail: s.slice(end[0].index),
    };
  }
  function matching() {
    if (!project?.settings) return null;
    const current = boundary(project.files[project.main]),
      base = boundary(makeTex(project.settings, fragments));
    const edits = sourceMap.coverEdits(current, base);
    return edits ? { ...current, edits } : null;
  }
  function coverPage() {
    if (useDraft) draftIndex = 1;
  }
  function draftPreview(settings) {
    const linked =
      !!project?.settings && !!compiled && compiled.rev === rev && !!matching();
    const enabled = linked && useDraft;
    const cta = el("toEditor");
    const label = enabled
      ? t("Apply in editor", "应用到编辑器")
      : t("Open in editor", "在编辑器中打开");
    if (cta.firstChild?.nodeType === 3) cta.firstChild.nodeValue = label;
    el("export").title = t(
      "Export template settings and sample slides",
      "仅导出模板与示例页，完整项目请在编辑器中导出",
    );
    el("previewSource").hidden = !linked;
    el("previewSource").textContent = enabled
      ? t("See sample", "看示例")
      : t("My slides", "我的汇报");
    el("draftTabs").hidden = !enabled;
    el("tabs").hidden = enabled;
    if (!enabled) {
      clearTimeout(draftTimer);
      draftTick++;
      draftStamp = "";
      return false;
    }
    const markPage = (count) => {
      el("draftNumber").textContent = draftIndex + " / " + count;
      el("counter").textContent = project.name;
      el("draftBack").disabled = draftIndex <= 1;
      el("draftNext").disabled = draftIndex >= count;
    };
    el("quick").style.visibility = "hidden";
    el("exact").hidden = false;
    el("guide").hidden = true;
    let modified;
    try {
      const next = boundary(makeTex(settings, fragments));
      const saved = matching();
      modified =
        sourceMap.applyCover(next.head, saved.edits) +
        saved.content +
        next.tail;
    } catch (e) {
      el("warning").textContent = errorText(e);
      return true;
    }
    const key = epoch + "|" + rev + "|" + draftIndex + "|" + modified;
    if (key === draftStamp) {
      markPage(draftRender?.doc.numPages || compiled.doc.numPages);
      el("info").textContent = t(
        "Your slides · preview only",
        "当前汇报 · 仅预览，原稿未变",
      );
      return true;
    }
    clearTimeout(draftTimer);
    const ticket = ++draftTick;
    if (!draftStamp) el("exact").src = el("pdfPage").toDataURL();
    draftStamp = key;
    markPage(compiled.doc.numPages);
    el("info").textContent = t("Updating your slide…", "正在更新当前汇报…");
    el("draftBack").disabled = el("draftNext").disabled = true;
    const valid = () => ticket === draftTick && !visible();
    draftTimer = setTimeout(
      async () => {
        let out,
          owned = false;
        try {
          if (modified === project.files[project.main]) out = compiled;
          else if (
            draftRender?.source === modified &&
            draftRender?.id === epoch &&
            draftRender?.version === rev
          )
            out = draftRender;
          else {
            out = await buildPDF(
              { ...project.files, [project.main]: modified },
              project.main,
              valid,
            );
            owned = true;
          }
          if (!valid()) return;
          draftIndex = Math.max(1, Math.min(draftIndex, out.doc.numPages));
          const canvas = document.createElement("canvas");
          await paintPDF(await out.doc.getPage(draftIndex), canvas, 1920)
            .promise;
          if (!valid()) return;
          if (owned) {
            draftRender?.doc.destroy();
            draftRender = { ...out, source: modified, id: epoch, version: rev };
            owned = false;
          }
          el("exact").src = canvas.toDataURL();
          canvas.width = 0;
          markPage(out.doc.numPages);
          el("info").textContent = t(
            "Your slides · preview only",
            "当前汇报 · 仅预览，原稿未变",
          );
          el("warning").textContent = out.notes
            .map((n) =>
              n === "refs"
                ? t("Check references.", "请核对引用。")
                : notice(n, cn),
            )
            .join(" · ");
        } catch (e) {
          if (valid()) {
            el("info").textContent = t(
              "Last preview retained",
              "已保留上次预览",
            );
            el("warning").textContent = errorText(e);
            draftStamp = "";
            markPage(compiled.doc.numPages);
          }
        } finally {
          if (owned) out.doc.destroy();
        }
      },
      modified === project.files[project.main] ||
        draftRender?.source === modified
        ? 10
        : 580,
    );
    return true;
  }
  function fromStudio() {
    try {
      const next = studioDoc();
      if (!project) return load(next, true);
      const before = project.files[project.main],
        source = next.files[next.main];
      if (before === source && project.settings) return enter();
      const ranges = matching(),
        dest = boundary(source);
      if (!ranges || !dest) {
        return choice(
          t("Open as a new project?", "新建独立项目？"),
          t(
            "The current document has a custom layout or preamble. Its source will stay in a separate draft.",
            "当前文档使用自定义版式或改过导言区。将保留当前草稿，并单独打开这套模板。",
          ),
          t("Open new project", "新建项目"),
          () => load(next, true),
        );
      }
      dest.head = sourceMap.applyCover(dest.head, ranges.edits);
      if (dest.head === ranges.head && dest.tail === ranges.tail && useDraft)
        return enter();
      menu(
        t("How should this template open?", "如何打开这套模板？"),
        t("Your current project is saved separately.", "当前项目会单独保存。"),
      );
      option(
        "document",
        t("Keep my slides", "保留正文并换版"),
        t(
          "Apply these settings to a copy with the existing slides and files.",
          "在副本上应用新样式，保留现有正文、图片和附件。",
        ),
        () => {
          next.name = project.name + t(" · restyled", " · 换版");
          next.files = {
            ...project.files,
            [project.main]: dest.head + ranges.content + dest.tail,
          };
          next.main = next.current = project.main;
          return load(next, true, draftIndex);
        },
      );
      option(
        "add",
        t("Start with the sample", "用示例新建"),
        t(
          "Open the four editable example slides.",
          "新建一个包含四页示例的项目。",
        ),
        () => load(next, true),
      );
    } catch (e) {
      note(errorText(e));
    }
  }
  function enter() {
    draftTick++;
    clearTimeout(draftTimer);
    document.body.classList.add("in-editor");
    document.body.classList.remove("editing");
    updateHeader();
    if (!cm) initCode();
    requestAnimationFrame(() => {
      if (compiled) draw();
      cm.focus();
    });
  }
  function leave() {
    assistantUI.leave();
    visual.reset();
    if (!visible()) return;
    if (!project?.saved) saveNow(false);
    document.body.classList.remove("in-editor");
    draftIndex = currentPage;
    useDraft = !!matching() && !!compiled && compiled.rev === rev;
    draftStamp = "";
    updateHeader();
    studio.refresh();
  }
  const textExt =
    /\.(tex|bib|sty|cls|bst|bbx|cbx|lbx|clo|def|csv|dat|txt|tikz|pgf|ltx|bbl|cfg|tikzstyle|md|json)$/i;
  const supported = (n) =>
    textExt.test(n) || /\.(pdf|png|jpe?g|otf|ttf|eps|svg)$/i.test(n);
  const fileOK = (n) =>
    n &&
    n.length <= 280 &&
    n.split("/").length <= 12 &&
    n
      .split("/")
      .every(
        (s) => s && !s.startsWith(".") && !/^ts-result\.|^texmf\.cnf$/i.test(s),
      ) &&
    !/[\\:*?"<>|\x00-\x1f]/.test(n) &&
    supported(n);
  const isTex = (n) => /\.tex$/i.test(n);
  const filename = () =>
    project.name
      .replace(/[/\\:*?"<>|\x00-\x1f]/g, "-")
      .trim()
      .slice(0, 80) || "main";

  async function load(next, compileNow = false, page = null) {
    if (project && !project.saved && !(await saveNow(true))) return;
    clearTimeout(autoTimer);
    clearTimeout(saveTimer);
    assistantUI.projectChanged();
    epoch++;
    rev = 0;
    queuedBuild = false;
    activeTask?.cancel();
    drawTicket++;
    visual.reset();
    compiled?.marked?.destroy();
    compiled?.doc.destroy();
    compiled = null;
    pendingView = false;
    el("pdfPage").hidden = true;
    el("emptyPDF").hidden = false;
    ratio = 1;
    project = next;
    currentPage = page || (next.settings ? 2 : 1);
    issue = null;
    draftRender?.doc.destroy();
    draftRender = null;
    el("autoBuild").checked = compileNow;
    el("filePane").hidden = true;
    el("edBody").classList.remove("wide");
    enter();
    if (next.settings) studio.setSettings(next.settings);
    showFile(next.current || next.main, null, true);
    showIssue(null);
    updatePages();
    updateBuildLabel();
    deferSave();
    if (compileNow) compileNowClick();
    else
      note(
        t(
          "Review the files. Compile only projects you trust.",
          "请先检查源文件，只编译可信的项目。",
        ),
      );
  }
  function newArticle() {
    const intro = cn ? "在这里开始写作。" : "Start writing here.";
    const src =
      "% !TEX program = xelatex\n\\documentclass[12pt]{" +
      (cn ? "ctexart" : "article") +
      "}\n\\usepackage{amsmath,graphicx,booktabs}\n\\usepackage[margin=25mm]{geometry}\n\\title{" +
      t("My paper", "我的论文") +
      "}\n\\author{}\n\\date{}\n\n\\begin{document}\n\\maketitle\n\\section{" +
      t("Introduction", "引言") +
      "}\n" +
      intro +
      "\n\n\\end{document}\n";
    return load(
      fresh(t("My paper", "我的论文"), { "main.tex": src }, "main.tex"),
      true,
    );
  }
  function newTalk() {
    const d = studioDoc();
    d.name = t("New presentation", "新汇报");
    d.settings = { ...d.settings, title: d.name, subtitle: "", short: d.name };
    const s = boundary(makeTex(d.settings, fragments));
    d.files[d.main] =
      s.head +
      "\\begin{frame}{" +
      t("Introduction", "研究背景") +
      "}\n\\begin{slidebody}\n" +
      t("Start writing here.", "在这里开始写作。") +
      "\n\\end{slidebody}\n\\end{frame}\n" +
      s.tail;
    return load(d, true);
  }
  async function openMenu() {
    menu(t("Open or create", "打开或新建"));
    option(
      "folder",
      t("Open a file", "从电脑打开"),
      t(
        "A .tex document or a .zip project with its images and bibliography.",
        "打开 .tex 文档或包含图片和参考文献的 .zip 工程。",
      ),
      () => el("inputProject").click(),
    );
    option(
      "add",
      t("New presentation", "新建汇报"),
      t(
        "Keep the current Studio style. Start with a title and one slide.",
        "使用工坊当前样式，从封面和一页正文开始。",
      ),
      newTalk,
    );
    option(
      "document",
      t("New paper", "新建论文"),
      t(
        "A single document for a paper, notes or homework.",
        "适合撰写论文、笔记和作业。",
      ),
      newArticle,
    );
    option(
      "play",
      t("Open English demo", "打开全英文示例"),
      t(
        "Same Mean, Different Spread. Six editable slides with a dot plot, equations and tables.",
        "用六页纯英文幻灯片讲解标准差，包含可编辑的点图、公式与表格。",
      ),
      englishDemo,
    );
    try {
      const drafts = await database("readonly", (s) => s.getAll());
      if (
        !el("edDialog").open ||
        el("dialogTitle").textContent !== t("Open or create", "打开或新建")
      )
        return;
      const h = document.createElement("h3");
      h.textContent = t("Drafts in this browser", "当前浏览器的草稿");
      el("edOptions").append(h);
      const items = drafts.sort((a, b) => b.modified - a.modified);
      if (!items.length) {
        const p = document.createElement("p");
        p.textContent = t(
          "Your saved projects will appear here.",
          "保存的项目会出现在这里。",
        );
        el("edOptions").append(p);
      }
      for (const record of items) {
        const b = option(
          "clock",
          record.name +
            (record.id === project.id ? t(" · current", " · 当前") : ""),
          record.main +
            " · " +
            new Date(record.modified).toLocaleString(cn ? "zh-CN" : "en"),
          () => (record.id === project.id ? null : load(record, false)),
        );
        if (record.id !== project.id) {
          const row = document.createElement("div");
          row.className = "ed-row";
          b.before(row);
          row.append(b);
          b.style.flex = "1";
          let del = document.createElement("button");
          del.className = "icon";
          del.append(icon("trash"));
          del.title = t("Delete local draft", "删除本机草稿");
          row.append(del);
          del.onclick = () =>
            choice(
              t("Delete saved draft?", "删除已保存的草稿？"),
              record.name,
              t("Delete this draft", "删除这份草稿"),
              async () => {
                await database("readwrite", (s) => s.delete(record.id));
                openMenu();
              },
            );
        }
      }
    } catch {
      note(
        t("Local browser storage is unavailable.", "当前浏览器无法保存草稿。"),
      );
    }
  }
  function projectZip() {
    const files = { ...project.files };
    if (
      matching() &&
      !Object.keys(files).some(
        (n) => n.toLowerCase() === "topsight-project.json",
      )
    ) {
      const settings = {
        ...project.settings,
        focus: "",
        slug: "topsight-beamer",
      };
      files["topsight-project.json"] = JSON.stringify(
        { format: "topsight/1", main: project.main, settings },
        null,
        2,
      );
    }
    return zip(files);
  }
  function exportMenu() {
    const current = compiled && compiled.rev === rev;
    menu(
      t("Export project", "导出项目"),
      t("Files are generated on this Mac.", "文件在这台 Mac 上生成。"),
    );
    option(
      "document",
      "PDF",
      current
        ? t("Compiled from the current source.", "由当前源码编译生成。")
        : t(
            "Compile successfully before exporting the current PDF.",
            "请先成功编译当前版本。",
          ),
      () => {
        if (compiled?.rev === rev) download(filename() + ".pdf", compiled.blob);
      },
      current,
    ).disabled = !current;
    option(
      "archive",
      t("Complete project · ZIP", "完整工程 · ZIP"),
      t(
        "All source files and assets. Use this to move between computers.",
        "包含全部源码、图片和参考文献，适合备份或换电脑。",
      ),
      () => download(filename() + ".zip", projectZip()),
    );
    option(
      "tex",
      t("Main source · TEX", "主文件源码 · TEX"),
      project.main,
      () =>
        download(project.main.split("/").pop(), project.files[project.main]),
    );
  }
  function decodeText(buffer) {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch {
      return new TextDecoder("gb18030", { fatal: true }).decode(buffer);
    }
  }
  async function importFile(file) {
    if (!file) return;
    if (file.size > 32 * 1024 ** 2) throw failure("limit");
    let main,
      files,
      ignored = [];
    if (isTex(file.name)) {
      if (file.size > 2500000) throw failure("limit");
      main = fileOK(file.name) ? file.name : "main.tex";
      files = { [main]: decodeText(await file.arrayBuffer()) };
    } else if (/\.zip$/i.test(file.name)) {
      const r = await post("open", file);
      let imported = await r.json();
      main = imported.main;
      ignored = imported.ignored;
      files = Object.fromEntries(
        imported.files.map((f) => [
          f.name,
          f.binary
            ? Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0))
            : f.data,
        ]),
      );
    } else throw failure("unsupported", file.name);
    const name = file.name.replace(/\.(tex|zip)$/i, "");
    let style = null;
    if (typeof files["topsight-project.json"] === "string") {
      try {
        const meta = JSON.parse(files["topsight-project.json"]);
        const s = validate(meta.settings),
          expected = boundary(makeTex(s, fragments)),
          actual = boundary(files[main]);
        if (
          meta.format === "topsight/1" &&
          main === meta.main &&
          actual &&
          expected &&
          sourceMap.coverEdits(actual, expected)
        ) {
          style = s;
          delete files["topsight-project.json"];
        }
      } catch {}
    }
    await load(fresh(name, files, main, style), false);
    if (ignored.length)
      showIssue({
        warn: true,
        detail:
          t("Skipped unsupported files: ", "跳过不支持的附件：") +
          ignored.slice(0, 5).join(", "),
      });
  }
  function refreshFiles() {
    if (!project) return;
    let list = el("fileList"),
      select = el("rootFile");
    list.replaceChildren();
    select.replaceChildren();
    const filenames = Object.keys(project.files).sort((a, b) =>
      a === project.main ? -1 : b === project.main ? 1 : a.localeCompare(b),
    );
    for (let n of filenames) {
      let row = document.createElement("div");
      row.className = "projectLine" + (n === project.current ? " current" : "");
      const b = document.createElement("button");
      b.textContent = n;
      b.title = n;
      row.append(b);
      b.onclick = () => {
        if (typeof project.files[n] === "string") showFile(n);
        else
          choice(
            n,
            (project.files[n].length / 1024).toFixed(1) + " KB",
            t("Download", "下载"),
            () => download(n.split("/").pop(), project.files[n]),
          );
      };
      if (isTex(n)) select.add(new Option(n, n));
      if (n !== project.main) {
        let del = document.createElement("button");
        del.className = "icon";
        del.title = t("Remove file", "移除文件");
        del.append(icon("trash"));
        del.onclick = () =>
          choice(
            t("Remove file?", "从工程移除文件？"),
            n,
            t("Remove", "移除"),
            () => {
              if (project.current === n) showFile(project.main);
              delete project.files[n];
              fileDocs.delete(n);
              refreshFiles();
              changed();
            },
          );
        row.append(del);
      }
      list.append(row);
    }
    select.value = project.main;
  }
  const fileDocs = new Map();
  function showFile(name, line, initial = false) {
    if (!project || typeof project.files[name] !== "string") return;
    const switched = initial || project.current !== name;
    project.current = name;
    if (switched) {
      loading = true;
      if (initial) fileDocs.clear();
      if (!fileDocs.has(name))
        fileDocs.set(
          name,
          new CodeMirror.Doc(
            project.files[name],
            /\.(tex|sty|cls|tikz|ltx)$/i.test(name) ? "stex" : "text/plain",
          ),
        );
      cm.swapDoc(fileDocs.get(name));
      loading = false;
    }
    el("filename").textContent = name;
    el("filename").title = name;
    el("filePane").hidden = true;
    refreshFiles();
    if (line || switched) {
      let idx = line ? line - 1 : 0;
      if (!line) {
        const pos = project.files[name].search(/^% BEGIN CONTENT\b/m);
        const start = project.files[name].indexOf("\\begin{document}");
        idx =
          pos >= 0
            ? cm.posFromIndex(pos).line + 1
            : start >= 0
              ? cm.posFromIndex(start).line + 1
              : 0;
        if (pos >= 0 && project.settings)
          idx = slideLines()[currentPage - 1] ?? idx;
      }
      idx = Math.max(0, Math.min(cm.lineCount() - 1, idx));
      cm.setCursor(idx, 0);
      cm.refresh();
      cm.scrollTo(0, Math.max(0, cm.heightAtLine(idx, "local") - 3));
    }
    cm.focus();
    updateInfo();
  }
  function updateInfo() {
    if (!cm || !project) return;
    let pos = cm.getCursor();
    el("cursor").textContent =
      t("Ln ", "行 ") + (pos.line + 1) + t("   Col ", "　列 ") + (pos.ch + 1);
    el("addFrame").hidden = !/\\documentclass(?:\[[^\]]*\])?\s*\{beamer\}/.test(
      project.files[project.main],
    );
    el("undo").disabled = cm.historySize().undo === 0;
    el("redo").disabled = cm.historySize().redo === 0;
  }
  function initCode() {
    cm = CodeMirror(el("cm"), {
      value: "",
      mode: "stex",
      lineNumbers: true,
      lineWrapping: true,
      matchBrackets: true,
      styleActiveLine: true,
      indentUnit: 2,
      tabSize: 2,
      indentWithTabs: false,
      extraKeys: {
        "Cmd-Enter": compileNowClick,
        "Ctrl-Enter": compileNowClick,
        "Cmd-S": () => saveNow(true),
        "Ctrl-S": () => saveNow(true),
        "Cmd-/": "toggleComment",
        "Ctrl-/": "toggleComment",
        Tab: (c) =>
          c.somethingSelected()
            ? c.indentSelection("add")
            : c.replaceSelection("  "),
      },
    });
    cm.on("change", () => {
      if (loading || !project) return;
      project.files[project.current] = cm.getValue();
      changed();
      updateInfo();
    });
    cm.on("cursorActivity", updateInfo);
    cm.on("drop", (c, e) => {
      if (e.dataTransfer.files.length) e.preventDefault();
    });
    // Preserve the first visible source line when changing width rewraps TeX.
    new ResizeObserver(() => {
      if (!el("cm").clientWidth || !visible()) return;
      const top = cm.getScrollInfo().top;
      const line = cm.lineAtHeight(top, "local");
      const offset = top - cm.heightAtLine(line, "local");
      cm.refresh();
      // The first scroll measures newly mounted rows, replacing estimated heights.
      const restore = () => cm.scrollTo(null, cm.heightAtLine(line, "local") + offset);
      restore();
      restore();
    }).observe(el("cm"));
  }
  function changed() {
    assistantUI.changed();
    visual.invalidate();
    rev++;
    showIssue(null);
    deferSave();
    clearTimeout(autoTimer);
    queuedBuild = false;
    updateBuildLabel();
    if (el("autoBuild").checked) autoTimer = setTimeout(compileNowClick, 950);
  }
  function addSlide() {
    if (project.current !== project.main) showFile(project.main);
    const s = cm.getValue(),
      point =
        s.lastIndexOf("% END CONTENT") >= 0
          ? s.lastIndexOf("% END CONTENT")
          : s.lastIndexOf("\\end{document}");
    if (point < 0) {
      note(t("Missing end of document.", "未找到文档结尾。"));
      return;
    }
    const title = t("New slide", "新页面"),
      frame =
        "\\begin{frame}{" +
        title +
        "}\n  " +
        t("Write your content here.", "在这里写入正文。") +
        "\n\\end{frame}\n\n";
    cm.replaceRange(frame, cm.posFromIndex(point));
    cm.setSelection(
      cm.posFromIndex(point + 14),
      cm.posFromIndex(point + 14 + title.length),
    );
    cm.scrollIntoView(cm.getCursor(), 72);
    cm.focus();
    pendingView = true;
  }
  function showIssue(item) {
    issue = item;
    assistantUI.refresh();
    el("issue").hidden = !item;
    if (!item) return;
    el("issue").classList.toggle("warn", !!item.warn);
    const l = item.line
      ? (item.file || project.main) +
        " · " +
        t("line ", "第 ") +
        item.line +
        t("", " 行")
      : "";
    el("issueTitle").textContent = item.warn
      ? t("Please check", "请检查")
      : t("Compilation failed", "编译失败") + (l ? " · " + l : "");
    el("issueText").textContent = item.detail || errorText(item);
    el("goLine").hidden = !item.line;
    el("goLine").onclick = () => {
      el("edBody").classList.remove("wide");
      showFile(item.file || project.main, item.line);
    };
  }
  function updateBuildLabel() {
    if (!project) return;
    const dot = el("buildDot"),
      label = el("buildStatus"),
      error = issue && !issue.warn;
    const stale = compiled && compiled.rev !== rev;
    let text;
    if (buildBusy) {
      text = t("Compiling…", "正在编译…");
      dot.dataset.state = "busy";
    } else if (error) {
      text = compiled
        ? t("Failed · showing last good PDF", "编译失败 · 保留上次成功的 PDF")
        : t("Compile failed", "编译失败");
      dot.dataset.state = "error";
    } else if (!compiled || stale) {
      text = stale
        ? t("Source changed · PDF out of date", "源码已变更 · PDF 待更新")
        : t("Ready to compile", "等待编译");
      dot.dataset.state = "";
    } else {
      text =
        t("Compiled", "编译成功") +
        " · " +
        (compiled.cached
          ? t("Cached", "缓存命中")
          : (compiled.ms / 1000).toFixed(1) + " s");
      dot.dataset.state = "ok";
    }
    label.textContent = text;
    label.title = text;
    el("compile").disabled = buildBusy;
    el("emptyTitle").textContent = buildBusy
      ? t("Compiling your document…", "正在编译文档…")
      : error
        ? t("Check the source", "请检查源码")
        : t("PDF preview", "PDF 预览");
    el("emptyDetail").textContent = buildBusy
      ? t("XeLaTeX is running on this Mac.", "XeLaTeX 正在本机运行。")
      : error
        ? t("Fix the error and compile again.", "修正错误后重新编译。")
        : t(
            "Review imported files, then click Compile.",
            "请先核对导入的文件，再点击「编译」。",
          );
  }
  async function compileNowClick() {
    if (!project) return;
    clearTimeout(autoTimer);
    if (buildBusy) {
      queuedBuild = true;
      return;
    }
    const version = rev,
      id = epoch;
    const valid = () => id === epoch && version === rev;
    visual.invalidate();
    buildBusy = true;
    queuedBuild = false;
    showIssue(null);
    updateBuildLabel();
    try {
      const out = await buildPDF(project.files, project.main, valid);
      if (!valid()) {
        await out.doc.destroy();
        return;
      }
      const old = compiled;
      compiled = { ...out, rev: version };
      if (pendingView) currentPage = compiled.doc.numPages;
      pendingView = false;
      currentPage = Math.max(1, Math.min(currentPage, compiled.doc.numPages));
      updatePages();
      if (out.notes.length)
        showIssue({
          warn: true,
          detail: out.notes
            .map((k) =>
              k === "refs"
                ? t("Check references.", "请检查文献引用。")
                : notice(k, cn),
            )
            .join(" · "),
        });
      if (visible()) await draw();
      old?.marked?.destroy();
      old?.doc.destroy();
    } catch (e) {
      if (valid()) showIssue({ ...e, detail: e.detail || errorText(e) });
    } finally {
      buildBusy = false;
      updateBuildLabel();
      if (queuedBuild) {
        queuedBuild = false;
        compileNowClick();
      }
    }
  }
  function updatePages() {
    assistantUI.refresh();
    const n = compiled?.doc.numPages || 0;
    el("pageNum").value = n ? currentPage : 1;
    el("pageNum").max = n || 1;
    el("pageTotal").textContent = "/ " + (n || "—");
    el("prevPage").disabled = !n || currentPage <= 1;
    el("nextPage").disabled = !n || currentPage >= n;
    for (const id of ["pageNum", "zoomIn", "zoomOut", "fit"])
      el(id).disabled = !n;
    el("fit").textContent = Math.round(ratio * 100) + "%";
  }
  async function draw() {
    visual.drawing();
    const out = compiled;
    if (!out || !visible()) return;
    const ticket = ++drawTicket;
    activeTask?.cancel();
    try {
      const page = await out.doc.getPage(currentPage);
      if (ticket !== drawTicket || out !== compiled) return;
      const width = Math.max(
        150,
        (el("viewport").clientWidth - (innerWidth <= 830 ? 22 : 42)) * ratio,
      );
      const scratch = document.createElement("canvas");
      activeTask = paintPDF(
        page,
        scratch,
        width * Math.max(2, Math.min(3, window.devicePixelRatio || 1)),
      );
      await activeTask.promise;
      if (ticket !== drawTicket || out !== compiled) return;
      const canvas = el("pdfPage");
      canvas.width = scratch.width;
      canvas.height = scratch.height;
      canvas.style.width = width + "px";
      canvas.style.height = (width * canvas.height) / canvas.width + "px";
      canvas.getContext("2d").drawImage(scratch, 0, 0);
      scratch.width = 0;
      canvas.hidden = false;
      el("emptyPDF").hidden = true;
      visual.pageReady(out, page, currentPage);
    } catch (e) {
      if (
        ticket === drawTicket &&
        out === compiled &&
        e.name !== "RenderingCancelledException"
      )
        note(errorText(failure("pdf")));
    }
  }
  function slideLines() {
    const lines = [];
    if (!project || project.current !== project.main) return lines;
    const src = project.files[project.main].split("\n");
    let body = false;
    for (let i = 0; i < src.length; i++) {
      if (/^\s*\\begin\{document\}/.test(src[i])) body = true;
      if (body && /^\s*\\begin\{frame\}/.test(src[i])) lines.push(i);
    }
    return lines;
  }
  function jump(n) {
    if (!compiled) return;
    currentPage = Math.min(
      compiled.doc.numPages,
      Math.max(1, Math.round(n) || 1),
    );
    el("viewport").scrollTo(0, 0);
    updatePages();
    draw();
    const rows = slideLines();
    if (
      project.settings &&
      compiled.rev === rev &&
      rows.length === compiled.doc.numPages &&
      !el("edBody").classList.contains("wide")
    ) {
      const line = rows[currentPage - 1];
      cm.setCursor(line, 0);
      cm.scrollTo(0, Math.max(0, cm.heightAtLine(line, "local") - 3));
    }
  }
  function zoom(v) {
    ratio = Math.min(3, Math.max(0.45, v));
    updatePages();
    draw();
  }
  function togglePanel(on) {
    el("filePane").hidden = !on;
    if (on) refreshFiles();
    else cm?.focus();
  }
  function insertFile(name, content) {
    if (!fileOK(name)) {
      note(errorText(failure("path")));
      return false;
    }
    if (
      Object.keys(project.files).some(
        (n) => n.toLowerCase() === name.toLowerCase(),
      )
    ) {
      note(errorText(failure("duplicate", name)));
      return false;
    }
    project.files[name] = content;
    changed();
    refreshFiles();
    return true;
  }
  const watch = (id, fn) => {
    el(id).onclick = fn;
  };
  watch("undo", () => {
    cm.undo();
    cm.focus();
  });
  watch("redo", () => {
    cm.redo();
    cm.focus();
  });
  watch("find", () => cm.execCommand("find"));
  watch("addFrame", addSlide);
  watch("compile", compileNowClick);
  watch("closeIssue", () => showIssue(null));
  watch("closeFiles", () => togglePanel(false));
  for (let id of ["filesToggle", "filename"])
    watch(id, () => togglePanel(el("filePane").hidden));
  watch("newFile", () => {
    const name = prompt(
      t(
        "Relative filename, e.g. chapters/notes.tex",
        "相对文件名，例如章节/笔记.tex",
      ),
      "notes.tex",
    )?.trim();
    if (!name) return;
    if (!textExt.test(name)) return note(errorText(failure("unsupported")));
    if (insertFile(name, "")) showFile(name);
  });
  watch("addFiles", () => el("inputFiles").click());
  el("inputFiles").onchange = async (e) => {
    const id = epoch,
      files = Array.from(e.target.files);
    e.target.value = "";
    for (let f of files) {
      if (!fileOK(f.name) || f.size > 32 * 1024 ** 2) {
        note(errorText(failure("unsupported", f.name)));
        continue;
      }
      try {
        const buf = await f.arrayBuffer();
        if (id !== epoch) return;
        insertFile(
          f.name,
          textExt.test(f.name) ? decodeText(buf) : new Uint8Array(buf),
        );
      } catch (e) {
        note(errorText(e));
      }
    }
  };
  el("rootFile").onchange = (e) => {
    project.main = e.target.value;
    project.settings = null;
    currentPage = 1;
    changed();
    showFile(project.main);
  };
  el("inputProject").onchange = async (e) => {
    let f = e.target.files[0];
    e.target.value = "";
    try {
      await importFile(f);
    } catch (e) {
      note(errorText(e));
    }
  };
  el("autoBuild").onchange = (e) => {
    clearTimeout(autoTimer);
    queuedBuild = false;
    if (e.target.checked && compiled?.rev !== rev) compileNowClick();
  };
  watch("dismiss", close);
  el("edDialog").addEventListener("click", (e) => {
    const a = el("edDialog").getBoundingClientRect();
    if (
      e.target === el("edDialog") &&
      (e.clientX < a.left ||
        e.clientX > a.right ||
        e.clientY < a.top ||
        e.clientY > a.bottom)
    )
      close();
  });
  watch("prevPage", () => jump(currentPage - 1));
  watch("nextPage", () => jump(currentPage + 1));
  el("pageNum").onchange = (e) => jump(Number(e.target.value));
  el("pageNum").onkeydown = (e) => {
    if (e.key === "Enter") e.target.blur();
  };
  watch("zoomIn", () => zoom(ratio + 0.15));
  watch("zoomOut", () => zoom(ratio - 0.15));
  watch("fit", () => zoom(1));
  watch("expand", () => {
    el("edBody").classList.toggle("wide");
    ratio = 1;
    updatePages();
    draw();
  });
  const divider = el("divider");
  function splitProperty() {
    const pane = el("aiPane");
    return !pane.hidden && getComputedStyle(pane).position !== "absolute"
      ? "--assistant-split"
      : "--paired-split";
  }
  function split(f) {
    el("edBody").style.setProperty(
      splitProperty(),
      Math.max(28, Math.min(72, f)) + "%",
    );
  }
  divider.onpointerdown = (e) => {
    if (innerWidth <= 830) return;
    divider.setPointerCapture(e.pointerId);
    divider.classList.add("dragging");
  };
  divider.onpointermove = (e) => {
    if (divider.hasPointerCapture(e.pointerId))
      split((100 * e.clientX) / el("edBody").clientWidth);
  };
  divider.onlostpointercapture = () => divider.classList.remove("dragging");
  divider.ondblclick = () => el("edBody").style.removeProperty(splitProperty());
  divider.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      split(
        (100 * el("sourcePane").clientWidth) / el("edBody").clientWidth +
          (e.key === "ArrowLeft" ? -2 : 2),
      );
    }
  };
  let resizeTimer;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(draw, 95);
  }).observe(el("viewport"));
  addEventListener("keydown", (e) => {
    if (
      e.target.closest?.("#aiPane,#aiConfig,#aiComparison") ||
      !visible() ||
      e.defaultPrevented ||
      el("edDialog").open
    )
      return;
    if (e.key === "Escape") {
      if (!el("filePane").hidden) togglePanel(false);
      else el("edBody").classList.remove("wide");
    }
    if (e.metaKey || e.ctrlKey) {
      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveNow(true);
      }
      if (e.key === "Enter") {
        e.preventDefault();
        compileNowClick();
      }
      if (e.key.toLowerCase() === "o") {
        e.preventDefault();
        openMenu();
      }
    }
  });
  addEventListener("beforeunload", (e) => {
    if (project && !project.saved) {
      saveNow();
      e.preventDefault();
      e.returnValue = "";
    }
  });
  addEventListener("pagehide", () => {
    if (project && !project.saved) saveNow();
  });
  window.addEventListener(
    "dragover",
    (e) => {
      if (e.dataTransfer.types.includes("Files")) e.preventDefault();
    },
    true,
  );
  window.addEventListener(
    "drop",
    async (e) => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        await importFile(e.dataTransfer.files[0]);
      } catch (err) {
        note(errorText(err));
      }
    },
    true,
  );
  /* ASSISTANT */
  /* INTERACTION */
  return {
    connect,
    englishDemo,
    visible,
    studioPreview,
    errorText,
    draftPreview,
    coverPage,
  };
})();
