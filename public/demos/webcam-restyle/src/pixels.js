// Conversions between canvas pixels (RGBA bytes, interleaved) and the model's
// layout (RGB floats in [0,1], planar), plus the crop geometry.

/** Largest centred square of a w x h frame. */
export function centreCrop(w, h) {
  const side = Math.min(w, h);
  return { x: (w - side) / 2, y: (h - side) / 2, side };
}

/** @param {Uint8ClampedArray} rgba */
export function rgbaToPlanar(rgba) {
  const n = rgba.length / 4;
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    out[i] = rgba[i * 4] / 255;
    out[n + i] = rgba[i * 4 + 1] / 255;
    out[2 * n + i] = rgba[i * 4 + 2] / 255;
  }
  return out;
}

/** @param {Float32Array} planar */
export function planarToRgba(planar) {
  const n = planar.length / 3;
  const out = new Uint8ClampedArray(n * 4); // clamps and rounds on assignment
  for (let i = 0; i < n; i++) {
    out[i * 4] = planar[i] * 255;
    out[i * 4 + 1] = planar[n + i] * 255;
    out[i * 4 + 2] = planar[2 * n + i] * 255;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** One-hot style vector. */
export function oneHot(index, count) {
  const v = new Float32Array(count);
  v[index] = 1;
  return v;
}
