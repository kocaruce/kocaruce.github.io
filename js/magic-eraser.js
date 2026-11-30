// AI 지우개 — 칠한 곳을 AI로 지우거나(브라우저 안 LaMa) 새로 그린다(Gemini, 선택).
//
// 흐름: 칠한 영역의 경계 상자를 구해 주변 맥락과 함께 잘라내고(crop) → AI 로 채운 뒤 →
//       칠한 곳만 가장자리를 부드럽게 해서 원본 해상도 위에 되붙인다.
//       그래서 칠하지 않은 곳은 한 픽셀도 바뀌지 않는다.

const MAX_SIDE = 3072;      // 이보다 큰 사진은 줄여서 연다 (태블릿 메모리 보호)
const S = 512;              // LaMa 입력 크기
const GEN_SIDE = 1024;      // Gemini 로 보내는 조각의 긴 변
const HISTORY_MAX = 8;
const MASK_COLOR = "#E4638C";
const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-image";
const LS_KEY = "me.geminiKey";
const LS_MODEL = "me.geminiModel";

const $ = (id) => document.getElementById(id);
const base = $("base"), mask = $("mask"), orig = $("orig");
const bctx = base.getContext("2d", { willReadFrequently: true });
const mctx = mask.getContext("2d", { willReadFrequently: true });
const wrap = $("wrap"), cursor = $("cursor");

let W = 0, H = 0;
let tool = "brush";         // brush | unpaint
let mode = "erase";         // erase | gen
let busy = false;
let hasMask = false;
let fileName = "photo";
let signedIn = false;       // 로그인한 선생님만 쓸 수 있다
const history = [], redo = [];

// ───────── 작은 도구들 ─────────
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}
function ls(key, val) {
  try {
    if (val === undefined) return localStorage.getItem(key) || "";
    if (val === null || val === "") localStorage.removeItem(key);
    else localStorage.setItem(key, val);
  } catch (e) { /* 저장소를 못 쓰는 환경 */ }
  return "";
}
let toastTimer = null;
function toast(msg, ms = 3200) {
  const t = $("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}
function setBusy(on, text) {
  busy = on;
  $("busy").hidden = !on;
  if (text) $("busy-text").textContent = text;
  if (!on) $("busy-bar").hidden = true;
  refresh();
}
function refresh() {
  $("go-btn").disabled = busy || !hasMask;
  $("go-btn").textContent = mode === "erase" ? "지우기" : "그리기";
  $("undo-btn").disabled = busy || !history.length;
  $("redo-btn").disabled = busy || !redo.length;
  $("compare-btn").disabled = !history.length;
  $("prompt").hidden = mode !== "gen";
  $("mode-note").textContent = mode === "erase"
    ? "내 기기 안에서만 처리돼요. 처음 한 번은 AI 모델(약 200MB)을 내려받고, 기기에 따라 10~30초쯤 걸려요."
    : "칠한 곳 주변의 사진 일부가 Google Gemini로 전송돼요. 내용을 비워 두면 그 자리를 배경으로 채워요.";
}

// ───────── 사진 열기 ─────────
async function decode(file) {
  try { return await createImageBitmap(file); }
  catch (e) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally { URL.revokeObjectURL(url); }
  }
}
async function openFile(file) {
  if (!file || busy || !signedIn) return;
  if (!/^image\//.test(file.type)) { toast("사진 파일만 열 수 있어요"); return; }
  let img;
  try { img = await decode(file); }
  catch (e) { toast("이 사진은 열 수 없어요. 다른 사진으로 해 보세요"); return; }
  const iw = img.width, ih = img.height;
  const k = Math.min(1, MAX_SIDE / Math.max(iw, ih));
  W = Math.max(1, Math.round(iw * k)); H = Math.max(1, Math.round(ih * k));
  for (const c of [base, mask, orig]) { c.width = W; c.height = H; }
  bctx.imageSmoothingQuality = "high";
  bctx.drawImage(img, 0, 0, W, H);
  orig.getContext("2d").drawImage(base, 0, 0);
  if (img.close) img.close();
  fileName = (file.name || "photo").replace(/\.[^.]+$/, "") || "photo";
  history.length = 0; redo.length = 0; hasMask = false;
  $("empty").hidden = true; $("editor").hidden = false;
  refresh();
  if (k < 1) toast("사진이 커서 조금 줄여서 열었어요");
}

$("pick-btn").onclick = () => $("file").click();
$("new-btn").onclick = () => $("file").click();
$("file").onchange = (e) => { openFile(e.target.files[0]); e.target.value = ""; };
addEventListener("paste", (e) => {
  const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith("image/"));
  if (f) { e.preventDefault(); openFile(f); }
});
let dragDepth = 0;
addEventListener("dragenter", (e) => { e.preventDefault(); dragDepth++; document.body.classList.add("is-dragging"); });
addEventListener("dragleave", () => { if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove("is-dragging"); } });
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => {
  e.preventDefault(); dragDepth = 0; document.body.classList.remove("is-dragging");
  openFile(e.dataTransfer?.files?.[0]);
});

