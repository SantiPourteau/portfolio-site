import { Engine, fetchOk, sameOriginUrl } from './engine.js';
import { lookup, pickLanguage, STRINGS } from './i18n.js';
import { parseManifest } from './manifest.js';
import { MODEL_SETS, modelsDir, noticeUrl, offeredModels, queryFor } from './models.js';
import { centreCrop } from './pixels.js';
import { sampleClip } from './sample.js';
import { Stats } from './stats.js';
import { splitStyles, styleLabel } from './styles.js';

// URL parameters: lang=es|en (default en), models=<dir> (default models/v2), manifest=<file in it>
// (default manifest.json), ep=auto|webgpu|wasm, video=<url>.
const params = new URLSearchParams(location.search);
const lang = pickLanguage(location.search);
const t = STRINGS[lang];
const $ = (id) => document.getElementById(id);
const video = $('source');
const output = $('output');
const outputContext = output.getContext('2d');
const input = document.createElement('canvas');
const inputContext = input.getContext('2d', { willReadFrequently: true });

let engine;
let run = null; // the active source: {stats, fresh, busy, cleanup}
let styles = []; // style ids in the manifest's one-hot order
let styleIndex = 0; // the chosen one

const log = (event, detail = {}) => console.info('[restyle]', event, JSON.stringify(detail));

const number = (value, digits = 0) =>
  new Intl.NumberFormat(t.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: digits === 0 }).format(value);

/** Puts the page in the chosen language: the document, and every element that names a string. */
function translatePage() {
  document.documentElement.lang = lang;
  document.title = t.title;
  for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = lookup(t, element.dataset.i18n);
  for (const element of document.querySelectorAll('[data-i18n-aria]')) element.setAttribute('aria-label', lookup(t, element.dataset.i18nAria));
}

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
    const notes = [software ? `${t.backend.software}, ${adapter}` : adapter];
    if (cpuFallbackOps) notes.push(t.backend.cpuOps);
    return t.backend.webgpu(notes.join('; '));
  }
  return `${t.backend.wasm(threads)}${reason ? ` – ${backendReason(reason)}` : ''}`;
}

const backendReason = (reason) => t.backend.reasons[reason] ?? reason;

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
  showStyles(manifest.styles);

  // What is running: the model's facts come from its manifest and from the file itself.
  const parameters = manifest.parameters === null ? null : number(manifest.parameters);
  $('running-model').textContent = t.models[models] ?? models;
  $('model-parameters').textContent = parameters === null ? '' : `${t.parameters(parameters)}, `;
  $('model-size').textContent = bytes < 1e5 ? `${number(bytes / 1e3, 1)} kB` : `${number(bytes / 1e6, 2)} MB`;
  $('model-size').dataset.bytes = bytes;
  $('ep').textContent = describeBackend(backend);
  $('ep').dataset.backend = JSON.stringify(backend);
  const note = parameters === null ? null : t.modelNotes[models]?.(parameters);
  $('model-note').textContent = note ?? '';
  $('model-note').hidden = !note;
  if (backend.ep !== 'webgpu' && backend.reason) {
    $('info').textContent = t.fallback(backendReason(backend.reason));
    $('info').hidden = false;
  }
  log('model loaded', { file: manifest.file, bytes, styles: manifest.styles, backend, startMs: performance.now() - start });
}

// Shows which set of models the address asks for. Choosing another one reloads the page.
function showChosenModels() {
  const select = $('models');
  select.replaceChildren(...MODEL_SETS.map(({ dir }) => new Option(t.models[dir] ?? dir, dir)));
  const chosen = offeredModels(location.search);
  if (chosen) {
    select.value = chosen;
  } else {
    const custom = new Option(t.customModel, '', true, true);
    custom.disabled = true;
    select.add(custom);
  }
}

// ---- Styles ----------------------------------------------------------------

function chooseStyle(id) {
  styleIndex = styles.indexOf(id);
  document.body.dataset.style = id; // read by the tests
  $('running-style').textContent = styleLabel(id, lang);
  const radio = [...$('styles').querySelectorAll('input')].find((element) => element.value === id);
  if (radio) radio.checked = true;
}

