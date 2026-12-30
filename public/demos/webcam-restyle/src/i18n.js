// Every text a visitor reads, in English and in Spanish, with the same facts in both.
// `?lang=es` gives Spanish; anything else gives English. tests/unit.test.mjs checks that the two
// dictionaries have the same keys, so a string added to one must be added to the other.
//
// Strings with a `data-i18n` or `data-i18n-aria` attribute in index.html are named by their path
// here (for example `errors.cameraDenied`). Texts that depend on a value are functions.

export const LANGUAGES = ['en', 'es'];
export const DEFAULT_LANGUAGE = 'en';

/** The language a query string asks for: `es` for `?lang=es`, English otherwise. */
export function pickLanguage(search) {
  const asked = (new URLSearchParams(search).get('lang') ?? '').trim().toLowerCase();
  return asked === 'es' || asked.startsWith('es-') ? 'es' : DEFAULT_LANGUAGE;
}

const en = {
  locale: 'en-US',
  title: 'Webcam restyle',
  privacyLead: 'Your image never leaves this device.',
  privacyRest: 'Every frame is processed inside your browser; nothing is uploaded or stored.',

  stepSource: '1. Choose a source',
  useWebcam: 'Use webcam',
  sampleClip: 'Try a sample clip',
  videoFile: 'Or a video file',
  stop: 'Stop',
  sampleNote: 'The people in the sample clip are synthetic: they were generated for this project and are not photos of anyone.',

  stepStyle: '2. Choose a style',
  stylesGroup: 'Style',
  showMoreStyles: (count) => `Show the ${count} styles that did not come out as well`,
  hideMoreStyles: 'Hide the styles that did not come out as well',

  stepCompare: '3. Compare source and result',
  source: 'Source',
  restyled: 'Restyled',
  sourceAria: 'Source video',
  outputAria: 'Restyled video',

  runningTitle: 'What is running',
  runningModel: 'Model',
  runningStyle: 'Style',
  runningOn: 'Runs on',
  parameters: (count) => `${count} parameters`,
  runningSize: 'Size',
  measuredTitle: 'Measured on this device',
  fps: 'Frames per second',
  latency: 'Inference latency (average)',

  moreOptions: 'More options',
  modelLabel: 'Model',
  modelReloadNote: 'Changing the model reloads the page, and the source has to be chosen again.',
  customModel: 'custom',
  noticeLink: 'Model licence and use restrictions',

  models: {
    'models/v2': 'Six styles (larger model)',
    'models/h3': 'Four styles (small model)',
  },
  // What limits each model. Only facts recorded in HANDOFF.md and README.md.
  modelNotes: {
    'models/v2': (parameters) =>
      `One small network (${parameters} parameters) draws all six styles. It learned by copying the drawings of a teacher: a diffusion model for four of the styles and a fixed rule for the other two. It was trained only on synthetic people and has not been measured with a real camera. In some styles it falls short of its teacher, and in others the teacher itself is the limit; the write-up on the site explains where.`,
    'models/h3': (parameters) =>
      `One small network (${parameters} parameters) draws these four styles. It has only been tested on synthetic portraits, never on a real webcam, and its anime style did not reach the style.`,
  },
  // What each style id is called. The labels of the four-style model say what it really draws;
  // the others say what the style is meant to be. A style without a label shows its id.
  styles: {
    pencil_sketch: 'Pencil sketch',
    anime: 'Soft paint (anime attempt, did not reach the style)',
    pixel_art: 'Pixel blocks',
    comic: 'Ink outlines (comic)',
    oil_painting: 'Oil painting',
    watercolor: 'Watercolour and ink',
    woodblock: 'Woodblock print',
    clay: 'Clay figure',
    neon: 'Neon light',
    flat_cartoon: 'Flat cartoon',
    pencil_drawing: 'Pencil drawing',
    marble_statue: 'Marble statue',
    charcoal_sketch: 'Charcoal sketch',
    ink_watercolor: 'Ink and watercolour',
    oil_dabs: 'Oil painting',
    marble_bust: 'Marble statue',
    cel_cartoon: 'Cartoon',
    pop_art: 'Pop art',
    blueprint: 'Blueprint',
  },

  status: {
    loading: 'Loading the model…',
    ready: 'Ready. Choose a source.',
    running: (source) => `Restyling ${source}.`,
    stopped: 'Not running.',
  },
  sources: {
    webcam: 'your webcam',
    sample: 'the sample clip',
    file: 'the video file',
  },

  backend: {
    webgpu: (notes) => `WebGPU (${notes})`,
    wasm: (threads) => `WASM (CPU, ${threads} thread${threads === 1 ? '' : 's'})`,
    software: 'software',
    cpuOps: 'some operators on CPU',
    // Keyed by the reason the inference worker gives.
    reasons: {
      'WebGPU not available': 'WebGPU not available',
      'only software WebGPU available': 'only software WebGPU available',
      'WebGPU failed to start': 'WebGPU failed to start',
    },
  },
  fallback: (reason) =>
    `WebGPU could not be used here (${reason}), so the model runs on the CPU of this device instead. To use the graphics card, open the page in a browser with WebGPU turned on.`,

  errors: {
    pageStart: (detail) =>
      `The model did not load, so the page could not start (${detail}). Reload the page; if it fails again, try another browser.`,
    processing: (detail) => `Processing stopped: ${detail}. Choose a source to start again.`,
    cameraDenied:
      'Camera access was denied. Allow it in the browser’s site settings and press “Use webcam” again, or try the sample clip or a video file.',
    cameraNotFound:
      'No camera was found. Connect one and press “Use webcam” again, or try the sample clip or a video file.',
    cameraBusy:
      'The camera is in use by another application or could not be started. Close the other application and try again, or try the sample clip.',
    cameraUnsupported:
      'This browser cannot use the camera here (it needs HTTPS or localhost). The sample clip and video files still work.',
    cameraOther: (detail) => `The camera could not be started: ${detail}. Try the sample clip or a video file.`,
    cameraDisconnected: 'The camera was disconnected. Choose a source to start again.',
    video: (detail) => `This video could not be played: ${detail}. Try another file, or the sample clip.`,
    sample: (detail) => `The sample clip could not be loaded: ${detail}. Try again, or use a video file.`,
  },
};

