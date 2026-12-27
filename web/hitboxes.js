// PDF user coordinates are converted to top-left page points once; UI geometry uses percentages.
const visualMap = (() => {
  const clean = sourceMap.clean;
  const merge = (a) => ({
    x: Math.min(...a.map((v) => v.x)),
    y: Math.min(...a.map((v) => v.y)),
    r: Math.max(...a.map((v) => v.r)),
    b: Math.max(...a.map((v) => v.b)),
  });
  const pixelDist = (r, s) => Math.abs(r.x - s.x) + Math.abs(r.y - s.y);
  const at = (box, x, y, pad = 0) =>
    x >= box.x - pad &&
    x <= box.r + pad &&
    y >= box.y - pad &&
    y <= box.b + pad;
  function boxFromQuad(m, u, v, w, h, api) {
    const pt = (x, y) => [
      x * m[0] + y * m[2] + m[4],
      x * m[1] + y * m[3] + m[5],
    ];
    const xy = [pt(u, v), pt(u + w, v), pt(u + w, v + h), pt(u, v + h)];
    return {
      x: Math.min(...xy.map((p) => p[0])),
      y: Math.min(...xy.map((p) => p[1])),
      r: Math.max(...xy.map((p) => p[0])),
      b: Math.max(...xy.map((p) => p[1])),
    };
  }
  async function geometry(page, api, pictures) {
    const view = page.getViewport({ scale: 1 });
    const text = await page.getTextContent({ includeMarkedContent: true });
    const boxes = [],
      stack = [];
    const tag = (v) => (/^TSobj\d+$/.test(v) ? Number(v.slice(5)) : null);
    for (let e of text.items) {
      if (e.type === "endMarkedContent") {
        stack.pop();
        continue;
      }
      if (e.type?.startsWith("beginMarkedContent")) {
        stack.push(tag(e.tag));
        continue;
      }
      if (!e.str?.trim() || !e.width) continue;
      const m = api.Util.transform(view.transform, e.transform);
      const h = Math.hypot(m[2], m[3]) || e.height;
      const font = text.styles[e.fontName];
      const a = font?.ascent || 0.86,
        desc = font?.descent || -0.18;
      const top = Math.min(1, Math.max(0.75, a)),
        bottom = Math.max(-0.28, Math.min(-0.14, desc));
      const box = boxFromQuad(
        m,
        0,
        bottom,
        e.width / (Math.hypot(m[0], m[1]) || 1),
        top - bottom,
        api,
      );
      boxes.push({
        ...box,
        str: e.str,
        text: clean(e.str),
        size: h,
        id: stack.findLast((i) => i != null),
      });
    }
    if (pictures) {
      const ops = await page.getOperatorList(),
        O = api.OPS,
        parents = [],
        markers = [];
      let matrix = view.transform;
      for (let i = 0; i < ops.fnArray.length; i++) {
        const fn = ops.fnArray[i],
          args = ops.argsArray[i];
        if (fn === O.beginMarkedContent || fn === O.beginMarkedContentProps)
          markers.push(tag(args?.[0]?.name || args?.[0]));
        else if (fn === O.endMarkedContent) markers.pop();
        else if (fn === O.save) parents.push(matrix);
        else if (fn === O.restore || fn === O.paintFormXObjectEnd)
          matrix = parents.pop() || view.transform;
        else if (fn === O.transform) matrix = api.Util.transform(matrix, args);
        else if (fn === O.paintFormXObjectBegin) {
          parents.push(matrix);
          if (args[0]) matrix = api.Util.transform(matrix, args[0]);
          const bb = args[1];
          if (bb)
            boxes.push({
              ...boxFromQuad(
                matrix,
                bb[0],
                bb[1],
                bb[2] - bb[0],
                bb[3] - bb[1],
                api,
              ),
              image: true,
              id: markers.findLast((i) => i != null),
            });
        } else if (
          fn === O.paintImageXObject ||
          fn === O.paintInlineImageXObject ||
          fn === O.paintImageMaskXObject
        ) {
          boxes.push({
            ...boxFromQuad(matrix, 0, 0, 1, 1, api),
            image: true,
            id: markers.findLast((i) => i != null),
          });
        }
      }
    }
    return { boxes, width: view.width, height: view.height };
  }
  function region(raw, selected) {
    const bounds = merge(selected);
    if (raw.kind === "table") {
      bounds.y -= 3;
      bounds.b += 3;
    }
    if (raw.kind === "math") {
      bounds.y -= 2;
      bounds.b += 2;
    }
    return {
      ...raw,
      ...bounds,
      parts: selected,
      pt: selected.find((x) => x.size)?.size || 10,
    };
  }
  // The probe carries marked content. Reconcile its boxes with actual PDF positions,
  // and reject stale or ambiguous results rather than guessing a draggable target.
  function tagged(map, geo, probe) {
    const groups = new Map();
    for (const p of probe.boxes) {
      if (p.id == null || !map.entries[p.id]) continue;
      if (!groups.has(p.id)) groups.set(p.id, []);
      groups.get(p.id).push(p);
    }
    const list = [];
    for (let [id, group] of groups) {
      let r = map.entries[id];
      if (r.kind === "image" && group.some((v) => v.image))
        group = group.filter((v) => v.image);
      else group = group.filter((v) => !v.image);
      if (!group.length || group.length > 1500) continue;
      let hits = [];
      const items = geo.boxes;
      for (const box of group) {
        const choices = items.filter(
          (x) =>
            (box.image
              ? x.image &&
                !isNaN(x.x) &&
                Math.abs(x.r - x.x - (box.r - box.x)) < 4
              : !x.image && x.text === box.text) &&
            Math.abs(x.y - box.y) < 4.5 &&
            Math.abs(x.x - box.x) < 6,
        );
        choices.sort((a, b) => pixelDist(a, box) - pixelDist(b, box));
        if (choices.length) hits.push(choices[0]);
      }
      if (hits.length < group.length * 0.75) continue;
      const v = region(r, hits);
      if (v.r - v.x <= 0 || v.b - v.y <= 0 || v.b - v.y > geo.height * 0.86)
        continue;
      list.push(v);
    }
    return list;
  }
  function immediate(map, geo, pageNo, pages) {
    const last = map.beamer
      ? Math.max(-1, ...map.entries.map((r) => r.frame))
      : null;
    const pool = map.entries.filter(
      (r) =>
        !["math", "image", "table"].includes(r.kind) &&
        (!map.beamer ||
          last + 1 !== pages ||
          r.frame < 0 ||
          r.frame + 1 === pageNo),
    );
    const keys = pool
      .map((r) => ({ ...r, txt: clean(r.text) }))
      .filter((r) => r.txt.length > 0);
    const byID = new Map();
    for (let box of geo.boxes) {
      if (box.image || box.text.length < 2) continue;
      const candidates = keys.filter((r) => r.txt.includes(box.text));
      const identical = candidates.filter((r) => r.txt === box.text);
      const matches = identical.length ? identical : candidates;
      if (matches.length !== 1) continue;
      const key = matches[0].id;
      if (!byID.has(key)) byID.set(key, []);
      byID.get(key).push(box);
    }
    const list = [];
    for (const [id, boxes] of byID) {
      const r = map.entries[id],
        text = clean(r.text);
      if (clean(boxes.map((b) => b.str).join("")) !== text) continue;
      list.push(region(r, boxes));
    }
    return list;
  }
  function nearest(list, x, y) {
    let best = null,
      score = Infinity;
    for (const r of list) {
      if (!at(r, x, y, 2.4)) continue;
      const dy = Math.abs(y - (r.y + r.b) / 2);
      const inside = r.parts.some((p) => at(p, x, y, 0.75));
      const s = (inside ? 0 : 2000) + dy + 0.002 * (r.r - r.x);
      if (s < score) {
        score = s;
        best = r;
      }
    }
    return best;
  }
  function rebase(entries, previous, actual, id, dx, dy) {
    const updated = [];
    for (const old of previous) {
      const moved = old.id === id,
        selected = [];
      for (const part of old.parts) {
        const x = part.x + (moved ? dx : 0),
          y = part.y + (moved ? dy : 0);
        const score = (v) => Math.abs(v.x - x) + Math.abs(v.y - y);
        const options = actual.boxes.filter(
          (v) =>
            (part.image
              ? v.image && Math.abs(v.r - v.x - (part.r - part.x)) < 3
              : !v.image && part.text === v.text) && score(v) <= 6,
        );
        options.sort((a, b) => score(a) - score(b));
        if (options.length) selected.push(options[0]);
      }
      if (selected.length !== old.parts.length) return null;
      updated.push(region(entries[old.id], selected));
    }
    return updated;
  }
  return { geometry, tagged, immediate, nearest, at, rebase };
})();
