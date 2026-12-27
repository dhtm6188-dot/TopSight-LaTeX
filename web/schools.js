// Schools are palette references only. The presenter supplies their own affiliation.
const cleanSearch = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s'’.-]/gu, "");
const schools = universityList.map((u) => ({
  ...u,
  keys: [u.zh, u.en, u.id, ...u.alias.split(" ")].map(cleanSearch),
}));
const institution = (id) => schools.find((u) => u.id === id);
function campusPanel({ get, tones, tr, cn }) {
  const el = (id) => document.getElementById(id),
    input = el("univSearch"),
    results = el("results");
  let list = [],
    idx = 0;
  function select(u) {
    get().university = u?.id || "";
    input.value = "";
    input.blur();
    find();
    tones.pick();
  }
  function find() {
    const q = cleanSearch(input.value);
    const score = (u) =>
      u.id === get().university && !q
        ? -1
        : u.keys.includes(q)
          ? 0
          : u.keys.some((s) => s.startsWith(q))
            ? 1
            : 2;
    list = schools
      .filter((u) =>
        q === "985"
          ? u.key985
          : !q || q === "211" || u.keys.some((k) => k.includes(q)),
      )
      .sort((a, b) => score(a) - score(b));
    results.replaceChildren();
    idx = 0;
    for (const u of list) {
      const b = document.createElement("button"),
        swatch = document.createElement("i"),
        title = document.createElement("span"),
        subtitle = document.createElement("small");
      b.className = "result";
      b.dataset.id = u.id;
      b.type = "button";
      swatch.className = "uniColour";
      swatch.style.background = ink(u.tone.hex)[0];
      title.textContent = cn ? u.zh : u.en;
      subtitle.textContent = cn ? u.en : u.zh;
      title.append(subtitle);
      b.append(swatch, title);
      const chosen = u.id === get().university;
      b.classList.toggle("chosen", chosen);
      b.setAttribute("aria-pressed", chosen);
      if (chosen) b.append("✓");
      b.onclick = () => select(u);
      results.append(b);
    }
    results.scrollTop = 0;
    results.hidden = !list.length || (!!get().university && !q && document.activeElement !== input);
    el("empty").hidden = !!list.length;
    el("count").textContent = cn
      ? list.length + " 所"
      : list.length + " " + (list.length === 1 ? "school" : "schools");
    const u = institution(get().university);
    if (u) el("uniName").textContent = cn ? u.zh : u.en;
  }
  input.oninput = find;
  input.onfocus = find;
  input.onclick = () => {
    if (results.hidden) find();
  };

  input.onkeydown = (e) => {
    if (!list.length || e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      select(list[idx]);
    } else if (["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      idx = Math.min(
        list.length - 1,
        Math.max(0, idx + (e.key === "ArrowDown" ? 1 : -1)),
      );
      Array.from(results.children).forEach((btn, i) =>
        btn.classList.toggle("hovered", idx === i),
      );
      results.children[idx].scrollIntoView({ block: "nearest" });
    }
  };
  el("removeSchool").onclick = () => select(null);
  return {
    restore() {
      input.value = "";
      find();
    },
  };
}
