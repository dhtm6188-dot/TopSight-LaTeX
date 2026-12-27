// Bound to the editor closure. AI credentials, messages and candidates never enter project data.
const assistantUI = (() => {
  const pane = el("aiPane"),
    dialog = el("aiConfig"),
    prompt = el("aiPrompt"),
    historyPane = el("aiHistory");
  const random = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(24)), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
  const sid = random(),
    providers = {
      openai: ["https://api.openai.com/v1", "gpt-5.4-mini"],
      qwen: [
        "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "qwen3-vl-plus",
      ],
      ollama: ["http://127.0.0.1:11434/v1", "qwen3-vl:4b"],
      custom: ["", ""],
    };
  let config = null,
    testing = false,
    active = null,
    pending = null,
    ask = false,
    recent = [],
    historyScope = "",
    confirmTarget = "";
  const errors = {
    invalid: [
      "Please check the settings or shorten your request.",
      "请核对设置或缩短输入。",
    ],
    endpoint: [
      "Use a public HTTPS API base or a local loopback address.",
      "请用公开的 HTTPS 接口地址，或本机回环地址。",
    ],
    model: ["Enter a valid model ID.", "请填写有效的模型名称。"],
    key: ["Enter your API key.", "请填写 API Key。"],
    expired: [
      "This session has expired. Configure your API again.",
      "会话已过期，请重新设置 API。",
    ],
    input: [
      "The provider rejected the input. Check vision support and model settings.",
      "服务端未接受请求，请检查模型是否支持图片和聊天接口。",
    ],
    auth: [
      "Authentication failed. Check the key and access to the model.",
      "验证失败，请检查密钥和模型权限。",
    ],
    quota: ["Check your quota or rate limit.", "请检查可用额度或请求频率。"],
    not_found: [
      "Check the API address and model ID.",
      "请检查接口地址和模型名称。",
    ],
    provider: [
      "The service could not complete the request.",
      "模型服务暂时无法完成请求。",
    ],
    vision: [
      "The model did not identify the test image. Try a vision model.",
      "模型未正确识别测试图片，请使用支持看图的模型。",
    ],
    sensitive: [
      "The selected content may contain private credentials or paths. Review it before sending.",
      "内容可能含有密钥、私密路径或敏感指令，已拦截，请检查。",
    ],
    context: [
      "Reduce the source scope or select a smaller excerpt.",
      "内容过长，请选中较短的源码再试。",
    ],
    large: [
      "Request or response too large. Narrow the scope.",
      "输入或输出太大，请缩小范围。",
    ],
    truncated: [
      "The response was cut short. Try a smaller edit.",
      "模型输出未完成，请缩小修改范围。",
    ],
    image: [
      "Could not prepare the page image. Recompile and try again.",
      "页面图像无效，请重新编译。",
    ],
    network: [
      "Connection failed. Check your network, TLS and API URL.",
      "连接失败，请检查网络、证书和接口地址。",
    ],
    format: [
      "The model did not return a complete edit.",
      "模型没有返回完整的修改建议。",
    ],
    unique: ["The source match was ambiguous.", "替换位置不唯一。"],
    patch: ["This edit could not be applied safely.", "无法安全套用该修改。"],
    unsafe: [
      "The proposal changed protected commands or document structure.",
      "修改涉及受保护的命令或文档结构，已拦截。",
    ],
    budget: ["Call limit reached. Original kept.", "已达调用上限，原稿未变。"],
    cancelled: ["Stopped. Original kept.", "已停止，原稿未变。"],
    busy: [
      "The previous request is still finishing. Try again shortly.",
      "上一轮还在结束中，请稍后再试。",
    ],
    stale: [
      "The source changed. The previous proposal has been discarded.",
      "源码已变化，旧建议已丢弃。",
    ],
    scope: [
      "This page does not map to a single slide. Select source or use Current file.",
      "本页无法对应单独的幻灯片。请选中源码，或选择「当前文件」。",
    ],
    empty: [
      "Select the source to edit in the left pane.",
      "请在左侧选中需要处理的源码。",
    ],
    compile: [
      "No corrected version compiled. Original kept.",
      "未能得到可编译的修改版本，已保留原稿。",
    ],
    ready: [
      "Wait for the current build to finish.",
      "请等当前编译完成后再发送。",
    ],
  };
  const explain = (e) => t(...(errors[e?.error] || errors.network));
  const valid = (x) =>
    x && x.epoch === epoch && x.rev === rev && x.id === project?.id;
  const short = (s) => (s.length > 28 ? s.slice(0, 26) + "…" : s);
  function guardJob(job) {
    if (active !== job || !valid(job) || job.controller.signal.aborted)
      throw failure("cancelled");
  }
  async function api(op, body, job) {
    let r;
    try {
      r = await fetch("ai/" + op, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Assistant-Session": sid,
        },
        body: JSON.stringify(body),
        signal: job?.controller?.signal,
        cache: "no-store",
        credentials: "omit",
      });
    } catch {
      throw failure(job?.controller?.signal.aborted ? "cancelled" : "network");
    }
    if (!r.ok) throw failure("network");
    const res = await r.json();
    if (!res.ok) throw failure(res.error);
    return res;
  }
  function formResult(s = "", ok = false) {
    const box = el("aiTestResult");
    box.hidden = !s;
    box.textContent = s;
    box.classList.toggle("ok", ok);
  }
  function preset(useSaved) {
    const provider = el("aiProvider").value,
      defaults = providers[provider],
      same = useSaved && config?.provider === provider;
    el("aiURL").value = same ? config.url : defaults[0];
    el("aiURL").readOnly = provider !== "custom";
    el("aiModelId").value = same ? config.model : defaults[1];
    el("aiSecret").value = "";
    el("aiSecret").placeholder =
      provider === "ollama"
        ? t("Optional", "可不填")
        : same
          ? t(
              "Saved for this tab · leave blank to keep",
              "本次已设置，留空继续使用",
            )
          : t("Paste key for this session", "粘贴密钥，仅本次使用");
    formResult();
  }
  function settings() {
    if (testing || active) return;
    el("aiProvider").value = config?.provider || "openai";
    preset(true);
    el("aiForget").hidden = !config;
    dialog.showModal();
  }
  async function saveSettings(test) {
    if (testing || active) return;
    if (!el("aiKeyForm").reportValidity()) return;
    const provider = el("aiProvider").value,
      url = el("aiURL").value.trim().replace(/\/+$/, ""),
      model = el("aiModelId").value.trim();
    const secret = el("aiSecret"),
      reuse = config?.url === url && config.provider === provider;
    testing = true;
    formResult();
    refresh();
    try {
      const r = await api("configure", {
        url,
        model,
        key: secret.value.trim(),
        reuse,
      });
      secret.value = "";
      const changed = config?.url !== url || config?.model !== model;
      config = { url, model, provider, version: r.version };
      if (changed) {
        confirmTarget = "";
        recent = [];
        historyScope = "";
      }
      el("aiForget").hidden = false;
      secret.placeholder = t("Saved for this tab", "本次已设置");
      if (test) {
        formResult(t("Testing image input…", "正在检测看图能力…"), true);
        await api("test", { version: config.version, job: random() });
        formResult(
          t(
            "Image recognized. Ready for this session.",
            "已识别测试色块，本次会话可以使用。",
          ),
          true,
        );
      } else {
        dialog.close();
        note(t("Model configured for this tab.", "已为当前标签页配置模型。"));
      }
    } catch (e) {
      formResult(explain(e));
    } finally {
      testing = false;
      refresh();
    }
  }
  async function forget() {
    if (testing || active) return;
    try {
      await api("forget", {});
    } catch (e) {
      formResult(explain(e));
      return;
    }
    config = null;
    confirmTarget = "";
    historyScope = "";
    recent = [];
    el("aiForget").hidden = true;
    preset(false);
    formResult(t("Key cleared.", "已清除会话密钥。"), true);
    refresh();
  }
  function bubble(role, value) {
    if (!value) return;
    const div = document.createElement("div");
    div.className = "aiLine " + role;
    div.textContent = value;
    el("aiMessages").append(div);
    el("aiWelcome").hidden = true;
    historyPane.scrollTop = historyPane.scrollHeight;
  }
  function stage(text) {
    const wrap = el("aiSteps");
    wrap.hidden = false;
    let line = document.createElement("div");
    line.className = "aiStep";
    line.textContent = text;
    wrap.append(line);
    historyPane.scrollTop = historyPane.scrollHeight;
  }
  function progressDone() {
    el("aiSteps").replaceChildren();
    el("aiSteps").hidden = true;
  }
  function clearCandidate() {
    const proposal = pending;
    pending = null;
    if (el("aiComparison").open) el("aiComparison").close();
    for (const key of ["aiThumb", "aiBeforeImg", "aiAfterImg"])
      el(key).removeAttribute("src");
    el("aiProposal").hidden = true;
    el("aiDiffBody").replaceChildren();
    proposal?.out?.doc.destroy();
  }
  function cancel(quiet = false) {
    const job = active;
    if (!job) return;
    active = null;
    job.controller.abort();
    if (!job.demo)
      api("stop", { version: job.config.version, job: job.key }).catch(
        () => {},
      );
    progressDone();
    if (!quiet) bubble("system", explain({ error: "cancelled" }));
    refresh();
  }
  function clear() {
    cancel(true);
    clearCandidate();
    recent = [];
    historyScope = "";
    prompt.value = "";
    el("aiMessages").replaceChildren();
    el("aiWelcome").hidden = false;
    historyPane.scrollTop = 0;
    progressDone();
    refresh();
  }
  function changed() {
    if (active || pending) {
      cancel(true);
      clearCandidate();
      bubble("system", explain({ error: "stale" }));
    }
    refresh();
  }
  function projectChanged() {
    clear();
    ask = false;
    el("aiScope").value = "page";
    confirmTarget = "";
  }
  function leave() {
    if (active) cancel();
    pane.hidden = true;
    refresh();
  }
  function toggle(on) {
    pane.hidden = !on;
    el("aiToggle").setAttribute("aria-pressed", on);
    if (on && !active && !pending) {
      if (cm?.somethingSelected()) el("aiScope").value = "selection";
      else if (!/\\begin\s*\{frame\}/.test(project?.files[project.main] || ""))
        el("aiScope").value = "file";
    }
    refresh();
    if (on)
      historyPane.scrollTop = el("aiWelcome").hidden ? historyPane.scrollHeight : 0;
  }
  function refresh() {
    const busy = !!active,
      blocked = busy || !!pending;
    el("aiToggle").setAttribute("aria-pressed", !pane.hidden);
    el("aiModes")
      .querySelectorAll("button")
      .forEach((btn, i) => {
        btn.classList.toggle("on", !!i === ask);
        btn.setAttribute("aria-pressed", !!i === ask);
      });
    el("aiScope").disabled =
      el("aiVision").disabled =
      el("aiEdit").disabled =
      el("aiAsk").disabled =
        blocked;
    el("aiVisionText").textContent =
      t("Include page ", "附第 ") + currentPage + t(" image", " 页图像");
    el("aiSend").textContent = busy
      ? t("Stop", "停止")
      : !config
        ? t("Set up API", "配置 API")
        : t("Send", "发送");
    el("aiSend").disabled = !!pending || testing;
    prompt.disabled = blocked;
    el("aiComposer").hidden = !!pending;
    el("aiDisclosure").hidden = !!pending;
    prompt.placeholder = pending
      ? t("Review the pending changes first.", "请先确认或放弃本次修改。")
      : ask
        ? t("Ask about this page…", "想了解这一页的什么内容？")
        : t("Describe what to change…", "例如，把这页分成两栏，保留所有公式。");
    let target = config ? new URL(config.url).host : "";
    el("aiModel").toggleAttribute("data-setup", !config);
    el("aiModel").textContent = config
      ? short(config.model)
      : t("No API configured", "尚未配置 API");
    el("aiModel").title = config ? target + " · " + config.model : "";
    el("aiDisclosure").textContent = config
      ? t("To ", "发送至 ") +
        target +
        t(
          ask ? " · 1 call" : " · up to 4 calls",
          ask ? " · 1 次调用" : " · 最多 4 次调用",
        ) +
        t(" · may incur charges", " · 可能计费")
      : t(
          "No data is sent until you request a model call.",
          "未主动调用模型前，文档不会发送给模型。",
        );
    el("aiClear").hidden = !el("aiWelcome").hidden || !!pending;
    el("aiClear").disabled = busy;
    for (const id of [
      "aiSettings",
      "aiModel",
      "aiDemo",
      "aiImprove",
      "aiShorten",
      "aiFix",
      "aiRepair",
    ])
      el(id).disabled = blocked;
    for (const id of [
      "aiProvider",
      "aiModelId",
      "aiURL",
      "aiSecret",
      "aiTest",
      "aiSave",
      "aiForget",
    ])
      el(id).disabled = testing;
    el("aiRepair").hidden = !issue || !!issue.warn;
    el("aiDemo").hidden = !!config || !project?.settings;
  }
  function offer(text) {
    ask = false;
    toggle(true);
    prompt.value = text;
    prompt.focus();
    refresh();
  }
  function repair() {
    if (active || pending) return;
    if (issue?.file && typeof project.files[issue.file] === "string")
      showFile(issue.file, issue.line || 1);
    offer(
      t(
        "Fix the compilation error with the smallest possible edit. Keep the content and style.",
        "请根据编译错误做最小修改，保留原有内容和样式。",
      ),
    );
    el("aiScope").value = "file";
    refresh();
  }
  function excerpt() {
    const scope = el("aiScope").value;
    let file = scope === "page" ? project.main : project.current;
    const whole = project.files[file];
    if (
      typeof whole !== "string" ||
      !/\.(tex|ltx|tikz|bib|sty|cls)$/i.test(file)
    )
      throw failure("scope");
    let start = 0,
      end = whole.length;
    if (scope === "selection") {
      if (!cm.somethingSelected() || cm.listSelections().length !== 1)
        throw failure("empty");
      start = cm.indexFromPos(cm.getCursor("from"));
      end = cm.indexFromPos(cm.getCursor("to"));
    } else if (scope === "page") {
      const frames = [
        ...whole.matchAll(/^[ \t]*\\begin\{frame\}[\s\S]*?\\end\{frame\}/gm),
      ];
      if (
        !frames.length ||
        !frames[currentPage - 1] ||
        (compiled && compiled.doc.numPages !== frames.length)
      )
        throw failure("scope");
      const f = frames[currentPage - 1];
      start = f.index;
      end = f.index + f[0].length;
      if (f[0].includes("\\titlepage")) {
        const a = whole.indexOf("% METADATA"),
          b = whole.indexOf("% LOCKED COVER");
        if (a < 0 || b <= a) throw failure("scope");
        start = a;
        end = b;
      }
    }
    const part = whole.slice(start, end);
    if (!part.trim()) throw failure("empty");
    if (part.length > 60000) throw failure("context");
    return {
      scope,
      file,
      start,
      end,
      part,
      whole,
      offset: whole.slice(0, start).split("\n").length - 1,
    };
  }
  async function snapshot(out, n, needText = true) {
    if (!out) return null;
    n = Math.max(1, Math.min(n, out.doc.numPages));
    const page = await out.doc.getPage(n),
      canvas = document.createElement("canvas");
    const vp = page.getViewport({ scale: 1 });
    await paintPDF(
      page,
      canvas,
      Math.floor(1450 * Math.min(1, vp.width / vp.height)),
    ).promise;
    const url = canvas.toDataURL("image/jpeg", 0.9);
    canvas.width = 0;
    if (!url.startsWith("data:image/jpeg;")) throw failure("image");
    const items = needText ? (await page.getTextContent()).items : [];
    const hints = [];
    for (const item of items) {
      if (!item.str?.trim()) continue;
      const [x, y] = vp.convertToViewportPoint(
        item.transform[4],
        item.transform[5],
      );
      if (
        x < -1 ||
        y < -1 ||
        x + item.width > vp.width + 1 ||
        y > vp.height + 1
      ) {
        hints.push(
          "Check possible crop near " +
            Math.round((x / vp.width) * 100) +
            "%, " +
            Math.round((y / vp.height) * 100) +
            "% from upper left.",
        );
        if (hints.length >= 3) break;
      }
    }
    return {
      url,
      n,
      hints,
      text: items
        .map((x) => x.str || "")
        .join(" ")
        .slice(0, 12000),
    };
  }
  function diagnostic(e, r) {
    if (!e) return "";
    const same = !e.file || e.file === r.file,
      detail = String(e.detail || e.error || "compile")
        .replace(
          /(?:\/(?:private|Users|home|var|usr|opt|Library|etc)\/[^\s]+)/g,
          "[path]",
        )
        .slice(0, 560);
    const line = e.line - r.offset;
    return (
      (same && line > 0 && line <= r.part.split("\n").length
        ? "Line " + line + " in excerpt: "
        : e.line
          ? "Error may be outside the supplied excerpt. "
          : "") + detail
    );
  }
  function scopeName(r) {
    return r.scope === "file"
      ? t("File · ", "文件 · ") + r.file
      : r.scope === "selection"
        ? t("Selected source", "选中源码")
        : t("Slide ", "第 ") + currentPage + t("", " 页源码");
  }
  function diffRange(a, b) {
    let l = 0,
      r = 0;
    while (l < a.length && l < b.length && a[l] === b[l]) l++;
    while (
      r < a.length - l &&
      r < b.length - l &&
      a[a.length - 1 - r] === b[b.length - 1 - r]
    )
      r++;
    return { start: l, oldEnd: a.length - r, newEnd: b.length - r };
  }
  function showDiff(a, b) {
    const range = diffRange(a, b),
      area = el("aiDiffBody");
    area.replaceChildren();
    function pre(str, kind, i) {
      const line = document.createElement("pre");
      line.className = kind;
      const mark = kind === "add" ? "+ " : "− ";
      line.textContent = str
        .split("\n")
        .map((x, n) => mark + (i + n) + "   " + x)
        .join("\n");
      area.append(line);
    }
    const start = range.start ? a.lastIndexOf("\n", range.start - 1) + 1 : 0;
    const finish = (s, last) => {
      let i = s.indexOf("\n", last);
      return i < 0 ? s.length : i;
    };
    const n = a.slice(0, start).split("\n").length;
    pre(a.slice(start, finish(a, range.oldEnd)), "del", n);
    pre(b.slice(start, finish(b, range.newEnd)), "add", n);
    el("aiDiffTitle").textContent =
      t("Source changes · line ", "查看源码差异 · 第 ") + n + t("", " 行起");
    el("aiDiff").open = false;
  }
  function suggest(r, job, candidate, finalPDF, before, after, verdict) {
    pending = { ...job, r, candidate, out: finalPDF, before, after };
    progressDone();
    el("aiProposal").hidden = false;
    el("proposalTitle").textContent = job.demo
      ? t("Demo · compiled", "演示 · 已编译")
      : t("Compiled · review", "编译通过 · 待确认");
    el("aiThumb").src = after.url;
    el("aiVerdict").textContent = verdict;
    showDiff(r.whole, candidate);
    el("aiBeforeLabel").textContent = before
      ? t("Original · page ", "原稿 · 第 ") + before.n + t("", " 页")
      : t("Original did not compile", "原稿未通过编译");
    el("aiAfterLabel").textContent =
      t("Candidate · page ", "修改后 · 第 ") + after.n + t("", " 页");
    if (before) el("aiBeforeImg").src = before.url;
    else el("aiBeforeImg").removeAttribute("src");
    el("aiAfterImg").src = after.url;
    historyPane.scrollTop = historyPane.scrollHeight;
  }
  function saveTurn(job, reply) {
    historyScope = job.historyScope;
    recent = [
      ...job.recent,
      { question: job.request.slice(0, 1200), answer: reply.slice(0, 1800) },
    ].slice(-3);
  }
  async function launch(demo = false) {
    if (active) {
      cancel();
      return;
    }
    if (pending) return;
    if (!demo && !config) {
      settings();
      return;
    }
    if (buildBusy) {
      note(explain({ error: "ready" }));
      return;
    }
    if (!demo && !prompt.value.trim()) {
      prompt.focus();
      return;
    }
    if (
      !demo &&
      /(?:\bsk-|\bghp_|\bBearer\s+)[a-zA-Z0-9_-]{14,}|-----BEGIN [\w ]*PRIVATE KEY-----/i.test(
        prompt.value,
      )
    ) {
      note(explain({ error: "sensitive" }));
      return;
    }
    if (!project || !visible()) return;
    const request = demo
      ? t(
          "Local demo: turn the two lists into a table.",
          "本地演示：把第 2 页的两组分数排成对照表。",
        )
      : prompt.value.trim();
    const mode = demo ? "demo" : ask ? "ask" : "edit";
    const vision = !demo && el("aiVision").checked;
    let r,
      page = currentPage;
    try {
      if (demo) {
        const match = matching();
        if (
          !match ||
          (match.content !== boundary(makeTex(project.settings, fragments)).content &&
            !(project.settings.ui === "en" &&
              match.content === boundary(fragments["demo.en"]).content))
        ) {
          note(
            t(
              "Start with an unchanged Studio example to try the demo.",
              "请在未修改正文的工坊示例中体验演示。",
            ),
          );
          return;
        }
        r = {
          file: project.main,
          scope: "page",
          whole: project.files[project.main],
          start: 0,
          end: project.files[project.main].length,
          part: project.files[project.main],
          offset: 0,
        };
        page = 2;
      } else {
        r = excerpt();
      }
    } catch (e) {
      note(explain(e));
      return;
    }
    if (!demo) {
      const target = new URL(config.url).host;
      const stamp = [
        config.version,
        vision,
        mode,
        r.scope,
        project.id,
        r.file,
      ].join("|");
      if (confirmTarget !== stamp) {
        const whats =
          scopeName(r) +
          (vision
            ? t(
                " and an image of the entire visible PDF page",
                "和当前 PDF 整页图像",
              )
            : "");
        const count = mode === "ask" ? 1 : 4;
        if (
          !confirm(
            t(
              "Send " +
                whats +
                " to " +
                target +
                "? Your request, any relevant build errors and recent turns for this scope are included. Up to " +
                count +
                " model calls. Charges may apply.",
              "发送" +
                whats +
                "给 " +
                target +
                "？会附带本次要求、相关编译错误和本范围的近期对话。最多 " +
                count +
                " 次模型调用，可能产生费用。",
            ),
          )
        )
          return;
        confirmTarget = stamp;
      }
    }
    const thread = [
      project.id,
      r.scope,
      r.file,
      r.scope === "page"
        ? page
        : r.scope === "selection"
          ? r.start + "-" + r.end
          : "",
      config?.version,
      vision,
    ].join("|");
    const job = (active = {
      key: random(),
      epoch,
      rev,
      id: project.id,
      mode,
      demo,
      vision,
      config,
      configUi: cn ? "zh" : "en",
      page,
      request,
      controller: new AbortController(),
      historyScope: thread,
      recent: thread === historyScope ? recent : [],
    });
    bubble("user", request);
    if (!demo) prompt.value = "";
    refresh();
    progressDone();
    let out = null,
      temporary = null;
    try {
      const files = { ...project.files };
      let current = compiled?.rev === rev ? compiled : null;
      let error = current ? null : issue && !issue.warn ? issue : null;
      if (!current && !error) {
        if (
          !el("autoBuild").checked &&
          !confirm(
            t(
              "Compile this project locally? Continue only if you trust the files.",
              "先在本机编译当前项目？仅在信任这些文件时继续。",
            ),
          )
        )
          throw failure("cancelled");
        stage(t("Compiling current source", "编译当前源码"));
        clearTimeout(autoTimer);
        try {
          temporary = await buildPDF(
            files,
            project.main,
            () => valid(job) && job === active,
          );
          current = temporary;
        } catch (err) {
          error = err;
        }
        guardJob(job);
      }
      if (error && error.error && error.error !== "compile") throw error;
      if (current && r.scope === "page" && page > current.doc.numPages)
        throw failure("scope");
      stage(
        current
          ? t("Reading rendered page ", "读取真实 PDF · 第 ") +
              page +
              t("", " 页")
          : t(
              "Reading compilation error, no stale image",
              "读取编译错误，不使用旧页面",
            ),
      );
      const before = current ? await snapshot(current, page) : null;
      guardJob(job);
      let picture = before,
        part = r.part,
        diag = error ? diagnostic(error, r) : current?.notes.join(", ") || "";
      let candidate = r.whole,
        formatRetries = 0,
        step = mode === "ask" ? "ask" : "start",
        reviewed = false,
        verdict = "",
        reply = "",
        count = 0;
      const known = new Set([part]);
      let lastFailure = false;
      for (let i = 1; i <= (demo || mode === "ask" ? 1 : 4); i++) {
        guardJob(job);
        const isReview = step === "review" || step === "final";
        let result;
        if (demo) {
          stage(
            t(
              "Applying a preset change · no network",
              "使用预设改动 · 不请求模型",
            ),
          );
          const zh = project.settings.ui === "zh";
          const original = part.match(
            /\\subhead\{(?:课堂练习|A classroom question)\}[\s\S]*?\\end\{tightitemize\}/,
          )?.[0];
          const replacement = zh
            ? "平均分都是 80，哪一组更稳定？"
            : "Both averages are 80. Which group is more consistent?";
          if (!original) throw failure("scope");
          const table = [
            "\\subhead{" + replacement + "}",
            "\\begin{center}",
            "\\begin{tabular*}{0.87\\linewidth}{@{\\extracolsep{\\fill}}llr@{}}",
            "\\toprule",
            (zh ? "组别 & 五位同学的分数 & 极差" : "Group & Scores & Range") +
              " \\\\",
            "\\midrule",
            (zh
              ? "甲组 & 78、79、80、81、82 & 4"
              : "A & 78, 79, 80, 81, 82 & 4") + " \\\\",
            (zh
              ? "乙组 & 60、70、80、90、100 & 40"
              : "B & 60, 70, 80, 90, 100 & 40") + " \\\\",
            "\\bottomrule",
            "\\end{tabular*}",
            "\\end{center}",
          ].join("\n");
          result = {
            reply: t(
              "Offline demo. A fixed edit demonstrates the preview and approval workflow.",
              "离线演示使用固定改动，展示编译、对比和确认流程。",
            ),
            source: part.replace(original, () => table),
          };
        } else {
          count = i;
          const caption =
            step === "ask"
              ? t("Asking the model", "请模型回答")
              : step === "repair"
                ? t("Repairing the candidate", "自动修复候选稿")
                : isReview
                  ? picture && vision
                    ? t("Checking the new PDF image", "复查新版 PDF 图像")
                    : t("Checking the updated source", "复查修改后的源码")
                  : t("Analyzing layout and source", "分析页面与源码");
          stage(caption + " · " + i + "/" + (ask ? 1 : 4));
          const include = !!(vision && picture);
          try {
            result = await api(
              "step",
              {
                job: job.key,
                version: job.config.version,
                request,
                source: part,
                stage: step,
                scope: r.scope,
                page: picture?.n || page,
                diagnostic: (
                  diag + (include ? " " + picture.hints.join(" ") : "")
                ).slice(0, 900),
                lang: job.configUi,
                history: job.recent,
                image: include ? picture.url : "",
                pageText: include ? picture.text : "",
              },
              job,
            );
          } catch (e) {
            guardJob(job);
            if (
              i < 4 &&
              mode === "edit" &&
              ["unique", "patch", "format"].includes(e.error) &&
              formatRetries++ === 0
            ) {
              diag =
                "Your previous proposal could not be applied. " +
                errors[e.error][0] +
                " Reply using valid JSON with escaped backslashes. Use short, unique exact matches. " +
                diag.slice(-480);
              step = isReview ? "review" : "repair";
              continue;
            }
            throw e;
          }
        }
        guardJob(job);
        if (result.source === part || mode === "ask") {
          if (isReview && out) {
            verdict = result.reply;
            reviewed = true;
            break;
          }
          if (lastFailure) {
            throw failure("compile");
          }
          bubble(
            "answer",
            result.reply || t("No changes proposed.", "未提出修改。"),
          );
          saveTurn(job, result.reply);
          return;
        }
        if (known.has(result.source)) throw failure("patch");
        known.add(result.source);
        reply = result.reply;
        part = result.source;
        candidate = r.whole.slice(0, r.start) + part + r.whole.slice(r.end);
        if (candidate === r.whole) throw failure("patch");
        if (out) {
          out.doc.destroy();
          out = null;
        }
        stage(t("Compiling a copy with XeLaTeX", "本机 XeLaTeX 编译副本"));
        try {
          out = await buildPDF(
            { ...files, [r.file]: candidate },
            project.main,
            () => valid(job) && job === active,
          );
          lastFailure = false;
        } catch (e) {
          guardJob(job);
          if (e.error !== "compile" || demo || i === 4) throw e;
          diag = diagnostic(e, { ...r, part });
          picture = null;
          lastFailure = true;
          step = "repair";
          stage(
            t(
              "Build failed · sending diagnostic",
              "编译未通过 · 反馈错误行和原因",
            ),
          );
          continue;
        }
        guardJob(job);
        if (
          r.scope === "page" &&
          current &&
          out.doc.numPages !== current.doc.numPages
        ) {
          if (i === 4) throw failure("scope");
          out.doc.destroy();
          out = null;
          diag =
            "Page count changed. Preserve the number of pages and avoid overflow.";
          lastFailure = true;
          picture = null;
          step = "repair";
          continue;
        }
        picture = await snapshot(out, page);
        guardJob(job);
        diag = out.notes.length
          ? "Compiler warnings: " + out.notes.join(", ")
          : "Compilation succeeded.";
        step = i === 3 ? "final" : "review";
        if (i === 4 || demo) break;
      }
      guardJob(job);
      if (!out || !picture || lastFailure) throw failure("compile");
      const report = demo
        ? t("Real compilation · no AI review", "真实编译 · 未调用 AI")
        : (reviewed
            ? vision
              ? t("Image reviewed", "已看图复查")
              : t("Source reviewed", "已复查源码")
            : t(
                "Call limit reached. Check manually.",
                "已达调用上限，请人工复核。",
              )) +
          " · " +
          count +
          t(" calls", " 次调用");
      if (reply) bubble("answer", reply);
      if (verdict && verdict !== reply) bubble("answer", verdict);
      if (!demo) saveTurn(job, [reply, verdict].join(" "));
      const warnings = out.notes
        .map((k) =>
          k === "refs" ? t("Check references", "核对引用") : notice(k, cn),
        )
        .join(" · ");
      suggest(
        r,
        job,
        candidate,
        out,
        before,
        picture,
        report + (warnings ? "\n" + warnings : ""),
      );
      out = null;
    } catch (e) {
      if (active === job) {
        if (e.error === "expired") {
          config = null;
          confirmTarget = "";
        }
        bubble(
          "problem",
          explain(e) +
            (e.error === "compile" && e.line
              ? t(" Line ", " 第 ") + e.line + t("", " 行。")
              : ""),
        );
        if (!demo) prompt.value = request;
      }
    } finally {
      out?.doc.destroy();
      temporary?.doc.destroy();
      if (active === job) {
        active = null;
        progressDone();
        refresh();
        historyPane.scrollTop = historyPane.scrollHeight;
      }
    }
  }
  async function apply() {
    const item = pending;
    if (!item) return;
    if (!valid(item) || project.files[item.r.file] !== item.r.whole) {
      changed();
      return;
    }
    if (buildBusy) return note(explain({ error: "ready" }));
    const { r, candidate } = item,
      delta = diffRange(r.whole, candidate),
      next = item.out;
    item.out = null;
    clearCandidate();
    clearTimeout(autoTimer);
    queuedBuild = false;
    if (project.current !== r.file) showFile(r.file);
    const start = cm.posFromIndex(delta.start),
      end = cm.posFromIndex(delta.oldEnd);
    cm.operation(() => {
      cm.replaceRange(
        candidate.slice(delta.start, delta.newEnd),
        start,
        end,
        "ai-edit",
      );
      cm.setSelection(start, cm.posFromIndex(delta.newEnd), { scroll: false });
    });
    clearTimeout(autoTimer);
    queuedBuild = false;
    if (project.files[r.file] !== candidate) {
      next.doc.destroy();
      compileNowClick();
      return;
    }
    const old = compiled;
    compiled = { ...next, rev };
    currentPage = item.after.n;
    pendingView = false;
    cm.scrollIntoView(start, 60);
    showIssue(null);
    if (compiled.notes.length)
      showIssue({
        warn: true,
        detail: compiled.notes
          .map((k) =>
            k === "refs"
              ? t("Check references", "核对文献引用")
              : notice(k, cn),
          )
          .join(" · "),
      });
    updateBuildLabel();
    updatePages();
    await draw();
    old?.marked?.destroy();
    old?.doc.destroy();
    bubble(
      "system",
      t("Applied to ", "已应用到 ") +
        r.file +
        t(" · Undo with ⌘Z", " · 可用 ⌘Z 撤销"),
    );
    refresh();
    if (innerWidth <= 1020) toggle(false);
    cm.focus();
  }
  el("aiSettings").onclick = el("aiModel").onclick = settings;
  el("aiProvider").onchange = () => preset(false);
  el("aiURL").oninput = () => {
    el("aiSecret").value = "";
    el("aiSecret").placeholder = t(
      "New endpoint · enter key again",
      "新地址，请重新输入密钥",
    );
    formResult();
  };
  el("aiSecret").oninput = el("aiModelId").oninput = () => formResult();
  el("aiCancel").onclick = () => dialog.close();
  dialog.onclose = () => {
    el("aiSecret").value = "";
  };
  el("aiKeyForm").onsubmit = (e) => {
    e.preventDefault();
    saveSettings(false);
  };
  el("aiTest").onclick = () => saveSettings(true);
  el("aiForget").onclick = forget;
  el("aiToggle").onclick = () => toggle(pane.hidden);
  el("aiClose").onclick = () => toggle(false);
  el("aiClear").onclick = clear;
  el("aiScope").onchange = refresh;
  el("aiEdit").onclick = () => {
    ask = false;
    refresh();
  };
  el("aiAsk").onclick = () => {
    ask = true;
    refresh();
  };
  el("aiVision").onchange = refresh;
  el("aiImprove").onclick = () =>
    offer(
      t(
        "Check the actual PDF for clipping, collisions and alignment. Improve the layout without changing the claims.",
        "请看 PDF 的实际效果，检查越界、重叠和对齐，优化排版，不改变内容含义。",
      ),
    );
  el("aiShorten").onclick = () =>
    offer(
      t(
        "Condense the wording. Preserve all numbers, equations and conclusions. Check the result visually.",
        "精简本页文字，保留所有数字、公式与核心结论，修改后看图复核。",
      ),
    );
  el("aiFix").onclick = el("aiRepair").onclick = repair;
  el("aiDemo").onclick = () => launch(true);
  el("aiSend").onclick = () => launch();
  prompt.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      launch();
    }
  };
  el("aiBack").onclick = () => el("aiComparison").close();
  el("aiAfter").onclick = el("aiCompare").onclick = () => {
    if (pending) el("aiComparison").showModal();
  };
  el("aiReject").onclick = () => {
    clearCandidate();
    bubble(
      "system",
      t("Discarded. Source unchanged.", "已放弃修改，原稿未变。"),
    );
    refresh();
  };
  el("aiApply").onclick = apply;
  addEventListener("pagehide", () => {
    if (config)
      fetch("ai/forget", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Assistant-Session": sid,
        },
        body: "{}",
        keepalive: true,
      }).catch(() => {});
  });
  return {
    refresh,
    toggle,
    leave,
    changed,
    projectChanged,
    translate() {
      document
        .querySelectorAll("#aiConfig [data-t], #aiComparison [data-t]")
        .forEach((n) => (n.textContent = t(...n.dataset.t.split("|"))));
      refresh();
    },
  };
})();
