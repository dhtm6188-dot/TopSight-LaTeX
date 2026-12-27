function hueAngle([r, g, b]) {
  const m = Math.max(r, g, b),
    d = m - Math.min(r, g, b);
  if (!d) return 0;
  return (
    (360 +
      60 *
        (r === m ? (g - b) / d : g === m ? 2 + (b - r) / d : 4 + (r - g) / d)) %
    360
  );
}
function colourFamily(hex) {
  const c = rgb(hex);
  if (Math.max(...c) - Math.min(...c) < 25) return "neutral";
  const h = hueAngle(c);
  if (h < 15 || h >= 340) return "red";
  if (h < 65) return "gold";
  if (h < 157) return "green";
  if (h < 193) return "teal";
  if (h < 260) return "blue";
  return "purple";
}
const recommendations = {
  // Mix the original and classic collections without changing their saved IDs.
  red: [4, 10, 0, 14, 3, 5],
  purple: [13, 12, 4, 2, 10, 7],
  blue: [11, 2, 5, 6, 12, 0],
  teal: [12, 11, 15, 7, 1, 13],
  green: [12, 14, 0, 11, 2, 7],
  gold: [14, 10, 11, 3, 1, 0],
  neutral: [1, 0, 7, 13, 10, 15],
};
function rankedThemes(hex) {
  return recommendations[colourFamily(hex)];
}
function campusPalette({ get, cn, tr, change }) {
  const id = (k) => document.getElementById(k);
  function use(mode, rank) {
    const o = get(),
      u = institution(o.university);
    if (!u) return;
    o.toneMode = mode;
    o.color = (mode === "alternate" ? u.tone.alt : u.tone).hex;
    change(rank ? rankedThemes(o.color)[0] : null);
  }
  function pick() {
    const o = get();
    if (o.university) use("school", true);
    else {
      if (o.toneMode !== "manual") {
        o.toneMode = "theme";
        o.color = themePreset(o.theme).color;
      }
      change(null);
    }
  }
  function render() {
    const o = get(),
      school = institution(o.university),
      u = school?.tone;
    id("toneBox").hidden = !school;
    if (!school) return;
    const name = (t) => (cn ? t.cn : t.en);
    const primary =
      name(u) ||
      (u.suggested
        ? tr("Suggested color", "建议色")
        : tr("Reference color", "参考色"));
    const ac = ink(o.color)[0];
    const manual = o.toneMode === "manual";
    id("toneDot").style.background = ac;
    id("toneValue").textContent = ac.toUpperCase();
    id("toneLabel").textContent = manual
      ? tr("Custom", "自选颜色")
      : o.toneMode === "alternate" && u.alt
        ? name(u.alt)
        : primary;
    id("toneRef").hidden = !u.ref;
    if (u.ref) id("toneRef").href = u.ref;
    id("toneNote").textContent =
      ac !== o.color
        ? tr("Darkened for readability.", "已加深以保持对比度。")
        : "";
    const row = id("toneChoices");
    row.replaceChildren();
    for (const [mode, t] of [
      ["school", u],
      ["alternate", u.alt],
    ]) {
      if (!t || (!u.alt && !manual)) continue;
      const key = document.createElement("button"),
        dot = document.createElement("i");
      dot.style.background = t.hex;
      key.append(
        dot,
        !u.alt && manual ? tr("Restore color", "恢复校色") : name(t),
      );
      key.setAttribute("aria-pressed", mode === o.toneMode);
      key.onclick = () => use(mode, true);
      row.append(key);
    }
    const picker = id("tonePicker");
    picker.value = o.color;
    picker.oninput = (e) => {
      o.color = e.target.value;
      o.toneMode = "manual";
      change(null);
    };
  }
  return { pick, render };
}
