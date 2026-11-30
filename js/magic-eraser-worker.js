// AI 지우개 워커 — LaMa 인페인팅 모델을 브라우저 안에서 돌린다.
// 메인 스레드가 멈추지 않도록 모델 내려받기·초기화·추론을 모두 여기서 한다.
//
// 모델 규격 (Carve/LaMa-ONNX lama_fp32.onnx, 512×512 고정)
//   입력  image : float32 [1,3,512,512]  RGB 0~1
//         mask  : float32 [1,1,512,512]  1 = 채울 곳, 0 = 그대로 둘 곳
//   출력  output: float32 [1,3,512,512]  RGB 0~255
import * as ort from "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.all.min.mjs";

const ORT_DIST = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
const MODEL_URL = "https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx";
const CACHE_NAME = "magic-eraser-model-v1";
const S = 512;

ort.env.wasm.wasmPaths = ORT_DIST;
// 멀티스레드 wasm 은 COOP/COEP 헤더가 필요한데 GitHub Pages 는 못 준다.
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

const forceWasm = new URL(self.location.href).searchParams.get("ep") === "wasm";
let modelBytes = null;
let session = null;
let sessionEp = null;

async function loadModelBytes() {
  if (modelBytes) return modelBytes;
  let cache = null;
  try { cache = await caches.open(CACHE_NAME); } catch (e) { /* 사생활 보호 모드 등 */ }
  if (cache) {
    const hit = await cache.match(MODEL_URL);
    if (hit) {
      postMessage({ type: "status", stage: "cached" });
      modelBytes = new Uint8Array(await hit.arrayBuffer());
      return modelBytes;
    }
  }
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error("모델을 내려받지 못했어요 (" + res.status + ")");
  const total = Number(res.headers.get("content-length")) || 0;
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    postMessage({ type: "progress", loaded, total });
  }
  const blob = new Blob(chunks, { type: "application/octet-stream" });
  if (cache) {
    // 저장 공간이 모자라도 이번 실행은 계속한다.
    cache.put(MODEL_URL, new Response(blob)).catch(() => {});
  }
  modelBytes = new Uint8Array(await blob.arrayBuffer());
  return modelBytes;
}

async function createSession(ep) {
  const bytes = await loadModelBytes();
  postMessage({ type: "status", stage: "init" });
  session = await ort.InferenceSession.create(bytes, {
    executionProviders: [ep],
    graphOptimizationLevel: "all",
  });
  sessionEp = ep;
}

async function ensureSession() {
  if (session) return;
  if (!forceWasm && self.navigator.gpu) {
    try { await createSession("webgpu"); return; }
    catch (e) { session = null; }
  }
  await createSession("wasm");
}

async function infer(image, mask) {
  const out = await session.run({
    image: new ort.Tensor("float32", image, [1, 3, S, S]),
    mask: new ort.Tensor("float32", mask, [1, 1, S, S]),
  });
  return out[session.outputNames[0]].data;
}

function looksBroken(d) {
  for (let i = 0; i < d.length; i += 997) if (!Number.isFinite(d[i])) return true;
  return false;
}

async function run(image, mask) {
  await ensureSession();
  postMessage({ type: "status", stage: "run" });
  let data;
  try {
    data = await infer(image, mask);
    if (looksBroken(data)) throw new Error("bad output");
  } catch (e) {
    if (sessionEp !== "webgpu") throw e;
    // WebGPU 가 일부 기기에서 실패하면 느리지만 확실한 wasm 으로 다시 한다.
    try { await session.release(); } catch (_) {}
    session = null;
    await createSession("wasm");
    postMessage({ type: "status", stage: "run" });
    data = await infer(image, mask);
  }
  // 내보내기 방식에 따라 0~1 로 나오는 판본도 있어 범위를 확인한다.
  let max = 0;
  for (let i = 0; i < data.length; i += 61) if (data[i] > max) max = data[i];
  const k = max <= 1.5 ? 255 : 1;
  const n = S * S;
  const rgba = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    rgba[i * 4] = data[i] * k;
    rgba[i * 4 + 1] = data[n + i] * k;
    rgba[i * 4 + 2] = data[2 * n + i] * k;
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

self.onmessage = async (e) => {
  const { id, image, mask } = e.data;
  try {
    const rgba = await run(image, mask);
    postMessage({ type: "result", id, rgba, ep: sessionEp }, [rgba.buffer]);
  } catch (err) {
    postMessage({ type: "error", id, message: String((err && err.message) || err) });
  }
};
