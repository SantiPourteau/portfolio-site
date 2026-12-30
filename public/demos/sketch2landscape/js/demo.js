// The main demo: wires the map editor, the model and the output canvas.
import { ENLARGEMENT, enlargeSharpened, sharpenAmount } from "./enlarge.js";
import { createPainter, drawPixels } from "./painter.js";
import { gaussianNoise } from "./random.js";
import { GRID_SIZE, rasterizeSketch } from "./sketch.js";
import { language, strings } from "./strings.js";
import { imageToRgba, mapToRgba } from "./tensors.js";

const FIRST_SEED = 7;
// Each state stays on screen at least this long, or a fast model would finish in a blink.
const ANIMATION_MS = 1500;
const MIN_HOLD_MS = 45;
const MAX_HOLD_MS = 350;

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function randomSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

/**
 * Whether the number of steps is worth offering. A model with a `lineage` was distilled to follow
 * straight paths (reflow), and gives practically the same image with any number of steps.
 */
export const offersSteps = (meta) => !meta.lineage;

/** One radio button drawn as a button; `swatch` is an optional color. */
function radioOption({ name, value, label, checked, swatch }) {
  const element = document.createElement("label");
  const input = Object.assign(document.createElement("input"), { type: "radio", name, value });
  input.checked = checked;
  const text = document.createElement("span");
  if (swatch) {
    const color = document.createElement("i");
    color.className = "swatch";
    color.style.background = swatch;
    text.append(color);
  }
  text.append(label);
  element.append(input, text);
  return element;
}

