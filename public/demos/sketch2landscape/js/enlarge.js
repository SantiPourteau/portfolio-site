// How the page shows a generated image that is smaller than its place: enlarged to twice its
// size and then sharpened, because the enlargement alone reads as out of focus. Pure functions,
// shared by the page and Node. This is only what gets drawn: the image of the model, as a tensor
// or as pixels of its own size, is never changed.
//
// Planes are square Float32Arrays, row by row. The loops are written out tap by tap, with one
// write per pixel: several times faster than a loop over the taps, and it runs at every step.

/** Pixels of the image shown along each side, per pixel of the generated one. */
export const ENLARGEMENT = 2;

/**
 * The parameter of the cubic convolution kernel (Keys, 1981) that enlarges. -0.75 is the one of
 * PyTorch and OpenCV; -0.5 would be Catmull-Rom, slightly softer.
 */
export const CUBIC_A = -0.75;
/** That kernel reaches two pixels to each side: four pixels make each new one. */
const CUBIC_REACH = 2;

/** Standard deviation of the Gaussian blur of the unsharp mask, in pixels of the enlarged image. */
export const SHARPEN_SIGMA = 1;
/** The unsharp mask is `enlarged + SHARPEN_AMOUNT * (enlarged - blurred)`. */
export const SHARPEN_AMOUNT = 1;
/**
 * The Gaussian is cut this many pixels away from its centre, and its weights add up to 1 again.
 * With SHARPEN_SIGMA 1 that is three sigmas, where 0.3 % of it is left. `blur` is written for 3.
 */
const GAUSSIAN_REACH = 3;

const RGBA_CHANNELS = 4;
const COLOR_CHANNELS = 3;
const ALPHA = 3;
const WHITE = 255;

/**
 * How much of the unsharp mask the image after `step` of the `steps` of a run gets: none for the
 * noise it starts from, SHARPEN_AMOUNT for the last one, and in proportion in between. With the
 * whole mask, a third of the values of the noise would end up at black or white. What is not
 * a step of a run gets the nearest of those: none when there are no steps to speak of.
 */
export function sharpenAmount(step, steps) {
  const progress = steps > 0 ? step / steps : 0;
  // `|| 0` is for what is not a number.
  return SHARPEN_AMOUNT * Math.min(1, Math.max(0, progress || 0));
}

function cubicKernel(distance) {
  const x = Math.abs(distance);
  if (x <= 1) return (CUBIC_A + 2) * x ** 3 - (CUBIC_A + 3) * x ** 2 + 1;
  if (x < 2) return CUBIC_A * (x ** 3 - 5 * x ** 2 + 8 * x - 4);
  return 0;
}

/**
 * For each of the ENLARGEMENT new pixels along one source pixel: `first`, where its four source
 * pixels start, relative to that one, and their `weights`. The centres of the pixels of both
 * sizes are aligned, as in every usual resize.
 */
function cubicPhases() {
  return Array.from({ length: ENLARGEMENT }, (_, phase) => {
    const center = (phase + 0.5) / ENLARGEMENT - 0.5;
    const first = Math.floor(center) + 1 - CUBIC_REACH;
    const weights = Array.from({ length: 2 * CUBIC_REACH }, (_, tap) =>
      cubicKernel(center - (first + tap)),
    );
    return { first, weights };
  });
}

/** Weights of the Gaussian from its centre outwards; the whole kernel adds up to 1. */
function gaussianWeights() {
  const bell = Array.from({ length: GAUSSIAN_REACH + 1 }, (_, distance) =>
    Math.exp(-(distance ** 2) / (2 * SHARPEN_SIGMA ** 2)),
  );
  const total = 2 * bell.reduce((sum, value) => sum + value, 0) - bell[0];
  return bell.map((value) => value / total);
}

/** Copy `length` values to `line` with `pad` more at each end, which repeat the first and last. */
function padded(line, values, start, length, pad) {
  for (let i = 0; i < length; i++) line[pad + i] = values[start + i];
  line.fill(values[start], 0, pad);
  line.fill(values[start + length - 1], pad + length, 2 * pad + length);
}

/** Where a row of a plane of `width` starts. Rows above and below the plane repeat its edge. */
const rowStart = (row, rows, width) => Math.min(rows - 1, Math.max(0, row)) * width;

/**
 * Cubic enlargement of the `side` x `side` values of `plane` into `out`, held between black and
 * white: the kernel overshoots at edges, and the mask must not sharpen what cannot be shown.
 * `line` and `rows` are scratch.
 */
