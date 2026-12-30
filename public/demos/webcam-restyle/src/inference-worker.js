// Owns the ONNX Runtime session, so that inference never blocks the page.
// Messages in:  {type:'load', model, inputSize, styleCount, ep}
//               {type:'run', rgba, style}
// Messages out: {type:'loaded', backend} | {type:'frame', rgba, inferenceMs}
//               {type:'error', message}
import { oneHot, planarToRgba, rgbaToPlanar } from './pixels.js';
import { RESTORE_HINT, RUNTIME_FILES, WEBGPU_WASM } from './vendor-files.js';
import { wasmBytes } from './wasm-bytes.js';

const VENDOR = new URL('../vendor/onnxruntime-web/', import.meta.url).href;

let ort;
let session;
let size;
let styleCount;

async function infer(planar, styleIndex) {
  const feeds = {
    image: new ort.Tensor('float32', planar, [1, 3, size, size]),
    style: new ort.Tensor('float32', oneHot(styleIndex, styleCount), [1, styleCount]),
  };
  const start = performance.now();
  const { output } = await session.run(feeds); // includes the GPU readback
  const inferenceMs = performance.now() - start;
  if (!output || output.dims.join() !== [1, 3, size, size].join()) {
    throw new Error(`model output is [${output?.dims}], expected [1,3,${size},${size}]`);
  }
  return { data: output.data, inferenceMs };
}

/** Turns the runtime's obscure load failure into one that names the missing file. */
async function assertRuntimePresent(provider) {
  for (const name of RUNTIME_FILES[provider]) {
    const { ok, status } = await fetch(`${VENDOR}${name}`, { method: 'HEAD' });
    if (!ok) throw new Error(`ONNX Runtime file vendor/onnxruntime-web/${name} is missing (HTTP ${status}): ${RESTORE_HINT}`);
  }
}

/** The binary of the WebGPU runtime, which is served gzipped: see vendor-files.js. */
async function fetchWebGpuWasm() {
  const name = `vendor/onnxruntime-web/${WEBGPU_WASM}`;
  const response = await fetch(`${VENDOR}${WEBGPU_WASM}`);
  if (!response.ok) throw new Error(`ONNX Runtime file ${name} could not be fetched (HTTP ${response.status}): ${RESTORE_HINT}`);
  return wasmBytes(await response.arrayBuffer(), name);
}

/**
 * Loads one runtime and one execution provider, and proves it with a warm-up run. With
 * `wasmBinary` the runtime does not fetch its own, but still loads its `.mjs` from `wasmPaths`.
 */
async function open(model, bundle, provider, extra, wasmBinary) {
  ort = await import(`${VENDOR}${bundle}`);
  ort.env.wasm.wasmPaths = VENDOR;
  if (wasmBinary) ort.env.wasm.wasmBinary = wasmBinary;
  session = await ort.InferenceSession.create(model, { executionProviders: [provider], ...extra });
  await infer(new Float32Array(3 * size * size), 0);
}

async function openWebGpu(model, adapter) {
  await assertRuntimePresent('webgpu');
  const wasmBinary = await fetchWebGpuWasm();
  const info = adapter.info;
  const backend = {
    ep: 'webgpu',
    adapter: [info.vendor, info.architecture].filter(Boolean).join(' ') || 'unknown adapter',
    software: isSoftware(adapter),
    cpuFallbackOps: false,
  };
  try {
    // Refuse a session in which any operator would silently run on the CPU…
    await open(model, 'ort.webgpu.min.mjs', 'webgpu', { extra: { session: { disable_cpu_ep_fallback: '1' } } }, wasmBinary);
  } catch (error) {
    // …and if there are some, still use it, but say so.
    console.warn('[restyle] all-WebGPU session refused:', error);
    await open(model, 'ort.webgpu.min.mjs', 'webgpu', {}, wasmBinary);
    backend.cpuFallbackOps = true;
  }
  return backend;
}

async function openWasm(model) {
  await assertRuntimePresent('wasm');
  // This build contains no WebGPU provider at all.
  await open(model, 'ort.wasm.min.mjs', 'wasm', {});
  return { ep: 'wasm', threads: ort.env.wasm.numThreads };
}

function isSoftware(adapter) {
  return Boolean(adapter.info.isFallbackAdapter ?? adapter.isFallbackAdapter);
}

async function load({ model, ep }) {
  if (ep === 'wasm') return openWasm(model);

  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (ep === 'webgpu') {
    if (!adapter) throw new Error('WebGPU was requested but this browser offers no WebGPU adapter');
    return openWebGpu(model, adapter);
  }

  let reason;
  if (!adapter) reason = 'WebGPU not available';
  else if (isSoftware(adapter)) reason = 'only software WebGPU available';
  else {
    try {
      return await openWebGpu(model, adapter);
    } catch (error) {
      console.warn('[restyle] WebGPU failed, using WASM:', error);
      reason = 'WebGPU failed to start';
    }
  }
  return { ...(await openWasm(model)), reason };
}

async function handle(message) {
  if (message.type === 'load') {
    size = message.inputSize;
    styleCount = message.styleCount;
    postMessage({ type: 'loaded', backend: await load(message) });
  } else {
    const { data, inferenceMs } = await infer(rgbaToPlanar(message.rgba), message.style);
    const rgba = planarToRgba(data);
    postMessage({ type: 'frame', rgba, inferenceMs }, [rgba.buffer]);
  }
}

addEventListener('message', ({ data }) => {
  handle(data).catch((error) => postMessage({ type: 'error', message: error?.message ?? String(error) }));
});
