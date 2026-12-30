// H0 figure: Gaussian noise transported to a 2D point cloud.
import { gaussianNoise } from "./random.js";
import { loadSession, ort } from "./runtime.js";
import { ortVelocity, sampleEuler } from "./sampler.js";
import { strings } from "./strings.js";

const POINTS = 1500;
const SEED = 20;
const VIEW = { xMin: -3.3, xMax: 3.3, yMin: -2.6, yMax: 2.3 };
const HOLD_NOISE_MS = 500;
const TRAVEL_MS = 2200;
const MIN_STEP_MS = 90;

function cssColor(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function drawPoints(context, points, project, radius, color, alpha) {
  context.fillStyle = color;
  context.globalAlpha = alpha;
  for (let i = 0; i < points.length; i += 2) {
    const [px, py] = project(points[i], points[i + 1]);
    context.beginPath();
    context.arc(px, py, radius, 0, 2 * Math.PI);
    context.fill();
  }
  context.globalAlpha = 1;
}

export async function createToyFigure(root) {
  const canvas = root.querySelector("canvas");
  const context = canvas.getContext("2d");
  const playButton = root.querySelector("[data-role=play]");
  const status = root.querySelector("[data-role=status]");
  const timing = root.querySelector("[data-role=timing]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  status.textContent = strings.loading;
  const [session, response] = await Promise.all([
    loadSession("models/toy2d.onnx"),
    fetch("models/toy2d.json"),
  ]);
  if (!response.ok) throw new Error(`toy2d.json: HTTP ${response.status}`);
  const meta = await response.json();
  const target = Float32Array.from(meta.target_points.flat());
  const velocity = ortVelocity({ ort, session, dims: [POINTS, 2], outputName: meta.output });
  const noise = gaussianNoise(POINTS * 2, SEED);
  // The first inference includes one-off setup; run it here so timings show the steady state.
  await velocity(noise, 0);

  let current = noise;
  let abort = new AbortController();

  function draw(points) {
    current = points;
    const ratio = devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const scale = Math.min(width / (VIEW.xMax - VIEW.xMin), height / (VIEW.yMax - VIEW.yMin));
    const project = (x, y) => [
      width / 2 + (x - (VIEW.xMin + VIEW.xMax) / 2) * scale,
      height / 2 - (y - (VIEW.yMin + VIEW.yMax) / 2) * scale,
    ];
    const radius = Math.max(1.1, scale * 0.018);
    drawPoints(context, target, project, radius * 1.6, cssColor("--target"), 0.35);
    drawPoints(context, points, project, radius, cssColor("--accent"), 0.85);
  }

  /** Resolve after `ms`, calling `frame(progress)` on every animation frame. */
  function animate(ms, signal, frame) {
    return new Promise((resolve, reject) => {
      const start = performance.now();
      const tick = (now) => {
        if (signal.aborted) return reject(signal.reason);
        const progress = Math.min(1, Math.max(0, (now - start) / ms));
        frame(progress);
        if (progress === 1) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  /**
   * Sample and animate. An Euler step is a straight segment, so interpolating between
   * consecutive states shows the path the sampler really takes.
   */
  async function run({ steps = selectedSteps(), animated = true } = {}) {
    abort.abort();
    abort = new AbortController();
    const { signal } = abort;
    playButton.textContent = strings.restart;
    timing.textContent = "";
    const stepDuration = Math.max(MIN_STEP_MS, TRAVEL_MS / steps);
    let previous = noise;
    const result = await sampleEuler({
      velocity,
      x0: noise,
      steps,
      signal,
      onStep: async ({ step, x }) => {
        signal.throwIfAborted();
        status.textContent = strings.step(step, steps);
        if (!animated) {
          if (step === steps) draw(x);
        } else if (step === 0) {
          draw(x);
          await animate(HOLD_NOISE_MS, signal, () => {});
        } else if (reducedMotion.matches) {
          draw(x);
          await animate(stepDuration, signal, () => {});
        } else {
          const from = previous;
          await animate(stepDuration, signal, (progress) =>
            draw(x.map((value, i) => from[i] + progress * (value - from[i]))),
          );
        }
        previous = x;
      },
    });
    const meanMs = result.stepMs.reduce((sum, ms) => sum + ms, 0) / steps;
    timing.textContent = strings.timing(meanMs);
    playButton.textContent = strings.play;
    return result;
  }

  function selectedSteps() {
    return Number(root.querySelector("input[name=steps]:checked").value);
  }

  function start() {
    run().catch((error) => {
      if (error.name === "AbortError") return;
      status.textContent = strings.error;
      console.error(error);
    });
  }

  playButton.addEventListener("click", start);
  for (const input of root.querySelectorAll("input[name=steps]")) {
    input.addEventListener("change", start);
  }
  new ResizeObserver(() => draw(current)).observe(canvas);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => draw(current));
  playButton.disabled = false;
  start();

  return { run, noise, target, threads: ort.env.wasm.numThreads };
}
