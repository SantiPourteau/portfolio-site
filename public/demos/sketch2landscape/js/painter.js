// The map editor: pointer strokes on a 64x64 grid of classes, with undo.
import { filledMap, GRID_SIZE, paintSegment } from "./sketch.js";
import { mapToRgba } from "./tensors.js";

const MAX_UNDO = 50;

/** Draw square RGBA pixels at their own size. */
export function drawPixels(canvas, rgba) {
  canvas.getContext("2d").putImageData(new ImageData(rgba, Math.sqrt(rgba.length / 4)), 0, 0);
}

/**
 * @param {object} options
 * @param {HTMLCanvasElement} options.canvas
 * @param {HTMLElement} options.cursor outline of the brush, positioned over the canvas
 * @param {object[]} options.classes the class table
 * @param {Uint8Array} options.initial the first map
 * @param {() => {classIndex: number, radius: number}} options.brush
 * @param {(canUndo: boolean) => void} options.onChange called after every change
 */
export function createPainter({ canvas, cursor, classes, initial, brush, onChange }) {
  let map = initial.slice();
  let undoStack = [];
  let stroke = null; // { pointerId, last } while the pointer is down

  function render() {
    drawPixels(canvas, mapToRgba(map, classes));
    onChange(undoStack.length > 0);
  }

  function remember() {
    undoStack = [...undoStack.slice(1 - MAX_UNDO), map.slice()];
  }

  function replace(next) {
    stroke = null;
    remember();
    map = next.slice();
    render();
  }

  function cellAt(event) {
    const box = canvas.getBoundingClientRect();
    return [
      ((event.clientX - box.left - canvas.clientLeft) / canvas.clientWidth) * GRID_SIZE,
      ((event.clientY - box.top - canvas.clientTop) / canvas.clientHeight) * GRID_SIZE,
    ];
  }

  function moveCursor(event) {
    const [x, y] = cellAt(event);
    const { radius } = brush();
    const percent = (cells) => `${(cells / GRID_SIZE) * 100}%`;
    Object.assign(cursor.style, {
      left: percent(x - radius),
      top: percent(y - radius),
      width: percent(2 * radius),
      height: percent(2 * radius),
    });
    cursor.hidden = event.pointerType === "touch";
  }

  function paintTo(event) {
    const { classIndex, radius } = brush();
    const cell = cellAt(event);
    paintSegment(map, classIndex, radius, stroke.last ?? cell, cell);
    stroke.last = cell;
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (stroke || !event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    remember();
    stroke = { pointerId: event.pointerId, last: null };
    paintTo(event);
    render();
  });
  canvas.addEventListener("pointermove", (event) => {
    moveCursor(event);
    if (stroke?.pointerId !== event.pointerId) return;
    // Fast strokes arrive as several positions per event.
    const positions = event.getCoalescedEvents?.() ?? [];
    for (const position of positions.length ? positions : [event]) paintTo(position);
    render();
  });
  for (const type of ["pointerup", "pointercancel"]) {
    canvas.addEventListener(type, (event) => {
      if (stroke?.pointerId === event.pointerId) stroke = null;
    });
  }
  // `touch-action: none` does not stop Chromium from starting a fling when a fast stroke ends, and
  // the next tap (on "Generar", say) would only stop that fling. Pointer events still arrive.
  canvas.addEventListener("touchstart", (event) => event.preventDefault(), { passive: false });
  canvas.addEventListener("pointerleave", () => {
    cursor.hidden = true;
  });

  render();
  return {
    map: () => map.slice(),
    replace,
    fill: () => replace(filledMap(brush().classIndex)),
    undo() {
      if (!undoStack.length) return;
      stroke = null;
      map = undoStack.at(-1);
      undoStack = undoStack.slice(0, -1);
      render();
    },
  };
}
