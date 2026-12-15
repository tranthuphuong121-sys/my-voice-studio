import { rate } from "./audio";
export const styles = [
  ["Ballad", "warm piano arpeggios and lyrical strings", 78],
  ["Acoustic", "fingerpicked acoustic guitar, brushed cajon", 94],
  ["V-pop", "bright modern Vietnamese pop, punchy drums and melodic bass", 110],
  ["Bolero", "Vietnamese bolero, nylon guitar, soft Latin percussion", 72],
  ["Lo-fi", "lo-fi hip hop, mellow Rhodes, swung dusty beats", 82],
  ["EDM", "festival house, pulsing synths and four-on-the-floor kick", 128],
  ["Rock", "melodic pop rock, overdriven guitar and live drums", 120],
  ["Ru ngủ", "gentle lullaby, celesta and soft floating pads", 66],
];
// Eighth-note patterns, with step 0 on the downbeat.
const grooves = [
  ["01242121", "0", "6", ""],
  ["01214212", "04", "26", "1357"],
  ["04240242", "035", "26", "01234567"],
  ["0-240242", "03", "46", "2356"],
  ["4--24--1", "05", "26", "013457"],
  ["-4-4-4-4", "0246", "26", "1357"],
  ["03030333", "0345", "26", "01234567"],
  ["0-1-2-1-", "", "", ""],
];
export function arrange(rows, bpm: number, style: number, seconds?: number) {
  const beat = 60 / bpm;
  let t = 0,
    seed = 47;
  const spans = rows.map((w) => {
    const start = t;
    t += w.beats;
    return { start, end: t, n: w.note };
  });
  const out = new Float32Array(Math.round(rate * (seconds ?? t * beat)));
  const [keys, kick, snare, hat] = grooves[style];
  function hit(at, len, kind, n, gain) {
    const begin = Math.round(at * beat * rate),
      count = Math.round(len * beat * rate),
      f = 2 * Math.PI * 440 * 2 ** ((n - 69) / 12);
    for (let i = 0; i < count && i + begin < out.length; i++) {
      const s = i / rate,
        x = f * s,
        u = i / count;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      let y =
        kind === 1
          ? Math.sin(314 * s + 13 * (1 - Math.exp(-45 * s))) * Math.exp(-20 * s)
          : kind === 2
            ? (noise + 0.4 * Math.sin(1120 * s)) * Math.exp(-25 * s)
            : kind === 3
              ? noise * Math.exp(-85 * s)
              : kind === 4
                ? Math.sin(x) * Math.exp(-2 * u)
                : (Math.sin(x) +
                    0.32 * Math.sin(2.002 * x) +
                    0.17 * Math.sin((style === 7 ? 5.02 : 3) * x)) *
                  Math.exp(-(style === 1 ? 7 : 3) * u);
      if (!kind && [5, 6].includes(style)) y = Math.tanh(2 * y);
      out[i + begin] +=
        gain * y * Math.min(1, i / (kind ? 35 : 210), (count - i) / 650);
    }
  }
  const keyscores = Array.from({ length: 12 }, (_, k) =>
    spans.reduce(
      (sum, a) =>
        sum +
        ([0, 2, 4, 5, 7, 9, 11].includes((a.n - k + 12) % 12)
          ? a.end - a.start
          : 0),
      0,
    ),
  );
  const shift = keyscores.indexOf(Math.max(...keyscores));
  for (let b = 0; b < t; b += 4) {
    let best = -Infinity,
      notes = [];
    for (const root of [0, 7, 9, 5, 2, 4]) {
      const r = 48 + ((root + shift) % 12),
        ch = [r, r + ([9, 2, 4].includes(root) ? 3 : 4), r + 7, r + 12];
      let score = root === [0, 7, 9, 5][(b / 4) % 4] ? 0.65 : 0;
      for (const a of spans)
        if (ch.some((k) => (a.n - k) % 12 === 0))
          score += Math.max(0, Math.min(a.end, b + 4) - Math.max(a.start, b));
      if (score > best) {
        best = score;
        notes = ch;
      }
    }
    for (let i = 0; i < 8; i++) {
      const at = b + i / 2 + (style === 4 && i % 2 ? 0.09 : 0),
        k = keys[i];
      if (k === "4")
        notes
          .slice(0, 3)
          .forEach((n, h) => hit(at + 0.018 * h, 1, 0, n + 12, 0.045));
      else if (k !== "-")
        hit(
          at,
          style === 7 ? 3 : 1.35,
          0,
          notes[+k] + (style === 7 ? 24 : 12),
          0.085,
        );
      if (i % 4 === 0) hit(at, 1.9, 4, notes[0] - 12, 0.095);
      if (kick.includes(String(i))) hit(at, 0.65, 1, 0, 0.19);
      if (snare.includes(String(i))) hit(at, 0.45, 2, 0, 0.09);
      if (hat.includes(String(i))) hit(at, 0.21, 3, 0, 0.05);
    }
  }
  return out;
}
