import { Engine, fetchOk, sameOriginUrl } from './engine.js';
import { parseManifest } from './manifest.js';
import { MODEL_SETS, modelsDir, noticeUrl, offeredModels, queryFor } from './models.js';
import { centreCrop } from './pixels.js';
import { Stats } from './stats.js';
import { styleLabel } from './styles.js';

// URL parameters: models=<dir> (default models/h3), manifest=<file in it> (default
// manifest.json), ep=auto|webgpu|wasm, video=<url>.
const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const video = $('source');
const output = $('output');
const outputContext = output.getContext('2d');
const input = document.createElement('canvas');
const inputContext = input.getContext('2d', { willReadFrequently: true });

let engine;
let run = null; // the active source: {stats, fresh, busy, cleanup}

const log = (event, detail = {}) => console.info('[restyle]', event, JSON.stringify(detail));

// body[data-state]: loading | ready | running | error. Tests and the benchmark read it.
function setState(state, text) {
  document.body.dataset.state = state;
  $('status').textContent = text;
}

function showError(message) {
  console.error('[restyle]', message);
  $('error').textContent = message;
  $('error').hidden = false;
}

function clearError() {
  $('error').hidden = true;
}

// ---- Model -----------------------------------------------------------------

function describeBackend({ ep, adapter, software, cpuFallbackOps, threads, reason }) {
  if (ep === 'webgpu') {
    const notes = [software ? `software, ${adapter}` : adapter];
    if (cpuFallbackOps) notes.push('some operators on CPU');
    return `WebGPU (${notes.join('; ')})`;
  }
  return `WASM (CPU, ${threads} thread${threads === 1 ? '' : 's'})${reason ? ` – ${reason}` : ''}`;
}

async function loadModel() {
  const ep = params.get('ep') ?? 'auto';
  if (!['auto', 'webgpu', 'wasm'].includes(ep)) throw new Error(`unknown ep "${ep}": use auto, webgpu or wasm`);

  const models = modelsDir(location.search);
  const dir = sameOriginUrl(`${models}/`);
  $('notice').href = noticeUrl(models); // only after the directory is known to be same-origin
  const manifest = parseManifest(await (await fetchOk(sameOriginUrl(params.get('manifest') ?? 'manifest.json', dir))).json());
  const model = await (await fetchOk(sameOriginUrl(manifest.file, dir))).arrayBuffer();
  const bytes = model.byteLength;

  engine = new Engine();
  const start = performance.now();
  const backend = await engine.load({
    model,
    inputSize: manifest.inputSize,
    styleCount: manifest.styles.length,
    ep,
  });

  for (const canvas of [input, output]) canvas.width = canvas.height = manifest.inputSize;
  $('style').replaceChildren(...manifest.styles.map((id) => new Option(styleLabel(id), id)));
  $('model-size').textContent = bytes < 1e5 ? `${(bytes / 1e3).toFixed(1)} kB` : `${(bytes / 1e6).toFixed(2)} MB`;
  $('model-size').dataset.bytes = bytes;
  $('ep').textContent = describeBackend(backend);
  $('ep').dataset.backend = JSON.stringify(backend);
  log('model loaded', { file: manifest.file, bytes, styles: manifest.styles, backend, startMs: performance.now() - start });
}

// Shows which set of models the address asks for. Choosing another one reloads the page.
function showChosenModels() {
  const select = $('models');
  select.replaceChildren(...MODEL_SETS.map(({ dir, label }) => new Option(label, dir)));
  const chosen = offeredModels(location.search);
  if (chosen) {
    select.value = chosen;
  } else {
    const custom = new Option('custom', '', true, true);
    custom.disabled = true;
    select.add(custom);
  }
}

// ---- Frame loop ------------------------------------------------------------

// Calls back once per newly presented video frame, so that a frame is never
// processed twice and the reported FPS cannot exceed the source's.
function onVideoFrame(callback) {
  if (video.requestVideoFrameCallback) {
    let handle = video.requestVideoFrameCallback(function tick() {
      handle = video.requestVideoFrameCallback(tick);
      callback();
    });
    return () => video.cancelVideoFrameCallback(handle);
  }
  let last = -1;
  let handle = requestAnimationFrame(function tick() {
    handle = requestAnimationFrame(tick);
    if (video.currentTime === last) return;
    last = video.currentTime;
    callback();
  });
  return () => cancelAnimationFrame(handle);
}