// ───────── 칠하기 ─────────
const sizeInput = $("brush-size");
let drawing = false, last = null;

function toImage(e) {
  const r = wrap.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height, cx: e.clientX - r.left, cy: e.clientY - r.top, k: W / r.width };
}
function moveCursor(p) {
  const d = Number(sizeInput.value);
  cursor.style.width = cursor.style.height = d + "px";
  cursor.style.left = p.cx + "px"; cursor.style.top = p.cy + "px";
  cursor.hidden = false;
}
function stroke(a, b, k) {
  mctx.globalCompositeOperation = tool === "brush" ? "source-over" : "destination-out";
  mctx.strokeStyle = MASK_COLOR;
  mctx.lineCap = "round"; mctx.lineJoin = "round";
  mctx.lineWidth = Number(sizeInput.value) * k;
  mctx.beginPath(); mctx.moveTo(a.x, a.y); mctx.lineTo(b.x + 0.01, b.y + 0.01); mctx.stroke();
}
wrap.addEventListener("pointerdown", (e) => {
  if (busy || e.button > 0) return;
  e.preventDefault();
  wrap.setPointerCapture(e.pointerId);
  const p = toImage(e);
  drawing = true; last = p;
  moveCursor(p); stroke(p, p, p.k);
});
wrap.addEventListener("pointermove", (e) => {
  const p = toImage(e);
  if (!busy) moveCursor(p);
  if (!drawing) return;
  // 빠르게 그어도 선이 끊기지 않게 중간 점들을 모두 잇는다.
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const ce of (evs.length ? evs : [e])) {
    const q = toImage(ce);
    stroke(last, q, q.k); last = q;
  }
});
function endStroke(e) {
  if (!drawing) return;
  drawing = false;
  hasMask = tool === "brush" ? true : !!maskBBox();
  if (e.pointerType !== "mouse") cursor.hidden = true;
  refresh();
}
wrap.addEventListener("pointerup", endStroke);
wrap.addEventListener("pointercancel", endStroke);
wrap.addEventListener("pointerleave", () => { if (!drawing) cursor.hidden = true; });
sizeInput.addEventListener("input", () => {
  // 붓 크기를 바꿀 때 사진 가운데에 미리보기 원을 잠깐 보여 준다.
  const r = wrap.getBoundingClientRect();
  moveCursor({ cx: r.width / 2, cy: r.height / 2 });
});

function setTool(t) {
  tool = t;
  $("tool-brush").classList.toggle("is-on", t === "brush");
  $("tool-unpaint").classList.toggle("is-on", t === "unpaint");
  $("tool-brush").setAttribute("aria-pressed", t === "brush");
  $("tool-unpaint").setAttribute("aria-pressed", t === "unpaint");
}
$("tool-brush").onclick = () => setTool("brush");
$("tool-unpaint").onclick = () => setTool("unpaint");
function clearMask() { mctx.clearRect(0, 0, W, H); hasMask = false; refresh(); }
$("clear-mask").onclick = clearMask;

