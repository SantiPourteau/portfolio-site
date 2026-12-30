// Every UI string lives here, in both languages, except the names of classes and examples, which
// come with their data (`label_es`, `title_en`...). Elements with data-text="key" are filled in at
// load time; data-label="key" sets the accessible name.
function numbersIn(locale) {
  const format = (value, options) => value.toLocaleString(locale, options);
  return {
    decimal: (value, digits) => format(value, { maximumFractionDigits: digits }),
    megabytes: (bytes) =>
      format(bytes / 1e6, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  };
}

const es = numbersIn("es-AR");
const en = numbersIn("en-US");

export const texts = {
  es: {
    pageTitle: "Del boceto al paisaje",
    demoIntro:
      "Pintá un mapa tosco (cielo arriba, agua abajo, lo que quieras) y una red neuronal chica lo convierte en un paisaje. Empieza con puro ruido y lo va ordenando paso a paso, a la vista.",
    privacy: "Todo corre en tu dispositivo. Lo que pintás no se sube a ningún lado.",
    examplesLabel: "Empezá con un ejemplo",
    mapTitle: "Tu mapa",
    mapCanvasLabel: "Mapa para pintar con el puntero. Cada color es un tipo de terreno.",
    brushesLabel: "Pincel",
    sizeLabel: "Tamaño del pincel",
    fill: "Llenar todo",
    undo: "Deshacer",
    reset: "Reiniciar",
    outputTitle: "Paisaje generado",
    outputCanvasLabel: (size) => `Imagen generada de ${size} por ${size} píxeles.`,
    // `enlarged` is decided by the demo, once: an image smaller than its place is enlarged and
    // sharpened (enlarge.js) and any other is drawn as it is. `factor` is only the number to
    // print, and is left out when it would read as 1.
    outputCaption: (size, factor, enlarged) => {
      const times = es.decimal(factor, 1);
      const by = times === "1" ? "" : ` ${times} veces`;
      const shown = enlarged ? `ampliada${by} y enfocada` : "sin ampliar";
      return `Imagen de ${size} × ${size} píxeles, ${shown}.`;
    },
    generate: "Generar",
    noiseLabel: "Ruido inicial",
    noiseNew: "Nuevo",
    noiseSame: "El mismo",
    noiseHint: "Con el mismo ruido podés cambiar el mapa y comparar.",
    loadingLandscape: (bytes) => `Cargando el modelo (${es.megabytes(bytes)} MB)…`,
    downloaded: (bytes, total) => `${es.megabytes(bytes)} de ${es.megabytes(total)} MB`,
    modelMissing: "El modelo todavía no está publicado. Podés pintar, pero no generar.",
    ready: "Listo para generar.",
    running: "Generando…",
    done: "Terminado.",
    demoError: "Algo falló al cargar o ejecutar el modelo. Probá recargar la página.",
    // Only the network: the animation holds every step on screen for longer.
    totalTiming: (mean, total) =>
      `${es.decimal(mean, 0)} ms por paso, ${es.decimal(total / 1000, 2)} s de cálculo`,
    aboutTitle: "Datos, licencias y créditos",
    dataSource:
      "El modelo parte de otro modelo entrenado con fotos de COCO 2017 y de Open Images, y se ajustó con imágenes generadas por ese modelo a partir de los mapas de esas fotos y, en cerca de la mitad de los casos, de sus colores.",
    dataLicenses:
      "Según los metadatos de esos conjuntos, las fotos son CC BY 2.0, CC BY-SA 2.0 o «sin restricciones de copyright conocidas». Esas licencias no se verificaron foto por foto en Flickr.",
    dataMaps:
      "Los mapas de las fotos de COCO salen de sus anotaciones panópticas (COCO Consortium, CC BY 4.0). Las fotos de Open Images se eligieron con las etiquetas del conjunto (Google LLC, CC BY 4.0), y sus mapas los hizo un modelo de terceros (DETR), usado sin conexión, que no forma parte de lo publicado.",
    dataPeople:
      "Las fotos de entrenamiento incluyen personas: en el conjunto base de COCO, cerca de dos tercios tienen alguna, chica dentro de la imagen; en el resto no se midió. La página no tiene pincel para dibujarlas.",
    creditsIntro:
      "Listas de fotos, con la URL, la licencia y, cuando el conjunto lo informa, el autor de cada una. Incluyen también 1.191 fotos que no se usaron para entrenar; la columna «split» lo indica:",
    creditsCoco: "fotos de COCO (CSV)",
    creditsOpenImages: "fotos de Open Images (CSV)",
    weightsLicense: "Los pesos del modelo de paisajes se publican bajo la licencia",
    authorship:
      "El código lo escribieron agentes de IA trabajando de forma autónoma, con el objetivo y los límites que fijó Santiago Pourteau. Él no auditó el código.",
    toyTitle: "Cómo el ruido se vuelve forma",
    toyIntro:
      "Cada punto arranca en un lugar al azar. En cada paso, una red neuronal chica le dice hacia dónde moverse, y los puntos terminan dibujando un paisaje. Con un solo paso se amontonan en el centro; con unos pocos el dibujo sale borroso, y con más aparecen las formas.",
    stepsLabel: "Cantidad de pasos",
    play: "Reproducir",
    restart: "Reiniciar",
    canvasLabel:
      "Animación: puntos de ruido que se mueven paso a paso hasta formar un sol, dos montañas y dos olas.",
    legendPoints: "Puntos generados",
    legendTarget: "Forma objetivo",
    loading: "Cargando el modelo…",
    error: "No se pudo cargar el modelo.",
    step: (step, steps) => `Paso ${step} de ${steps}`,
    timing: (ms) => `${es.decimal(ms, 1)} ms por paso`,
  },
  en: {
    pageTitle: "From sketch to landscape",
    demoIntro:
      "Paint a rough map (sky above, water below, whatever you like) and a small neural network turns it into a landscape. It starts from pure noise and sorts it out step by step, in plain view.",
    privacy: "Everything runs on your device. What you paint is not uploaded anywhere.",
    examplesLabel: "Start from an example",
    mapTitle: "Your map",
    mapCanvasLabel: "Map to paint with the pointer. Each color is a type of terrain.",
    brushesLabel: "Brush",
    sizeLabel: "Brush size",
    fill: "Fill all",
    undo: "Undo",
    reset: "Reset",
    outputTitle: "Generated landscape",
    outputCanvasLabel: (size) => `Generated image, ${size} by ${size} pixels.`,
    outputCaption: (size, factor, enlarged) => {
      const times = en.decimal(factor, 1);
      const by = times === "1" ? "" : ` ${times} times`;
      const shown = enlarged ? `enlarged${by} and sharpened` : "not enlarged";
      return `Image of ${size} × ${size} pixels, ${shown}.`;
    },
    generate: "Generate",
    noiseLabel: "Starting noise",
    noiseNew: "New",
    noiseSame: "Same",
    noiseHint: "With the same noise you can change the map and compare.",
    loadingLandscape: (bytes) => `Loading the model (${en.megabytes(bytes)} MB)…`,
    downloaded: (bytes, total) => `${en.megabytes(bytes)} of ${en.megabytes(total)} MB`,
    modelMissing: "The model is not published yet. You can paint, but not generate.",
    ready: "Ready to generate.",
    running: "Generating…",
    done: "Done.",
    demoError: "Something failed while loading or running the model. Try reloading the page.",
    totalTiming: (mean, total) =>
      `${en.decimal(mean, 0)} ms per step, ${en.decimal(total / 1000, 2)} s of computation`,
    aboutTitle: "Data, licenses and credits",
    dataSource:
      "The model starts from another model trained on photos from COCO 2017 and Open Images, and was fine-tuned on images that model generated from the maps of those photos and, in about half the cases, their colors.",
    dataLicenses:
      "According to the metadata of those datasets, the photos are CC BY 2.0, CC BY-SA 2.0 or “no known copyright restrictions”. Those licenses were not verified photo by photo on Flickr.",
    dataMaps:
      "The maps of the COCO photos come from its panoptic annotations (COCO Consortium, CC BY 4.0). The Open Images photos were selected with the labels of the dataset (Google LLC, CC BY 4.0), and their maps were made by a third-party model (DETR), used offline, which is not part of what is published.",
    dataPeople:
      "The training photos include people: in the base COCO set, about two thirds have at least one, small within the image; in the rest this was not measured. The page has no brush for drawing them.",
    creditsIntro:
      "Lists of photos, with the URL, the license and, when the dataset provides it, the author of each one. They also include 1,191 photos that were not used for training; the “split” column tells which:",
    creditsCoco: "COCO photos (CSV)",
    creditsOpenImages: "Open Images photos (CSV)",
    weightsLicense: "The weights of the landscape model are published under the license",
    authorship:
      "The code was written by AI agents working autonomously, with the goal and the limits set by Santiago Pourteau. He did not audit the code.",
    toyTitle: "How noise becomes shape",
    toyIntro:
      "Each point starts at a random place. At every step, a small neural network tells it where to move, and the points end up drawing a landscape. With a single step they pile up in the center; with a few the drawing is blurry, and with more the shapes appear.",
    stepsLabel: "Number of steps",
    play: "Play",
    restart: "Restart",
    canvasLabel:
      "Animation: points of noise that move step by step until they form a sun, two mountains and two waves.",
    legendPoints: "Generated points",
    legendTarget: "Target shape",
    loading: "Loading the model…",
    error: "The model could not be loaded.",
    step: (step, steps) => `Step ${step} of ${steps}`,
    timing: (ms) => `${en.decimal(ms, 1)} ms per step`,
  },
};

/** The language of `?lang=`, else that of `<html lang>`, else Spanish. */
export function chooseLanguage(search, htmlLang) {
  const wanted = [new URLSearchParams(search).get("lang"), htmlLang];
  const codes = wanted.map((value) => value?.toLowerCase().split("-")[0]);
  return codes.find((code) => Object.hasOwn(texts, code ?? "")) ?? "es";
}

// Node, where the tests run, has neither a location nor a document.
export const language = chooseLanguage(
  globalThis.location?.search,
  globalThis.document?.documentElement.lang,
);
export const strings = texts[language];

export function applyStrings(root = document) {
  for (const element of root.querySelectorAll("[data-text]")) {
    element.textContent = strings[element.dataset.text];
  }
  for (const element of root.querySelectorAll("[data-label]")) {
    element.setAttribute("aria-label", strings[element.dataset.label]);
  }
}
