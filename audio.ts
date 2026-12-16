export const rate = 48000;
export function wav(a: Float32Array, r = rate) {
  let b = new ArrayBuffer(44 + a.length * 2),
    d = new DataView(b);
  function s(i, t) {
    for (let c of t) d.setUint8(i++, c.charCodeAt(0));
  }
  function n(i, x) {
    d.setUint32(i, x, true);
  }
  s(0, "RIFF");
  n(4, b.byteLength - 8);
  s(8, "WAVEfmt ");
  n(16, 16);
  n(20, 65537);
  n(24, r);
  n(28, 2 * r);
  n(32, 1048578);
  s(36, "data");
  n(40, a.length * 2);
  a.forEach((v, i) =>
    d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true),
  );
  return new Blob([b], { type: "audio/wav" });
}
export async function decode(b: Blob, r = rate) {
  let x = await new OfflineAudioContext(1, 1, r).decodeAudioData(
    await b.arrayBuffer(),
  );
  let a = x.getChannelData(0);
  if (x.numberOfChannels > 1) {
    let y = x.getChannelData(1);
    for (let i = 0; i < a.length; i++) a[i] = (a[i] + y[i]) / 2;
  }
  return a;
}
export function pitch(a, r = rate) {
  let best = 0.65,
    p = 0;
  for (let k = Math.floor(r / 900); k < r / 70; k++) {
    let xy = 0,
      xx = 0;
    for (let j = 0; j < Math.min(a.length - k, 1400); j += 4) {
      let x = a[j],
        y = a[j + k];
      xy += 2 * x * y;
      xx += x * x + y * y;
    }
    let v = xy / (xx + 0.0001);
    if (v > best) {
      best = v;
      p = k;
    }
    if (best > 0.88 && v < best - 0.03) break;
  }
  return p ? Math.round(r / p) : 0;
}
export function inspect(a) {
  let peak = 0,
    clip = 0,
    l = -1,
    h = 0,
    notes = [];
  for (let i = 0; i < a.length; i++) {
    let v = Math.abs(a[i]);
    peak = Math.max(peak, v);
    if (v > 0.995) clip++;
  }
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i]) > Math.max(0.003, peak * 0.06)) {
      if (l < 0) l = i;
      h = i;
    }
  }
  for (
    let i = Math.max(l, 0);
    i < h - 2200;
    i += Math.max(4800, Math.floor(a.length / 80))
  ) {
    let hz = pitch(a.subarray(i, i + 2200));
    if (hz) notes.push(hz);
  }
  notes.sort((x, y) => x - y);
  let issues = [
    peak < 0.05 ? "Nhỏ −40" : "",
    clip > a.length * 0.001 ? "Chạm đỉnh −35" : "",
    h - l < a.length * 0.45 ? "Lặng dài −25" : "",
  ].filter(Boolean);
  return {
    dur: a.length / rate,
    start: Math.max(0, l / rate - 0.055),
    end: h ? Math.min(a.length / rate, h / rate + 0.09) : a.length / rate,
    issues,
    score: 100 - issues.reduce((s, t) => s + Number(t.split("−")[1]), 0),
    hz: notes[Math.floor(notes.length / 2)] || 0,
  };
}
// Overlap-add with local waveform matching for independent pitch and duration.
export function edit(x: Float32Array, c) {
  let p = 2 ** (c.pitch / 12),
    speed = c.speed,
    N = Math.round(x.length / speed),
    out = new Float32Array(N);
  if (p === 1 && speed === 1) out.set(x);
  else
    for (let i = 0; i < N; i += 768) {
      let start = i * speed,
        best = -Infinity,
        at = start;
      if (i)
        for (let k = -350; k <= 350; k += 3) {
          let sum = 0,
            energy = 0.00001;
          for (let j = 0; j < 350 && j + i < N; j += 6) {
            let t = x[Math.round(start + k + j * p)] || 0;
            sum += out[i + j] * t;
            energy += t * t;
          }
          if (sum / Math.sqrt(energy) > best) {
            best = sum / Math.sqrt(energy);
            at = start + k;
          }
        }
      for (let j = 0; j < 1152 && i + j < N; j++) {
        let t = at + j * p,
          f = Math.floor(t),
          u = t - f,
          w = i ? Math.min(1, j / 384) : 1;
        out[i + j] =
          out[i + j] * (1 - w) +
          w * ((x[f] || 0) * (1 - u) + (x[f + 1] || 0) * u);
      }
    }
  for (let i = 0; i < N; i++)
    out[i] *= c.vol * Math.min(1, i / 240, (N - i) / 360);
  return out;
}
export function join(parts) {
  let size = 0,
    marks = [];
  for (let { a, c } of parts) {
    size += Math.round(c.before * 48);
    let t = size;
    size += a.length;
    marks.push([t / rate, size / rate, c.name]);
    size += Math.round(c.after * 48);
  }
  let y = new Float32Array(size);
  parts.forEach(({ a }, i) => y.set(a, Math.round(marks[i][0] * rate)));
  return { y, marks };
}
export function denoise(x: Float32Array, r = rate) {
  if (x.length < 480) return x;
  // 85 Hz first-order high-pass filter to remove rumble, wind, and AC hum.
  let out = new Float32Array(x.length),
    alpha = 1 / (1 + (2 * Math.PI * 85) / r),
    prevX = 0,
    prevY = 0;
  for (let i = 0; i < x.length; i++) {
    prevY = alpha * (prevY + x[i] - prevX);
    prevX = x[i];
    out[i] = prevY;
  }
  let step = Math.max(120, Math.round(r * 0.01)),
    frames = Math.floor(out.length / step);
  if (frames < 10) return out;
  let rms = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let s = 0,
      off = i * step;
    for (let k = 0; k < step; k++) s += out[off + k] ** 2;
    rms[i] = Math.sqrt(s / step);
  }
  let sorted = Float32Array.from(rms).sort(),
    floor = sorted[Math.floor(frames * 0.15)],
    peak = sorted[frames - 1];
  if (peak <= floor * 2.2 || peak < 0.01) return out;
  let thr = Math.min(peak * 0.12, Math.max(0.004, floor * 2.6)),
    gain = 1;
  for (let i = 0; i < frames; i++) {
    let target = rms[i] >= thr ? 1 : 0.06;
    let coeff = target > gain ? 0.5 : 0.12;
    let off = i * step;
    for (let k = 0; k < step; k++) {
      gain += (target - gain) * (coeff / step) * 8;
      out[off + k] *= gain;
    }
  }
  return out;
}
// Detect separated phrases by finding gaps of at least 150 ms.
export function gaps(x: Float32Array, label: string) {
  let env = [];
  for (let i = 0; i < x.length; i += 480) {
    let energy = 0;
    for (let t = i; t < Math.min(i + 480, x.length); t++) energy += x[t] ** 2;
    env.push(Math.sqrt(energy / 480));
  }
  let threshold = Math.max(
      0.004,
      env.reduce((v, b) => Math.max(v, b), 0) * 0.055,
    ),
    last = -100,
    start = -1,
    ranges = [];
  for (let i = 0; i < env.length; i++) {
    if (env[i] < threshold) continue;
    if (i - last >= 16) {
      if (start >= 0) ranges.push([start, last]);
      start = i;
    }
    last = i;
  }
  if (start >= 0) ranges.push([start, last]);
  let names = label.trim().split(/\s+/);
  return ranges
    .filter(([a, b]) => b - a > 3)
    .map(([a, b], i) => ({
      start: Math.max(0, a / 100 - 0.045),
      end: Math.min(x.length / rate, b / 100 + 0.065),
      name: names[i] || "",
    }));
}