// ───────── 되돌리기 ─────────
function snapshot() { const c = makeCanvas(W, H); c.getContext("2d").drawImage(base, 0, 0); return c; }
function restore(c) { bctx.clearRect(0, 0, W, H); bctx.drawImage(c, 0, 0); }
function pushHistory() {
  history.push(snapshot());
  if (history.length > HISTORY_MAX) history.shift();
  redo.length = 0;
}
function undo() { if (busy || !history.length) return; redo.push(snapshot()); restore(history.pop()); refresh(); }
function doRedo() { if (busy || !redo.length) return; history.push(snapshot()); restore(redo.pop()); refresh(); }
$("undo-btn").onclick = undo;
$("redo-btn").onclick = doRedo;

addEventListener("keydown", (e) => {
  if (e.target.matches("input[type=text], input[type=password]") || $("editor").hidden) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? doRedo() : undo(); }
  else if (e.key === "[" || e.key === "]") {
    sizeInput.value = clamp(Number(sizeInput.value) + (e.key === "]" ? 8 : -8), 8, 140);
    sizeInput.dispatchEvent(new Event("input"));
  }
});

// ───────── 원본 비교 · 저장 ─────────
const cmp = $("compare-btn");
const showOrig = (on) => { orig.hidden = !on; };
cmp.addEventListener("pointerdown", () => showOrig(true));
for (const ev of ["pointerup", "pointerleave", "pointercancel", "blur"]) cmp.addEventListener(ev, () => showOrig(false));
cmp.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") showOrig(true); });
cmp.addEventListener("keyup", () => showOrig(false));

$("download-btn").onclick = () => {
  base.toBlob((blob) => {
    if (!blob) { toast("저장하지 못했어요"); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileName + "-지우개.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, "image/png");
};

// ───────── 칠한 영역 분석 ─────────
function maskBBox() {
  const k = Math.min(1, 512 / Math.max(W, H));
  const w = Math.max(1, Math.ceil(W * k)), h = Math.max(1, Math.ceil(H * k));
  const c = makeCanvas(w, h), x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(mask, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (d[(j * w + i) * 4 + 3] > 6) {
      if (i < x0) x0 = i; if (i > x1) x1 = i;
      if (j < y0) y0 = j; if (j > y1) y1 = j;
    }
  }
  if (x1 < 0) return null;
  const bx = clamp((x0 - 1) / k, 0, W), by = clamp((y0 - 1) / k, 0, H);
  return { x: bx, y: by, w: clamp((x1 + 2) / k, 0, W) - bx, h: clamp((y1 + 2) / k, 0, H) - by };
}

// 칠한 곳 + 주변 맥락을 담는 조각을 정한다. 맥락이 넉넉해야 AI 가 배경을 잘 이어 그린다.
function planCrop() {
  const bb = maskBBox();
  if (!bb) return null;
  const side = clamp(Math.max(bb.w, bb.h) * 2.2 + 64, S, Math.max(W, H));
  const w = Math.round(Math.min(side, W)), h = Math.round(Math.min(side, H));
  return {
    x: Math.round(clamp(bb.x + bb.w / 2 - w / 2, 0, W - w)),
    y: Math.round(clamp(bb.y + bb.h / 2 - h / 2, 0, H - h)),
    w, h,
  };
}

function boxMax(src, r) {   // 정사각 팽창(dilation), 가로·세로 분리
  const tmp = new Float32Array(S * S), out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let m = 0;
    for (let i = Math.max(0, x - r), e = Math.min(S - 1, x + r); i <= e; i++) if (src[y * S + i] > m) m = src[y * S + i];
    tmp[y * S + x] = m;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let m = 0;
    for (let j = Math.max(0, y - r), e = Math.min(S - 1, y + r); j <= e; j++) if (tmp[j * S + x] > m) m = tmp[j * S + x];
    out[y * S + x] = m;
  }
  return out;
}
function boxBlur(src, r) {
  const tmp = new Float32Array(S * S), out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let s = 0, n = 0;
    for (let i = Math.max(0, x - r), e = Math.min(S - 1, x + r); i <= e; i++) { s += src[y * S + i]; n++; }
    tmp[y * S + x] = s / n;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let s = 0, n = 0;
    for (let j = Math.max(0, y - r), e = Math.min(S - 1, y + r); j <= e; j++) { s += tmp[j * S + x]; n++; }
    out[y * S + x] = s / n;
  }
  return out;
}

// 조각을 512×512 로 줄여 모델 입력과, 되붙일 때 쓸 부드러운 알파를 만든다.
function buildInputs(crop) {
  const c = makeCanvas(S, S), x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingQuality = "high";
  x.drawImage(base, crop.x, crop.y, crop.w, crop.h, 0, 0, S, S);
  const px = x.getImageData(0, 0, S, S).data;
  x.clearRect(0, 0, S, S);
  x.drawImage(mask, crop.x, crop.y, crop.w, crop.h, 0, 0, S, S);
  const mp = x.getImageData(0, 0, S, S).data;

  const n = S * S;
  const bin = new Float32Array(n);
  for (let i = 0; i < n; i++) bin[i] = mp[i * 4 + 3] > 20 ? 1 : 0;
  // 대상의 테두리·그림자가 남지 않도록 살짝 넓히고, 경계는 부드럽게 푼다.
  const hard = boxMax(bin, 6);
  const soft = boxBlur(boxBlur(hard, 3), 3);

  const image = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    image[i] = px[i * 4] / 255;
    image[n + i] = px[i * 4 + 1] / 255;
    image[2 * n + i] = px[i * 4 + 2] / 255;
  }
  const alpha = makeCanvas(S, S), ax = alpha.getContext("2d");
  const ad = ax.createImageData(S, S);
  for (let i = 0; i < n; i++) ad.data[i * 4 + 3] = Math.round(soft[i] * 255);
  ax.putImageData(ad, 0, 0);
  return { image, hard, alpha };
}

