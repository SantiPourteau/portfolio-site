// Semantic maps painted with a round brush. Pure functions, shared by the page and Node.
//
// A map is a Uint8Array of GRID_SIZE * GRID_SIZE class indices, row by row. Coordinates are in
// cells: (0, 0) is the top left corner of the map and cell (i, j) has its center at i + 0.5.
//
// A sketch is the JSON description of a map: a base fill and strokes painted in order.
//   { "fill": "sky", "strokes": [{ "class": "water", "radius": 6, "points": [[0, 40], ...] }] }

export const GRID_SIZE = 64;

export function filledMap(classIndex) {
  return new Uint8Array(GRID_SIZE * GRID_SIZE).fill(classIndex);
}

function squaredDistanceToSegment(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const along = length === 0 ? 0 : ((x - ax) * dx + (y - ay) * dy) / length;
  const clamped = Math.min(1, Math.max(0, along));
  return (x - ax - clamped * dx) ** 2 + (y - ay - clamped * dy) ** 2;
}

/** Paint, in place, every cell whose center is within `radius` of the segment from-to. */
export function paintSegment(map, classIndex, radius, from, to = from) {
  const first = (a, b) => Math.max(0, Math.floor(Math.min(a, b) - radius));
  const last = (a, b) => Math.min(GRID_SIZE - 1, Math.floor(Math.max(a, b) + radius));
  for (let row = first(from[1], to[1]); row <= last(from[1], to[1]); row++) {
    for (let column = first(from[0], to[0]); column <= last(from[0], to[0]); column++) {
      if (squaredDistanceToSegment(column + 0.5, row + 0.5, from, to) <= radius * radius) {
        map[row * GRID_SIZE + column] = classIndex;
      }
    }
  }
}

/** Turn a sketch into a map. `classes` is the class table; only paintable classes are valid. */
export function rasterizeSketch(sketch, classes) {
  const indexOf = (key) => {
    const found = classes.find((item) => item.key === key && item.paintable);
    if (!found) throw new Error(`there is no brush for class "${key}"`);
    return found.index;
  };
  const map = filledMap(indexOf(sketch.fill));
  for (const { class: key, radius, points } of sketch.strokes) {
    const index = indexOf(key);
    if (!(radius > 0)) throw new Error(`invalid brush radius: ${radius}`);
    if (!points?.length || !points.flat().every(Number.isFinite)) {
      throw new Error("a stroke needs at least one [x, y] point");
    }
    if (points.length === 1) paintSegment(map, index, radius, points[0]);
    for (let i = 1; i < points.length; i++) {
      paintSegment(map, index, radius, points[i - 1], points[i]);
    }
  }
  return map;
}
