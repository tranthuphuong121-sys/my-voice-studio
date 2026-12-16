/// <reference types="vite/client" />
import {
  mobile,
  host,
  pair,
  restorePair,
  disconnect,
  studioFetch,
  saveAndroid,
  localWords,
  offlineSong,
} from "./mobile";
import { ComputerQR, Scan } from "./pairing";
import React from "react";
import { createRoot } from "react-dom/client";
import {
  Mic,
  AudioLines,
  Library,
  Music2,
  SlidersHorizontal,
  FolderOpen,
  Settings,
  UserRound,
  BrainCircuit,
  Home,
  Play,
  Pause,
  Square,
  SkipForward,
  Download,
  Upload,
  Undo2,
  Redo2,
  Moon,
  Trash2,
  Sun,
  Plus,
  Headphones,
  HardDrive,
  Scissors,
  Cloud,
  Check,
  Sparkles,
} from "lucide-react";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { gaps, rate, wav, decode, inspect, edit, join, pitch, denoise } from "./audio";
import "./style.css";
const root = createRoot(document.getElementById("root")!),
  uid = () => crypto.randomUUID(),
  fresh = () => ({
    title: "Câu chuyện của tôi",
    text: "Mẹ yêu các con rất nhiều!",
    words: [],
    tracks: [],
    id: uid(),
  }),
  profile = (name) => ({
    name,
    id: uid(),
    bio: "",
    samples: [],
    projects: [fresh()],
    list: [],
    ok: false,
  });
let db,
  data: any,
  p: any,
  j: any,
  page = 2,
  word = "Mẹ",
  mood = "Dịu dàng",
  auto = true,
  autoEmotions = true,
  autoDenoise = true,
  count = false,
  karaoke = false,
  karaokeBeat: Blob | null = null,
  karaokeBeatName = "",
  karaokePlayer = new Audio(),
  karaokeUrl = "",
  karaokeStart = 0,
  karaokePace = 2.0,
  karaokeTimer: any = null,
  queue = [],
  draft: any,
  replaceId = "",
  rec: any,
  ctx: any,
  mode = "",
  stream,
  raf,
  player = new Audio(),
  url = "",
  songSegsGuide = "",
  songSegs: { start: number; end: number }[] = [],
  filter = "",
  selected = 0,
  undos = [],
  redos = [],
  busy = "",
  storage = "",
  cuts = [],
  base: any,
  ai = false,
  ref = "",
  quality = 48000,
  dirty = false;
let menu = [
    "Trang chủ",
    "Giọng của tôi",
    "Thu âm",
    "Kho âm thanh",
    "Ghép câu",
    "Giai điệu",
    "Phòng mix",
    "Giọng AI",
    "Dự án",
    "Cài đặt",
  ],
  icons = [
    Home,
    UserRound,
    Mic,
    Library,
    AudioLines,
    Music2,
    SlidersHorizontal,
    BrainCircuit,
    FolderOpen,
    Settings,
  ];
const emotions =
  "Bình thường|Dịu dàng|Vui vẻ|Yêu thương|Trìu mến|Xúc động|Hạnh phúc|Phấn khích|Buồn|Nghẹn ngào|Tức giận|Nghiêm túc|Ngạc nhiên|Lo lắng|Hồi hộp|Hài hước|Thì thầm|Kể chuyện|Đọc thơ|Ru ngủ|Dẫn chương trình|Thuyết minh|Hát".split(
    "|",
  );