// AI 결과에서 칠한 곳만 오려 원본 위에 되붙인다.
function composite(src, crop, alpha) {
  const t = makeCanvas(crop.w, crop.h), x = t.getContext("2d");
  x.imageSmoothingQuality = "high";
  x.drawImage(src, 0, 0, crop.w, crop.h);
  x.globalCompositeOperation = "destination-in";
  x.drawImage(alpha, 0, 0, crop.w, crop.h);
  pushHistory();
  bctx.drawImage(t, crop.x, crop.y);
}

// ───────── 지우기: 브라우저 안 LaMa ─────────
let worker = null, pending = null, reqId = 0;
function getWorker() {
  if (worker) return worker;
  const url = new URL("./magic-eraser-worker.js", import.meta.url);
  url.searchParams.set("v", "me1");
  if (new URLSearchParams(location.search).get("ep") === "wasm") url.searchParams.set("ep", "wasm");
  worker = new Worker(url, { type: "module" });
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === "progress") {
      const mb = (m.loaded / 1048576).toFixed(0);
      $("busy-bar").hidden = false;
      if (m.total) {
        const pct = Math.floor(m.loaded / m.total * 100);
        $("busy-fill").style.width = pct + "%";
        $("busy-text").textContent = `AI 모델을 내려받는 중… ${pct}% (처음 한 번만)`;
      } else {
        $("busy-text").textContent = `AI 모델을 내려받는 중… ${mb}MB (처음 한 번만)`;
      }
    } else if (m.type === "status") {
      $("busy-bar").hidden = true;
      $("busy-text").textContent = {
        cached: "AI 모델을 불러오는 중…",
        init: "AI를 준비하는 중…",
        run: "배경을 자연스럽게 채우는 중…",
      }[m.stage] || "처리하는 중…";
    } else if (pending && m.id === pending.id) {
      const p = pending; pending = null;
      m.type === "result" ? p.resolve(m.rgba) : p.reject(new Error(m.message));
    }
  };
  worker.onerror = (e) => {
    // 워커 자체가 못 뜬 경우 (런타임 스크립트를 못 받았거나 오래된 브라우저)
    const p = pending; pending = null;
    worker.terminate(); worker = null;
    if (p) p.reject(new Error(e.message || "AI 실행 도구를 불러오지 못했어요"));
  };
  return worker;
}
function lama(image, hard) {
  return new Promise((resolve, reject) => {
    const id = ++reqId;
    pending = { id, resolve, reject };
    getWorker().postMessage({ id, image, mask: hard }, [image.buffer, hard.buffer]);
  });
}
async function eraseLocal(crop) {
  const { image, hard, alpha } = buildInputs(crop);
  const rgba = await lama(image, hard);
  const out = makeCanvas(S, S);
  out.getContext("2d").putImageData(new ImageData(rgba, S, S), 0, 0);
  composite(out, crop, alpha);
}