export async function createDemo(root) {
  const part = (role) => root.querySelector(`[data-role=${role}]`);
  const checked = (name) => root.querySelector(`input[name=${name}]:checked`).value;
  const size = part("size");
  const output = part("output");
  const generateButton = part("generate");
  const progress = part("progress");

  const [classes, examples] = await Promise.all([
    fetchJson("classes.json"),
    fetchJson("examples.json"),
  ]);
  const exampleMaps = examples.map((example) => rasterizeSketch(example, classes));
  let startingMap = exampleMaps[0];

  // Map editor

  part("brushes").append(
    ...classes
      .filter((item) => item.paintable)
      .map((item, position) =>
        radioOption({
          name: "brush",
          value: item.index,
          label: item[`label_${language}`],
          checked: position === 0,
          swatch: item.color,
        }),
      ),
  );
  const painter = createPainter({
    canvas: part("map"),
    cursor: part("cursor"),
    classes,
    initial: startingMap,
    brush: () => ({ classIndex: Number(checked("brush")), radius: Number(size.value) }),
    onChange: (canUndo) => {
      part("undo").disabled = !canUndo;
    },
  });
  part("examples").append(
    ...examples.map((example, index) => {
      const button = Object.assign(document.createElement("button"), { type: "button" });
      const thumbnail = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
      drawPixels(thumbnail, mapToRgba(exampleMaps[index], classes));
      button.append(thumbnail, example[`title_${language}`]);
      button.addEventListener("click", () => {
        startingMap = exampleMaps[index];
        painter.replace(startingMap);
      });
      return button;
    }),
  );
  part("fill").addEventListener("click", painter.fill);
  part("undo").addEventListener("click", painter.undo);
  part("reset").addEventListener("click", () => painter.replace(startingMap));

  // Generation

  let seed = FIRST_SEED;
  let model = null;
  let imageSize;
  // Whether the image is smaller than its place on the page, and so shown enlarged and sharpened.
  // Decided here alone: the caption is told.
  let enlarged;
  // The image on the canvas, as the model gave it.
  let shown = null;
  let abort = new AbortController();
  let running = Promise.resolve();

  /** Draw an image of the model; if it is shown enlarged, with `amount` of the unsharp mask. */
  function show(x, amount) {
    // Only the pixels drawn are enlarged and sharpened: `x` stays as the model gave it.
    shown = x;
    const rgba = imageToRgba(x);
    drawPixels(output, enlarged ? enlargeSharpened(rgba, amount) : rgba);
  }

  /** Noise for the current seed, at the size of the model. */
  const freshNoise = () => gaussianNoise(3 * imageSize * imageSize, seed);

  /** Prepare the output for images of `size` px. It takes the same room for every size. */
  function setImageSize(size) {
    imageSize = size;
    const place = output.clientWidth;
    enlarged = size < place;
    // One canvas pixel per pixel drawn; the browser fits the canvas to its place on the page.
    const side = enlarged ? size * ENLARGEMENT : size;
    Object.assign(output, { width: side, height: side });
    part("caption").textContent = strings.outputCaption(size, place / size, enlarged);
    output.setAttribute("aria-label", strings.outputCanvasLabel(size));
    // The noise that a run would start from: its step 0, which gets none of the mask.
    show(freshNoise(), sharpenAmount(0, 1));
  }

  function setState(state, text) {
    root.dataset.state = state;
    part("state").textContent = text;
  }

  function fail(error) {
    setState("error", strings.demoError);
    part("step").textContent = "";
    console.error(error);
  }

  async function run(signal) {
    // Taken now: the visitor may keep painting while the image is generated.
    const map = painter.map();
    const steps = Number(checked("landscape-steps"));
    if (checked("noise") === "new") seed = randomSeed();
    const hold = Math.min(MAX_HOLD_MS, Math.max(MIN_HOLD_MS, ANIMATION_MS / steps));
    let shownAt = -Infinity;
    setState("running", strings.running);
    part("timing").textContent = "";
    Object.assign(progress, { max: steps, value: 0 });
    const result = await model.sample({
      map,
      noise: freshNoise(),
      steps,
      signal,
      onStep: async ({ step, x, ms }) => {
        await sleep(Math.max(0, shownAt + hold - performance.now()));
        signal.throwIfAborted();
        show(x, sharpenAmount(step, steps));
        shownAt = performance.now();
        progress.value = step;
        part("step").textContent = strings.step(step, steps);
        if (step > 0) part("timing").textContent = strings.timing(ms);
      },
    });
    const total = result.stepMs.reduce((sum, ms) => sum + ms, 0);
    part("timing").textContent = strings.totalTiming(total / steps, total);
    setState("done", strings.done);
    return { ...result, seed, steps, map };
  }

  /** Cancel whatever is running and start again. Resolves to null if cancelled itself. */
  function generate() {
    abort.abort();
    abort = new AbortController();
    const { signal } = abort;
    const previous = running;
    const current = (async () => {
      // An inference in progress cannot be interrupted, only waited for.
      await previous;
      try {
        signal.throwIfAborted();
        return await run(signal);
      } catch (error) {
        if (!signal.aborted) fail(error);
        return null;
      }
    })();
    running = current;
    return current;
  }

  async function loadGenerator() {
    setState("loading", strings.loading);
    // Imported here so that painting works even if the runtime is missing.
    const { imageSizeOf, loadModel, loadSidecar } = await import("./landscape-model.js");
    let meta;
    try {
      meta = await loadSidecar(classes);
    } catch (error) {
      if (error.name !== "ModelMissingError") throw error;
      setState("missing", strings.modelMissing);
      console.info("models/landscape.json is missing: run `uv run s2l flow-export`");
      return;
    }
    if (imageSizeOf(meta) !== imageSize) setImageSize(imageSizeOf(meta));
    part("steps").append(
      ...meta.sampling.step_options.map((steps) =>
        radioOption({
          name: "landscape-steps",
          value: steps,
          label: String(steps),
          checked: steps === meta.sampling.steps,
        }),
      ),
    );
    part("steps").hidden = !offersSteps(meta);
    part("settings").classList.remove("pending");
    setState("loading", strings.loadingLandscape(meta.onnx_bytes));
    progress.max = meta.onnx_bytes;
    model = await loadModel(meta, {
      onProgress: (bytes) => {
        progress.value = bytes;
        part("step").textContent = strings.downloaded(bytes, meta.onnx_bytes);
      },
    });
    part("step").textContent = "";
    progress.value = 0;
    generateButton.disabled = false;
    generateButton.addEventListener("click", generate);
    setState("ready", strings.ready);
  }

  setImageSize(GRID_SIZE);
  const ready = loadGenerator().catch(fail);
  // `image` is a copy of the image on the canvas as the model gave it, not as it is drawn.
  return { painter, generate, ready, model: () => model, image: () => shown.slice() };
}
