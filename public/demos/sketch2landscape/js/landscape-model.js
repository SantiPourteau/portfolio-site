// The image model: a semantic map and noise in, an image out, step by step.
// The map has 64x64 cells; the image has the size that the sidecar states.
import { loadSession, ort } from "./runtime.js";
import { batchedGuidedVelocity, ortVelocity, sampleEuler } from "./sampler.js";
import { GRID_SIZE } from "./sketch.js";
import { conditionOf, enlargeMap, withNullCondition } from "./tensors.js";

/** Side of the generated images. Sidecars from before 128 px models existed do not state it. */
export const imageSizeOf = (meta) => meta.image_size ?? GRID_SIZE;

export class ModelMissingError extends Error {
  name = "ModelMissingError";
}

/** Read the JSON next to the model and check that it was trained with the page's classes. */
export async function loadSidecar(classes, url = "models/landscape.json") {
  const response = await fetch(url);
  if (response.status === 404) throw new ModelMissingError(`${url} not found`);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const meta = await response.json();
  const keys = (table) => table.map((item) => item.key).join();
  if (keys(meta.classes) !== keys(classes)) {
    throw new Error("the model and web/classes.json have different classes");
  }
  // Now, not after the download: a model with the colour hint needs a palette that fits.
  conditionOf(meta);
  return meta;
}

/** Download the model and return its `sample` function. */
export async function loadModel(meta, { url = "models/landscape.onnx", onProgress } = {}) {
  // The hash keeps a cached model from being paired with a newer sidecar.
  const session = await loadSession(`${url}?v=${meta.onnx_sha256.slice(0, 12)}`, onProgress);

  const size = imageSizeOf(meta);
  // The one-hot map; for a model with the colour hint, also the colours of the sidecar's palette.
  const condition = conditionOf(meta);

  function velocityFor(map, guidanceScale) {
    const cond = condition.build(enlargeMap(map, size / GRID_SIZE));
    const build = (batch, values) =>
      ortVelocity({
        ort,
        session,
        dims: [batch, 3, size, size],
        extraInputs: {
          cond: new ort.Tensor("float32", values, [batch, condition.channels, size, size]),
        },
        outputName: meta.output,
      });
    if (guidanceScale === 1) return build(1, cond);
    // Batch of two: the all-zero condition first, then the map (and its hint, if there is one).
    return batchedGuidedVelocity(build(2, withNullCondition(cond)), guidanceScale);
  }

  // Sidecars from before the time shift existed do not state it: their grid is uniform.
  const timeShift = meta.sampling.time_shift ?? 1;

  /** Options `noise`, `steps`, `onStep` and `signal` are those of `sampleEuler`. */
  async function sample({
    map,
    noise,
    steps,
    guidanceScale = meta.sampling.guidance_scale,
    ...options
  }) {
    const velocity = velocityFor(map, guidanceScale);
    const result = await sampleEuler({ velocity, x0: noise, steps, timeShift, ...options });
    if (!result.x.every(Number.isFinite)) throw new Error("the model produced non-finite values");
    return result;
  }

  // The first inference includes one-off setup; run it here so timings show the steady state.
  await sample({
    map: new Uint8Array(GRID_SIZE * GRID_SIZE),
    noise: new Float32Array(3 * size * size),
    steps: 1,
  });
  return { sample, threads: ort.env.wasm.numThreads, conditionChannels: condition.channels };
}
