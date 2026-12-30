// onnxruntime-web setup, shared by every model on the page.
import * as ort from "../vendor/ort/ort.wasm.min.mjs";

// The fastest setting measured with `npm run bench:web` on an idle 4-core machine: about 28 ms per
// step, against 53 with one thread. With more threads than free cores it is the other way round
// (4 threads on 2 cores took about 95 ms), so the count also never exceeds the cores that the
// browser reports. A visitor's machine may differ, above all if it is busy.
const MAX_THREADS = 4;

ort.env.wasm.wasmPaths = new URL("../vendor/ort/", import.meta.url).href;
// WASM threads need SharedArrayBuffer, which browsers only expose to isolated pages.
ort.env.wasm.numThreads = globalThis.crossOriginIsolated
  ? Math.min(navigator.hardwareConcurrency || 1, MAX_THREADS)
  : 1;
// Run models in a worker: on the main thread, every step would freeze the page. The worker
// takes ownership of the input buffers, so callers must pass copies (see `ortVelocity`).
ort.env.wasm.proxy = true;

export { ort };

/** Download a file, calling `onProgress(bytesSoFar)` as it arrives. */
async function download(url, onProgress) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const chunks = [];
  let received = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress?.(received);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

export async function loadSession(url, onProgress) {
  const bytes = await download(url, onProgress);
  return ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
}
