// Conversions between maps, model tensors (channels first) and RGBA pixels.

/** Nearest-neighbour enlargement of a square map: every cell becomes `factor` x `factor` pixels. */
export function enlargeMap(map, factor) {
  if (!Number.isInteger(factor) || factor < 1) throw new RangeError(`invalid factor: ${factor}`);
  const cells = Math.sqrt(map.length);
  const side = cells * factor;
  return Uint8Array.from({ length: side * side }, (_, pixel) => {
    const row = Math.floor(pixel / side / factor);
    const column = Math.floor((pixel % side) / factor);
    return map[row * cells + column];
  });
}

/** Class indices to a one-hot float tensor of shape (classCount, cells). */
export function mapToOneHot(map, classCount) {
  const out = new Float32Array(classCount * map.length);
  map.forEach((classIndex, cell) => {
    if (classIndex >= classCount) throw new RangeError(`class ${classIndex} of ${classCount}`);
    out[classIndex * map.length + cell] = 1;
  });
  return out;
}

/**
 * What a colour hint adds to the condition, after the one-hot map: 1 where a colour is given,
 * then its red, green and blue. See image/conditioning.py.
 */
export const HINT_CHANNELS = 4;

/** Those of a hint of two tones: the 1, then the dark tone of the class and the light one. */
export const TWO_TONE_HINT_CHANNELS = 7;

/**
 * The weights of red, green and blue in the brightness of a colour (Rec. 601): `LUMA` in
 * data/filter.py, which tests/web/hint_conditions.json holds these to.
 */
export const LUMA = [0.299, 0.587, 0.114];

/** The brightness of a colour from 0 to 255: `color_luma` in data/palette.py, with its bits. */
export const paletteLuma = ([red, green, blue]) =>
  red * LUMA[0] + green * LUMA[1] + blue * LUMA[2];

const isColor = (color) =>
  Array.isArray(color) &&
  color.length === 3 &&
  color.every((value) => Number.isInteger(value) && value >= 0 && value <= 255);

/**
 * The colour that hints each class, by class index: `palette[key]`, red, green and blue from 0 to
 * 255, for the classes that visitors paint, and null for the others, which get no hint. The
 * palette must give a colour to each of the former and to nothing else.
 *
 * With `tones` 2, a hint of two tones: `palette[key]` is the dark tone of the class and then the
 * light one, which may not be the darker of the two, and what is returned for the class is the
 * six numbers in a row.
 */
export function paletteColors(classes, palette, tones = 1) {
  const known = new Set(classes.filter((item) => item.paintable).map((item) => item.key));
  const extra = Object.keys(palette ?? {}).filter((key) => !known.has(key));
  if (extra.length) throw new RangeError(`the palette has colours for ${extra.join(", ")}`);
  return classes.map((item) => {
    if (!item.paintable) return null;
    const color = palette?.[item.key];
    if (tones === 1) {
      if (!isColor(color)) {
        throw new RangeError(`the palette has no colour from 0 to 255 for "${item.key}"`);
      }
      return color;
    }
    if (!Array.isArray(color) || color.length !== 2 || !color.every(isColor)) {
      throw new RangeError(`the palette has no two tones from 0 to 255 for "${item.key}"`);
    }
    const [dark, light] = color;
    if (paletteLuma(light) < paletteLuma(dark)) {
      throw new RangeError(`the light tone of "${item.key}" is darker than its dark tone`);
    }
    return [...dark, ...light];
  });
}

/**
 * Class indices to the condition of a model with the colour hint, of shape
 * (colors.length + HINT_CHANNELS, cells): the one-hot map, then 1 in the cells whose class has a
 * colour, then that colour in [-1, 1]. A cell of a class without a colour has zeros in the four.
 * `colors` is what `paletteColors` returns. The arithmetic is that of `palette_colors` in
 * image/conditioning.py, in float32, so both give the same bits.
 *
 * With `tones` 2 and the colours of two tones, TWO_TONE_HINT_CHANNELS after the map: the 1, the
 * dark tone and the light one.
 */
export function mapToHintedCondition(map, colors, tones = 1) {
  const classCount = colors.length;
  const cells = map.length;
  const hint = tones === 1 ? HINT_CHANNELS : TWO_TONE_HINT_CHANNELS;
  const out = new Float32Array((classCount + hint) * cells);
  out.set(mapToOneHot(map, classCount));
  const levels = colors.map(
    (color) => color && color.map((value) => Math.fround(Math.fround(value / 127.5) - 1)),
  );
  map.forEach((classIndex, cell) => {
    const color = levels[classIndex];
    if (!color) return;
    out[classCount * cells + cell] = 1;
    color.forEach((value, channel) => {
      out[(classCount + 1 + channel) * cells + cell] = value;
    });
  });
  return out;
}

/**
 * How the condition of a model is built, from its sidecar: its `channels` and `build`, which
 * takes a map already as large as the image. A model with the colour hint is told the colours of
 * the palette in its sidecar; any other gets the one-hot map, as always. For both, all zeros is
 * the null condition. Sidecars from before the hint existed do not mention it, and only that of
 * a hint of two tones has `hint_tones`, 2: its palette gives each class two tones.
 */
export function conditionOf(meta) {
  const classCount = meta.classes.length;
  if (meta.color_hint !== true) {
    return { channels: classCount, build: (map) => mapToOneHot(map, classCount) };
  }
  const { hint_tones: tones = 1 } = meta;
  if (tones !== 1 && tones !== 2) throw new Error(`the model has a hint of ${tones} tones`);
  const colors = paletteColors(meta.classes, meta.palette, tones);
  const channels = classCount + (tones === 1 ? HINT_CHANNELS : TWO_TONE_HINT_CHANNELS);
  if (meta.condition_channels !== channels) {
    throw new Error(`the model takes ${meta.condition_channels} channels, not ${channels}`);
  }
  return { channels, build: (map) => mapToHintedCondition(map, colors, tones) };
}

/**
 * Two conditions laid end to end, for guidance in one batch: the null condition, which is all
 * zeros in every channel (those of a colour hint too), and then `cond`.
 */
export function withNullCondition(cond) {
  const both = new Float32Array(2 * cond.length);
  both.set(cond, cond.length);
  return both;
}

/** An image of shape (3, pixels) in [-1, 1] to opaque RGBA. Values outside are clipped. */
export function imageToRgba(image) {
  const pixels = image.length / 3;
  const out = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < pixels; i++) {
    for (let channel = 0; channel < 3; channel++) {
      out[i * 4 + channel] = (image[channel * pixels + i] + 1) * 127.5;
    }
    out[i * 4 + 3] = 255;
  }
  return out;
}

export function hexToRgb(hex) {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

export function mapToRgba(map, classes) {
  const palette = classes.map((item) => hexToRgb(item.color));
  const out = new Uint8ClampedArray(map.length * 4);
  map.forEach((classIndex, cell) => out.set([...palette[classIndex], 255], cell * 4));
  return out;
}