// ───────── 새로 그리기: Gemini ─────────
const b64 = (canvas, type, q) => canvas.toDataURL(type, q).split(",")[1];
async function generateGemini(crop, prompt) {
  const key = ls(LS_KEY);
  const model = ls(LS_MODEL) || DEFAULT_GEMINI_MODEL;
  const { hard, alpha } = buildInputs(crop);

  const k = Math.min(1, GEN_SIDE / Math.max(crop.w, crop.h));
  const w = Math.max(64, Math.round(crop.w * k)), h = Math.max(64, Math.round(crop.h * k));
  const photo = makeCanvas(w, h), px = photo.getContext("2d");
  px.imageSmoothingQuality = "high";
  px.drawImage(base, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
  // 흰색 = 고칠 곳, 검정 = 그대로 둘 곳
  const m512 = makeCanvas(S, S), mx = m512.getContext("2d");
  const md = mx.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const v = hard[i] ? 255 : 0;
    md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = v; md.data[i * 4 + 3] = 255;
  }
  mx.putImageData(md, 0, 0);
  const maskImg = makeCanvas(w, h);
  maskImg.getContext("2d").drawImage(m512, 0, 0, w, h);

  const task = prompt
    ? `draw this so that it belongs in the scene: ${prompt}`
    : "remove whatever is there and fill the area with the surrounding background";
  const text =
    "You are a photo inpainting tool. The first image is a photo. The second image is a mask of the same size: " +
    "white marks the area to edit and black marks the area that must stay exactly as it is. " +
    `In the white area, ${task}. ` +
    "Match the lighting, perspective, texture, grain and style of the photo so the edit looks natural. " +
    "Do not change anything outside the white area. Return only the edited photo with the same framing and aspect ratio.";

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [
        { text },
        { inlineData: { mimeType: "image/jpeg", data: b64(photo, "image/jpeg", 0.92) } },
        { inlineData: { mimeType: "image/png", data: b64(maskImg, "image/png") } },
      ] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
    }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = json?.error?.message || "";
    if (res.status === 400 && /API key/i.test(msg) || res.status === 401 || res.status === 403) throw new Error("API 키를 확인해 주세요. (" + (msg || res.status) + ")");
    if (res.status === 404) throw new Error("모델 이름을 확인해 주세요: " + model);
    if (res.status === 429) throw new Error("Gemini 사용 한도를 넘었어요. 잠시 뒤에 다시 해 보세요.");
    throw new Error("Gemini 오류: " + (msg || res.status));
  }
  const parts = json?.candidates?.[0]?.content?.parts || [];
  const part = parts.find((p) => p.inlineData || p.inline_data);
  if (!part) {
    const why = json?.promptFeedback?.blockReason || json?.candidates?.[0]?.finishReason || "";
    throw new Error("Gemini가 그림을 돌려주지 않았어요." + (why ? " (" + why + ")" : "") + " 내용을 바꿔서 다시 해 보세요.");
  }
  const d = part.inlineData || part.inline_data;
  const img = new Image();
  img.src = `data:${d.mimeType || d.mime_type || "image/png"};base64,${d.data}`;
  await img.decode();
  composite(img, crop, alpha);
}