async function pump(current) {
  if (current.busy) return;
  current.busy = true;
  try {
    while (current === run && current.fresh) {
      current.fresh = false;
      const start = performance.now();
      const { x, y, side } = centreCrop(video.videoWidth, video.videoHeight);
      inputContext.drawImage(video, x, y, side, side, 0, 0, input.width, input.height);
      const { data } = inputContext.getImageData(0, 0, input.width, input.height);
      const { rgba, inferenceMs } = await engine.run(data, $('style').selectedIndex);
      if (current !== run) return;
      outputContext.putImageData(new ImageData(rgba, output.width, output.height), 0, 0);
      const now = performance.now();
      current.stats.add(now, inferenceMs);
      document.dispatchEvent(new CustomEvent('restyle:frame', { detail: { now, inferenceMs, totalMs: now - start } }));
    }
  } catch (error) {
    if (current === run) stop();
    showError(`Processing stopped: ${error.message}`);
  } finally {
    current.busy = false;
  }
}

function renderStats() {
  const { fps, latencyMs } = run?.stats.read(performance.now()) ?? {};
  $('fps').textContent = fps == null ? '–' : fps.toFixed(1);
  $('latency').textContent = latencyMs == null ? '–' : `${latencyMs.toFixed(1)} ms`;
}

// ---- Sources ---------------------------------------------------------------

function stop() {
  run?.cleanup();
  run = null;
  startToken++;
  video.pause();
  video.srcObject = null;
  video.removeAttribute('src');
  video.load();
  outputContext.clearRect(0, 0, output.width, output.height);
  document.body.classList.remove('mirrored');
  $('stop').disabled = true;
  renderStats();
  setState('ready', 'Ready. Choose a source.');
}

let startToken = 0;

/** Plays whatever `attach` puts on the <video> and starts processing it. */
async function start({ label, mirrored, attach, release }) {
  stop();
  clearError();
  const token = startToken;
  document.body.classList.toggle('mirrored', mirrored);
  try {
    attach();
    await video.play();
  } catch (error) {
    release();
    if (token !== startToken) return; // superseded by another source or by Stop
    stop();
    throw error;
  }
  if (token !== startToken) return release();

  const current = { stats: new Stats(), fresh: true, busy: false, cleanup: null };
  const cancelFrames = onVideoFrame(() => {
    current.fresh = true;
    pump(current);
  });
  current.cleanup = () => {
    cancelFrames();
    release();
  };
  run = current;
  $('stop').disabled = false;
  setState('running', `Restyling ${label}.`);
  log('source started', { label, width: video.videoWidth, height: video.videoHeight });
  pump(current);
}

const CAMERA_ERRORS = {
  NotAllowedError: 'Camera access was denied. Allow it in the browser’s site settings, or use a video file.',
  NotFoundError: 'No camera was found. You can use a video file instead.',
  NotReadableError: 'The camera is in use by another application or could not be started.',
};

async function startCamera() {
  clearError();
  if (!navigator.mediaDevices?.getUserMedia) {
    return showError('This browser cannot use the camera here (it needs HTTPS or localhost). You can use a video file instead.');
  }
  const button = $('camera');
  button.disabled = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: false,
    });
    const [track] = stream.getVideoTracks();
    track.addEventListener('ended', () => {
      if (video.srcObject !== stream) return;
      stop();
      showError('The camera was disconnected.');
    });
    await start({
      label: 'your webcam',
      mirrored: true,
      attach: () => { video.srcObject = stream; },
      release: () => stream.getTracks().forEach((t) => t.stop()),
    });
  } catch (error) {
    showError(CAMERA_ERRORS[error.name] ?? `The camera could not be started: ${error.message}`);
  } finally {
    button.disabled = false;
  }
}

async function startVideo(blob, label) {
  const url = URL.createObjectURL(blob);
  try {
    await start({
      label,
      mirrored: false,
      attach: () => { video.src = url; },
      release: () => URL.revokeObjectURL(url),
    });
  } catch (error) {
    showError(`This video could not be played: ${error.message}`);
  }
}

// ---- Start-up --------------------------------------------------------------

// `pageshow` also fires when Back restores the page with the selector as it was left.
window.addEventListener('pageshow', showChosenModels);
$('models').addEventListener('change', ({ target }) => {
  location.assign(location.pathname + queryFor(location.search, target.value));
});
$('camera').addEventListener('click', startCamera);
$('stop').addEventListener('click', stop);
$('file').addEventListener('change', ({ target }) => {
  const [file] = target.files;
  if (file) startVideo(file, file.name);
});
setInterval(renderStats, 250);

try {
  setState('loading', 'Loading the model…');
  // The whole video is fetched up front: nothing is requested once frames flow.
  const videoUrl = params.get('video');
  const [clip] = await Promise.all([
    videoUrl ? fetchOk(sameOriginUrl(videoUrl)).then((r) => r.blob()) : null,
    loadModel(),
  ]);
  for (const id of ['camera', 'file', 'style']) $(id).disabled = false;
  setState('ready', 'Ready. Choose a source.');
  if (clip) await startVideo(clip, 'the video file');
} catch (error) {
  setState('error', 'Not running.');
  showError(`The page could not start: ${error.message}`);
}
