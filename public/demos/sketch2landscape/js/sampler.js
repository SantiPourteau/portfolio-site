// Euler sampler for flow-matching models. Convention: t=0 is noise, t=1 is data.
// Nothing here knows about points or images: a state is a flat Float32Array and the
// model is any `async (x, t) => v` with x and v of the same length.

/**
 * The `steps + 1` times of the sampler, from exactly 0 to exactly 1: the same arithmetic as
 * `time_grid` in flow/sampling.py. A shift of 1 is uniform; above 1, more steps near the noise.
 */
export function timeGrid(steps, timeShift = 1) {
  if (!Number.isInteger(steps) || steps < 1) {
    throw new RangeError(`steps must be a positive integer, got ${steps}`);
  }
  if (!Number.isFinite(timeShift) || timeShift <= 0) {
    throw new RangeError(`timeShift must be a positive number, got ${timeShift}`);
  }
  const uniform = Array.from({ length: steps + 1 }, (_, index) => index / steps);
  // Not through the formula, whose rounding would change the last bits.
  if (timeShift === 1) return uniform;
  return uniform.map((u) => u / (1 + (timeShift - 1) * (1 - u)));
}

/**
 * Integrate dx/dt = velocity(x, t) from noise to data on the grid of `timeGrid`.
 *
 * @param {object} options
 * @param {(x: Float32Array, t: number) => Promise<Float32Array>} options.velocity
 * @param {Float32Array} options.x0 initial noise; it is not modified
 * @param {number} options.steps
 * @param {number} [options.timeShift] 1, the default, is the uniform grid
 * @param {(state: {step: number, steps: number, t: number, x: Float32Array, ms: number}) => any}
 *   [options.onStep] called and awaited for the noise (step 0, ms 0) and after every step;
 *   each call receives its own array, so it can be kept
 * @param {AbortSignal} [options.signal] checked before every step
 * @returns {Promise<{x: Float32Array, stepMs: number[]}>} stepMs excludes time spent in onStep
 */
export async function sampleEuler({ velocity, x0, steps, timeShift = 1, onStep, signal }) {
  const times = timeGrid(steps, timeShift);
  const stepMs = [];
  let x = Float32Array.from(x0);
  await onStep?.({ step: 0, steps, t: 0, x, ms: 0 });
  for (let step = 1; step <= steps; step++) {
    signal?.throwIfAborted();
    const start = performance.now();
    // On the uniform grid 1 / steps, which differs in the last bits from the differences.
    const dt = timeShift === 1 ? 1 / steps : times[step] - times[step - 1];
    const v = await velocity(x, times[step - 1]);
    if (v.length !== x.length) {
      throw new Error(`velocity has ${v.length} values, expected ${x.length}`);
    }
    const next = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) next[i] = x[i] + dt * v[i];
    const ms = performance.now() - start;
    x = next;
    stepMs.push(ms);
    await onStep?.({ step, steps, t: times[step], x, ms });
  }
  return { x, stepMs };
}

/**
 * Classifier-free guidance: v = vUncond + scale * (vCond - vUncond).
 * A scale of 1 is the plain conditional model and skips the unconditional evaluation.
 */
export function guidedVelocity(conditional, unconditional, scale) {
  if (scale === 1) return conditional;
  return async (x, t) => {
    const vUncond = await unconditional(x, t);
    const vCond = await conditional(x, t);
    return vCond.map((value, i) => vUncond[i] + scale * (value - vUncond[i]));
  };
}

/**
 * The same guidance with both evaluations in one batch of two.
 *
 * @param {(x: Float32Array, t: number) => Promise<Float32Array>} pair evaluates two states laid
 *   end to end: the first without condition, the second with it
 */
export function batchedGuidedVelocity(pair, scale) {
  return async (x, t) => {
    const twice = new Float32Array(2 * x.length);
    twice.set(x);
    twice.set(x, x.length);
    const both = await pair(twice, t);
    const vUncond = both.subarray(0, x.length);
    const vCond = both.subarray(x.length);
    return vCond.map((value, i) => vUncond[i] + scale * (value - vUncond[i]));
  };
}

/**
 * Wrap an onnxruntime-web session as a velocity function. Inputs are copied on every call,
 * because a session that runs in a worker takes their buffers away.
 *
 * @param {object} options
 * @param {object} options.ort the onnxruntime-web module
 * @param {object} options.session an InferenceSession
 * @param {number[]} options.dims shape of x, batch first, e.g. [1, 3, 64, 64]
 * @param {Record<string, object>} [options.extraInputs] fixed tensors by input name,
 *   e.g. { cond: new ort.Tensor(...) }
 */
export function ortVelocity({
  ort,
  session,
  dims,
  extraInputs = {},
  xName = "x",
  tName = "t",
  outputName = "v",
}) {
  return async (x, t) => {
    const extras = Object.entries(extraInputs).map(([name, tensor]) => [
      name,
      new ort.Tensor(tensor.type, tensor.data.slice(), tensor.dims),
    ]);
    const outputs = await session.run({
      ...Object.fromEntries(extras),
      [xName]: new ort.Tensor("float32", x.slice(), dims),
      [tName]: new ort.Tensor("float32", new Float32Array(dims[0]).fill(t), [dims[0]]),
    });
    return outputs[outputName].data;
  };
}