// ───────── 실행 ─────────
$("go-btn").onclick = async () => {
  if (busy || !hasMask) return;
  const crop = planCrop();
  if (!crop) { hasMask = false; refresh(); return; }
  if (mode === "gen" && !ls(LS_KEY)) { openSettings(); return; }
  cursor.hidden = true;
  setBusy(true, mode === "erase" ? "준비하고 있어요…" : "Gemini가 그리는 중…");
  try {
    if (mode === "erase") await eraseLocal(crop);
    else await generateGemini(crop, $("prompt").value.trim());
    mctx.clearRect(0, 0, W, H);
    hasMask = false;
  } catch (err) {
    console.error(err);
    toast(mode === "erase"
      ? "지우지 못했어요. 인터넷 연결을 확인하고 다시 해 보세요. (" + err.message + ")"
      : err.message, 6000);
  } finally {
    setBusy(false);
  }
};
$("prompt").addEventListener("keydown", (e) => { if (e.key === "Enter") $("go-btn").click(); });

// ───────── 방식 선택 · 설정 ─────────
function setMode(m) {
  mode = m;
  $("mode-erase").classList.toggle("is-on", m === "erase");
  $("mode-gen").classList.toggle("is-on", m === "gen");
  $("mode-erase").setAttribute("aria-pressed", m === "erase");
  $("mode-gen").setAttribute("aria-pressed", m === "gen");
  refresh();
}
$("mode-erase").onclick = () => setMode("erase");
$("mode-gen").onclick = () => { setMode("gen"); if (!ls(LS_KEY)) openSettings(); };

const dlg = $("settings");
function openSettings() {
  $("key-input").value = ls(LS_KEY);
  $("model-input").value = ls(LS_MODEL) || DEFAULT_GEMINI_MODEL;
  dlg.showModal();
}
$("settings-btn").onclick = openSettings;
$("key-close").onclick = () => dlg.close();
$("key-clear").onclick = () => { ls(LS_KEY, null); $("key-input").value = ""; toast("키를 지웠어요"); };
dlg.querySelector("form").addEventListener("submit", () => {
  ls(LS_KEY, $("key-input").value.trim());
  const model = $("model-input").value.trim();
  ls(LS_MODEL, model && model !== DEFAULT_GEMINI_MODEL ? model : null);
  toast("저장했어요");
});
dlg.addEventListener("close", () => { if (mode === "gen" && !ls(LS_KEY)) setMode("erase"); });

// ───────── 로그인 확인 ─────────
// 다른 놀이와 같은 방식: 꿈 놀이터(허브)에서 로그인한 선생님만 쓸 수 있다.
// 로그인 세션은 같은 주소라 허브와 공유된다.
function showGate(title, text) {
  signedIn = false;
  $("gate-title").textContent = title;
  $("gate-text").textContent = text;
  $("gate-login").hidden = false;
  $("gate").hidden = false; $("empty").hidden = true; $("editor").hidden = true;
  $("settings-btn").hidden = true;
  if (dlg.open) dlg.close();
}
function onUser(user) {
  if (!user) { showGate("선생님 로그인이 필요해요", "AI 지우개는 꿈 놀이터에 로그인한 선생님만 쓸 수 있어요."); return; }
  signedIn = true;
  $("gate").hidden = true;
  $("settings-btn").hidden = false;
  if (W) $("editor").hidden = false; else $("empty").hidden = false;
}
function beginAuth() {
  if (!window.AUTH_ENABLED || !window.watchAuth) { showGate("로그인을 확인하지 못했어요", "인터넷 연결을 확인하고 새로고침해 주세요."); return; }
  window.watchAuth(onUser);
}
$("settings-btn").hidden = true;
if (window.AUTH_READY) beginAuth();
else {
  addEventListener("auth-ready", beginAuth, { once: true });
  // auth.js 를 못 받아 온 경우(오프라인·차단)에도 멈춰 있지 않게 한다.
  setTimeout(() => { if (!window.AUTH_READY) beginAuth(); }, 10000);
}

refresh();