/** One radio button per style of the manifest; those that are not featured start hidden. */
function showStyles(ids) {
  styles = ids;
  const { featured, rest } = splitStyles(ids);
  const chips = ids.map((id) => {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    const text = document.createElement('span');
    label.className = 'chip';
    label.hidden = rest.includes(id);
    Object.assign(radio, { type: 'radio', name: 'style', value: id });
    radio.addEventListener('change', () => chooseStyle(id));
    text.textContent = styleLabel(id, lang);
    label.append(radio, text);
    return label;
  });
  $('styles').replaceChildren(...chips);
  chooseStyle(featured[0]);

  const more = $('more-styles');
  more.hidden = rest.length === 0;
  more.textContent = t.showMoreStyles(rest.length);
  more.addEventListener('click', () => {
    const open = more.getAttribute('aria-expanded') !== 'true';
    more.setAttribute('aria-expanded', String(open));
    more.textContent = open ? t.hideMoreStyles : t.showMoreStyles(rest.length);
    chips.forEach((chip, i) => { chip.hidden = !open && rest.includes(ids[i]); });
    if (!open && rest.includes(ids[styleIndex])) chooseStyle(featured[0]); // the chosen one was hidden
  });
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
      const { rgba, inferenceMs } = await engine.run(data, styleIndex);
      if (current !== run) return;
      outputContext.putImageData(new ImageData(rgba, output.width, output.height), 0, 0);
      const now = performance.now();
      current.stats.add(now, inferenceMs);
      document.dispatchEvent(new CustomEvent('restyle:frame', { detail: { now, inferenceMs, totalMs: now - start } }));
    }
  } catch (error) {
    if (current === run) stop();
    showError(t.errors.processing(error.message));
  } finally {
    current.busy = false;
  }
}

function renderStats() {
  const { fps, latencyMs } = run?.stats.read(performance.now()) ?? {};
  $('fps').textContent = fps == null ? '–' : number(fps, 1);
  $('latency').textContent = latencyMs == null ? '–' : `${number(latencyMs, 1)} ms`;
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
  setState('ready', t.status.ready);
}

let startToken = 0;

/** Plays whatever `attach` puts on the <video> and starts processing it. */
async function start({ label, mirrored, attach, release, fromVisitor = true }) {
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
  setState('running', t.status.running(label));
  // In one column the views are below the controls: bring them up when the visitor starts a source.
  if (fromVisitor && !matchMedia('(min-width: 52rem)').matches) $('step-compare').scrollIntoView();
  log('source started', { label, width: video.videoWidth, height: video.videoHeight });
  pump(current);
}

const CAMERA_ERRORS = {
  NotAllowedError: t.errors.cameraDenied,
  NotFoundError: t.errors.cameraNotFound,
  NotReadableError: t.errors.cameraBusy,
};

async function startCamera() {
  clearError();
  if (!navigator.mediaDevices?.getUserMedia) return showError(t.errors.cameraUnsupported);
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
      showError(t.errors.cameraDisconnected);
    });
    await start({
      label: t.sources.webcam,
      mirrored: true,
      attach: () => { video.srcObject = stream; },
      release: () => stream.getTracks().forEach((track) => track.stop()),
    });
  } catch (error) {
    showError(CAMERA_ERRORS[error.name] ?? t.errors.cameraOther(error.message));
  } finally {
    button.disabled = false;
  }
}

async function startVideo(blob, label, fromVisitor = true) {
  const url = URL.createObjectURL(blob);
  try {
    await start({
      label,
      fromVisitor,
      mirrored: false,
      attach: () => { video.src = url; },
      release: () => URL.revokeObjectURL(url),
    });
  } catch (error) {
    showError(t.errors.video(error.message));
  }
}

// The clip of synthetic people. Like `?video=`, it is fetched whole before any frame flows.
async function startSample() {
  clearError();
  const button = $('sample');
  button.disabled = true;
  let clip;
  try {
    clip = await (await fetchOk(sameOriginUrl(sampleClip((type) => video.canPlayType(type))))).blob();
  } catch (error) {
    return showError(t.errors.sample(error.message));
  } finally {
    button.disabled = false;
  }
  await startVideo(clip, t.sources.sample);
}

// ---- Start-up --------------------------------------------------------------

translatePage();
// `pageshow` also fires when Back restores the page with the selector as it was left.
window.addEventListener('pageshow', showChosenModels);
$('models').addEventListener('change', ({ target }) => {
  location.assign(location.pathname + queryFor(location.search, target.value)); // keeps `lang`
});
$('camera').addEventListener('click', startCamera);
$('sample').addEventListener('click', startSample);
$('stop').addEventListener('click', stop);
$('file').addEventListener('change', ({ target }) => {
  const [file] = target.files;
  if (file) startVideo(file, file.name);
});
setInterval(renderStats, 250);

try {
  setState('loading', t.status.loading);
  // The whole video is fetched up front: nothing is requested once frames flow.
  const videoUrl = params.get('video');
  const [clip] = await Promise.all([
    videoUrl ? fetchOk(sameOriginUrl(videoUrl)).then((r) => r.blob()) : null,
    loadModel(),
  ]);
  for (const id of ['camera', 'sample', 'file']) $(id).disabled = false;
  setState('ready', t.status.ready);
  if (clip) await startVideo(clip, t.sources.file, false); // not asked for by the visitor: no scrolling
} catch (error) {
  setState('error', t.status.stopped);
  showError(t.errors.pageStart(error.message));
}