const lists = {
  "Gia đình": "Mẹ|yêu|các|con|rất|nhiều|Bố|ông|bà|nhà|Mỡ|Bénh",
  "Thanh điệu": "ma|mà|má|mả|mã|mạ|ba|bà|bá|bả|bã|bạ",
  "Luyện âm":
    "an|ăn|ân|em|êm|im|ong|ông|ơn|ung|ưng|yêu|cha|ghế|nghỉ|trời|quả|phố|thỏ|khế|nhớ|sách|vườn|xanh",
  "Câu ngắn":
    "Mẹ yêu các con rất nhiều!|Hôm nay trời đẹp quá!|Cả nhà ăn cơm nhé.|Chúc con ngủ ngon.|Mình về nhà thôi.",
  "Biểu cảm": "Ôi, tuyệt quá!|Mẹ nhớ con lắm.|Thật vậy sao?",
  "Đoạn văn":
    "Sáng nay, nắng vàng ghé qua cửa sổ. Hai chị em ríu rít kể chuyện trên đường đến trường.",
  "Giọng hát": "Đô rê mi fa sol la si đô|Mừng sinh nhật cả nhà mình",
};
async function splitGaps(a) {
  let r = gaps(await decode(a.blob), a.name);
  if (r.length < 2)
    throw Error(
      "Không tìm thấy khoảng nghỉ rõ. Hãy dùng Cắt hoặc đọc cách nhau khoảng nửa giây.",
    );
  base = a;
  cuts = r;
  scrollTo(0, 0);
}
let group = "Gia đình";
function key(t) {
  return t
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .trim()
    .replace(/ +/g, " ");
}
function matches(t) {
  return p.samples
    .filter((a) => key(a.name) === key(t) && !a.source.startsWith("Nhạc"))
    .sort(
      (a, b) =>
        Number(human(b)) - Number(human(a)) || (b.time || 0) - (a.time || 0),
    );
}
function refreshWordLinks(name, id) {
  let k = key(name);
  if (!k || !id) return;
  for (let prj of p.projects)
    for (let c of prj.words || [])
      if (!c.pinned && key(c.name) === k) c.id = id;
}
function plan() {
  return [
    ...new Set([
      ...(group === "Của tôi" ? p.list : lists[group].split("|")),
      ...(group === "Gia đình" ? p.list : []),
    ]),
  ].sort(
    (x, y) =>
      Number(matches(x).some((a) => a.score >= 75)) -
      Number(matches(y).some((a) => a.score >= 75)),
  );
}
function change() {
  p = data.people[0];
  j = p.projects[0];
  selected = 0;
  undos = [];
  redos = [];
  draft = p.draft || null;
  mood = draft?.mood || p.turn?.mood || "Dịu dàng";
  base = null;
  cuts = [];
  filter = "";
  ref = refs().find((a) => a.id === p.refId)?.id || "";
  group =
    p.turn?.group && (p.turn.group === "Của tôi" || lists[p.turn.group])
      ? p.turn.group
      : "Gia đình";
  queue = Array.isArray(p.turn?.queue) ? p.turn.queue : plan();
  word = draft?.label ?? p.turn?.word ?? (queue[0] || "");
}
let pendingWrites = 0;
window.addEventListener("beforeunload", (event) => {
  if (pendingWrites || mode || dirty) {
    event.preventDefault();
    event.returnValue = true;
  }
});
let diskTimer: any = null;
let phonePushTimer: any = null;
async function saveToDisk() {
  if (mobile || location.hostname !== "127.0.0.1" || !data?.people?.length) return;
  try {
    let packed = await mayPack(data.people);
    await fetch("/local/save", {
      method: "POST",
      headers: { "X-Studio": "local" },
      body: new Blob([packed as any], { type: "application/zip" }),
    });
  } catch {}
}
async function syncToPC(quiet = true) {
  if (!mobile || !host || !data?.people?.length) return;
  try {
    let packed = await mayPack(data.people);
    if (packed.byteLength > 66000000) return;
    let r = await studioFetch("/sync/upload", {
      method: "POST",
      headers: { "X-Studio": "local" },
      body: new Blob([packed as any], { type: "application/zip" }) as any,
    });
    if (!r.ok) throw Error("Không gửi được dữ liệu lên PC.");
    if (!quiet) alert("Đã đồng bộ dữ liệu lên máy tính!");
  } catch (e: any) {
    if (!quiet) alert(e?.message || "Lỗi đồng bộ lên PC.");
  }
}
function save() {
  if (draft) {
    draft.label = word;
    draft.mood = mood;
  }
  p.draft = draft;
  p.turn = { group, word, mood, queue };
  let tx = db.transaction("local", "readwrite");
  tx.objectStore("local").put(data, "v1");
  pendingWrites++;
  tx.onabort = () => {
    pendingWrites--;
    dirty = true;
    draw();
    alert("Không lưu được. Hãy sao lưu ZIP và kiểm tra dung lượng.");
  };
  tx.oncomplete = () => {
    pendingWrites--;
    dirty = false;
    if (!pendingWrites) {
      draw();
      clearTimeout(diskTimer);
      diskTimer = setTimeout(() => void saveToDisk(), 1200);
      if (mobile && host) {
        clearTimeout(phonePushTimer);
        phonePushTimer = setTimeout(() => void syncToPC(true), 1800);
      }
    }
  };
}
function update() {
  save();
  draw();
}
function stop() {
  player.pause();
  if (url) URL.revokeObjectURL(url);
  url = "";
}
function go(n) {
  if (mode || busy) return;
  stop();
  page = n;
  draw();
  window.scrollTo(0, 0);
}
player.ontimeupdate = () => {
  if (page === 5 && url) draw();
};
player.onended = () => {
  if (page === 5) draw();
};
async function play(b) {
  stop();
  player.src = url = URL.createObjectURL(b);
  await player.play();
  draw();
}
player.onended = () => {
  stop();
  draw();
};
function download(b, name) {
  if (mobile && (window as any).StudioExport) {
    void saveAndroid(b, name);
    return;
  }
  let a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function job(f) {
  if (busy || mode) return;
  busy = "Đang xử lý…";
  draw();
  try {
    await f();
  } catch (e) {
    if (
      mobile &&
      host &&
      /Không liên lạc|Sai mã|máy tính đã đổi phiên/.test(e.message || "")
    ) {
      disconnect();
      ai = musicReady = false;
      alert(
        e.message +
          " Đã chuyển về ngoại tuyến. Hãy thử lại tác vụ sau khi ghép nối.",
      );
    } else alert(e.message || String(e));
  } finally {
    busy = "";
    draw();
  }
}
function consent() {
  if (!p.ok) {
    if (
      !confirm(
        "Tôi sở hữu giọng này hoặc có sự đồng ý của người nói và người giám hộ nếu là trẻ em. Tôi có quyền dùng các tệp nhập vào.",
      )
    )
      return false;
    p.ok = true;
    save();
  }
  return true;
}
function wave(a, live = false) {
  let canvas = document.querySelector("canvas");
  if (!canvas) return;
  let g = canvas.getContext("2d");
  g.clearRect(0, 0, 800, 110);
  for (let i = 0; i < 160; i++) {
    let h = 0;
    if (a)
      for (
        let k = Math.floor((i * a.length) / 160);
        k < ((i + 1) * a.length) / 160;
        k += Math.max(1, Math.floor(a.length / 16000))
      )
        h = Math.max(h, Math.abs(a[k]));
    let v = Math.max(1.7, Math.min(52, h * (live ? 300 : 75)));
    g.fillStyle = h ? "#29836b" : "#aebfb2";
    g.fillRect(5 * i, 55 - v, 3, 2 * v);
  }
}
async function receive(b, source = "Nhập tệp") {
  let a = await decode(b);
  if (!a.length) throw Error("Tệp trống");
  if (autoDenoise && !source.includes("AI")) {
    a = denoise(a);
    b = wav(a);
  }
  draft = {
    label: word,
    blob: b,
    id: uid(),
    source,
    time: Date.now(),
    ...inspect(a),
  };
  save();
  draw();
  wave(a);
}
function closeMic() {
  cancelAnimationFrame(raf);
  stream?.getTracks().forEach((t) => t.stop());
  ctx?.close();
  ctx = null;
  karaokePlayer.pause();
  clearInterval(karaokeTimer);
  karaokeTimer = null;
  if (karaokeUrl) {
    URL.revokeObjectURL(karaokeUrl);
    karaokeUrl = "";
  }
  mode = "";
  draw();
}
async function record() {
  if (
    mode ||
    busy ||
    !consent() ||
    (draft && !confirm("Thu lại và thay thế bản nháp chưa lưu?"))
  )
    return;
  stop();
  mode = "Xin quyền micro";
  draw();
  try {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (micErr) {
        let sm = (window as any).StudioMic;
        if (!sm?.start?.()) throw micErr;
        if (count)
          for (let k = 3; k; k--) {
            mode = "Chuẩn bị " + k;
            draw();
            await new Promise((r) => setTimeout(r, 1000));
          }
        rec = {
          state: "recording",
          pause() {},
          resume() {},
          stop() {
            let b64 = sm.stop();
            closeMic();
            if (!b64) return alert("Không thu được âm thanh từ micro.");
            let bin = atob(b64),
              bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            let dv = new DataView(bytes.buffer),
              f32 = new Float32Array(bytes.byteLength >> 1);
            for (let i = 0; i < f32.length; i++)
              f32[i] = dv.getInt16(i * 2, true) / 32768;
            job(() => receive(wav(f32, 48000), "Micro"));
          },
        };
        mode = "Đang thu";
        if (karaoke) {
          karaokeStart = performance.now();
          clearInterval(karaokeTimer);
          karaokeTimer = setInterval(() => {
            if (mode === "Đang thu" && page === 2) draw();
          }, 100);
        }
        draw();
        return;
      }
    }
    ctx = new AudioContext();
    await ctx.resume();
    let analyser = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(analyser);
    let a = new Float32Array(analyser.fftSize),
      start = 0;
    function frame() {
      analyser.getFloatTimeDomainData(a);
      wave(a, true);
      let el = document.getElementById("hz");
      if (el && mode === "Đang thu" && performance.now() - start > 120) {
        start = performance.now();
        let h = pitch(a, ctx.sampleRate);
        el.textContent = h
          ? h + " Hz · " + note(Math.round(69 + 12 * Math.log2(h / 440)))
          : "Đang thu…";
      }
      raf = requestAnimationFrame(frame);
    }
    frame();
    if (count)
      for (let k = 3; k; k--) {
        mode = "Chuẩn bị " + k;
        draw();
        await new Promise((r) => setTimeout(r, 1000));
      }
    let chunks = [];
    rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      let b = new Blob(chunks, { type: rec.mimeType });
      closeMic();
      job(() => receive(b, "Micro"));
    };
    rec.onerror = () => {
      closeMic();
      alert("Ghi âm bị gián đoạn. Hãy kiểm tra micro.");
    };
    rec.start(500);
    if (karaoke && karaokeBeat) {
      if (karaokeUrl) URL.revokeObjectURL(karaokeUrl);
      karaokePlayer.src = karaokeUrl = URL.createObjectURL(karaokeBeat);
      karaokePlayer.currentTime = 0;
      void karaokePlayer.play().catch(() => {});
    }
    mode = "Đang thu";
    if (karaoke) {
      karaokeStart = performance.now();
      clearInterval(karaokeTimer);
      karaokeTimer = setInterval(() => {
        if (mode === "Đang thu" && page === 2) draw();
      }, 100);
    }
    draw();
  } catch (e: any) {
    closeMic();
    alert(
      "Chưa mở được micro (" +
        (e?.name || e?.message || "lỗi quyền") +
        "). Hãy dùng Chrome trên localhost hoặc HTTPS, cấp quyền micro hoặc nhập tệp ghi âm.",
    );
  }
}
function next() {
  queue = queue.filter((t) => key(t) !== key(word));
  word = queue[0] || "";
  update();
}
async function saveAllCuts() {
  if (!base || !cuts.length) return;
  let pcm = await decode(base.blob),
    saved = 0;
  for (let a of cuts) {
    if (!a.name.trim() || a.end <= a.start) continue;
    let x = pcm.slice(a.start * rate, a.end * rate);
    let id = uid();
    p.samples.unshift({
      id,
      parent: base.id,
      blob: wav(x),
      name: a.name.trim(),
      mood: base.mood,
      time: Date.now(),
      source: "Cắt · " + base.source,
      ...inspect(x),
    });
    refreshWordLinks(a.name, id);
    saved++;
  }
  cuts = [];
  base = null;
  if (saved) update();
}
async function splitKaraoke(a) {
  let targetWords = (word || "").trim().split(/\s+/).filter(Boolean);
  if (ai) {
    await api("words", a);
    if (
      cuts.length &&
      targetWords.length &&
      cuts.length === targetWords.length
    ) {
      cuts = cuts.map((c, i) => ({ ...c, name: targetWords[i] }));
      draw();
    }
  } else {
    let r = gaps(await decode(a.blob), word || a.name);
    if (!r.length)
      throw Error(
        "Chưa kết nối máy chủ AI và không tìm thấy khoảng nghỉ rõ để tách chữ.",
      );
    base = a;
    cuts = r;
    page = 3;
    draw();
  }
}
function accept() {
  if (!key(word)) return alert("Nhập nội dung bản ghi.");
  let a = {
    ...draft,
    name: karaoke ? word.trim().slice(0, 60) : word.trim(),
    mood,
    source: karaoke ? "Karaoke" : draft.source,
  };
  attachNew(a);
  if (replaceId) {
    let idx = p.samples.findIndex((x) => x.id === replaceId);
    if (idx >= 0) {
      a.id = replaceId;
      p.samples[idx] = a;
    } else p.samples.unshift(a);
    replaceId = "";
  } else p.samples.unshift(a);
  const generated = a.source.includes("AI");
  const isKaraoke = karaoke && !generated;
  if (!isKaraoke) refreshWordLinks(a.name, a.id);
  draft = null;
  if (generated) {
    if (key(a.name) === key(j.text)) {
      checkpoint();
      j.words = [{ ...defaults, name: a.name, id: a.id }];
      selected = 0;
    }
    page = 4;
  } else if (auto && !isKaraoke) next();
  update();
  if (isKaraoke) void job(() => splitKaraoke(a));
  else if (autoEmotions && !generated) void expandEmotions(a);
}
function note(n) {
  return (
    [
      "Đô",
      "Đô♯",
      "Rê",
      "Rê♯",
      "Mi",
      "Fa",
      "Fa♯",
      "Sol",
      "Sol♯",
      "La",
      "La♯",
      "Si",
    ][n % 12] +
    (Math.floor(n / 12) - 1)
  );
}
const defaults = {
  speed: 1,
  pitch: 0,
  vol: 1,
  before: 0,
  after: 65,
  emotion: "Bình thường",
  strength: 70,
};
function checkpoint() {
  undos.push(structuredClone(j));
  if (undos.length > 40) undos.shift();
  redos = [];
}
function undo(a, b) {
  b.push(structuredClone(j));
  Object.assign(j, a.pop());
  selected = 0;
  update();
}
function build() {
  checkpoint();
  let tokens = j.text.trim().split(/\s+/).filter(Boolean);
  j.words = [];
  while (tokens.length) {
    let n = Math.min(tokens.length, 40);
    while (n > 1 && !matches(tokens.slice(0, n).join(" ")).length) n--;
    let name = tokens.splice(0, n).join(" ");
    j.words.push({
      ...defaults,
      name,
      after: /[.!?]$/.test(name) ? 280 : /[,;]$/.test(name) ? 160 : 65,
      id: matches(name)[0]?.id,
    });
  }
  selected = 0;
  update();
}
function sample(c) {
  return p.samples.find((s) => s.id === c.id) || matches(c.name)[0];
}
async function part(c, s = sample(c)) {
  if (!s) throw Error("Cần thu thêm “" + c.name + "”");
  let a = (await decode(s.blob)).slice(s.start * rate, s.end * rate);
  return { a: edit(a, c), c };
}
function stamp(t) {
  return new Date(t * 1000).toISOString().slice(11, 23).replace(".", ",");
}
async function output(type = "play", mix = false, only = null) {
  let parts = [];
  for (let c of only
    ? [only]
    : mix && (j.mute || j.tracks.some((t) => t.solo))
      ? []
      : j.words)
    parts.push(await part(c));
  let { y, marks } = join(parts);
  if (type === "srt")
    return download(
      new Blob([
        marks
          .map(
            ([s, e, t], i) =>
              i + 1 + "\n" + stamp(s) + " --> " + stamp(e) + "\n" + t + "\n",
          )
          .join("\n"),
      ]),
      j.title + ".srt",
    );
  if (mix) {
    let tracks = j.tracks.filter(
      (t) => !t.mute && (!j.tracks.some((v) => v.solo) || t.solo),
    );
    if (j.mute || j.tracks.some((v) => v.solo)) y = new Float32Array();
    for (let t of tracks) {
      let a = (await part(t)).a,
        k = Math.round(t.offset * rate);
      if (k + a.length > y.length) {
        let z = new Float32Array(k + a.length);
        z.set(y);
        y = z;
      }
      a.forEach((v, i) => (y[i + k] += v));
    }
  }
  if (!y.length) throw Error("Chưa có âm thanh.");
  let peak = y.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  if (peak > 0.98) y = y.map((v) => (v * 0.98) / peak);
  let b = wav(y);
  if (type === "play") return play(b);
  if (quality !== rate) b = wav(await decode(b, quality), quality);
  download(b, j.title + ".wav");
}
async function backup() {
  let files: any = {},
    meta = { ...p, draft: null, samples: [] };
  for (let a of p.samples) {
    files[a.id] = new Uint8Array(await a.blob.arrayBuffer());
    meta.samples.push({ ...a, blob: a.blob.type });
  }
  files["profile.json"] = strToU8(JSON.stringify(meta));
  download(new Blob([zipSync(files, { level: 0 }) as any]), p.name + ".zip");
}
async function restore(file) {
  let files = unzipSync(new Uint8Array(await file.arrayBuffer())),
    q = JSON.parse(strFromU8(files["profile.json"]));
  if (!q.projects?.length || !Array.isArray(q.samples))
    throw Error("Sai định dạng");
  for (let a of q.samples) {
    if (!files[a.id]) throw Error("Thiếu mẫu");
    a.blob = new Blob([files[a.id] as any], { type: a.blob });
  }
  const prior = q.id;
  q.id = uid();
  for (const project of q.projects)
    for (const l of project.family || [])
      for (const r of l.roles) if (r.id === prior) r.id = q.id;
  q.ok = false;
  data.people.unshift(q);
  change();
  update();
}
async function api(path, s, text = "") {
  if (!ai) throw Error("Cần chạy máy chủ AI tại máy tính.");
  if (
    !consent() ||
    (path === "speak" && draft && !confirm("Thay bản nháp hiện tại?"))
  )
    return;
  if (path === "speak" && !refs().includes(s))
    throw Error("Hãy chọn lại giọng mẫu.");
  if (
    path === "speak" &&
    !confirm(
      "Dùng giọng của " +
        p.name +
        " để đọc nội dung này? Tôi có quyền sử dụng giọng và đã được người giám hộ đồng ý khi cần.",
    )
  )
    return;
  busy =
    path === "speak"
      ? "Đang tạo bản đọc trên máy tính. Lần đầu cần tải mô hình…"
      : "Đang nhận dạng tiếng Việt…";
  draw();
  let f = new FormData();
  f.append(
    "audio",
    wav((await decode(s.blob)).slice(s.start * rate, s.end * rate)),
    "clip.wav",
  );
  f.append("text", text);
  let r = await studioFetch("/" + path, {
    method: "POST",
    headers: { "X-Studio": "local" },
    body: f,
  });
  if (!r.ok) throw Error((await r.text()).slice(0, 300));
  if (path === "words") {
    base = s;
    cuts = (await r.json()).map((c) => ({
      ...c,
      start: c.start + s.start,
      end: c.end + s.start,
    }));
    if (!cuts.length) alert("Không nhận diện được từ.");
    page = 3;
  } else {
    await receive(await r.blob(), "AI · VieNeu");
    word = text;
    draft.referenceId = s.id;
    mood = "Bình thường";
    draft.label = text;
    save();
    page = 2;
  }
}
function options(arr) {
  return arr.map((t) => <option key={t}>{t}</option>);
}
function slider(o, k, title, min, max, step = 1, unit = "") {
  return (
    <label className="slider">
      {title}
      <b>
        {Number(o[k].toFixed(3))}
        {unit}
      </b>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={o[k]}
        onPointerDown={checkpoint}
        onKeyDown={checkpoint}
        onChange={(e) => {
          o[k] = +e.target.value;
          update();
        }}
      />
    </label>
  );
}
function pick(title, accept, fn) {
  return (
    <label className="button">
      <Upload />
      {title}
      <input
        hidden
        disabled={!!mode}
        type="file"
        accept={accept}
        onChange={(e) => {
          let f = e.target.files[0];
          e.target.value = "";
          if (f) job(() => fn(f));
        }}
      />
    </label>
  );
}
function review(s) {
  return (
    <>
      <p>
        {s.dur.toFixed(2)} giây · {s.score}/100 {s.issues.join(" · ")}{" "}
        {s.hz ? " · ~" + s.hz + " Hz" : ""}
      </p>
      <div className="grid">
        {slider(s, "start", "Từ", 0, Math.max(0, s.end - 0.01), 0.001, "s")}
        {slider(
          s,
          "end",
          "Đến",
          Math.min(s.dur, s.start + 0.01),
          s.dur,
          0.001,
          "s",
        )}
      </div>
      <button
        onClick={() => job(async () => play(wav((await part(defaults, s)).a)))}
      >
        <Play />
        Nghe đoạn
      </button>{" "}
      <button onClick={() => play(s.blob)}>Nghe gốc</button>
    </>
  );
}
function scene() {
  return (
    <svg
      className="scene"
      viewBox="0 0 320 160"
      fill="#fff6dc"
      stroke="#574538"
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <rect x="110" y="9" width="135" height="125" rx="16" fill="#ffeab5" />
      <rect x="119" y="17" width="117" height="109" rx="10" fill="#b7dbd2" />
      <circle cx="209" cy="43" r="15" fill="#ffdb84" stroke="none" />
      <path d="M179 18v99M120 65h115M16 130H310" />
      <path d="M30 129V80L72 22l21 12" fill="none" />
      <path d="M62 56Q90 2 117 52Z" fill="#efa782" />
      <path d="M73 56q14 23 30-1" fill="#fbd272" />
      <rect x="211" y="74" width="53" height="56" rx="6" fill="#ab7956" />
      <circle cx="238" cy="104" r="17" fill="#50433f" />
      <circle cx="238" cy="104" r="7" fill="#efb388" />
      <path
        d="M283 108Q250 62 276 71L288 91Q291 44 306 66L294 93Q325 69 311 93L291 110"
        fill="#6ea389"
      />
      <path d="M271 102h35l-6 28h-23z" fill="#ed9974" />
      <path d="M95 113C67 113 68 77 94 75C93 30 158 22 170 59Q208 49 209 84Q238 119 184 119Z" />
      <path d="M94 81C85 15 197 12 198 84" fill="none" strokeWidth="9" />
      <rect x="83" y="75" width="20" height="30" rx="9" fill="#bdabe0" />
      <rect x="184" y="75" width="20" height="30" rx="9" fill="#bdabe0" />
      <path d="M120 82v5m40-5v5m-26 4q6 9 12 0" fill="none" />
      <path stroke="#f6ab95" strokeWidth="6" d="M112 94h7m42 0h7" />
      <path d="M52 146l19-28h133l-9 28z" />
      {Array.from({ length: 11 }, (_, i) => (
        <path
          key={i}
          d={"M" + (82 + i * 11) + " 118l-13 28m9-17 5-10"}
          strokeWidth="2"
        />
      ))}
      <path d="M214 106v12q0 33 34 12v-23m-18 31v13m-14 1h29" fill="none" />
      <rect x="220" y="89" width="22" height="39" rx="11" fill="#aab6ac" />
      <path d="M221 104h20m-20 7h20" />
    </svg>
  );
}
function show() {
  let total = p.samples.reduce((v, s) => v + s.end - s.start, 0),
    c = j.words[selected],
    s = c && sample(c),
    goal = [60, 300, 900, 1800, 3600, 7200].find((n) => n > total) || 7200;
  let stats = (
    <div className="row">
      <span>
        <b>{p.samples.length}</b> mẫu đã lưu
      </span>
      <span>
        <b>
          {Math.floor(total / 60)}p {Math.floor(total % 60)}s
        </b>{" "}
        đã thu
      </span>
      <span>
        <b>{new Set(p.samples.map((s) => key(s.name))).size}</b> nội dung
      </span>
    </div>
  );
  let controls = (
    <div className="row">
      <button
        className="primary"
        onClick={() => job(() => output("play", page === 6))}
      >
        <Play />
        Nghe {page === 6 ? "bản mix" : "cả câu"}
      </button>
      <button onClick={() => job(() => output("wav", page === 6))}>
        <Download />
        Xuất WAV
      </button>
      {page === 4 && (
        <button onClick={() => job(() => output("srt"))}>SRT</button>
      )}
    </div>
  );
  if (page === 0)
    return (
      <>
        <section>
          {stats}
          <h3>Mục tiêu tiếp theo · {goal / 60} phút</h3>
          <progress value={total} max={goal} />
          <p>Thời lượng các đoạn đã chọn, có thể gồm các mẫu trùng.</p>
        </section>
        <section>
          <h2>Buổi luyện hôm nay</h2>
          {Object.keys(lists).map((g) => (
            <button
              key={g}
              onClick={() => {
                group = g;
                queue = plan();
                word = queue[0];
                save();
                go(2);
              }}
            >
              {g} ·{" "}
              {lists[g].split("|").filter((t) => !matches(t).length).length} mới
            </button>
          ))}
        </section>
      </>
    );
  if (page === 1)
    return (
      <section>
        <h2>{p.name}</h2>
        {stats}
        <p>
          <input
            className="wide"
            placeholder="Vùng miền, độ tuổi, chất giọng…"
            value={p.bio}
            onChange={(e) => {
              p.bio = e.target.value;
              update();
            }}
          />
        </p>
        <button
          onClick={() => {
            let t = prompt("Đổi tên", p.name);
            if (t?.trim()) {
              p.name = t;
              update();
            }
          }}
        >
          Đổi tên
        </button>
        <button
          onClick={() => {
            let t = prompt("Tên hồ sơ mới");
            if (t?.trim()) {
              data.people.unshift(profile(t));
              change();
              update();
            }
          }}
        >
          <Plus />
          Thêm hồ sơ
        </button>
        <button onClick={() => job(backup)}>
          <Download />
          Sao lưu ZIP
        </button>
        {pick("Khôi phục bản sao", ".zip", restore)}
        <p>
          ZIP gia đình giữ liên kết phân vai và tất cả hồ sơ đã lưu. Chỉ mở tệp
          tin cậy.
        </p>
        <button onClick={() => job(mayBackup)}>Sao lưu cả nhà</button>
        {pick("Khôi phục cả nhà", ".zip", mayRestore)}
        <button
          onClick={() => {
            if (
              confirm(
                "Xóa hồ sơ và toàn bộ bản ghi, dự án trên trình duyệt này?",
              )
            ) {
              data.people.shift();
              if (!data.people.length) data.people.push(profile("Tôi"));
              change();
              update();
            }
          }}
        >
          <Trash2 />
          Xóa hồ sơ
        </button>
      </section>
    );
  if (page === 2)
    return (
      <div className="layout">
        <section className="booth">
          <div className="row between">
            <select
              disabled={!!mode}
              value={group}
              onChange={(e) => {
                group = e.target.value;
                queue = plan();
                word = queue[0] || "";
                update();
              }}
            >
              {options([...Object.keys(lists), "Của tôi"])}
            </select>
            <small id="hz">
              {mode || (draft ? "Nghe và duyệt" : "Sẵn sàng thu")}
            </small>
          </div>
          <p className="caps">
            {karaoke ? "LỜI BÀI HÁT KARAOKE (HÁT LIÊN TỤC)" : "NỘI DUNG CẦN ĐỌC"}
          </p>
          <div className="row between">
            <input
              aria-label="Yêu cầu Trợ lý AI"
              placeholder="✨ Nhờ AI viết lời & chọn cảm xúc (vd: Chúc mẹ ngủ ngon)…"
              value={aiPrompt}
              onChange={(e) => {
                aiPrompt = e.target.value;
                draw();
              }}
            />
            <button
              disabled={!!mode || !!busy}
              onClick={() =>
                job(async () => {
                  let res = await askAiAssistant(
                    karaoke ? "karaoke" : "speech",
                    aiPrompt,
                  );
                  if (res.lyrics) word = res.lyrics;
                  if (res.emotion && emotions.includes(res.emotion))
                    mood = res.emotion;
                  update();
                })
              }
            >
              ✨ AI viết lời
            </button>
            {!mobile && (
              <button
                disabled={!!mode || !!busy}
                onClick={() => openWebAI("gemini", aiPrompt || word)}
              >
                Mở Gemini
              </button>
            )}
          </div>
          {karaoke && mode === "Đang thu" ? (
            (() => {
              let lines = word.split(/\r?\n/),
                elapsed = Math.max(0, (performance.now() - karaokeStart) / 1000),
                activeIdx = Math.floor(elapsed * karaokePace),
                cursor = 0,
                totalWords = word.trim().split(/\s+/).filter(Boolean).length;
              return (
                <div
                  style={{
                    padding: "14px",
                    borderRadius: "14px",
                    background: "rgba(36, 121, 93, 0.08)",
                    lineHeight: 1.9,
                    fontSize: "1.12rem",
                  }}
                >
                  <small>
                    ⏱ {elapsed.toFixed(1)}s · Chữ {Math.min(activeIdx + 1, Math.max(1, totalWords))} / {totalWords}
                  </small>
                  {lines.map((ln, li) => {
                    let tokens = ln.trim().split(/\s+/).filter(Boolean);
                    return (
                      <div key={li}>
                        {tokens.map((tok, ti) => {
                          let idx = cursor++;
                          let isNow = idx === activeIdx,
                            isDone = idx < activeIdx;
                          return (
                            <span
                              key={ti}
                              style={{
                                display: "inline-block",
                                margin: "2px 4px",
                                padding: "1px 7px",
                                borderRadius: "8px",
                                background: isNow ? "#24795d" : "transparent",
                                color: isNow ? "#fff" : isDone ? "#24795d" : "inherit",
                                fontWeight: isNow ? 700 : 500,
                                opacity: isDone ? 0.65 : 1,
                              }}
                            >
                              {tok}
                            </span>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              );
            })()
          ) : (
            <textarea
              aria-label="Nội dung cần đọc"
              disabled={!!mode}
              className={word.length > 14 || karaoke ? "long" : "short"}
              rows={karaoke ? 4 : 2}
              placeholder={
                karaoke
                  ? "Nhập lời bài hát để hát liên tục (mỗi câu một dòng)…"
                  : "Nhập câu của bạn"
              }
              value={word}
              onChange={(e) => {
                word = e.target.value;
                draw();
              }}
              onBlur={() => save()}
            />
          )}
          {karaoke && (
            <>
              <div className="row between">
                <small>
                  {karaokeBeatName
                    ? "Nhạc nền: " + karaokeBeatName
                    : "Nhạc nền karaoke (đeo tai nghe, tùy chọn)"}
                </small>
                {pick("Chọn nhạc nền", "audio/*", (f) => {
                  karaokeBeat = f;
                  karaokeBeatName = f.name;
                  draw();
                })}
              </div>
              <label className="slider">
                Tốc độ nhảy chữ karaoke{" "}
                <b>{karaokePace.toFixed(1)} chữ/giây</b>
                <input
                  type="range"
                  min="0.8"
                  max="4.0"
                  step="0.1"
                  value={karaokePace}
                  onChange={(e) => {
                    karaokePace = +e.target.value;
                    draw();
                  }}
                />
              </label>
            </>
          )}
          <select
            value={mood}
            onChange={(e) => {
              mood = e.target.value;
              update();
            }}
          >
            {options(emotions)}
          </select>
          <canvas
            ref={(el) => {
              if (el && !draft && !mode) wave(null);
            }}
            width="800"
            height="110"
          />
          {!busy && (
            <div className="row center">
              {mode && ["Đang thu", "Tạm dừng"].includes(mode) ? (
                <>
                  <button
                    onClick={() => {
                      if (rec.state === "recording") {
                        rec.pause();
                        mode = "Tạm dừng";
                      } else {
                        rec.resume();
                        mode = "Đang thu";
                      }
                      draw();
                    }}
                  >
                    {mode === "Đang thu" ? <Pause /> : <Play />}
                    {mode === "Đang thu" ? "Tạm dừng" : "Tiếp tục"}
                  </button>
                  <button
                    className="record"
                    aria-label="Dừng thu"
                    onClick={() => {
                      mode = "Đang lưu";
                      rec.stop();
                      draw();
                    }}
                  >
                    <Square />
                  </button>
                </>
              ) : !mode ? (
                <>
                  <button
                    onClick={() => {
                      if (matches(word)[0]) play(matches(word)[0].blob);
                      else alert("Chưa có mẫu đã lưu cho nội dung này.");
                    }}
                  >
                    <Headphones />
                    Nghe mẫu
                  </button>
                  <button
                    className="record"
                    aria-label="Bắt đầu thu"
                    onClick={record}
                  >
                    <Mic />
                  </button>
                  <button disabled={!!draft} onClick={next}>
                    Bỏ qua
                    <SkipForward />
                  </button>
                </>
              ) : (
                mode
              )}
            </div>
          )}
          {!mode &&
            (draft ? (
              <>
                {draft.source.includes("AI") && (
                  <p>
                    <b>Bản nháp AI · {p.name}</b> — Nghe trước khi lưu. Nếu chưa
                    ưng, bỏ nháp và chọn mẫu khác.
                  </p>
                )}
                {review(draft)}
                <button className="primary" onClick={accept}>
                  <Check />
                  {karaoke ? "Lưu & tách từng chữ" : "Lưu mẫu"}
                </button>
                <button
                  onClick={() => {
                    draft = null;
                    replaceId = "";
                    update();
                    wave(null);
                  }}
                >
                  Bỏ bản nháp
                </button>
              </>
            ) : (
              <p>Chạm micro để thu hoặc nhập tệp có sẵn</p>
            ))}
          {!mode &&
            pick(
              "Nhập âm thanh / video",
              "audio/*,video/*",
              (f) =>
                consent() &&
                (!draft || confirm("Thay bản nháp hiện tại?")) &&
                receive(f),
            )}
        </section>
        <div>
          <section>
            <h3>Danh sách thu</h3>
            {queue.slice(0, 6).map((t) => (
              <button
                className={"line " + (word === t ? "active" : "")}
                key={t}
                disabled={!!mode}
                onClick={() => {
                  word = t;
                  update();
                }}
              >
                {t}
                {matches(t).length ? <Check /> : <Mic />}
              </button>
            ))}
            <p>{queue.length} mục trong lượt này</p>
            <button
              disabled={!!mode}
              onClick={() => {
                let t = prompt("Nhập danh sách cách nhau bằng dấu phẩy");
                if (t) {
                  p.list = [
                    ...new Set([
                      ...p.list,
                      ...t
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean),
                    ]),
                  ];
                  group = "Của tôi";
                  queue = plan();
                  word = queue[0];
                  update();
                }
              }}
            >
              <Plus />
              Danh sách riêng
            </button>
            {pick("Nhập TXT / CSV", ".txt,.csv", async (f) => {
              let values = (await f.text())
                .split(/[\n,;]+/)
                .map((v) => v.trim())
                .filter(Boolean);
              p.list = [...new Set([...p.list, ...values])];
              group = "Của tôi";
              queue = plan();
              word = queue[0] || "";
              update();
            })}
          </section>
          <section>
            <label>
              <input
                type="checkbox"
                checked={count}
                onChange={() => {
                  count = !count;
                  draw();
                }}
              />{" "}
              Đếm ngược 3 giây
            </label>
            <br />
            <label>
              <input
                type="checkbox"
                checked={auto}
                onChange={() => {
                  auto = !auto;
                  draw();
                }}
              />{" "}
              Tự chuyển sau khi lưu
            </label>
            <br />
            <label>
              <input
                type="checkbox"
                checked={autoEmotions}
                onChange={() => {
                  autoEmotions = !autoEmotions;
                  draw();
                }}
              />{" "}
              Tự đẩy các cung bậc cảm xúc
            </label>
            <br />
            <label>
              <input
                type="checkbox"
                checked={autoDenoise}
                onChange={() => {
                  autoDenoise = !autoDenoise;
                  draw();
                }}
              />{" "}
              Tự động lọc tạp âm nền
            </label>
            <br />
            <label>
              <input
                type="checkbox"
                checked={karaoke}
                onChange={() => {
                  karaoke = !karaoke;
                  draw();
                }}
              />{" "}
              Hát liên tục (Karaoke · tách từng chữ)
            </label>
          </section>
        </div>
      </div>
    );
  if (page === 3)
    return (
      <>
        <section>
          {stats}
          <p />
          <input
            className="wide"
            placeholder="Tìm theo nội dung, cảm xúc…"
            value={filter}
            onChange={(e) => {
              filter = e.target.value;
              draw();
            }}
          />
          {(() => {
            let counts = new Map<string, { label: string; n: number }>();
            for (let s of p.samples) {
              if (s.source?.startsWith("Nhạc")) continue;
              let k = key(s.name);
              if (!k) continue;
              let cur = counts.get(k);
              if (cur) cur.n++;
              else counts.set(k, { label: s.name, n: 1 });
            }
            let list = [...counts.values()];
            if (!list.length) return null;
            return (
              <div>
                <p>
                  <b>Các chữ đã lưu ({list.length}):</b>
                </p>
                <div>
                  <button
                    className={!filter ? "primary" : ""}
                    onClick={() => {
                      filter = "";
                      draw();
                    }}
                  >
                    Tất cả ({p.samples.length})
                  </button>
                  <button
                    className={filter === "Nhạc" ? "primary" : ""}
                    onClick={() => {
                      filter = "Nhạc";
                      draw();
                    }}
                  >
                    Nhạc & giọng đã tách (
                    {p.samples.filter((s) => s.source?.startsWith("Nhạc")).length})
                  </button>
                  {list.map((w) => (
                    <button
                      key={w.label}
                      className={key(filter) === key(w.label) ? "primary" : ""}
                      onClick={() => {
                        filter = w.label;
                        draw();
                      }}
                    >
                      {w.label} ({w.n})
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
        </section>
        {base && (
          <section>
            <h3>Tách đoạn · {base.name}</h3>
            <p>
              Kiểm tra tên và mốc từng đoạn. Khi tách bằng khoảng nghỉ, tên chỉ
              được gán theo thứ tự chữ. Mốc nhận dạng chỉ là ước lượng.
            </p>
            {cuts.length > 0 && (
              <button className="primary" onClick={() => job(saveAllCuts)}>
                Lưu tất cả ({cuts.length} chữ)
              </button>
            )}
            {cuts.map((a, i) => (
              <div key={i}>
                <input
                  value={a.name}
                  onChange={(e) => {
                    a.name = e.target.value;
                    draw();
                  }}
                />{" "}
                {a.prob != null && "Tin cậy " + Math.round(a.prob * 100) + "%"}
                <div className="grid">
                  {slider(a, "start", "Từ", 0, a.end - 0.001, 0.001)}
                  {slider(a, "end", "Đến", a.start + 0.001, base.dur, 0.001)}
                </div>
                <button
                  onClick={() =>
                    job(async () =>
                      play(
                        wav(
                          (await decode(base.blob)).slice(
                            a.start * rate,
                            a.end * rate,
                          ),
                        ),
                      ),
                    )
                  }
                >
                  Nghe
                </button>
                <button
                  onClick={() =>
                    job(async () => {
                      if (!a.name.trim() || a.end <= a.start)
                        throw Error("Kiểm tra mốc cắt");
                      let x = (await decode(base.blob)).slice(
                        a.start * rate,
                        a.end * rate,
                      );
                      p.samples.unshift({
                        id: uid(),
                        parent: base.id,
                        blob: wav(x),
                        name: a.name,
                        mood: base.mood,
                        time: Date.now(),
                        source: "Cắt · " + base.source,
                        ...inspect(x),
                      });
                      cuts.splice(i, 1);
                      update();
                    })
                  }
                >
                  Lưu đoạn
                </button>
              </div>
            ))}
            <button
              onClick={() => {
                base = null;
                draw();
              }}
            >
              Đóng
            </button>
          </section>
        )}
        {!p.samples.length && (
          <section>
            Kho đang trống.{" "}
            <button onClick={() => go(2)}>Thu mẫu đầu tiên</button>
          </section>
        )}
        {p.samples
          .filter((a) =>
            filter === "Nhạc"
              ? a.source?.startsWith("Nhạc")
              : key(a.name + " " + a.mood).includes(key(filter)),
          )
          .map((a) => (
            <section key={a.id}>
              <b>{a.name}</b> · {a.mood} · {a.source}{" "}
              <small>{new Date(a.time).toLocaleString("vi")}</small>
              {review(a)}
              <button
                onClick={() => {
                  let t = prompt("Nội dung", a.name);
                  if (t?.trim()) {
                    a.name = t;
                    update();
                  }
                }}
              >
                Sửa tên
              </button>
              <button
                onClick={() =>
                  job(async () => {
                    replaceId = a.id;
                    word = a.name;
                    mood = a.mood;
                    draft = { ...a };
                    page = 2;
                    draw();
                    wave(await decode(a.blob));
                  })
                }
              >
                <Mic />
                Sửa / Thu lại
              </button>
              <button
                onClick={() => {
                  base = a;
                  cuts = [{ start: a.start, end: a.end, name: a.name }];
                  draw();
                  scrollTo(0, 0);
                }}
              >
                <Scissors />
                Cắt
              </button>
              <button onClick={() => job(() => splitGaps(a))}>
                Tách theo khoảng nghỉ
              </button>
              {musicReady && human(a) && (
                <button
                  onClick={() =>
                    job(async () => {
                      let form = new FormData();
                      form.append("audio", a.blob, "clip.wav");
                      let z = unzipSync(
                        new Uint8Array(
                          await (await musicCall("split", form)).arrayBuffer(),
                        ),
                      );
                      let clean = new Blob([z["voice.wav"] as any], {
                        type: "audio/wav",
                      });
                      let pcm = await decode(clean);
                      Object.assign(a, {
                        blob: wav(pcm),
                        ...inspect(pcm),
                        time: Date.now(),
                      });
                      update();
                    })
                  }
                >
                  Lọc sạch tạp âm (AI)
                </button>
              )}
              {human(a) && (
                <button onClick={() => job(() => expandEmotions(a))}>
                  <Sparkles />
                  Đẩy cung bậc cảm xúc
                </button>
              )}
              {ai && (
                <button onClick={() => job(() => api("words", a))}>
                  Tách từ AI
                </button>
              )}
              <button
                onClick={() => {
                  j.tracks.push({
                    ...defaults,
                    id: a.id,
                    name: a.name,
                    offset: 0,
                  });
                  update();
                  go(6);
                }}
              >
                + Mix
              </button>
              <button
                onClick={() =>
                  download(
                    a.blob,
                    a.name +
                      "." +
                      (a.blob.type.split("/")[1]?.split(";")[0] || "bin"),
                  )
                }
              >
                Tải gốc
              </button>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Xóa mẫu? Các câu dùng mẫu này có thể đổi giọng hoặc thiếu từ.",
                    )
                  ) {
                    p.samples = p.samples.filter((v) => v !== a);
                    if (base === a) base = null;
                    update();
                  }
                }}
              >
                <Trash2 />
                Xóa
              </button>
            </section>
          ))}
      </>
    );
  if (page === 4 || page === 5)
    return (
      <>
        {page === 5 && composerPanel()}
        {page === 5 && readPanel()}
        {page === 5 && songPanel()}
        <section>
          <b>{j.title}</b>
          <p />
          <textarea
            placeholder="Nhập câu hoặc lời bài hát"
            value={j.text}
            onChange={(e) => {
              j.text = e.target.value;
              update();
            }}
          />
          <button className="primary" onClick={build}>
            Tách & ghép lại
          </button>
          <button
            onClick={() =>
              job(async () => {
                let q = prompt(
                  "Nhập chủ đề để Trợ lý AI viết câu và tự ghép giọng:",
                  aiPrompt || "Lời chúc gia đình ấm áp",
                );
                if (!q) return;
                let res = await askAiAssistant("sentence", q);
                if (res.lyrics) {
                  j.text = res.lyrics;
                  build();
                }
                if (res.emotion && emotions.includes(res.emotion)) {
                  for (let c of j.words) {
                    c.emotion = res.emotion;
                    express(c);
                  }
                  update();
                }
              })
            }
          >
            ✨ AI viết & ghép câu
          </button>
          {j.words.length > 0 && (
            <button
              onClick={() => {
                checkpoint();
                for (let c of j.words) {
                  delete c.pinned;
                  c.id = matches(c.name)[0]?.id;
                }
                update();
              }}
            >
              Lấy bản mới nhất
            </button>
          )}
          <button disabled={!undos.length} onClick={() => undo(undos, redos)}>
            <Undo2 />
            Hoàn tác
          </button>
          <button disabled={!redos.length} onClick={() => undo(redos, undos)}>
            <Redo2 />
            Làm lại
          </button>
          <p>Chọn từng khối để sửa. Dấu + là phần cần thu thêm.</p>
          {j.words.map((w, i) => (
            <button
              className={selected === i ? "active" : ""}
              key={i}
              onClick={() => {
                selected = i;
                draw();
              }}
            >
              {sample(w) ? "" : "+ "}
              {w.name}
              {page === 5 ? " · " + (w.note ? note(w.note) : "—") : ""}
            </button>
          ))}
        </section>
        {page === 4 && hybrid()}
        {c && (
          <section>
            <h2>{c.name}</h2>
            <button
              onClick={() => {
                if (draft && !confirm("Bỏ bản nháp để thu chữ này?")) return;
                draft = null;
                word = c.name;
                save();
                go(2);
              }}
            >
              <Mic />
              Thu chữ này
            </button>
            {s && (
              <>
                <select
                  value={s.id}
                  onChange={(e) => {
                    checkpoint();
                    c.id = e.target.value;
                    c.pinned = true;
                    update();
                  }}
                >
                  {matches(c.name).map((a, i) => (
                    <option key={a.id} value={a.id}>
                      {i + 1} · {a.mood} · {a.source}
                    </option>
                  ))}
                </select>
                <button onClick={() => job(() => output("play", false, c))}>
                  <Play />
                  Nghe chữ
                </button>
                {page === 5 ? (
                  <>
                    <p>
                      Cao độ ước lượng {s.hz || "—"} Hz. Chọn nốt đích để dịch
                      toàn bộ âm tiết.
                    </p>
                    {s.hz > 0 && (
                      <div className="keys">
                        {Array.from({ length: 25 }, (_, i) => 48 + i).map(
                          (n) => (
                            <button
                              key={n}
                              className={
                                c.note === n
                                  ? "active"
                                  : note(n).includes("♯")
                                    ? "black"
                                    : ""
                              }
                              onClick={() => {
                                checkpoint();
                                c.note = n;
                                c.pitch = n - 69 - 12 * Math.log2(s.hz / 440);
                                update();
                              }}
                            >
                              {note(n)}
                            </button>
                          ),
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <p>
                      Chọn sắc thái để áp dụng thông số gợi ý. Ưu tiên mẫu thu
                      cùng cảm xúc.
                    </p>
                    <select
                      value={c.emotion}
                      onChange={(e) => {
                        checkpoint();
                        c.emotion = e.target.value;
                        let t = matches(c.name).find(
                          (a) => a.mood === c.emotion,
                        );
                        if (t) {
                          c.id = t.id;
                          c.pinned = true;
                        }
                        express(c);
                        update();
                      }}
                    >
                      {options(emotions)}
                    </select>
                    <label>
                      {" "}
                      Cường độ {c.strength}%{" "}
                      <input
                        type="range"
                        value={c.strength}
                        onPointerDown={checkpoint}
                        onChange={(e) => {
                          c.strength = +e.target.value;
                          express(c);
                          update();
                        }}
                      />
                    </label>
                  </>
                )}
                <div className="grid">
                  {slider(c, "speed", "Tốc độ", 0.45, 1.8, 0.05, "×")}
                  {slider(c, "pitch", "Cao độ", -24, 24, 0.1, " bán âm")}
                  {slider(c, "vol", "Âm lượng", 0, 2, 0.05, "×")}
                  {slider(c, "before", "Nghỉ trước", 0, 1500, 5, " ms")}
                  {slider(c, "after", "Nghỉ sau", 0, 1500, 5, " ms")}
                </div>
                <button
                  onClick={() => {
                    checkpoint();
                    Object.assign(c, defaults, { note: null });
                    update();
                  }}
                >
                  Đặt lại
                </button>
              </>
            )}
          </section>
        )}
        <section>
          {controls}
          <p>
            Xuất theo các khối đã ghép. Sau khi sửa văn bản, nhấn “Tách & ghép
            lại” để cập nhật.
          </p>
        </section>
      </>
    );
  if (page === 6)
    return (
      <>
        <section>
          {controls}
          <p />
          <label>
            <input
              type="checkbox"
              checked={!!j.mute}
              onChange={() => {
                j.mute = !j.mute;
                update();
              }}
            />{" "}
            Tắt phần ghép câu
          </label>{" "}
          <button onClick={() => go(3)}>Thêm từ kho</button>
          {pick("Thêm nhạc nền", "audio/*", async (f) => {
            if (!consent()) return;
            let a = {
              name: f.name,
              blob: f,
              id: uid(),
              source: "Nhạc",
              time: Date.now(),
              mood: "Nhạc",
              ...inspect(await decode(f)),
            };
            a.start = 0;
            a.end = a.dur;
            p.samples.unshift(a);
            j.tracks.push({ ...defaults, name: a.name, id: a.id, offset: 0 });
            update();
          })}
        </section>
        {j.tracks.map((t, i) => (
          <section key={i}>
            <b>{t.name}</b>{" "}
            {["mute", "solo"].map((k) => (
              <button
                key={k}
                className={t[k] ? "active" : ""}
                onClick={() => {
                  t[k] = !t[k];
                  update();
                }}
              >
                {k}
              </button>
            ))}
            <button
              onClick={() => {
                j.tracks.splice(i, 1);
                update();
              }}
            >
              Gỡ
            </button>
            <div className="grid">
              {slider(t, "vol", "Âm lượng", 0, 2, 0.05)}
              {slider(t, "offset", "Bắt đầu", 0, 240, 0.01, "s")}
              {slider(t, "speed", "Tốc độ", 0.5, 2, 0.05)}
              {slider(t, "pitch", "Cao độ", -12, 12)}
            </div>
          </section>
        ))}
      </>
    );
  if (page === 7)
    return (
      <section>
        <h3>Dữ liệu giọng thật · {p.name}</h3>
        <p>
          Xuất mẫu gốc đã cắt lặng dài 1–20 giây, từ 75 điểm, loại đoạn con,
          nhạc và mẫu có nhãn AI. Tệp gồm WAV, lời và danh sách kiểm tra. Chưa
          huấn luyện mô hình.
        </p>
        <button onClick={() => job(corpus)}>Xuất dữ liệu giọng thật</button>
        <hr />
        <h2>{ai ? "Máy chủ cục bộ đã bật" : "Chưa kết nối máy chủ AI"}</h2>
        <p>
          VieNeu đọc văn bản theo mẫu giọng. Faster Whisper gợi ý mốc tách từ
          trong kho. Mô hình tải lần đầu khi chạy tác vụ. Chưa hỗ trợ huấn
          luyện, đổi giọng hát hay tự phối nhạc.
        </p>
        {ai ? (
          <>
            {refPicker()}{" "}
            <textarea
              value={j.text}
              onChange={(e) => {
                j.text = e.target.value;
                update();
              }}
            />
            <button
              disabled={!refs().some((a) => a.id === ref) || !j.text.trim()}
              onClick={() =>
                job(() =>
                  api(
                    "speak",
                    p.samples.find((a) => a.id === ref),
                    j.text,
                  ),
                )
              }
            >
              Tạo bản nháp AI
            </button>
          </>
        ) : (
          <p>
            Trên điện thoại chọn Kết nối PC. Trên Windows chạy AI.bat hoặc
            WiFi.bat.
          </p>
        )}
      </section>
    );
  if (page === 8)
    return (
      <section>
        <button
          onClick={() => {
            let title = prompt("Tên dự án");
            if (title) {
              p.projects.unshift({ ...fresh(), title });
              change();
              update();
            }
          }}
        >
          <Plus />
          Dự án mới
        </button>
        {p.projects.map((a, i) => (
          <div key={a.id}>
            <button
              className={j === a ? "active" : ""}
              onClick={() => {
                p.projects.unshift(...p.projects.splice(i, 1));
                change();
                update();
                go(4);
              }}
            >
              {a.title} · {a.words.length} khối
            </button>
            <button
              onClick={() =>
                download(new Blob([JSON.stringify(a, null, 2)]), "project.json")
              }
            >
              JSON
            </button>
          </div>
        ))}
      </section>
    );
  return (
    <section>
      <h3>Phiên bản ứng dụng</h3>
      <p>
        Phiên bản hiện tại: <b>{APP_VERSION}</b> — <span>{versionNote}</span>
      </p>
      <button onClick={() => void checkLatestVersion()}>
        Kiểm tra cập nhật
      </button>
      <hr />
      <h3>Trợ lý AI (Đăng nhập như AI Hub · không cần API)</h3>
      <p>
        Trạng thái:{" "}
        <b>
          {aiCfg.configured
            ? `Đã sẵn sàng (${aiCfg.provider === "codex" ? "ChatGPT đã đăng nhập" : aiCfg.provider})`
            : "Chưa đăng nhập / chưa cấu hình"}
        </b>
      </p>
      <div className="grid">
        <label>
          Nguồn AI
          <select
            value={aiCfg.provider}
            onChange={(e) => {
              aiCfg.provider = e.target.value;
              aiCfg.model =
                aiCfg.provider === "codex"
                  ? "chatgpt-login"
                  : aiCfg.provider === "claude"
                    ? "claude-login"
                    : aiCfg.provider === "ollama"
                      ? "qwen2.5:3b"
                      : aiCfg.provider === "openai"
                        ? "gpt-4o-mini"
                        : "gemini-2.5-flash";
              draw();
            }}
          >
            <option value="codex">ChatGPT (Đăng nhập · không cần API)</option>
            <option value="claude">Claude (Đăng nhập · không cần API)</option>
            <option value="ollama">Ollama cục bộ (Không cần API)</option>
            <option value="gemini">Google Gemini (API)</option>
            <option value="openai">OpenAI (API)</option>
          </select>
        </label>
        <label>
          Mô hình
          <input
            value={aiCfg.model}
            onChange={(e) => {
              aiCfg.model = e.target.value;
              draw();
            }}
          />
        </label>
      </div>
      {(aiCfg.provider === "gemini" || aiCfg.provider === "openai") && (
        <input
          className="wide"
          type="password"
          placeholder={
            aiCfg.configured
              ? "Đã có khóa (nhập khóa mới nếu muốn đổi)"
              : "Dán khóa API Gemini hoặc OpenAI…"
          }
          value={aiKeyInput}
          onChange={(e) => {
            aiKeyInput = e.target.value;
            draw();
          }}
        />
      )}
      <button className="primary" onClick={() => job(saveAiConfig)}>
        {aiCfg.provider === "codex" || aiCfg.provider === "claude"
          ? "Lưu & kiểm tra đăng nhập"
          : "Lưu cấu hình AI"}
      </button>
      {(aiCfg.provider === "codex" || aiCfg.provider === "claude") && (
        <p>
          Nếu chưa đăng nhập hoặc hết hạn, chạy{" "}
          <b>
            {aiCfg.provider === "codex"
              ? "Dang-nhap-ChatGPT.bat"
              : "Dang-nhap-Claude.bat"}
          </b>{" "}
          trong thư mục phần mềm rồi bấm nút kiểm tra lại.
        </p>
      )}
      <hr />
      <h3>Âm thanh WAV · PCM 16-bit mono</h3>
      <select
        value={quality}
        onChange={(e) => {
          quality = +e.target.value;
          draw();
        }}
      >
        {options([44100, 48000])}
      </select>{" "}
      Hz<h3>Dung lượng trình duyệt</h3>
      <p>
        {storage || "Không có số liệu"} · Lưu tại thiết bị, chưa mã hóa. Hãy sao
        lưu thường xuyên.
      </p>
      <button onClick={() => job(backup)}>Sao lưu hồ sơ</button>
      <h3>Điểm thu âm</h3>
      <p>
        Bắt đầu từ 100. Trừ 40 khi đỉnh dưới 5%, trừ 35 khi hơn 0,1% số mẫu chạm
        99,5% biên độ, trừ 25 khi phần có tiếng ngắn hơn 45%. Chưa kiểm tra phát
        âm, tiếng vọng hay số người nói.
      </p>
    </section>
  );
}
const coreEmotions = [
  "Vui vẻ",
  "Dịu dàng",
  "Yêu thương",
  "Hạnh phúc",
  "Phấn khích",
  "Buồn",
  "Nghẹn ngào",
  "Tức giận",
  "Ngạc nhiên",
  "Lo lắng",
  "Thì thầm",
  "Nghiêm túc",
];
function emotionPreset(emotion) {
  let i = emotions.indexOf(emotion);
  return (
    [
      [0, 0, 0],
      [-0.15, -1, -0.12],
      [0.14, 2, 0.12],
      [-0.18, 1, 0],
      [-0.12, 0.8, -0.08],
      [-0.22, -0.5, 0],
      [0.15, 2, 0.15],
      [0.23, 3, 0.2],
      [-0.25, -2, -0.15],
      [-0.28, -1, -0.1],
      [0.16, 1, 0.3],
      [-0.08, -1.5, 0.1],
      [0.1, 3, 0.1],
      [0.12, 0.8, -0.1],
      [0.18, 1, 0.05],
      [0.06, 1.8, 0.05],
      [-0.1, -1, -0.5],
      [-0.1, 0.3, 0],
      [-0.18, 0.5, 0],
      [-0.3, -1, -0.2],
      [0.05, 1, 0.12],
      [-0.02, 0, 0.05],
      [0, 0, 0],
    ][i] || [0, 0, 0]
  );
}
async function expandEmotions(a, list = coreEmotions) {
  let pcm = await decode(a.blob),
    lo = Math.max(0, Math.round((a.start || 0) * rate)),
    hi = Math.min(pcm.length, Math.round((a.end || a.dur) * rate)),
    clip = hi > lo + 1200 ? pcm.subarray(lo, hi) : pcm,
    created = 0;
  for (let emo of list) {
    if (
      emo === a.mood ||
      p.samples.some((x) => key(x.name) === key(a.name) && x.mood === emo)
    )
      continue;
    let [s, h, g] = emotionPreset(emo),
      out = edit(clip, { speed: 1 + s, pitch: h, vol: 1 + g }),
      info = inspect(out);
    p.samples.push({
      ...info,
      id: uid(),
      name: a.name,
      mood: emo,
      source: "Cảm xúc · AI",
      time: Date.now(),
      blob: wav(out),
    });
    created++;
  }
  if (created) update();
}
function express(c) {
  let v = c.strength / 100,
    [s, h, g] = emotionPreset(c.emotion);
  Object.assign(c, {
    speed: 1 + s * v,
    pitch: h * v,
    vol: 1 + g * v,
    note: null,
  });
}
declare const __APP_VERSION__: string;
declare const __APP_COMMIT__: string;
const APP_VERSION = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "1.9";
const APP_COMMIT = typeof __APP_COMMIT__ !== "undefined" ? __APP_COMMIT__ : "";
let versionNote = mobile ? "Chưa kiểm tra (Kết nối PC để đối chiếu)" : "Đang kiểm tra…";
function cmpVer(a: string, b: string) {
  let x = a.split(".").map(Number),
    y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    let d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
}
function applyRemoteVersion(remote?: string, via = "") {
  if (!remote) return;
  let clean = remote.trim();
  versionNote =
    cmpVer(clean, APP_VERSION) > 0
      ? `Có bản mới ${clean}${via}`
      : `Đã là bản mới nhất${via}`;
  draw();
}
async function checkLatestVersion() {
  if (mobile) {
    if (!host) {
      versionNote = "Chưa kiểm tra (Kết nối PC để đối chiếu)";
      draw();
      return;
    }
    try {
      let r = await studioFetch("/status", new FormData());
      let info = await r.json();
      applyRemoteVersion(info.version, " (khớp PC)");
    } catch {
      versionNote = "Không kiểm tra được từ PC";
      draw();
    }
    return;
  }
  versionNote = "Đang kiểm tra…";
  draw();
  try {
    let r = await fetch(
      "https://api.github.com/repos/tranthuphuong121-sys/my-voice-studio/commits/main",
      { cache: "no-store" },
    );
    if (r.ok) {
      let info = await r.json();
      let sha = String(info.sha || "");
      if (sha && APP_COMMIT) {
        versionNote = sha.startsWith(APP_COMMIT)
          ? "Đã là bản mới nhất"
          : `Có bản mới (${sha.slice(0, 7)})`;
        draw();
        return;
      }
    }
    let pr = await fetch(
      "https://raw.githubusercontent.com/tranthuphuong121-sys/my-voice-studio/main/package.json",
      { cache: "no-store" },
    );
    if (!pr.ok) throw Error();
    let pkg = await pr.json();
    applyRemoteVersion(pkg.version);
  } catch {
    versionNote = "Không kiểm tra được (ngoại tuyến)";
    draw();
  }
}
let pairingEnabled = false,
  aiCfg = { configured: false, provider: "codex", model: "chatgpt-login" },
  aiKeyInput = "",
  aiPrompt = "";
async function loadAiConfig() {
  if (mobile || location.hostname !== "127.0.0.1") return;
  try {
    let r = await fetch("/ai/config");
    if (r.ok) {
      aiCfg = await r.json();
      draw();
    }
  } catch {}
}
async function saveAiConfig() {
  let r = await fetch("/ai/config", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Studio": "local" },
    body: JSON.stringify({
      provider: aiCfg.provider,
      apiKey: aiKeyInput.trim(),
      model: aiCfg.model.trim(),
    }),
  });
  if (!r.ok) throw Error((await r.text()).slice(0, 200));
  aiCfg = await r.json();
  aiKeyInput = "";
  alert(aiCfg.configured ? "Đã lưu khóa AI thành công!" : "Chưa có khóa API.");
  draw();
}
async function askAiAssistant(task: string, promptText: string, context = "") {
  let t = promptText.trim();
  if (!t) throw Error("Hãy nhập yêu cầu cho Trợ lý AI.");
  busy = "Trợ lý AI đang sáng tác & gợi ý…";
  draw();
  let r = await studioFetch("/ai/assist", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Studio": "local" },
    body: JSON.stringify({ task, prompt: t, context }),
  });
  if (!r.ok) throw Error((await r.text()).slice(0, 240));
  return await r.json();
}
function openWebAI(site: "gemini" | "chatgpt", topic: string) {
  let saved = [...new Set(p.samples.filter((s) => !s.source?.startsWith("Nhạc")).map((s) => s.name))].slice(0, 40);
  let msg =
    `Hãy viết lời tiếng Việt ngắn gọn, dễ hát/đọc theo chủ đề: "${topic || "gia đình vui vẻ"}". ` +
    (saved.length ? `Ưu tiên dùng các chữ tôi đã thu sẵn: ${saved.join(", ")}. ` : "") +
    "Chỉ trả về lời bài hát (không giải thích thêm).";
  void navigator.clipboard?.writeText(msg).catch(() => {});
  window.open(site === "gemini" ? "https://gemini.google.com/app" : "https://chatgpt.com/", "_blank");
  alert("Đã sao chép sẵn câu lệnh! Hãy dán (Ctrl+V) vào khung chat " + (site === "gemini" ? "Gemini" : "ChatGPT") + " đang mở rồi chép lời về.");
}
function draw() {
  root.render(
    <div className={data.dark ? "dark shell" : "shell"}>
      <aside>
        <h2>
          <AudioLines /> My Voice Studio
        </h2>
        {menu.map((t, i) => {
          let Icon = icons[i];
          return (
            <button
              key={i}
              disabled={!!mode || !!busy}
              className={page === i ? "active" : ""}
              onClick={() => go(i)}
            >
              <Icon />
              {t}
            </button>
          );
        })}
      </aside>
      <main>
        <header>
          <button
            className="primary"
            disabled={!!mode || !!busy}
            onClick={familyOpen}
          >
            Phân vai
          </button>
          <div>
            <button
              aria-label="Giao diện"
              onClick={() => {
                data.dark = !data.dark;
                update();
              }}
            >
              {data.dark ? <Sun /> : <Moon />}
            </button>
            <select
              disabled={!!mode || !!busy}
              value={p.id}
              onChange={(e) => {
                stop();
                data.people.unshift(
                  ...data.people.splice(
                    data.people.findIndex((a) => a.id === e.target.value),
                    1,
                  ),
                );
                change();
                update();
              }}
            >
              {data.people.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </header>
        {dirty && <p role="alert">Lỗi lưu. Hãy sao lưu ZIP.</p>}
        {mobile && <Phone />}
        {!mobile && pairingEnabled && <ComputerQR onReveal={syncPush} />}
        <div className="hero">
          <div>
            <small>
              MY VOICE STUDIO · {APP_VERSION} · {versionNote}
              {pendingWrites ? " · ĐANG LƯU" : ""}
            </small>
            <h1>{page === 2 ? "Phòng thu của bạn" : menu[page]}</h1>
            <div>
              {page === 2
                ? "Chọn một từ, hít thở nhẹ và đọc thật tự nhiên."
                : j.title}
            </div>
          </div>
          {scene()}
        </div>
        {(url || busy) && (
          <div className="status">
            {busy || (
              <button
                onClick={() => {
                  stop();
                  draw();
                }}
              >
                <Square />
                Dừng nghe
              </button>
            )}
          </div>
        )}
        <fieldset disabled={!!busy}>{show()}</fieldset>
      </main>
    </div>,
  );
}
let req = indexedDB.open("my-voice-studio", 1);
req.onupgradeneeded = () => req.result.createObjectStore("local");
req.onerror = () => alert("Cần cho phép lưu dữ liệu trình duyệt.");
req.onsuccess = () => {
  db = req.result;
  let q = db.transaction("local").objectStore("local").get("v1");
  q.onsuccess = async () => {
    data = q.result || { people: [profile("Phương")] };
    if (!q.result && !mobile && location.hostname === "127.0.0.1") {
      try {
        let lr = await fetch("/local/load");
        if (lr.status === 200) {
          let restored = mayUnpack(new Uint8Array(await lr.arrayBuffer()), []);
          if (restored.length) {
            data = { people: restored };
            save();
          }
        }
      } catch {}
    }
    change();
    draw();
    if (q.result && !mobile && location.hostname === "127.0.0.1")
      void saveToDisk();
    navigator.storage?.estimate().then((v) => {
      storage =
        Math.round(v.usage / 1048576) +
        " MB / " +
        Math.round(v.quota / 1048576) +
        " MB";
      draw();
    });
    if (mobile) {
      void restorePair().then((info) => {
        if (!info) return;
        ai = !!info.ready;
        musicReady = !!info.music;
        applyRemoteVersion(info.version, " (khớp PC)");
        draw();
      });
    }
    if (!mobile) void checkLatestVersion();
    if (!mobile) void loadAiConfig();
    if (!mobile && location.hostname === "127.0.0.1")
      fetch("/status")
        .then((r) => r.json())
        .then((v) => {
          pairingEnabled = !!v.pairing;
          ai = v.ready;
          musicReady = !!v.music;
          if (pairingEnabled) setInterval(() => void pollPhoneSync(), 3000);
          draw();
        })
        .catch(() => {});
  };
};

function mayCrc(bytes) {
  let v = -1;
  for (let b of bytes) {
    v ^= b;
    for (let i = 0; i < 8; i++) v = (v >>> 1) ^ (v & 1 ? 0xedb88320 : 0);
  }
  return v >>> 0;
}
async function mayPack(people) {
  const files: any = {},
    manifest = { version: 12, profiles: [] };
  for (let [i, p] of people.entries()) {
    let q = { ...p, draft: null, samples: [] },
      entries: any = {};
    for (let a of p.samples) {
      entries[a.id] = new Uint8Array(await a.blob.arrayBuffer());
      q.samples.push({ ...a, blob: a.blob.type });
    }
    entries["profile.json"] = strToU8(JSON.stringify(q));
    let path = "voice-" + (i + 1) + ".zip";
    files[path] = zipSync(entries, { level: 0 });
    manifest.profiles.push({ path, name: q.name, crc: mayCrc(files[path]) });
  }
  files["family.json"] = strToU8(JSON.stringify(manifest));
  return zipSync(files, { level: 0 });
}
async function syncPush() {
  try {
    let packed = await mayPack(data.people);
    if (packed.byteLength > 66000000) return;
    await fetch("/sync/push", {
      method: "POST",
      headers: { "X-Studio": "local" },
      body: new Blob([packed as any], { type: "application/zip" }),
    });
  } catch {}
}
async function syncUI(ask = true) {
  let se = (window as any).StudioExport;
  if (!se?.saveUI) {
    if (!ask) alert("Chỉ hỗ trợ tự cập nhật giao diện trong ứng dụng Android mới.");
    return;
  }
  let r = await studioFetch("/sync/ui", new FormData());
  if (!r.ok) throw Error("Không tải được giao diện từ PC.");
  let html = await r.text();
  if (!html.includes("<html")) return;
  if (ask && !confirm("Đã kết nối PC! Cập nhật giao diện mới nhất từ máy tính?"))
    return;
  if (!se.saveUI(html)) throw Error("Không lưu được giao diện mới.");
}
function mergePeople(incoming: any[]) {
  let empty = data.people.length === 1 && !data.people[0].samples.length;
  if (empty) {
    data.people = incoming;
  } else {
    for (let inc of incoming) {
      let cur = data.people.find((x) => key(x.name) === key(inc.name));
      if (!cur) {
        data.people.push(inc);
      } else {
        let have = new Set(
          cur.samples.map((s) => key(s.name) + "|" + s.mood + "|" + s.time),
        );
        for (let s of inc.samples)
          if (!have.has(key(s.name) + "|" + s.mood + "|" + s.time))
            cur.samples.push(s);
        let projNames = new Set(cur.projects.map((pr) => key(pr.title)));
        for (let pr of inc.projects || [])
          if (!projNames.has(key(pr.title))) cur.projects.push(pr);
        cur.list = [...new Set([...cur.list, ...inc.list])];
      }
    }
  }
  change();
  update();
}
let lastPhoneSeq = 0;
async function pollPhoneSync() {
  if (mobile || !pairingEnabled || location.hostname !== "127.0.0.1") return;
  try {
    let r = await fetch("/sync/from-phone");
    if (!r.ok) return;
    let info = await r.json();
    if (info.hasData && info.seq > lastPhoneSeq) {
      lastPhoneSeq = info.seq;
      let zr = await fetch("/sync/from-phone?raw=1");
      if (zr.status === 200) {
        let bytes = new Uint8Array(await zr.arrayBuffer());
        if (bytes.byteLength) mergePeople(mayUnpack(bytes, []));
      }
    }
  } catch {}
}
async function syncFromPC(ask = true) {
  let r = await studioFetch("/sync/pull", new FormData());
  if (r.status === 204) {
    if (!ask) alert("Máy tính chưa có dữ liệu đồng bộ. Hãy bấm Hiện mã QR trên PC trước.");
    return;
  }
  if (!r.ok) throw Error("Không tải được dữ liệu từ PC.");
  let bytes = new Uint8Array(await r.arrayBuffer());
  if (!bytes.byteLength) return;
  if (ask && !confirm("Đã kết nối PC! Đồng bộ hồ sơ và giọng thu từ máy tính sang điện thoại?"))
    return;
  mergePeople(mayUnpack(bytes, []));
}
async function mayBackup() {
  if (
    !confirm(
      "Sao lưu " +
        data.people.length +
        " hồ sơ, gồm giọng và dự án đã lưu? ZIP chưa mã hóa. Bản nháp chưa lưu sẽ không được đưa vào.",
    )
  )
    return;
  download(
    new Blob([(await mayPack(data.people)) as any], {
      type: "application/zip",
    }),
    "MyVoice-Family-" + new Date().toISOString().slice(0, 10) + ".zip",
  );
}
function mayUnpack(bytes, current) {
  let files = unzipSync(bytes),
    people = [],
    map = new Map(),
    names = new Set(current.map((p) => p.name)),
    fail = () => {
      throw Error(
        "Gói gia đình bị lỗi hoặc thiếu dữ liệu. Không nhập hồ sơ nào.",
      );
    };
  if (!files["family.json"])
    throw Error("Hãy chọn ZIP cả nhà. Với một hồ sơ, dùng Khôi phục bản sao.");
  let m = JSON.parse(strFromU8(files["family.json"]));
  if (m.version !== 12 || !m.profiles?.length) fail();
  for (let item of m.profiles) {
    let raw = files[item.path];
    if (!raw || mayCrc(raw) !== item.crc) fail();
    let entries = unzipSync(raw),
      p = JSON.parse(strFromU8(entries["profile.json"]));
    if (
      !p.id ||
      map.has(p.id) ||
      !p.name ||
      !Array.isArray(p.list) ||
      !Array.isArray(p.samples) ||
      !p.projects?.length
    )
      fail();
    let id = uid();
    map.set(p.id, id);
    p.id = id;
    p.ok = false;
    p.draft = null;
    let name = p.name,
      i = 2;
    while (names.has(p.name)) p.name = name + " (" + i++ + ")";
    names.add(p.name);
    for (let s of p.samples) {
      if (
        !entries[s.id]?.length ||
        typeof s.name !== "string" ||
        !(s.end > s.start)
      )
        fail();
      s.blob = new Blob([entries[s.id]], { type: s.blob });
    }
    people.push(p);
  }
  for (let p of people)
    for (let project of p.projects) {
      if (!Array.isArray(project.words) || !Array.isArray(project.tracks))
        fail();
      for (let line of project.family || [])
        for (let r of line.roles) {
          r.id = map.get(r.id) || "missing-" + uid();
          r.name = people.find((v) => v.id === r.id)?.name || r.name;
        }
    }
  return people;
}
async function mayRestore(file) {
  let batch = mayUnpack(new Uint8Array(await file.arrayBuffer()), data.people);
  if (
    !confirm(
      "Thêm " +
        batch.length +
        " hồ sơ dưới dạng bản sao, giữ nguyên dữ liệu hiện tại?\n" +
        batch.map((p) => p.name + " · " + p.samples.length + " mẫu").join("\n"),
    )
  )
    return;
  let next = { ...data, people: [...batch, ...data.people] };
  await new Promise<Event>((resolve, reject) => {
    let tx = db.transaction("local", "readwrite");
    tx.oncomplete = resolve;
    tx.onabort = () =>
      reject(Error("Không lưu được. Hãy kiểm tra dung lượng."));
    tx.objectStore("local").put(next, "v1");
  });
  stop();
  data = next;
  change();
  draw();
  alert(
    "Đã thêm " +
      batch.length +
      " hồ sơ. Hãy kiểm tra Phân vai trong dự án vừa nhập.",
  );
}
function mayTime(ms) {
  return new Date(Math.round(ms / 48))
    .toISOString()
    .slice(11, 23)
    .replace(".", ",");
}

function familyMatch(person, line) {
  let tokens = line.text
      .trim()
      .split(/\s+/)
      .filter((t) => key(t)),
    result = [],
    missing = [];
  while (tokens.length) {
    let n = Math.min(tokens.length, 50),
      a;
    for (; n > 0; n--) {
      let k = key(tokens.slice(0, n).join(" ")),
        choices = person.samples.filter(
          (s) => key(s.name) === k && !s.source.startsWith("Nhạc"),
        );
      if (choices.length) {
        a = choices.find((s) => s.mood === line.mood) || choices[0];
        break;
      }
    }
    if (a) {
      result.push(a);
      tokens.splice(0, n);
    } else missing.push(tokens.shift());
  }
  return { result, missing };
}
function familyMix(parts) {
  let len = Math.max(0, ...parts.map((t) => t.start + t.a.length));
  if (len > 48000 * 360) throw Error("Hãy chia dự án thành đoạn dưới 6 phút.");
  let out = new Float32Array(len);
  for (let t of parts) t.a.forEach((x, i) => (out[i + t.start] += x * t.gain));
  let peak = out.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
  if (peak > 0.97) for (let i = 0; i < len; i++) out[i] *= 0.97 / peak;
  return out;
}
function persistFamily() {
  save();
}
function familyOpen() {
  stop();
  const d = document.createElement("dialog"),
    make = () => ({
      text: "",
      mood: "",
      roles: [{ id: p.id, name: p.name, vol: 100, delay: 0 }],
      gap: 350,
    });
  d.style.cssText =
    "width:min(850px,95vw);max-height:90vh;border:0;border-radius:22px;background:#f8f6ef;color:#283e32;--paper:white;--light:#d7ede3;--edge:#dedfd7;--green:#246953;--muted:#51655c";
  document.body.append(d);
  let lines = j.family || (j.family = [make()]),
    working = false;
  const person = (r) => data.people.find((a) => a.id === r.id);
  function add(box, tag, label = "", click = null) {
    let e = document.createElement(tag) as any;
    e.textContent = label;
    if (click) e.onclick = click;
    box.append(e);
    return e;
  }
  function save() {
    persistFamily();
    paint();
  }
  function inspectLine(l) {
    if (!key(l.text)) return "Nhập lời cho câu này.";
    if (!l.roles.length) return "Hãy chọn ít nhất một giọng.";
    let warnings = [];
    for (let r of l.roles) {
      let p = person(r);
      if (!p) {
        warnings.push("Cần chọn lại hồ sơ " + r.name);
        continue;
      }
      let { missing } = familyMatch(p, l);
      if (missing.length)
        warnings.push(p.name + " thiếu “" + missing.join(", ") + "”");
    }
    return warnings.join(" • ");
  }
  async function render(rows, action: any = false) {
    if (working) return;
    let issues = rows.map(inspectLine).filter(Boolean);
    if (issues.length) return alert(issues.join("\n"));
    if (
      !confirm(
        "Tôi có quyền dùng tất cả giọng đã chọn và có sự đồng ý của người giám hộ với giọng trẻ em.",
      )
    )
      return;
    stop();
    working = true;
    paint();
    try {
      let parts = [],
        cursor = 0,
        subtitles = [],
        credits = [];
      for (let l of rows) {
        let end = cursor;
        for (let r of l.roles) {
          let pos = cursor + Math.round(r.delay * 48);
          for (let s of familyMatch(person(r), l).result) {
            let a = (await decode(s.blob)).slice(
              Math.round(s.start * 48000),
              Math.round(s.end * 48000),
            );
            if (!a.length) throw Error("Đoạn cắt trống: " + s.name);
            for (let i = 0; i < a.length; i++)
              a[i] *= Math.min(1, i / 240, (a.length - i) / 240);
            parts.push({ id: r.id, a, start: pos, gain: r.vol / 100 });
            end = Math.max(end, pos + a.length);
            pos += 2400;
          }
        }
        subtitles.push(
          subtitles.length +
            1 +
            "\n" +
            mayTime(cursor + Math.min(...l.roles.map((r) => r.delay)) * 48) +
            " --> " +
            mayTime(end) +
            "\n" +
            l.text +
            "\n",
        );
        cursor = end + Math.round(l.gap * 48);
      }
      let y = familyMix(parts);
      if (!y.some((x) => x !== 0))
        throw Error("Không có tín hiệu, hãy kiểm tra mức âm lượng.");
      let b = wav(y);
      if (quality !== 48000) b = wav(await decode(b, quality), quality);
      if (action === "pack") {
        let files: any = {
          "mix.wav": new Uint8Array(await b.arrayBuffer()),
          "loi.srt": strToU8(subtitles.join("\n")),
        };
        for (let id of new Set(parts.map((t) => t.id))) {
          let isolated = familyMix(parts.filter((t) => t.id === id)),
            track = new Float32Array(y.length);
          track.set(isolated);
          let audio = wav(track);
          if (quality !== 48000)
            audio = wav(await decode(audio, quality), quality);
          let name = "voice-" + (credits.length + 1) + ".wav";
          credits.push(name + "  " + data.people.find((p) => p.id === id).name);
          files[name] = new Uint8Array(await audio.arrayBuffer());
        }
        files["danh-sach.txt"] = strToU8(credits.join("\n"));
        download(
          new Blob([zipSync(files, { level: 0 }) as any], {
            type: "application/zip",
          }),
          j.title + "-CapCut.zip",
        );
      } else if (action) download(b, j.title + "-phan-vai.wav");
      else await play(b);
    } catch (e) {
      alert(e.message);
    } finally {
      working = false;
      paint();
    }
  }
  function paint() {
    let top = d.scrollTop;
    d.replaceChildren();
    if (working) {
      add(d, "p", "Đang ghép các giọng…");
      return;
    }
    let h = add(d, "div");
    h.style.cssText =
      "position:sticky;top:-16px;background:#f8f6ef;padding:10px 0;z-index:2";
    add(h, "strong", "Phân vai · " + j.title + "  ");
    add(h, "button", "Đóng", () => d.close());
    add(h, "button", "Dừng nghe", () => {
      stop();
      draw();
    });
    add(h, "button", "Nghe tất cả", () => render(lines)).className = "primary";
    add(h, "button", "Xuất WAV", () => render(lines, true));
    add(h, "button", "ZIP CapCut", () => render(lines, "pack"));
    add(
      d,
      "p",
      "ZIP CapCut gồm WAV tổng, từng giọng cùng độ dài, phụ đề SRT và danh sách tên. Chọn bản tổng hoặc các giọng riêng để tránh phát trùng.",
    );
    add(
      d,
      "p",
      "Chọn nhiều người để cùng đọc hoặc cùng hát từ bản thu. Mỗi câu bắt đầu sau khi giọng dài nhất kết thúc. Ưu tiên bản thu cả câu rồi đến cụm từ và chữ. Nếu thiếu sắc thái, dùng bản mới nhất.",
    );
    add(
      d,
      "p",
      "Kịch bản lưu trong dự án của " +
        p.name +
        ". Dùng Giọng của tôi → Sao lưu cả nhà để giữ liên kết giữa các vai.",
    );
    lines.forEach((l, i) => {
      let b = add(d, "section");
      add(b, "b", "Câu " + (i + 1) + "  ");
      add(b, "button", "Nghe câu", () => render([l]));
      if (i)
        add(b, "button", "↑ Lên", () => {
          lines.splice(i - 1, 0, lines.splice(i, 1)[0]);
          save();
        });
      add(b, "button", "Nhân đôi", () => {
        lines.splice(i + 1, 0, structuredClone(l));
        save();
      });
      add(b, "button", "Xóa", () => {
        if (confirm("Xóa câu này?")) {
          lines.splice(i, 1);
          if (!lines.length) lines.push(make());
          save();
        }
      });
      let t = add(b, "textarea");
      t.placeholder = "Nhập lời…";
      t.value = l.text;
      t.oninput = () => {
        l.text = t.value;
        persistFamily();
        status();
      };
      let sel = add(b, "select");
      for (let m of [
        "",
        ...new Set<string>(
          data.people.flatMap((p) => p.samples.map((s) => s.mood)),
        ),
      ]) {
        let o = add(sel, "option", m || "Bản mới nhất");
        o.value = m || "";
      }
      sel.value = l.mood;
      sel.onchange = () => {
        l.mood = sel.value;
        save();
      };
      let voices = add(b, "div");
      for (let p of data.people) {
        let r = l.roles.find((x) => x.id === p.id);
        let v = add(
          voices,
          "button",
          (r ? "✓ " : "+ ") + p.name + " · " + p.samples.length,
          () => {
            if (r) l.roles.splice(l.roles.indexOf(r), 1);
            else l.roles.push({ id: p.id, name: p.name, vol: 100, delay: 0 });
            save();
          },
        );
        if (r) v.className = "active";
      }
      function range(box, obj, k, title, max, step, unit) {
        let label = add(box, "label");
        label.style.display = "block";
        let a = add(label, "span", title + obj[k] + unit + " ");
        let f = add(label, "input");
        f.type = "range";
        f.max = max;
        f.min = 0;
        f.step = step;
        f.value = obj[k];
        f.oninput = () => {
          obj[k] = +f.value;
          a.textContent = title + f.value + unit + " ";
          persistFamily();
        };
      }
      for (let r of l.roles) {
        let p = person(r);
        if (!p) {
          add(b, "button", "Gỡ liên kết cũ · " + r.name, () => {
            l.roles.splice(l.roles.indexOf(r), 1);
            save();
          });
          continue;
        }
        range(b, r, "vol", p.name + " · âm lượng ", 150, 5, "%");
        range(b, r, "delay", "Vào trễ ", 2000, 10, " ms");
      }
      range(b, l, "gap", "Nghỉ sau ", 3000, 50, " ms");
      let msg = add(b, "p");
      function status() {
        let err = inspectLine(l);
        msg.textContent = err || "Đủ mẫu cho câu này";
        msg.style.color = err ? "#994227" : "#246953";
      }
      status();
    });
    add(d, "button", "+ Thêm câu", () => {
      lines.push(make());
      save();
      d.scrollTop = d.scrollHeight;
    });
    add(d, "button", "Nhập nhiều dòng", () => {
      let area = add(d, "textarea");
      area.placeholder = "Mỗi dòng là một câu";
      add(d, "button", "Thêm vào cuối", () => {
        let rows = area.value
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (!rows.length) return;
        if (lines.length === 1 && !lines[0].text) lines.pop();
        for (let text of rows) lines.push({ ...make(), text });
        save();
      });
      area.focus();
    });
    d.scrollTop = top;
  }
  d.oncancel = (e) => {
    if (working) e.preventDefault();
  };
  d.onclose = () => {
    stop();
    draw();
    d.remove();
  };
  paint();
  d.showModal();
}

function human(a) {
  return typeof a.source === "string" && !/AI|Nhạc/i.test(a.source);
}
function refs() {
  return p.samples.filter(
    (a) =>
      human(a) &&
      a.end - a.start >= 3 &&
      a.end - a.start <= 8 &&
      !a.issues.some((t) => t.includes("Nhỏ")),
  );
}
function refPicker() {
  return (
    <div>
      <select
        value={ref}
        onChange={(e) => {
          ref = e.target.value;
          p.refId = ref;
          update();
        }}
      >
        <option value="">Chọn giọng thật 3–8 giây</option>
        {refs().map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} · {(a.end - a.start).toFixed(1)}s · {a.score}/100
          </option>
        ))}
      </select>
      <button
        disabled={!refs().some((a) => a.id === ref)}
        onClick={() =>
          job(async () =>
            play(
              wav(
                (
                  await part(
                    defaults,
                    refs().find((a) => a.id === ref),
                  )
                ).a,
              ),
            ),
          )
        }
      >
        Nghe giọng mẫu
      </button>
      {ref && refs().some((a) => a.id === ref) && (
        <p>
          Đã chọn mẫu tham chiếu riêng cho {p.name}. Mô hình dùng lại đoạn này
          khi tạo giọng.
        </p>
      )}
      {!refs().length && (
        <p>
          Thu một câu rõ tiếng dài 3–8 giây, chẳng hạn “Hôm nay trời đẹp quá, cả
          nhà mình cùng đi chơi nhé.”
        </p>
      )}
    </div>
  );
}
function missingGroups() {
  let out = [],
    last = null;
  j.words.forEach((w, index) => {
    if (sample(w)) {
      last = null;
      return;
    }
    if (
      !last ||
      /[.!?;,:]$/.test(last.text) ||
      last.text.length + w.name.length > 130
    ) {
      last = { text: w.name, index, count: 1 };
      out.push(last);
    } else {
      last.text += " " + w.name;
      last.count++;
    }
  });
  return out;
}
function hybrid() {
  let list = missingGroups(),
    a = refs().find((a) => a.id === ref);
  if (!j.words.length) return null;
  if (
    j.words.map((w) => w.name).join(" ") !== j.text.trim().replace(/\s+/g, " ")
  )
    return (
      <section>
        Văn bản đã đổi. Bấm Tách & ghép lại trước khi tạo giọng.
      </section>
    );
  return (
    <section className="hybrid">
      <h3>Ghép giọng thật và AI</h3>
      <p>
        {j.words.filter((w) => sample(w) && human(sample(w))).length} khối thu
        thật · {j.words.filter((w) => sample(w) && !human(sample(w))).length}{" "}
        khối tổng hợp hoặc nhạc · {list.length} cụm còn thiếu
      </p>
      {list.length > 0 && (
        <>
          {ai ? (
            refPicker()
          ) : (
            <p>
              Để tạo giọng theo mẫu, ghép máy tính hoặc mở AI.bat. Bạn vẫn có
              thể thu trực tiếp từng cụm.
            </p>
          )}
          {list.map((g) => (
            <div key={g.index} className="row">
              <b>{g.text}</b>
              <button
                onClick={() => {
                  if (draft)
                    return alert("Hãy lưu hoặc bỏ bản nháp trong Thu âm.");
                  word = g.text;
                  auto = false;
                  go(2);
                }}
              >
                Thu cụm
              </button>
              {ai && (
                <button
                  className="primary"
                  disabled={!a}
                  onClick={() =>
                    job(async () => {
                      await api("speak", a, g.text);
                    })
                  }
                >
                  Tạo bản nghe thử
                </button>
              )}
            </div>
          ))}
          <p>
            Sau khi duyệt và lưu, các chữ thiếu tương ứng được ghép thành một
            khối. Các khối đã có mẫu giữ nguyên thông số.
          </p>
        </>
      )}
    </section>
  );
}
function attachNew(a) {
  let tokens = key(a.name).split(" ");
  if (!tokens.length || tokens[0] === "") return;
  for (let i = 0; i < j.words.length; i++) {
    let block = j.words.slice(i, i + tokens.length);
    if (
      block.length !== tokens.length ||
      block.some((w) => sample(w)) ||
      key(block.map((w) => w.name).join(" ")) !== key(a.name)
    )
      continue;
    j.words.splice(i, block.length, {
      ...block[0],
      id: a.id,
      name: block.map((w) => w.name).join(" "),
      after: block[block.length - 1].after,
    });
  }
  selected = Math.min(selected, Math.max(0, j.words.length - 1));
}
async function corpus() {
  if (!consent()) return;
  let files: any = {},
    lines = [],
    meta = [];
  for (let a of p.samples) {
    if (
      !human(a) ||
      a.score < 75 ||
      a.end - a.start < 1 ||
      a.end - a.start > 20 ||
      !key(a.name) ||
      a.parent
    )
      continue;
    let x = (await decode(a.blob)).slice(a.start * rate, a.end * rate);
    let path = "wav/" + String(lines.length + 1).padStart(4, "0") + ".wav";
    files[path] = new Uint8Array(await wav(x).arrayBuffer());
    lines.push(path + "|" + a.name.replace(/[|\n\r]/g, " "));
    meta.push({
      path,
      label: a.name,
      mood: a.mood,
      duration: x.length / rate,
      score: a.score,
    });
  }
  if (!lines.length) throw Error("Chưa có bản thu đủ điều kiện.");
  if (
    !confirm(
      "Xuất " +
        lines.length +
        " mẫu của " +
        p.name +
        "? Hãy kiểm tra lại lời và loại bỏ nhạc hoặc giọng không thuộc hồ sơ trước khi dùng.",
    )
  )
    return;
  files["metadata.csv"] = strToU8(lines.join("\n"));
  files["review.json"] = strToU8(JSON.stringify(meta, null, 2));
  download(
    new Blob([zipSync(files, { level: 0 }) as any]),
    "DuLieu-" + p.name + ".zip",
  );
}
let musicReady = false,
  singerId = "",
  takeId = "";
function getSample(id) {
  return p.samples.find((a) => a.id === id);
}
function stateSong() {
  return (
    j.song ||
    (j.song = {
      guide: "",
      bed: "",
      start: 0,
      end: 0,
      strength: 100,
      shift: 0,
      vibrato: 0,
      glide: 10,
      levels: [],
      bedVolume: 65,
      curve: [],
      lyric: [],
    })
  );
}
function songAsset(blob, name, duration) {
  return {
    blob,
    name,
    dur: duration,
    id: uid(),
    time: Date.now(),
    source: "Nhạc",
    mood: "Hát",
    start: 0,
    end: duration,
    score: 0,
    issues: ["Track nhạc · không chấm điểm"],
    hz: 0,
  };
}
async function musicCall(op, form) {
  busy =
    op === "split"
      ? "Đang tách giọng và nhạc nền trên CPU…"
      : op === "pitch"
        ? "Đang đo cao độ…"
        : "Đang căn giọng theo giai điệu…";
  draw();
  let result = await studioFetch("/music/" + op, {
    method: "POST",
    body: form,
    headers: { "X-Studio": "local" },
  });
  if (!result.ok) {
    let e = await result.text();
    try {
      e = JSON.parse(e).detail;
    } catch {}
    throw Error(e);
  }
  return result;
}
function chooseGuide(a, bed = null) {
  let o = stateSong();
  if (
    (o.guide || o.levels.length) &&
    !confirm(
      "Đổi bài sẽ gỡ các lớp giọng khỏi bản phối. Các tệp đã lưu vẫn ở trong kho. Tiếp tục?",
    )
  )
    return false;
  Object.assign(o, {
    guide: a.id,
    bed: bed?.id || "",
    start: 0,
    end: Math.min(30, a.dur),
    curve: [],
    lyric: [],
    levels: [],
  });
  return true;
}
async function detectSegmentsFor(a) {
  if (!a) return [];
  let pcm = await decode(a.blob),
    step = Math.round(rate * 0.02),
    frames = Math.floor(pcm.length / step),
    rms = new Float32Array(frames),
    peak = 0;
  for (let i = 0; i < frames; i++) {
    let s = 0,
      off = i * step;
    for (let k = 0; k < step; k++) s += pcm[off + k] ** 2;
    rms[i] = Math.sqrt(s / step);
    if (rms[i] > peak) peak = rms[i];
  }
  let thr = Math.max(0.008, peak * 0.04),
    raw: { start: number; end: number }[] = [],
    on = -1;
  for (let i = 0; i < frames; i++) {
    if (rms[i] >= thr && on < 0) on = i;
    else if (rms[i] < thr && on >= 0) {
      raw.push({ start: on * 0.02, end: i * 0.02 });
      on = -1;
    }
  }
  if (on >= 0) raw.push({ start: on * 0.02, end: frames * 0.02 });
  let merged: { start: number; end: number }[] = [];
  for (let seg of raw) {
    let prev = merged[merged.length - 1];
    if (prev && seg.start - prev.end < 0.35 && seg.end - prev.start <= 28)
      prev.end = seg.end;
    else merged.push({ ...seg });
  }
  songSegsGuide = a.id;
  songSegs = merged
    .filter((s) => s.end - s.start >= 0.25)
    .map((s) => ({
      start: +Math.max(0, s.start - 0.05).toFixed(2),
      end: +Math.min(a.dur, s.end + 0.08).toFixed(2),
    }));
  let o = stateSong();
  if (songSegs.length) {
    o.start = songSegs[0].start;
    o.end = Math.min(a.dur, songSegs[0].end);
    o.curve = [];
    o.lyric = [];
  }
  return songSegs;
}
async function loadSong(file, split) {
  if (!consent()) return;
  stop();
  if (file.size > 145000000) throw Error("Tệp tối đa 145 MB.");
  let buffer = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(
    await file.arrayBuffer(),
  );
  if (buffer.duration > 360 || buffer.duration < 0.15)
    throw Error("Chọn tệp từ 0,15 giây đến 6 phút.");
  let name = file.name.replace(/\.[^.]+$/, "");
  if (!split) {
    let a = songAsset(file, "Giọng mẫu · " + name, buffer.duration);
    if (chooseGuide(a)) {
      p.samples.unshift(a);
      await detectSegmentsFor(a);
    }
  } else {
    let form = new FormData();
    // Keep both stereo channels when preparing PCM for the separator.
    let l = buffer.getChannelData(0),
      r = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : l;
    let raw = new Float32Array(l.length * 2);
    for (let i = 0; i < l.length; i++) {
      raw[2 * i] = l[i];
      raw[2 * i + 1] = r[i];
    }
    let bytes = await wav(raw, 44100).arrayBuffer(),
      d = new DataView(bytes);
    d.setUint16(22, 2, true);
    d.setUint32(28, 176400, true);
    d.setUint16(32, 4, true);
    form.append("audio", new Blob([bytes], { type: "audio/wav" }), "song.wav");
    let z = unzipSync(
      new Uint8Array(await (await musicCall("split", form)).arrayBuffer()),
    );
    let [a, b] = ["voice.wav", "music.wav"].map((k, i) =>
      songAsset(
        new Blob([z[k] as any], { type: "audio/wav" }),
        (i ? "Nhạc nền · " : "Giọng tách · ") + name,
        buffer.duration,
      ),
    );
    if (chooseGuide(a, b)) {
      p.samples.unshift(a, b);
      await detectSegmentsFor(a);
    }
  }
  update();
}
async function region(a, o) {
  if (!a || o.end - o.start < 0.15 || o.end - o.start > 30.00001)
    throw Error("Chọn đoạn từ 0,15 đến 30 giây.");
  return (await decode(a.blob)).slice(
    Math.round(o.start * rate),
    Math.round(o.end * rate),
  );
}
async function processSong(op) {
  let o = stateSong(),
    a = getSample(o.guide),
    form = new FormData();
  let guide = await region(a, o);
  form.append("audio", wav(guide), "guide.wav");
  if (op === "pitch") {
    let v = await (await musicCall(op, form)).json();
    o.curve = v.hz;
    update();
    return;
  }
  let person = data.people.find((v) => v.id === singerId),
    take = person?.samples.find((v) => v.id === takeId);
  if (!take) throw Error("Chọn bản thu cùng lời.");
  if (
    !confirm(
      "Tạo và lưu bản hát của " +
        person.name +
        " trong hồ sơ " +
        p.name +
        "? Tôi có quyền dùng cả hai bản thu và có sự đồng ý của người giám hộ khi cần.",
    )
  )
    return;
  form.append("take", wav(await region(take, take)), "take.wav");
  for (let k of ["strength", "shift", "glide", "vibrato"])
    form.append(k, String(o[k]));
  let blob = await (await musicCall("follow", form)).blob();
  let result = songAsset(
    blob,
    "Hát · " + person.name + " · " + o.start.toFixed(2) + "s",
    guide.length / rate,
  );
  result.source = "Nhạc · WORLD";
  p.samples.unshift(result);
  o.levels.push({ id: result.id, at: o.start, gain: 95, mute: false });
  update();
  await play(blob);
}
async function autoFollowFromBank(silent = false) {
  let o = stateSong(),
    a = getSample(o.guide);
  if (!a) return;
  let person = data.people.find((v) => v.id === singerId) || p;
  if (!singerId) singerId = person.id;
  o.strength = 100;
  if (!o.curve.length) await processSong("pitch");
  let guide = await region(a, o);
  if (!o.lyric?.length) {
    if (!ai) throw Error("Cần bật máy chủ AI (WiFi.bat/Music.bat) để nhận lời bài hát.");
    busy = "Đang nhận lời từng chữ từ bài hát…";
    draw();
    let f = new FormData();
    f.append("audio", wav(guide), "guide.wav");
    let r = await studioFetch("/words", {
      method: "POST",
      headers: { "X-Studio": "local" },
      body: f,
    });
    if (!r.ok) throw Error((await r.text()).slice(0, 300));
    o.lyric = (await r.json()).filter(
      (t) => t.start < o.end - o.start && t.end > t.start,
    );
  }
  if (!o.lyric?.length) {
    if (silent) return;
    throw Error("Không nhận được lời trong đoạn này.");
  }
  let findTake = (wName) =>
    person.samples
      .filter((s) => !s.source.startsWith("Nhạc") && key(s.name) === key(wName))
      .sort(
        (x, y) =>
          Number(human(y)) - Number(human(x)) || (y.time || 0) - (x.time || 0),
      )[0];
  let missing: string[] = [];
  let chosen = o.lyric.map((w) => {
    let s = findTake(w.name);
    if (!s) missing.push(w.name);
    return { w, s };
  });
  if (missing.length === o.lyric.length) {
    if (silent) return;
    throw Error(
      "Kho của " + person.name + " chưa có chữ nào trong đoạn này: " + [...new Set(missing)].join(", "),
    );
  }
  if (
    !silent &&
    missing.length &&
    !confirm(
      "Còn thiếu " +
        missing.length +
        " chữ (" +
        [...new Set(missing)].slice(0, 8).join(", ") +
        "). Vẫn tự ghép các chữ đã có?",
    )
  )
    return;
  if (
    !silent &&
    !confirm(
      "Tự ghép từ kho chữ của " +
        person.name +
        " và chỉnh đúng cao độ bài hát? Tôi có quyền dùng các bản thu và có sự đồng ý của người giám hộ khi cần.",
    )
  )
    return;
  busy = "Đang tự ghép kho chữ theo đúng cao độ bài hát…";
  draw();
  let takeBuf = new Float32Array(guide.length);
  for (let { w, s } of chosen) {
    if (!s) continue;
    let pcm = (await decode(s.blob)).slice(
      Math.round(s.start * rate),
      Math.round(s.end * rate),
    );
    let slot = Math.max(2400, Math.round((w.end - w.start) * rate));
    let spd = Math.min(2.0, Math.max(0.5, pcm.length / slot));
    let voiced = (o.curve || [])
      .slice(Math.round(w.start * 100), Math.round(w.end * 100))
      .filter((x) => x > 0)
      .sort((x, y) => x - y);
    let targetHz = voiced[Math.floor(voiced.length / 2)] || 0;
    let semi =
      targetHz > 0 && s.hz > 0
        ? Math.max(-12, Math.min(12, 12 * Math.log2(targetHz / s.hz)))
        : 0;
    let fit = edit(pcm, { speed: spd, pitch: semi, vol: 1 });
    let at = Math.max(0, Math.round(w.start * rate));
    for (let i = 0; i < fit.length && at + i < takeBuf.length; i++)
      takeBuf[at + i] += fit[i];
  }
  let form = new FormData();
  form.append("audio", wav(guide), "guide.wav");
  form.append("take", wav(takeBuf), "take.wav");
  for (let k of ["strength", "shift", "glide", "vibrato"])
    form.append(k, String(o[k]));
  let blob = await (await musicCall("follow", form)).blob();
  let result = songAsset(
    blob,
    "Ghép kho · " + person.name + " · " + o.start.toFixed(2) + "s",
    guide.length / rate,
  );
  result.source = "Nhạc · WORLD";
  p.samples.unshift(result);
  o.levels.push({ id: result.id, at: o.start, gain: 95, mute: false });
  update();
  if (!silent) await play(blob);
}
async function autoFollowAllSegments() {
  let o = stateSong(),
    a = getSample(o.guide);
  if (!a) return;
  if (!songSegs.length) await detectSegmentsFor(a);
  if (!songSegs.length) throw Error("Không tìm thấy đoạn hát nào.");
  let person = data.people.find((v) => v.id === singerId) || p;
  if (
    !confirm(
      "Tự động ghép toàn bộ " +
        songSegs.length +
        " đoạn hát bằng kho chữ của " +
        person.name +
        " theo đúng cao độ bài hát?",
    )
  )
    return;
  for (let seg of songSegs) {
    o.start = seg.start;
    o.end = seg.end;
    o.curve = [];
    o.lyric = [];
    await autoFollowFromBank(true);
  }
  await mixSong("listen");
}
async function mixSong(action) {
  let o = stateSong(),
    parts = [],
    bed = getSample(o.bed);
  if (bed)
    parts.push({
      a: await decode(bed.blob),
      start: 0,
      gain: o.bedVolume / 100,
    });
  for (let t of o.levels) {
    if (t.mute) continue;
    let a = getSample(t.id);
    if (!a) throw Error("Bản hát đã bị xóa. Hãy gỡ lớp giọng này.");
    parts.push({
      a: await decode(a.blob),
      start: Math.round(t.at * rate),
      gain: t.gain / 100,
    });
  }
  if (!parts.length) throw Error("Chưa có lớp âm thanh để phối.");
  let y = familyMix(parts);
  if (!y.some((v) => v)) throw Error("Bản phối đang im lặng.");
  let b = wav(y);
  if (action === "listen") return play(b);
  if (quality !== rate) b = wav(await decode(b, quality), quality);
  download(b, j.title + "-song-ca.wav");
}
function songPanel() {
  let o = stateSong(),
    a = getSample(o.guide),
    bed = getSample(o.bed);
  if (a && songSegsGuide !== a.id) {
    songSegsGuide = a.id;
    songSegs = [];
  }
  async function measureSegments() {
    if (!(await detectSegmentsFor(a)).length)
      return alert("Không phát hiện rõ các đoạn hát.");
    update();
  }
  let person = data.people.find((v) => v.id === singerId);
  let notes = o.curve
    .filter((f) => f > 0)
    .map((f) => 69 + 12 * Math.log2(f / 440));
  let lo = notes.length ? Math.floor(Math.min(...notes)) : 0,
    hi = notes.length ? Math.ceil(Math.max(...notes)) : 0;
  function stamp(k, value) {
    o[k] = Math.max(0, Math.min(a.dur, value));
    o.curve = [];
    o.lyric = [];
    update();
  }
  function clock(k, title) {
    return (
      <label>
        {title} (giây)
        <input
          aria-label={title}
          type="number"
          min="0"
          max={a.dur}
          step=".01"
          value={+o[k].toFixed(3)}
          onChange={(e) => stamp(k, +e.target.value)}
        />
      </label>
    );
  }
  return (
    <section className="songbox">
      <h2>Phòng hát · {j.title}</h2>
      <p>
        {musicReady
          ? "Đã kết nối máy chủ nhạc. Lần đầu tách cần tải mô hình."
          : "Kết nối máy tính chạy WiFi.bat hoặc mở Music.bat trên Windows để tách nhạc, đo nốt và ghép giọng."}
      </p>
      {musicReady && pick("Tách bài hát", "audio/*", (f) => loadSong(f, true))}
      {pick("Nhập giọng mẫu", "audio/*", (f) => loadSong(f, false))}
      {(() => {
        let savedGuides = p.samples.filter(
          (s) =>
            s.source === "Nhạc" &&
            (s.name.startsWith("Giọng tách") || s.name.startsWith("Giọng mẫu")),
        );
        if (!savedGuides.length) return null;
        return (
          <select
            aria-label="Bài đã tách đã lưu"
            value={o.guide || ""}
            onChange={(e) => {
              let g = getSample(e.target.value);
              if (!g) return;
              let title = g.name.replace(/^Giọng (tách|mẫu) · /, "");
              let matchedBed = p.samples.find(
                (s) => s.source === "Nhạc" && s.name === "Nhạc nền · " + title,
              );
              o.guide = g.id;
              o.bed = matchedBed ? matchedBed.id : "";
              o.start = 0;
              o.end = Math.min(g.dur, 30);
              o.curve = [];
              o.lyric = [];
              update();
              void job(() => detectSegmentsFor(g).then(() => update()));
            }}
          >
            <option value="">Chọn lại bài đã tách / đã lưu…</option>
            {savedGuides.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.dur.toFixed(1)}s)
              </option>
            ))}
          </select>
        );
      })()}
      <p>
        Chọn bài có quyền sử dụng, tối đa 6 phút. Nếu đã có giọng hát riêng,
        dùng Nhập giọng mẫu.
      </p>
      {a && (
        <>
          <h3>1 · Chọn đoạn mẫu</h3>
          {[a, bed].filter(Boolean).map((v) => (
            <div key={v.id}>
              <b>{v.name}</b> <button onClick={() => play(v.blob)}>Nghe</button>
              <button
                onClick={() => download(v.blob, v.blob.name || v.name + ".wav")}
              >
                Lưu tệp WAV
              </button>
            </div>
          ))}
          <p>
            Độ dài {a.dur.toFixed(2)} giây. Chọn từng câu 0,15–30 giây, bỏ phần
            dạo và khoảng lặng dài.
          </p>
          <div className="grid">
            {clock("start", "Từ")}
            {clock("end", "Đến")}
          </div>
          {url && (
            <div>
              <div className="row between">
                <small>
                  Đang phát: <b>{player.currentTime.toFixed(2)}s</b> /{" "}
                  {(player.duration || a.dur).toFixed(2)}s
                </small>
                <button
                  onClick={() => {
                    if (player.paused) void player.play();
                    else player.pause();
                    draw();
                  }}
                >
                  {player.paused ? "Tiếp tục" : "Tạm dừng"}
                </button>
              </div>
              <input
                type="range"
                min="0"
                max={player.duration || a.dur}
                step="0.01"
                value={player.currentTime || 0}
                onChange={(e) => {
                  player.currentTime = +e.target.value;
                  draw();
                }}
              />
              <div>
                <button onClick={() => stamp("start", +player.currentTime.toFixed(2))}>
                  Đặt Từ ({player.currentTime.toFixed(2)}s)
                </button>
                <button onClick={() => stamp("end", +player.currentTime.toFixed(2))}>
                  Đặt Đến ({player.currentTime.toFixed(2)}s)
                </button>
              </div>
            </div>
          )}
          <button onClick={() => job(measureSegments)}>
            Đo thời gian từng đoạn
          </button>
          {songSegs.length > 0 && (
            <div>
              <p>
                Tìm thấy <b>{songSegs.length}</b> đoạn hát (chạm để chọn mốc Từ–Đến):
              </p>
              <div>
                {songSegs.map((s, i) => (
                  <button
                    key={i}
                    className={
                      Math.abs(o.start - s.start) < 0.05 &&
                      Math.abs(o.end - s.end) < 0.05
                        ? "primary"
                        : ""
                    }
                    onClick={() => {
                      o.start = s.start;
                      o.end = s.end;
                      o.curve = [];
                      o.lyric = [];
                      update();
                    }}
                  >
                    Đoạn {i + 1}: {s.start.toFixed(2)}s – {s.end.toFixed(2)}s (
                    {(s.end - s.start).toFixed(2)}s)
                  </button>
                ))}
              </div>
            </div>
          )}
          <button
            onClick={() => job(async () => play(wav(await region(a, o))))}
          >
            Nghe đoạn mẫu
          </button>
          {musicReady && (
            <button onClick={() => job(() => processSong("pitch"))}>
              Đo cao độ
            </button>
          )}
          {notes.length > 0 ? (
            <>
              <p>
                {note(lo)} – {note(hi)} · Đường cao độ theo thời gian, mỗi điểm
                cách 10 ms
              </p>
              <svg className="scene chart" viewBox="0 0 600 140">
                {o.curve.map((v, i) =>
                  v > 0 ? (
                    <circle
                      key={i}
                      cx={5 + (i * 590) / o.curve.length}
                      cy={
                        126 -
                        ((69 + 12 * Math.log2(v / 440) - lo) * 110) /
                          Math.max(1, hi - lo)
                      }
                      r="1.9"
                      fill="#24795d"
                    />
                  ) : null,
                )}
              </svg>
            </>
          ) : o.curve.length > 0 ? (
            <p>Không tìm thấy cao độ rõ.</p>
          ) : null}
          {musicReady && (
            <>
              {wordPitch(a, o)}
              <h3>2 · Hát theo bằng bản thu cùng lời</h3>
              <p>
                Thu trong mục Thu âm, lưu một câu tương ứng cho mỗi người. Chọn
                đúng câu và giọng bên dưới. Hát gần nhịp mẫu sẽ tự nhiên hơn
                đọc.
              </p>
              <select
                aria-label="Người hát"
                value={singerId}
                onChange={(e) => {
                  singerId = e.target.value;
                  takeId = "";
                  draw();
                }}
              >
                <option value="">Chọn người hát</option>
                {data.people.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Câu hát"
                value={takeId}
                onChange={(e) => {
                  takeId = e.target.value;
                  draw();
                }}
              >
                <option value="">Chọn bản thu</option>
                {person?.samples
                  .filter((v) => human(v) && v.end - v.start <= 30)
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} · {v.mood} · {(v.end - v.start).toFixed(1)}s
                    </option>
                  ))}
              </select>
              <div className="grid">
                {slider(o, "strength", "Bám nốt", 0, 100, 1, "%")}
                {slider(o, "shift", "Dịch tông", -12, 12, 1, " bán âm")}
                {slider(o, "vibrato", "Rung", 0, 80, 5, " cent")}
                {slider(o, "glide", "Làm mượt", 0, 150, 5, " ms")}
              </div>
              <button
                className="primary"
                disabled={!takeId}
                onClick={() => job(() => processSong("follow"))}
              >
                Tạo và thêm lớp hát
              </button>
              <button onClick={() => job(() => autoFollowFromBank(false))}>
                Tự ghép đoạn này từ kho chữ ({person?.name || p.name})
              </button>
              <button className="primary" onClick={() => job(autoFollowAllSegments)}>
                Tự động ghép cả bài theo đúng cao độ
              </button>
              <p>
                Đổi người rồi tạo thêm ở cùng mốc để song ca. Lớp hát lưu trong
                kho của {p.name}. Nghe lại trước khi xuất vì lời hoặc nhịp có
                thể bị lệch.
              </p>
            </>
          )}
          <h3>3 · Bản phối</h3>
          {bed && slider(o, "bedVolume", "Nhạc nền", 0, 150, 1, "%")}
          {o.levels.map((t, i) => (
            <div key={t.id}>
              <b>{getSample(t.id)?.name || "Mẫu đã xóa"}</b>
              <button
                onClick={() => {
                  t.mute = !t.mute;
                  update();
                }}
              >
                {t.mute ? "Bật lại" : "Tắt tiếng"}
              </button>
              <button
                onClick={() => {
                  o.levels.splice(i, 1);
                  update();
                }}
              >
                Gỡ lớp
              </button>
              <div className="grid">
                {slider(t, "gain", "Âm lượng", 0, 160, 1, "%")}
                {slider(
                  t,
                  "at",
                  "Vào lúc",
                  0,
                  Math.max(0, a.dur - (getSample(t.id)?.dur || 0)),
                  0.01,
                  "s",
                )}
              </div>
            </div>
          ))}
          {(bed || o.levels.length > 0) && (
            <>
              <button onClick={() => job(() => mixSong("listen"))}>
                Nghe phối
              </button>
              <button
                className="primary"
                onClick={() => job(() => mixSong("wav"))}
              >
                Xuất bản hát WAV
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
function wordPitch(a, o) {
  async function align() {
    if (!o.curve.length) await processSong("pitch");
    busy = "Đang nhận lời bằng Whisper…";
    draw();
    let f = new FormData();
    f.append("audio", wav(await region(a, o)), "guide.wav");
    let r = await studioFetch("/words", {
      method: "POST",
      headers: { "X-Studio": "local" },
      body: f,
    });
    if (!r.ok) throw Error((await r.text()).slice(0, 300));
    o.lyric = (await r.json()).filter(
      (t) => t.start < o.end - o.start && t.end > t.start,
    );
    if (!o.lyric.length) alert("Không nhận được lời trong đoạn này.");
    update();
  }
  return (
    <div>
      {ai && musicReady && (
        <button onClick={() => job(align)}>Nốt theo từng chữ</button>
      )}
      {o.lyric?.length > 0 && (
        <>
          <p>
            Nhấn từng chữ để nghe. Nốt hiển thị theo cao độ trung vị của đoạn có
            tiếng. Lời và mốc do Whisper ước lượng, có thể sai khi ngân hoặc hát
            bè.
          </p>
          {o.lyric.map((w, i) => {
            let voiced = o.curve
              .slice(Math.round(w.start * 100), Math.round(w.end * 100))
              .filter((x) => x > 0)
              .sort((a, b) => a - b);
            let hz = voiced[Math.floor(voiced.length / 2)];
            return (
              <button
                className="lyricword"
                key={i}
                onClick={() =>
                  job(async () =>
                    play(
                      wav(
                        (await region(a, o)).slice(
                          Math.round(w.start * rate),
                          Math.round(w.end * rate),
                        ),
                      ),
                    ),
                  )
                }
              >
                {w.name} ·{" "}
                {hz ? note(Math.round(69 + 12 * Math.log2(hz / 440))) : "—"} ·{" "}
                {(o.start + w.start).toFixed(2)}s {w.prob < 0.7 ? "?" : ""}
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}
let melodyPreview: any = null;
function readPanel() {
  const bankMode = j.readSongMode === "samples";
  const m = bankMode
    ? (j.wordSong ||= { mode: "samples", lyrics: "", id: "", bpm: 118, depth: 0, rows: [] })
    : (j.readSong ||= { id: "", bpm: 118, depth: 13, rows: [] });
  m.style ??= 0;
  m.level ??= 80;
  const take = bankMode ? null : getSample(m.id);
  const samples = p.samples.filter(s =>
    s.blob && !s.source?.startsWith("Nhạc") &&
    s.end - s.start >= 0.15 && s.end - s.start <= 30);
  const key = (v: string) => v.normalize("NFC").toLocaleLowerCase("vi").trim();
  const words = (v: string) => v.normalize("NFC").match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  const sampleFor = (id: string) => samples.find(s => s.id === id);
  const missing = bankMode && m.rows.some(w => !sampleFor(w.sampleId));
  function mapWords() {
    const tokens = words(m.lyrics);
    if (tokens.length < 1 || tokens.length > 64)
      throw Error("Nhập từ 1 đến 64 tiếng cho mỗi đoạn.");
    const tune = [60, 62, 64, 67, 64, 65, 62, 60];
    delete m.guideLabel;
    m.rows = tokens.map((name, i) => {
      const matches = samples.filter(s => key(s.name) === key(name));
      const sample = matches.length === 1 ? matches[0] : null;
      return { name, sampleId: sample?.id || "", start: 0, end: 0,
        note: tune[i % tune.length] - (sample?.hz && sample.hz < 165 ? 12 : 0),
        beats: i === tokens.length - 1 ? 1.5 : 1 };
    });
    modify();
  }
  async function applyGuide(file: File) {
    if (!m.rows.length) throw Error("Ghép lời trước, rồi chọn tệp giai điệu mẫu.");
    if (file.size > 24 * 1024 * 1024) throw Error("Chọn tệp mẫu dưới 24 MB.");
    const x = await decode(file);
    if (x.length > rate * 30) throw Error("Cắt giai điệu mẫu xuống tối đa 30 giây.");
    const notes = gaps(x, "");
    if (notes.length !== m.rows.length)
      throw Error(`Tìm thấy ${notes.length} nốt cho ${m.rows.length} tiếng. Thử bản ngân nga hoặc nhạc cụ một nốt mỗi tiếng, có khoảng nghỉ giữa các nốt.`);
    const beatOptions = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4];
    const rows = notes.map((event, i) => {
      const duration = event.end - event.start;
      const readings = [];
      for (const fraction of [0.3, 0.5, 0.7]) {
        const at = Math.max(0, Math.round((event.start + duration * fraction - 0.025) * rate));
        const hz = pitch(x.subarray(at, at + 2400));
        if (hz >= 70 && hz < 700) readings.push(hz);
      }
      readings.sort((a, b) => a - b);
      const hz = readings[Math.floor(readings.length / 2)];
      const midi = Math.round(69 + 12 * Math.log2(hz / 440));
      if (!Number.isFinite(midi) || midi < 40 || midi > 84)
        throw Error("Không đo được nốt trong quãng hỗ trợ cho “" + m.rows[i].name + "”.");
      const spacing = i + 1 < notes.length ? notes[i + 1].start - event.start : duration;
      const ideal = spacing * m.bpm / 60;
      const beats = beatOptions.reduce((a, b) => Math.abs(b - ideal) < Math.abs(a - ideal) ? b : a);
      return { ...m.rows[i], note: midi, beats };
    });
    m.rows = rows;
    m.guideLabel = file.name;
    modify();
  }
  async function bankAudio() {
    const parts: Float32Array[] = [], score = [];
    const decoded = new Map<string, Float32Array>();
    let n = 0;
    for (const row of m.rows) {
      const sample = sampleFor(row.sampleId);
      if (!sample) throw Error("Chọn mẫu thu cho “" + row.name + "”.");
      let a = decoded.get(sample.id);
      if (!a) { a = await region(sample, sample); decoded.set(sample.id, a); }
      if (a.length < rate * 0.15) throw Error("Mẫu quá ngắn: “" + row.name + "”.");
      if (n + a.length > rate * 60) throw Error("Chia câu thành các đoạn có tổng âm thanh gốc dưới 60 giây.");
      score.push({ ...row, start: n / rate, end: (n + a.length) / rate });
      n += a.length;
      parts.push(a);
    }
    const x = new Float32Array(n);
    let pos = 0;
    for (const a of parts) { x.set(a, pos); pos += a.length; }
    return { x, score };
  }
  const preview =
    melodyPreview?.project === j && melodyPreview.score === JSON.stringify(m)
      ? melodyPreview
      : null;
  function modify() {
    melodyPreview = null;
    update();
  }
  async function run(analyze) {
    if (!analyze && melodyPreview?.project === j) {
      const signature = ({ style, level, saved, ...rest }) =>
        JSON.stringify(rest);
      if (signature(JSON.parse(melodyPreview.score)) === signature(m)) {
        await remix(melodyPreview, m);
        melodyPreview.score = JSON.stringify(m);
        await play(melodyPreview.mix);
        return;
      }
    }
    if (bankMode) {
      if (!m.rows.length || missing) throw Error("Chọn mẫu cho từng tiếng trước khi tạo bài.");
      if (!consent()) return;
      stop();
      busy = "Đang ghép mẫu và dựng giai điệu trên thiết bị…";
      draw();
      const { x, score } = await bankAudio();
      melodyPreview = {
        project: j, score: JSON.stringify(m),
        ...(await offlineSong(x, { ...m, rows: score })),
      };
      await remix(melodyPreview, m);
      await play(melodyPreview.mix);
      return;
    }
    if (!take || !consent()) return;
    stop();
    busy = !musicReady
      ? "Đang xử lý ngoại tuyến…"
      : analyze
        ? "Đang tìm từng tiếng trong lời đọc…"
        : "Đang dựng giọng và đo lại từng nốt…";
    draw();
    let form = new FormData();
    let x = await region(take, take);
    form.append("audio", wav(x), "speech.wav");
    if (!analyze) form.append("score", JSON.stringify(m));
    if (!musicReady) {
      if (!analyze) {
        melodyPreview = {
          project: j,
          score: JSON.stringify(m),
          ...(await offlineSong(x, m)),
        };
        await remix(melodyPreview, m);
        await play(melodyPreview.mix);
        return;
      }
    }
    let r = !musicReady
      ? new Response(JSON.stringify(localWords(x, take.name)))
      : await studioFetch(analyze ? "/words" : "/melody/render", {
          method: "POST",
          headers: { "X-Studio": "local" },
          body: form,
        });
    if (!r.ok) {
      let e = await r.text();
      try {
        e = JSON.parse(e).detail;
      } catch {}
      throw Error(e);
    }
    if (analyze) {
      let words = (await r.json()).filter(
        (w) => w.start < x.length / rate && w.end > w.start,
      );
      if (!words.length || words.length > 64)
        throw Error("Cần từ 1 đến 64 tiếng rõ, thử đoạn ngắn hơn.");
      let tune = [60, 62, 64, 67, 64, 65, 62, 65, 64, 67, 65, 64, 62, 60];
      let shift = take.hz && take.hz < 190 ? -12 : 0;
      m.rows = words.map((w, i) => ({
        ...w,
        end: Math.min(w.end, x.length / rate),
        note: tune[i % tune.length] + shift,
        beats: i === words.length - 1 || /[.!?]$/.test(w.name) ? 1.5 : 1,
      }));
      modify();
    } else {
      let pack = await r.blob(),
        z = unzipSync(new Uint8Array(await pack.arrayBuffer()));
      let audio = (k) =>
        new Blob([z[k + ".wav"] as any], { type: "audio/wav" });
      melodyPreview = {
        project: j,
        score: JSON.stringify(m),
        pack,
        mix: audio("mix"),
        vocal: audio("vocal"),
        report: JSON.parse(strFromU8(z["notes.json"])),
      };
      await remix(melodyPreview, m);
      await play(melodyPreview.mix);
    }
  }
  function adjust(n) {
    if (m.rows.some((w) => w.note + n < 40 || w.note + n > 84))
      return alert("Nốt nằm ngoài quãng hỗ trợ.");
    m.rows.forEach((w) => (w.note += n));
    modify();
  }
  function importFromSongPanel() {
    const so = stateSong();
    if (!so.lyric?.length)
      return alert("Chưa có lời tách từ Phòng hát. Hãy đo nốt/lời ở Phòng hát trước.");
    m.lyrics = so.lyric.map((w) => w.name).join(" ");
    mapWords();
    const beatSec = 60 / (m.bpm || 100);
    m.rows = m.rows.map((w, i) => {
      const lw = so.lyric[i];
      if (!lw) return w;
      const voiced = (so.curve || [])
        .slice(Math.round(lw.start * 100), Math.round(lw.end * 100))
        .filter((x) => x > 0)
        .sort((x, y) => x - y);
      const hz = voiced[Math.floor(voiced.length / 2)];
      const n = hz ? Math.max(40, Math.min(84, Math.round(69 + 12 * Math.log2(hz / 440)))) : w.note;
      const beats = Math.max(0.5, Math.min(4, Math.round(((lw.end - lw.start) / beatSec) * 2) / 2));
      return { ...w, note: n, beats };
    });
    m.guideLabel = "Phòng hát (" + so.start.toFixed(1) + "s–" + so.end.toFixed(1) + "s)";
    modify();
  }
  return (
    <section className="readpanel">
      <small>PHÒNG HÁT · 1.9</small>
      <h2>Đọc lời thành bài hát</h2>
      <div className="grid">
        <button aria-pressed={!bankMode} onClick={() => { stop(); j.readSongMode = "take"; modify(); }}>
          Thu cả câu
        </button>
        <button aria-pressed={bankMode} onClick={() => { stop(); j.readSongMode = "samples"; modify(); }}>
          Ghép chữ đã thu
        </button>
      </div>
      {bankMode ? <>
        <p>Nhập lời theo thứ tự muốn hát. Mẫu trùng đúng tên và dấu sẽ tự ghép. Nếu có nhiều mẫu trùng tên, chọn bản Phương muốn dùng. Các bản thu gốc giữ nguyên.</p>
        <textarea aria-label="Lời bài hát từ mẫu thu" defaultValue={m.lyrics}
          onChange={e => { m.lyrics = e.target.value; m.rows = []; delete m.guideLabel; melodyPreview = null; draw(); }} />
        <button onClick={() => job(async () => mapWords())}>Ghép theo lời</button>
        <button
          onClick={() =>
            job(async () => {
              let q = prompt(
                "Nhập chủ đề bài hát để Trợ lý AI viết lời & gợi ý nhịp:",
                aiPrompt || "Bài hát vui tươi về gia đình",
              );
              if (!q) return;
              let res = await askAiAssistant("song", q);
              if (res.lyrics) {
                m.lyrics = res.lyrics;
                mapWords();
              }
              if (typeof res.bpm === "number")
                m.bpm = Math.max(65, Math.min(170, res.bpm));
              if (typeof res.style === "number" && res.style >= 0 && res.style < styles.length)
                m.style = res.style;
              modify();
            })
          }
        >
          ✨ AI viết lời & chọn nhạc
        </button>
        {stateSong().lyric?.length > 0 && (
          <button className="primary" onClick={() => job(async () => importFromSongPanel())}>
            Lấy lời & nốt từ Phòng hát
          </button>
        )}
        {!!m.rows.length && <>
          <label>Giai điệu mẫu (tùy chọn)
            <input type="file" accept="audio/*,.wav,.mp3,.m4a" aria-label="Tải giai điệu mẫu"
              onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) job(() => applyGuide(f)); }} />
          </label>
          <p>Mỗi tiếng dùng một nốt. Nên dùng đoạn ngân nga hoặc nhạc cụ có nốt tách rõ. Không lấy nhạc nền hay giọng hát từ tệp mẫu.</p>
          {m.guideLabel && <p>Đã lấy nốt từ: {m.guideLabel}. Nghe và chỉnh lại nếu cần.</p>}
        </>}

        {missing && <p role="status">Còn tiếng chưa chọn mẫu thu. Kiểm tra danh sách trước khi tạo bài.</p>}
      </> : <>
      <p>
        Thu một câu rõ tiếng, không nhạc nền. Mỗi tiếng được gợi ý một nốt. Kiểm
        tra điểm cắt rồi đổi nốt theo giai điệu bạn muốn.
      </p>
      {!musicReady && (
        <p>
          <b>
            Ngoại tuyến · Đọc cách nhau nửa giây và ghi đúng từng tiếng vào tên
            mẫu. Máy ước lượng nốt và chỉnh giọng cơ bản. Kết nối máy tính để xử
            lý lời liền mạch.
          </b>
        </p>
      )}
      <button onClick={() => go(2)}>Thu lời mới</button>
      <select
        aria-label="Lời đọc đã lưu"
        value={m.id}
        onChange={(e) => {
          m.id = e.target.value;
          m.rows = [];
          modify();
        }}
      >
        <option value="">Chọn lời đọc đã lưu</option>
        {p.samples
          .filter((s) => !s.source.startsWith("Nhạc") && s.end - s.start <= 30)
          .map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {s.source} · {(s.end - s.start).toFixed(1)}s
            </option>
          ))}
      </select>
      {take && (
        <>
          <button
            onClick={() => job(async () => play(wav(await region(take, take))))}
          >
            Nghe lời đọc
          </button>
          <button
            onClick={() => {
              if (
                !m.rows.length ||
                confirm("Phân tích lại sẽ thay các nốt đã chỉnh. Tiếp tục?")
              )
                job(() => run(true));
            }}
          >
            Gợi ý nốt
          </button>
        </>
      )}
      </>}
      {(bankMode || !!take) && !!m.rows.length && (
        <>
          <div className="grid">
            <label>
              Phong cách đệm
              <select
                aria-label="Phong cách đệm"
                value={m.style}
                onChange={(e) => {
                  m.style = +e.target.value;
                  stop();
                  update();
                }}
              >
                {styles.map(([name], i) => (
                  <option key={i} value={i}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            {slider(m, "level", "Âm lượng đệm", 0, 150, 5, "%")}
            {slider(m, "bpm", "Nhịp độ", 65, 170, 1, " BPM")}
            {slider(m, "depth", "Rung", 0, 40, 1, " cent")}
          </div>
          <button onClick={() => adjust(-1)}>Hạ ½ cung</button>
          <button onClick={() => adjust(1)}>Nâng ½ cung</button>
          <p>
            {bankMode
              ? "Chọn mẫu thu, nốt và độ dài cho từng tiếng. Chạm vào chữ để nghe mẫu gốc."
              : "Chạm chữ để nghe đoạn gốc. Mở “Mốc cắt” nếu hụt chữ. Sửa nhãn không đổi âm thanh."}
          </p>
          {m.rows.map((w, i) => (
            <div className="syllable" key={i}>
              <button
                disabled={bankMode && !sampleFor(w.sampleId)}
                onClick={() =>
                  job(async () => {
                    if (bankMode) {
                      const sample = sampleFor(w.sampleId);
                      if (sample) await play(wav(await region(sample, sample)));
                      return;
                    }
                    await play(
                      wav(
                        (await region(take, take)).slice(
                          Math.round(w.start * rate),
                          Math.round(w.end * rate),
                        ),
                      ),
                    );
                  })
                }
              >
                <Play />
                {w.name}
              </button>
              {bankMode && <label>Mẫu thu cho {w.name}
                <select aria-label={`Mẫu thu ${i + 1}: ${w.name}`} value={w.sampleId}
                  onChange={e => { w.sampleId = e.target.value; modify(); }}>
                  <option value="">Chọn mẫu thu</option>
                  {samples.map(s => <option key={s.id} value={s.id}>{s.name} · {(s.end - s.start).toFixed(1)} giây</option>)}
                </select>
              </label>}
              <select
                aria-label={"Nốt " + w.name}
                value={w.note}
                onChange={(e) => {
                  w.note = +e.target.value;
                  modify();
                }}
              >
                {Array.from({ length: 45 }, (_, k) => (
                  <option key={k} value={k + 40}>
                    {note(k + 40)}
                  </option>
                ))}
              </select>
              <select
                aria-label={"Phách " + w.name}
                value={w.beats}
                onChange={(e) => {
                  w.beats = +e.target.value;
                  modify();
                }}
              >
                {[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4].map((b) => (
                  <option value={b} key={b}>
                    {b} phách
                  </option>
                ))}
              </select>
              {!bankMode && <details>
                <summary>Mốc cắt</summary>
                <input
                  value={w.name}
                  onChange={(e) => {
                    w.name = e.target.value;
                    modify();
                  }}
                />
                {["start", "end"].map((k) => (
                  <label key={k}>
                    {k === "start" ? "Từ" : "Đến"} (s)
                    <input
                      type="number"
                      step=".01"
                      min="0"
                      max={take.end - take.start}
                      value={w[k]}
                      onChange={(e) => {
                        w[k] = +e.target.value;
                        modify();
                      }}
                    />
                  </label>
                ))}
              </details>}
              {preview && (
                <small>
                  {preview.report[i].error == null
                    ? "Giữ tiếng gốc hoặc chưa đo được"
                    : preview.report[i].error + " cent"}
                </small>
              )}
            </div>
          ))}
          <button className="primary" disabled={!!missing} onClick={() => job(() => run(false))}>
            Tạo bài hát
          </button>
          {preview && (
            <>
              <button
                onClick={() =>
                  job(async () => {
                    const a = songAsset(
                      preview.mix,
                      "Bản phối · " +
                        styles[m.style][0] +
                        " · " +
                        m.bpm +
                        " BPM",
                      (preview.mix.size - 44) / 96000,
                    );
                    p.samples.unshift(a);
                    (m.saved ??= []).unshift(a.id);
                    preview.score = JSON.stringify(m);
                    update();
                  })
                }
              >
                Lưu bản phối
              </button>
              <button onClick={() => play(preview.vocal)}>
                Nghe giọng riêng
              </button>
              <button onClick={() => play(preview.bed)}>Nghe nền riêng</button>
              <button onClick={() => download(preview.bed, "Nen.wav")}>
                Tải nền WAV
              </button>
              <button onClick={() => play(preview.mix)}>Nghe cả bài</button>
              <button onClick={() => download(preview.mix, "Bai_hat.wav")}>
                Tải bài hát
              </button>
              <button onClick={() => download(preview.pack, "Bai_hat.zip")}>
                Tải ZIP và bảng nốt
              </button>
              <p>
                Số cent là sai lệch ước lượng ở phần giữa nốt, 100 cent bằng một
                bán âm. Chọn Lưu bản phối trước khi đổi phong cách để so sánh.
              </p>
            </>
          )}
        </>
      )}
      {!!m.saved?.length && (
        <div>
          <h3>So sánh các bản phối</h3>
          {m.saved.map((id) => {
            const a = getSample(id);
            return (
              a && (
                <div key={id}>
                  <button onClick={() => play(a.blob)}>▶ {a.name}</button>
                  <button
                    onClick={() => download(a.blob, "Phoi-" + id + ".wav")}
                  >
                    WAV
                  </button>
                </div>
              )
            );
          })}
        </div>
      )}
    </section>
  );
}
function Phone() {
  const [scanning, setScan] = React.useState(false);
  const [scanned, setScanned] = React.useState(false);
  function clearCode() {
    setScan(false);
    setScanned(false);
    setIP("");
    setPin("");
  }
  React.useEffect(() => {
    if (mode || busy) setScan(false);
  }, [mode, busy]);
  const [open, toggle] = React.useState(false);
  const [ip, setIP] = React.useState("");
  const [pin, setPin] = React.useState("");
  async function connect() {
    busy = "Đang ghép máy tính…";
    draw();
    try {
      let info = await pair(ip, pin);
      ai = !!info.ready;
      musicReady = !!info.music;
      applyRemoteVersion(info.version, " (khớp PC)");
      setPin("");
      toggle(false);
      melodyPreview = null;
      try {
        await syncFromPC(true);
      } catch (se: any) {
        alert("Đã kết nối PC, nhưng chưa đồng bộ được kho: " + (se?.message || ""));
      }
      if (info.version && cmpVer(info.version, APP_VERSION) > 0) {
        try {
          await syncUI(true);
        } catch {}
      }
    } catch (e) {
      alert(e.message);
    } finally {
      busy = "";
      draw();
    }
  }
  return (
    <div className="phone">
      <div className="row between">
        <b>
          {host ? "PC · " + host : "Ngoại tuyến"} · v{APP_VERSION} ({versionNote})
        </b>
        <button
          disabled={!!mode || !!busy}
          onClick={() => {
            if (host) {
              disconnect();
              ai = musicReady = false;
              melodyPreview = null;
              draw();
            } else {
              clearCode();
              toggle(!open);
            }
          }}
        >
          {host ? "Ngắt kết nối" : open ? "Đóng" : "Kết nối PC"}
        </button>
      </div>
      {host && (
        <div className="row between">
          <small>
            Chỉ tác vụ AI gửi dữ liệu đã chọn đến máy tính.
          </small>
          <button
            disabled={!!mode || !!busy}
            onClick={() => job(() => syncFromPC(false))}
          >
            Đồng bộ từ PC
          </button>
          <button
            disabled={!!mode || !!busy}
            onClick={() => job(() => syncToPC(false))}
          >
            Gửi lên PC
          </button>
          {(window as any).StudioExport?.saveUI && (
            <button
              disabled={!!mode || !!busy}
              onClick={() => job(() => syncUI(false))}
            >
              Cập nhật giao diện
            </button>
          )}
        </div>
      )}
      {open && (
        <div>
          <p>
            Dùng chung Wi-Fi riêng. Mở WiFi.bat trên máy tính, chọn Hiện mã QR
            hoặc nhập thông tin bằng tay.
          </p>
          {scanning ? (
            <Scan
              cancel={() => setScan(false)}
              done={(address, code) => {
                setScan(false);
                setIP(address);
                setPin(code);
                setScanned(true);
              }}
            />
          ) : (
            <button
              disabled={!!mode || !!busy}
              onClick={() => {
                clearCode();
                setScan(true);
              }}
            >
              {scanned ? "Quét lại" : "Quét mã QR"}
            </button>
          )}
          {scanned && (
            <p>
              Đã đọc mã. Kiểm tra IP <b>{ip}</b> khớp cửa sổ WiFi.bat trước khi
              ghép.
            </p>
          )}
          <input
            className="wide"
            readOnly={scanned}
            aria-label="IP máy tính"
            placeholder="Ví dụ 192.168.1.12"
            value={ip}
            onChange={(e) => setIP(e.target.value)}
          />
          <input
            className="wide"
            aria-label="Mã ghép nối"
            type={scanned ? "password" : "text"}
            readOnly={scanned}
            placeholder="Mã ghép nối"
            autoComplete="off"
            spellCheck={false}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
          <p>
            Chỉ ghép với máy bạn tin cậy. Khi chạy AI, bản thu và nội dung cần
            xử lý sẽ chuyển tới máy đó. Mã chỉ dùng trong phiên này.
          </p>
          <button
            className="primary"
            disabled={scanning || !!busy || !!mode || !ip || !pin}
            onClick={connect}
          >
            Ghép ngay
          </button>
        </div>
      )}
    </div>
  );
}

import { arrange, styles } from "./arrange";
let sunoLyrics = "Mẹ yêu các con rất nhiều",
  sunoStyle = "Ballad dịu dàng, piano và guitar mộc",
  sunoVoice = "Ngọc Huyền",
  sunoResult: { title: string; blob: Blob; url: string; info: string } | null = null;
function setSunoResult(title: string, blob: Blob, info: string) {
  if (sunoResult?.url) URL.revokeObjectURL(sunoResult.url);
  sunoResult = { title, blob, url: URL.createObjectURL(blob), info };
}
function composerPanel() {
  const c = (j.composer ??= {
    lyrics: "",
    style: 1,
    bpm: 94,
    duration: 32,
    seed: 372,
    extra: "",
    voice: "female",
    history: [],
  });
  const rows = [
    60, 64, 67, 69, 67, 64, 62, 60, 65, 69, 72, 69, 67, 65, 64, 60,
  ].map((note) => ({ note, beats: 1 }));
  const online = mobile ? !!host : location.origin === "http://127.0.0.1:8765";
  async function create() {
    if (c.voice !== "none" && !c.lyrics.trim())
      throw Error("Hãy nhập lời hoặc chọn nhạc không lời.");
    const caption =
      (c.voice === "none"
        ? "Instrumental only, no vocals"
        : "Vietnamese song, clear expressive " +
          c.voice +
          " lead singing in Vietnamese") +
      ", " +
      styles[c.style][1] +
      ", polished studio mix, " +
      c.extra;
    const form = new FormData();
    const inputs = {
      caption,
      lyrics: c.voice === "none" ? "" : c.lyrics.trim(),
      bpm: c.bpm,
      duration: c.duration,
      seed: c.seed,
    };
    Object.entries(inputs).forEach(([k, v]) => form.append(k, String(v)));
    stop();
    busy = "Đang sáng tác trên PC · có thể mất vài phút…";
    draw();
    const r = await studioFetch("/song/create", {
      method: "POST",
      headers: { "X-Studio": "local" },
      body: form,
    });
    if (!r.ok)
      throw Error(
        (await r.json().catch(() => ({}))).detail ||
          "Hãy cập nhật máy chủ lên 1.9.",
      );
    const blob = await r.blob();
    const duration = (
      await new OfflineAudioContext(1, 1, 48000).decodeAudioData(
        await blob.arrayBuffer(),
      )
    ).duration;
    const a = songAsset(
      blob,
      "AI · " + styles[c.style][0] + " · " + inputs.seed,
      duration,
    );
    p.samples.unshift(a);
    c.history.unshift({ id: a.id, inputs });
    update();
    await play(blob);
  }
  async function sunoCompose() {
    if (!sunoLyrics.trim()) throw Error("Hãy nhập lời bài hát bất kỳ.");
    if (!sunoStyle.trim()) throw Error("Hãy nhập phong cách nhạc bạn thích.");
    let res = await askAiAssistant(
      "suno",
      `Sáng tác giai điệu và phối khí theo phong cách: ${sunoStyle}`,
      sunoLyrics.trim(),
    );
    let st =
      typeof res.style === "number" && res.style >= 0 && res.style < styles.length
        ? res.style
        : c.style;
    let bpm =
      typeof res.bpm === "number"
        ? Math.max(65, Math.min(170, Math.round(res.bpm)))
        : styles[st][2];
    c.style = st;
    c.bpm = bpm;
    if (res.caption) c.extra = String(res.caption).slice(0, 350);
    c.lyrics = sunoLyrics.trim();
    if (online) {
      try {
        await create();
        return;
      } catch (e: any) {
        if (!String(e?.message || "").includes("ACE-Step")) throw e;
      }
    }
    let m = (j.melody ??= {
      id: "",
      style: st,
      bpm,
      level: 85,
      depth: 12,
      rows: [],
      lyrics: "",
      saved: [],
    });
    m.style = st;
    m.bpm = bpm;
    m.lyrics = sunoLyrics.trim();
    let words = sunoLyrics
      .trim()
      .split(/\s+/)
      .map((w) => w.replace(/^[.,!?;:"'()]+|[.,!?;:"'()]+$/g, ""))
      .filter(Boolean);
    let notesArr = Array.isArray(res.notes) && res.notes.length ? res.notes : [60, 62, 64, 67];
    let dursArr = Array.isArray(res.durations) && res.durations.length ? res.durations : [1];
    if (sunoVoice !== "none" && ai) {
      busy = "Đang tạo giọng ca sĩ AI (" + sunoVoice + ")…";
      draw();
      let spkForm = new FormData();
      spkForm.append("voice", sunoVoice);
      spkForm.append("text", sunoLyrics.trim());
      let spkRes = await studioFetch("/speak", {
        method: "POST",
        headers: { "X-Studio": "local" },
        body: spkForm,
      });
      if (spkRes.ok) {
        let spkBlob = await spkRes.blob();
        let spkPcm = await decode(spkBlob);
        let wForm = new FormData();
        wForm.append("audio", wav(spkPcm), "speech.wav");
        let wRes = await studioFetch("/words", {
          method: "POST",
          headers: { "X-Studio": "local" },
          body: wForm,
        });
        if (wRes.ok) {
          let wRows = (await wRes.json()).map((w, i) => ({
            ...w,
            note: Math.max(48, Math.min(76, Number(notesArr[i % notesArr.length]) || 60)),
            beats: Math.max(0.5, Math.min(2, Number(dursArr[i % dursArr.length]) || 1)),
          }));
          if (wRows.length) {
            m.rows = wRows;
            let outSong: any;
            if (musicReady) {
              let mf = new FormData();
              mf.append("audio", wav(spkPcm), "speech.wav");
              mf.append("score", JSON.stringify({ ...m, rows: wRows }));
              let mr = await studioFetch("/melody/render", {
                method: "POST",
                headers: { "X-Studio": "local" },
                body: mf,
              });
              if (mr.ok) {
                let z = unzipSync(new Uint8Array(await mr.arrayBuffer()));
                outSong = {
                  vocal: new Blob([z["vocal.wav"] as any], { type: "audio/wav" }),
                  backing: new Blob([z["backing.wav"] as any], { type: "audio/wav" }),
                  mix: new Blob([z["mix.wav"] as any], { type: "audio/wav" }),
                  report: JSON.parse(strFromU8(z["notes.json"])),
                };
              }
            }
            if (!outSong) outSong = await offlineSong(spkPcm, { ...m, rows: wRows });
            melodyPreview = { project: j, score: JSON.stringify(m), ...outSong };
            await remix(melodyPreview, m);
            let mixDur =
              wRows.reduce((acc, r) => acc + (r.beats * 60) / bpm, 0) || 8;
            let mixA = songAsset(
              melodyPreview.mix,
              "Suno · " + sunoStyle.slice(0, 28),
              mixDur,
            );
            mixA.source = "Nhạc · Suno AI";
            p.samples.unshift(mixA);
            setSunoResult(
              mixA.name,
              melodyPreview.mix,
              `${styles[st][0]} · ${bpm} BPM · Ca sĩ AI ${sunoVoice} (${wRows.length} chữ)`,
            );
            update();
            await play(melodyPreview.mix).catch(() => {});
            return;
          }
        }
      }
    }

    let beatPcm = arrange(
      words.map((_, i) => ({
        note: Math.max(48, Math.min(76, Number(notesArr[i % notesArr.length]) || 60)),
        beats: Math.max(0.5, Math.min(2, Number(dursArr[i % dursArr.length]) || 1)),
      })),
      bpm,
      st,
    );
    let beatOnly = wav(beatPcm);
    let a = songAsset(
      beatOnly,
      "Nhạc kiểu Suno · " + sunoStyle.slice(0, 28),
      beatPcm.length / rate,
    );
    p.samples.unshift(a);
    setSunoResult(a.name, beatOnly, `${styles[st][0]} · ${bpm} BPM (Nhạc không lời)`);
    update();
    await play(beatOnly).catch(() => {});
  }
  return (
    <section className="readpanel">
      <small>SÁNG TÁC NHẠC THEO PHONG CÁCH · KIỂU SUNO</small>
      <h2>Tạo nhạc từ lời & phong cách bất kỳ</h2>
      <p>
        Nhập lời bất kỳ và mô tả phong cách bạn thích (vd: Bolero trữ tình, Rap
        sôi động, Rock mạnh mẽ, Lofi buồn, EDM Remix…).
      </p>
      <textarea
        aria-label="Lời bài hát Suno"
        rows={3}
        placeholder="Nhập lời bài hát bất kỳ…"
        value={sunoLyrics}
        onChange={(e) => {
          sunoLyrics = e.target.value;
          draw();
        }}
      />
      <input
        className="wide"
        aria-label="Phong cách nhạc muốn tạo"
        placeholder="Nhập phong cách nhạc (vd: Bolero, Rap, Rock, EDM, Lofi, Acoustic…)"
        value={sunoStyle}
        onChange={(e) => {
          sunoStyle = e.target.value;
          draw();
        }}
      />
      <div>
        {[
          "Bolero trữ tình",
          "Vpop trẻ trung",
          "Rap / Hip-hop sôi động",
          "Lofi chill buồn",
          "EDM Dance bùng nổ",
          "Acoustic guitar mộc",
        ].map((preset) => (
          <button
            key={preset}
            onClick={() => {
              sunoStyle = preset;
              draw();
            }}
          >
            {preset}
          </button>
        ))}
      </div>
      <select
        aria-label="Giọng ca sĩ AI"
        value={sunoVoice}
        onChange={(e) => {
          sunoVoice = e.target.value;
          draw();
        }}
      >
        <option value="Ngọc Huyền">Ca sĩ nữ AI · Ngọc Huyền (Bắc)</option>
        <option value="Thùy Dung">Ca sĩ nữ AI · Thùy Dung (Nam)</option>
        <option value="Ngọc Trân">Ca sĩ nữ AI · Ngọc Trân (Trung)</option>
        <option value="Hải Đăng">Ca sĩ nam AI · Hải Đăng (Bắc)</option>
        <option value="Thái Sơn">Ca sĩ nam AI · Thái Sơn (Nam)</option>
        <option value="Quang Sơn">Ca sĩ nam AI · Quang Sơn (Trung)</option>
        <option value="none">Chỉ tạo nhạc nền (không lời)</option>
      </select>
      <button className="primary" onClick={() => job(sunoCompose)}>
        ✨ Tạo nhạc kiểu Suno ngay
      </button>
      {sunoResult && (
        <div>
          <p>
            <b>Đã tạo xong: {sunoResult.title}</b> ({sunoResult.info})
          </p>
          <audio controls src={sunoResult.url} style={{ width: "100%" }} />
          <div>
            <button
              onClick={() =>
                download(sunoResult!.blob, sunoResult!.title + ".wav")
              }
            >
              Tải bài hát WAV
            </button>
            <button onClick={() => go(3)}>Xem trong Kho âm thanh</button>
          </div>
        </div>
      )}
      <hr />
      <small>PHỐI KHÍ · 8 PHONG CÁCH</small>
      <h2>Chọn màu nhạc</h2>
      <div className="genres">
        {styles.map(([title, , tempo], i) => (
          <button
            key={i}
            className={i === c.style ? "primary" : ""}
            aria-pressed={i === c.style}
            onClick={() => {
              c.style = i;
              c.bpm = tempo;
              stop();
              update();
            }}
          >
            {title}
          </button>
        ))}
      </div>
      {slider(c, "bpm", "Nhịp phối", 60, 180, 1, " BPM")}
      <button
        onClick={() => job(() => play(wav(arrange(rows, c.bpm, c.style))))}
      >
        Nghe đệm 4 ô nhịp
      </button>
      <button
        onClick={() => {
          stop();
          draw();
        }}
      >
        Dừng nghe
      </button>
      <button
        onClick={() =>
          download(
            wav(arrange(rows, c.bpm, c.style)),
            styles[c.style][0] + "-" + c.bpm + ".wav",
          )
        }
      >
        Tải đệm mẫu
      </button>
      <p>
        Đệm mẫu chạy ngay trên máy. Để phối giọng thật, chọn phong cách trong
        phần Đọc lời thành bài hát bên dưới.
      </p>
      <details>
        <summary>Sáng tác bằng AI · cần máy tính</summary>
        <p>
          ACE-Step tạo bản mới với ca sĩ tổng hợp. Có thể hát sai lời, dấu hoặc
          khác nhịp yêu cầu. Đổi phong cách có thể đổi cả giai điệu.
        </p>
        <select
          aria-label="Ca sĩ"
          value={c.voice}
          onChange={(e) => {
            c.voice = e.target.value;
            update();
          }}
        >
          <option value="female">Giọng nữ</option>
          <option value="male">Giọng nam</option>
          <option value="none">Nhạc không lời</option>
        </select>
        {c.voice !== "none" && (
          <textarea
            aria-label="Lời ca"
            rows={7}
            maxLength={3000}
            placeholder="Nhập lời tiếng Việt, có thể chia [Verse] và [Chorus]"
            value={c.lyrics}
            onChange={(e) => {
              c.lyrics = e.target.value;
              update();
            }}
          />
        )}
        <input
          aria-label="Mô tả bản phối"
          maxLength={360}
          placeholder="Nhạc cụ, cảm xúc, cách hát (ưu tiên tiếng Anh)"
          value={c.extra}
          onChange={(e) => {
            c.extra = e.target.value;
            update();
          }}
        />
        {slider(c, "duration", "Thời lượng", 15, 120, 1, " giây")}
        <button
          onClick={() => {
            c.seed = 1 + Math.floor(Math.random() * 2000000000);
            update();
          }}
        >
          Đổi biến thể · {c.seed}
        </button>
        {online ? (
          <button className="primary" onClick={() => job(create)}>
            Tạo nhạc AI
          </button>
        ) : (
          <p>
            Chạy CaiNhacAI.bat rồi mở WiFi.bat trên PC. Trên Android hãy ghép
            QR.
          </p>
        )}
        {c.history.map((h) => {
          const a = getSample(h.id);
          return (
            a && (
              <div key={a.id}>
                <b>
                  {a.name} · {a.dur.toFixed(1)}s
                </b>
                <button onClick={() => play(a.blob)}>Nghe lại</button>
                <button
                  onClick={() =>
                    download(a.blob, "AI-" + h.inputs.seed + ".wav")
                  }
                >
                  Tải WAV
                </button>
                {musicReady && (
                  <button
                    onClick={() =>
                      job(() =>
                        loadSong(
                          new File([a.blob], "AI.wav", { type: "audio/wav" }),
                          true,
                        ),
                      )
                    }
                  >
                    Tách giọng và nền
                  </button>
                )}
              </div>
            )
          );
        })}
      </details>
    </section>
  );
}
async function remix(preview, m) {
  const v = await decode(preview.vocal),
    bed = arrange(m.rows, m.bpm, m.style, v.length / rate);
  const mix = v.map((x, i) => Math.tanh(0.88 * x + (bed[i] * m.level) / 100));
  const z = unzipSync(new Uint8Array(await preview.pack.arrayBuffer()));
  preview.mix = wav(mix);
  preview.bed = wav(bed);
  for (const [key, b] of [
    ["mix.wav", preview.mix],
    ["backing.wav", preview.bed],
  ])
    z[key] = new Uint8Array(await b.arrayBuffer());
  z["score.json"] = strToU8(JSON.stringify(m));
  preview.pack = new Blob([zipSync(z, { level: 0 }) as any], {
    type: "application/zip",
  });
}
