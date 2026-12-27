const bytes = (s) => new TextEncoder().encode(s);
function zip(files) {
  let entries = [],
    central = [],
    offset = 0;
  function record(...v) {
    let a = [];
    for (let [n, width] of v)
      for (let j = 0; j < width; j++) a.push((n >>> (j * 8)) & 255);
    return new Uint8Array(a);
  }
  for (let [name, str] of Object.entries(files)) {
    let n = bytes(name),
      b = str instanceof Uint8Array ? str : bytes(str),
      crc = -1;
    for (let v of b) {
      crc ^= v;
      for (let j = 0; j < 8; j++)
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    let common = [
      [20, 2],
      [0x800, 2],
      [0, 2],
      [0, 2],
      [33, 2],
      [~crc, 4],
      [b.length, 4],
      [b.length, 4],
      [n.length, 2],
      [0, 2],
    ];
    let h = record([0x04034b50, 4], ...common);
    entries.push(h, n, b);
    central.push(
      record(
        [0x02014b50, 4],
        [20, 2],
        ...common,
        [0, 2],
        [0, 2],
        [0, 2],
        [0, 4],
        [offset, 4],
      ),
      n,
    );
    offset += h.length + n.length + b.length;
  }
  let count = central.length / 2;
  return new Blob(
    [
      ...entries,
      ...central,
      record(
        [0x06054b50, 4],
        [0, 4],
        [count, 2],
        [count, 2],
        [central.reduce((s, v) => s + v.length, 0), 4],
        [offset, 4],
        [0, 2],
      ),
    ],
    { type: "application/zip" },
  );
}
