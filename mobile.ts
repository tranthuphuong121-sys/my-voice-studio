import { strToU8, strFromU8, zipSync } from "fflate";
import { rate, wav, pitch, gaps, edit } from "./audio";
export const mobile = location.origin === "http://127.0.0.1:8764";
export let host = "";
let secret: CryptoKey | null = null;
export function disconnect() {
  host = "";
  secret = null;
  try { sessionStorage.removeItem("mvs_pair"); } catch {}
}
export async function pair(ip: string, code: string) {
  const parts = ip.trim().split(".").map(Number);
  if (
    !/^\d{1,3}(\.\d{1,3}){3}$/.test(ip.trim()) ||
    parts.some((v) => v > 255) ||
    !(
      parts[0] === 10 ||
      (parts[0] === 192 && parts[1] === 168) ||
      (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31)
    )
  )
    throw Error("Nhập địa chỉ IPv4 mạng nội bộ trên cửa sổ WiFi.bat.");
  const raw = code.toUpperCase().replace(/[\s-]/g, "");
  if (!/^[A-Z2-7]{26}$/.test(raw))
    throw Error("Mã cần 26 ký tự, không tính dấu gạch.");
  const bits = [...raw]
    .map((x) =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        .indexOf(x)
        .toString(2)
        .padStart(5, "0"),
    )
    .join("");
  if (bits.slice(-2) !== "00") throw Error("Kiểm tra lại ký tự cuối của mã.");
  const k = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(
      bits
        .slice(0, 128)
        .match(/.{8}/g)!
        .map((t) => parseInt(t, 2)),
    ),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  let addr = parts.join(".");
  let result = await exchange(addr, k, "/status");
  let info = await result.json();
  if (!result.ok || !info.ready)
    throw Error("Máy tính chưa cài đủ thư viện. Chạy WiFi.bat.");
  host = addr;
  secret = k;
  try { sessionStorage.setItem("mvs_pair", JSON.stringify({ ip: addr, code: raw })); } catch {}
  return info;
}
export async function restorePair() {
  if (!mobile || host) return null;
  try {
    let saved = JSON.parse(sessionStorage.getItem("mvs_pair") || "null");
    if (saved?.ip && saved?.code) return await pair(saved.ip, saved.code);
  } catch {
    disconnect();
  }
  return null;
}
async function exchange(
  ip: string,
  k: CryptoKey,
  path: string,
  form?: FormData,
) {
  const input = new Response(form),
    nonce = crypto.getRandomValues(new Uint8Array(12));
  const meta =
    JSON.stringify([
      path,
      input.headers.get("Content-Type") || "application/octet-stream",
    ]) + "\n";
  const bytes = await new Blob([meta, await input.arrayBuffer()]).arrayBuffer();
  if (bytes.byteLength > 67000000)
    throw Error(
      "Tệp quá dài cho chế độ điện thoại. Hãy chia thành đoạn dưới 6 phút.",
    );
  const enc = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: nonce,
      additionalData: new TextEncoder().encode("MVS16 request"),
    },
    k,
    bytes,
  );
  const controller = new AbortController(),
    timer = setTimeout(
      () => controller.abort(),
      path === "/status" ? 12000 : 1200000,
    );
  try {
    let r = await fetch("http://" + ip + ":8766/bridge", {
      method: "POST",
      body: new Blob([nonce, enc], { type: "application/octet-stream" }),
      credentials: "omit",
      redirect: "error",
      signal: controller.signal,
    });
    if (!r.ok)
      throw Error(
        r.status === 403
          ? "Sai mã hoặc máy tính đã đổi phiên."
          : r.status === 429
            ? "Máy tính đang bận. Hãy thử lại."
            : "Lỗi kết nối " + r.status,
      );
    let buf = new Uint8Array(await r.arrayBuffer());
    let additionalData = new Uint8Array([
      ...new TextEncoder().encode("MVS16 response"),
      ...nonce,
    ]);
    let plain = new Uint8Array(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: buf.slice(0, 12), additionalData },
        k,
        buf.slice(12),
      ),
    );
    let pos = plain.indexOf(10),
      [status, type] = JSON.parse(strFromU8(plain.slice(0, pos)));
    return new Response(plain.subarray(pos + 1), {
      status,
      headers: { "Content-Type": type },
    });
  } catch (e) {
    if (e instanceof TypeError || e instanceof DOMException)
      throw Error(
        "Không liên lạc được với máy tính. Kiểm tra cùng Wi-Fi, quyền mạng nội bộ, địa chỉ IP và WiFi.bat.",
      );
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
export function studioFetch(
  path: string,
  options: { method: string; headers: any; body: FormData },
) {
  if (!mobile) return fetch(path, options);
  if (!secret) throw Error("Chưa ghép máy tính.");
  return exchange(host, secret, path, options.body);
}
let writing = false;
export async function saveAndroid(b: Blob, name: string) {
  const api = (window as any).StudioExport;
  if (writing) return alert("Đang ghi tệp trước.");
  writing = true;
  try {
    if (!api.begin(name)) throw Error();
    for (let i = 0; i < b.size; i += 196608) {
      let a = new Uint8Array(await b.slice(i, i + 196608).arrayBuffer()),
        s = "";
      for (let j = 0; j < a.length; j += 8192)
        s += String.fromCharCode(...a.subarray(j, j + 8192));
      if (!api.write(btoa(s))) throw Error();
    }
    if (!api.finish(true)) throw Error();
  } catch {
    api.finish(false);
    alert("Không lưu được tệp. Kiểm tra bộ nhớ điện thoại.");
  } finally {
    writing = false;
  }
}
export function localWords(x: Float32Array, text: string) {
  let rows = gaps(x, text),
    labels = text.trim().split(/\s+/);
  if (!rows.length) throw Error("Chưa phát hiện giọng đọc.");
  if (rows.length !== labels.length)
    throw Error(
      "Phát hiện " +
        rows.length +
        " đoạn, nhãn có " +
        labels.length +
        " tiếng. Hãy đọc cách nhau nửa giây và đặt tên bản thu đúng lời hoặc ghép máy tính để nhận dạng.",
    );
  return rows;
}
function fundamental(x: Float32Array) {
  let f = [];
  for (let k = 0; k + 2400 <= x.length; k += 720) {
    let a = x.subarray(k, k + 2400);
    if (a.reduce((m, v) => m + v * v, 0) < 0.12) continue;
    let hz = pitch(a);
    if (hz >= 70 && hz < 700) f.push(hz);
  }
  return f.sort((a, b) => a - b)[Math.floor(f.length / 2)] || 0;
}
export async function offlineSong(x: Float32Array, m: any) {
  let events = [],
    size = 0;
  for (let row of m.rows) {
    if (
      row.start < 0 ||
      row.end > x.length / rate + 0.01 ||
      row.end - row.start < 0.06
    )
      throw Error("Kiểm tra lại mốc " + row.name);
    let frames = Math.round((rate * 60 * row.beats) / m.bpm);
    let a = x.slice(Math.round(row.start * rate), Math.round(row.end * rate)),
      hz = fundamental(a);
    if (!hz)
      throw Error("Chưa đo được nốt ở “" + row.name + "”. Hãy thu rõ hơn.");
    let target = 440 * 2 ** ((row.note - 69) / 12);
    events.push({ frames, hz, target, a, offset: size, row });
    size += frames;
    if (size > rate * 60) throw Error("Chia bài thành đoạn dưới 60 giây.");
  }
  const v = new Float32Array(size),
    bed = new Float32Array(size),
    mix = new Float32Array(size),
    report = [];
  for (let { frames, hz, target, a, offset, row } of events) {
    let out = edit(a, {
      pitch: 12 * Math.log2(target / hz),
      speed: a.length / frames,
      vol: 1,
    });
    let phase = 0;
    for (let i = 0; i < frames; i++) {
      let time = i / rate,
        u = i / frames;
      phase +=
        2 **
        ((m.depth * Math.sin(2 * Math.PI * 5.2 * time) * Math.min(1, u * 2)) /
          1200);
      v[i + offset] = out[Math.floor(phase)] || 0;
      bed[i + offset] =
        0.085 *
        (Math.sin(Math.PI * target * time) +
          0.55 * Math.sin(0.5 * Math.PI * target * time)) *
        Math.exp(-4 * time) *
        Math.min(1, time * 90, (frames - i) / 600);
      mix[i + offset] = 0.8 * v[i + offset] + bed[i + offset];
    }
    let measured = fundamental(
      v.subarray(
        offset + Math.floor(0.28 * frames),
        offset + Math.floor(0.72 * frames),
      ),
    );
    report.push({
      name: row.name,
      note: row.note,
      error: measured ? Math.round(1200 * Math.log2(measured / target)) : null,
    });
  }
  const result = { vocal: wav(v), mix: wav(mix), report },
    files: any = {};
  for (let [name, blob] of Object.entries({
    "vocal.wav": result.vocal,
    "mix.wav": result.mix,
    "backing.wav": wav(bed),
  }))
    files[name] = new Uint8Array(await blob.arrayBuffer());
  files["notes.json"] = strToU8(JSON.stringify(report));
  return {
    ...result,
    pack: new Blob([zipSync(files, { level: 0 }) as any], {
      type: "application/zip",
    }),
  };
}
