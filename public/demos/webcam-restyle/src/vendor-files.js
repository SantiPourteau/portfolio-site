// The ONNX Runtime files the page is served with, relative to vendor/onnxruntime-web/.
// Read by the inference worker, the server, scripts/vendor.mjs and scripts/export.mjs.

// The WebGPU binary is over the per-file limit of the site's static host, so scripts/vendor.mjs
// stores it gzipped and the inference worker decompresses it.
export const WEBGPU_WASM = 'ort-wasm-simd-threaded.asyncify.wasm.gz';

export const RUNTIME_FILES = {
  webgpu: ['ort.webgpu.min.mjs', 'ort-wasm-simd-threaded.asyncify.mjs', WEBGPU_WASM],
  wasm: ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'],
};

// Served next to them; kept in licenses/onnxruntime-web/.
export const RUNTIME_LICENCE_FILES = ['LICENSE', 'ThirdPartyNotices.txt'];

export const RESTORE_HINT = 'run `npm install` or `npm run vendor` in web/';