/** @typedef {typeof en} Strings */

/** @type {Strings} */
const es = {
  locale: 'es-AR',
  title: 'Estilos para la webcam',
  privacyLead: 'La imagen nunca sale de este dispositivo.',
  privacyRest: 'Cada cuadro se procesa dentro del navegador; no se sube ni se guarda nada.',

  stepSource: '1. Elegir una fuente',
  useWebcam: 'Usar webcam',
  sampleClip: 'Probar un clip de ejemplo',
  videoFile: 'O un archivo de video',
  stop: 'Detener',
  sampleNote: 'Las personas del clip de ejemplo son sintéticas: se generaron para este proyecto y no son fotos de nadie.',

  stepStyle: '2. Elegir un estilo',
  stylesGroup: 'Estilo',
  showMoreStyles: (count) => `Mostrar los ${count} estilos que no salieron tan bien`,
  hideMoreStyles: 'Ocultar los estilos que no salieron tan bien',

  stepCompare: '3. Comparar la fuente y el resultado',
  source: 'Fuente',
  restyled: 'Con estilo',
  sourceAria: 'Video de la fuente',
  outputAria: 'Video con estilo',

  runningTitle: 'Qué está corriendo',
  runningModel: 'Modelo',
  runningStyle: 'Estilo',
  runningOn: 'Corre en',
  parameters: (count) => `${count} parámetros`,
  runningSize: 'Tamaño',
  measuredTitle: 'Medido en este dispositivo',
  fps: 'Cuadros por segundo',
  latency: 'Latencia de inferencia (promedio)',

  moreOptions: 'Más opciones',
  modelLabel: 'Modelo',
  modelReloadNote: 'Cambiar de modelo recarga la página, y hay que volver a elegir la fuente.',
  customModel: 'otro',
  noticeLink: 'Licencia del modelo y restricciones de uso',

  models: {
    'models/v2': 'Seis estilos (modelo más grande)',
    'models/h3': 'Cuatro estilos (modelo chico)',
  },
  modelNotes: {
    'models/v2': (parameters) =>
      `Una sola red chica (${parameters} parámetros) dibuja los seis estilos. Aprendió copiando los dibujos de un maestro: un modelo de difusión en cuatro de los estilos y una regla fija en los otros dos. Se entrenó solo con personas sintéticas y no se midió con una cámara real. En algunos estilos no llega a su maestro y en otros el límite es el maestro mismo; el texto del sitio explica dónde.`,
    'models/h3': (parameters) =>
      `Una sola red chica (${parameters} parámetros) dibuja estos cuatro estilos. Solo se probó con retratos sintéticos, nunca con una webcam real, y su estilo anime no llegó al estilo.`,
  },
  styles: {
    pencil_sketch: 'Dibujo a lápiz',
    anime: 'Pintura suave (intento de anime, no llegó al estilo)',
    pixel_art: 'Bloques de píxeles',
    comic: 'Contornos de tinta (cómic)',
    oil_painting: 'Pintura al óleo',
    watercolor: 'Acuarela y tinta',
    woodblock: 'Grabado en madera',
    clay: 'Figura de arcilla',
    neon: 'Luz de neón',
    flat_cartoon: 'Dibujo animado plano',
    pencil_drawing: 'Dibujo a lápiz',
    marble_statue: 'Estatua de mármol',
    charcoal_sketch: 'Carbonilla',
    ink_watercolor: 'Tinta y acuarela',
    oil_dabs: 'Pintura al óleo',
    marble_bust: 'Estatua de mármol',
    cel_cartoon: 'Dibujo animado',
    pop_art: 'Arte pop',
    blueprint: 'Plano técnico',
  },

  status: {
    loading: 'Cargando el modelo…',
    ready: 'Listo. Elegir una fuente.',
    running: (source) => `Aplicando el estilo sobre ${source}.`,
    stopped: 'Sin correr.',
  },
  sources: {
    webcam: 'la webcam',
    sample: 'el clip de ejemplo',
    file: 'el archivo de video',
  },

  backend: {
    webgpu: (notes) => `WebGPU (${notes})`,
    wasm: (threads) => `WASM (CPU, ${threads} ${threads === 1 ? 'hilo' : 'hilos'})`,
    software: 'por software',
    cpuOps: 'algunas operaciones en CPU',
    reasons: {
      'WebGPU not available': 'WebGPU no disponible',
      'only software WebGPU available': 'solo hay WebGPU por software',
      'WebGPU failed to start': 'WebGPU no pudo arrancar',
    },
  },
  fallback: (reason) =>
    `Acá no se pudo usar WebGPU (${reason}), así que el modelo corre en la CPU de este dispositivo. Para usar la placa de video, abrir la página en un navegador con WebGPU activado.`,

  errors: {
    pageStart: (detail) =>
      `El modelo no cargó y la página no pudo arrancar (${detail}). Recargar la página; si vuelve a fallar, probar con otro navegador.`,
    processing: (detail) => `El procesamiento se detuvo: ${detail}. Elegir una fuente para volver a empezar.`,
    cameraDenied:
      'Se denegó el acceso a la cámara. Se puede permitir en la configuración del sitio en el navegador y volver a tocar «Usar webcam», o probar el clip de ejemplo o un archivo de video.',
    cameraNotFound:
      'No se encontró ninguna cámara. Se puede conectar una y volver a tocar «Usar webcam», o probar el clip de ejemplo o un archivo de video.',
    cameraBusy:
      'Otra aplicación está usando la cámara, o no se pudo iniciar. Cerrar la otra aplicación y probar de nuevo, o probar el clip de ejemplo.',
    cameraUnsupported:
      'Este navegador no puede usar la cámara acá (hace falta HTTPS o localhost). El clip de ejemplo y los archivos de video funcionan igual.',
    cameraOther: (detail) => `No se pudo iniciar la cámara: ${detail}. Probar el clip de ejemplo o un archivo de video.`,
    cameraDisconnected: 'La cámara se desconectó. Elegir una fuente para volver a empezar.',
    video: (detail) => `No se pudo reproducir este video: ${detail}. Probar con otro archivo o con el clip de ejemplo.`,
    sample: (detail) => `No se pudo cargar el clip de ejemplo: ${detail}. Probar de nuevo o usar un archivo de video.`,
  },
};

/** @type {Record<'en' | 'es', Strings>} */
export const STRINGS = { en, es };

/** The entry at a dotted path such as `errors.cameraDenied`, or undefined. */
export const lookup = (strings, path) => path.split('.').reduce((node, key) => node?.[key], strings);