function enlarge(plane, side, phases, line, rows, out) {
  const large = side * ENLARGEMENT;
  for (let row = 0; row < side; row++) {
    padded(line, plane, row * side, side, CUBIC_REACH);
    for (let phase = 0; phase < ENLARGEMENT; phase++) {
      const [w0, w1, w2, w3] = phases[phase].weights;
      const from = CUBIC_REACH + phases[phase].first;
      const to = row * large + phase;
      for (let i = 0; i < side; i++) {
        rows[to + i * ENLARGEMENT] =
          w0 * line[from + i] +
          w1 * line[from + i + 1] +
          w2 * line[from + i + 2] +
          w3 * line[from + i + 3];
      }
    }
  }
  for (let row = 0; row < large; row++) {
    const { first, weights } = phases[row % ENLARGEMENT];
    const [w0, w1, w2, w3] = weights;
    const source = Math.floor(row / ENLARGEMENT) + first;
    const r0 = rowStart(source, side, large);
    const r1 = rowStart(source + 1, side, large);
    const r2 = rowStart(source + 2, side, large);
    const r3 = rowStart(source + 3, side, large);
    const to = row * large;
    for (let i = 0; i < large; i++) {
      const value = w0 * rows[r0 + i] + w1 * rows[r1 + i] + w2 * rows[r2 + i] + w3 * rows[r3 + i];
      out[to + i] = value < 0 ? 0 : value > WHITE ? WHITE : value;
    }
  }
}

/** Gaussian blur of the `side` x `side` values of `plane` into `out`, with the same scratch. */
function blur(plane, side, [w0, w1, w2, w3], line, rows, out) {
  for (let row = 0; row < side; row++) {
    const to = row * side;
    padded(line, plane, to, side, GAUSSIAN_REACH);
    for (let i = 0; i < side; i++) {
      rows[to + i] =
        w0 * line[i + 3] +
        w1 * (line[i + 2] + line[i + 4]) +
        w2 * (line[i + 1] + line[i + 5]) +
        w3 * (line[i] + line[i + 6]);
    }
  }
  for (let row = 0; row < side; row++) {
    const to = row * side;
    const a1 = rowStart(row - 1, side, side);
    const a2 = rowStart(row - 2, side, side);
    const a3 = rowStart(row - 3, side, side);
    const b1 = rowStart(row + 1, side, side);
    const b2 = rowStart(row + 2, side, side);
    const b3 = rowStart(row + 3, side, side);
    for (let i = 0; i < side; i++) {
      out[to + i] =
        w0 * rows[to + i] +
        w1 * (rows[a1 + i] + rows[b1 + i]) +
        w2 * (rows[a2 + i] + rows[b2 + i]) +
        w3 * (rows[a3 + i] + rows[b3 + i]);
    }
  }
}

/**
 * Square RGBA pixels to those of the image shown, ENLARGEMENT times as large: a cubic
 * enlargement, with the edge pixels repeated outwards and held between black and white, and then
 * `amount` of an unsharp mask, rounded and held between black and white too. With `amount` 0 it
 * is the enlargement alone; `sharpenAmount` says how much each step of a run gets. Alpha is not
 * filtered: every pixel has that of the pixel it comes from.
 */
export function enlargeSharpened(rgba, amount = SHARPEN_AMOUNT) {
  const side = Math.sqrt(rgba.length / RGBA_CHANNELS);
  if (!Number.isInteger(side)) throw new RangeError(`not a square RGBA image: ${rgba.length}`);
  const large = side * ENLARGEMENT;
  const phases = cubicPhases();
  const weights = gaussianWeights();
  const plane = new Float32Array(side * side);
  const line = new Float32Array(large + 2 * Math.max(CUBIC_REACH, GAUSSIAN_REACH));
  const rows = new Float32Array(large * large);
  const enlarged = new Float32Array(large * large);
  const blurred = new Float32Array(large * large);
  const out = new Uint8ClampedArray(large * large * RGBA_CHANNELS);
  for (let channel = 0; channel < COLOR_CHANNELS; channel++) {
    for (let i = 0; i < plane.length; i++) plane[i] = rgba[i * RGBA_CHANNELS + channel];
    enlarge(plane, side, phases, line, rows, enlarged);
    blur(enlarged, large, weights, line, rows, blurred);
    for (let i = 0; i < enlarged.length; i++) {
      out[i * RGBA_CHANNELS + channel] = enlarged[i] + amount * (enlarged[i] - blurred[i]);
    }
  }
  for (let row = 0; row < large; row++) {
    const from = Math.floor(row / ENLARGEMENT) * side;
    for (let column = 0; column < large; column++) {
      const source = from + Math.floor(column / ENLARGEMENT);
      out[(row * large + column) * RGBA_CHANNELS + ALPHA] = rgba[source * RGBA_CHANNELS + ALPHA];
    }
  }
  return out;
}
