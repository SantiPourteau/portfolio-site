import type { ImageMetadata } from "astro";
import rlRacingPoster from "../assets/demos/rl-racing.jpg";
import sketch2landscapePoster from "../assets/demos/sketch2landscape.jpg";
import type { Locale } from "./site";

type DemoCopy = {
  title: string;
  category: string;
  summary: string;
  /** What the visitor needs for the playable part, stated before anything downloads. */
  requirement: string;
  posterAlt: string;
};

export type Demo = {
  /** Folder name under `public/demos/`, and the last segment of the page route. */
  slug: string;
  poster: ImageMetadata;
  /** Compressed bytes fetched when the demo loads, in megabytes, as measured on a deployed preview. */
  downloadMb: number;
  /** `allow` attribute of the frame, for demos that need a permission such as the camera. */
  frameAllow?: string;
  /** A demo that is a document rather than a fixed screen: the frame grows to its content. */
  frameFitsContent?: boolean;
  /**
   * `false` keeps a demo that awaits approval reachable by its address only: its pages are built,
   * but with no card on the home page, a `noindex` meta and no sitemap entry.
   */
  listed?: false;
  copy: Record<Locale, DemoCopy>;
};

// Shared facts live once per demo; only prose is per locale, so the two languages cannot drift.
export const demos: Demo[] = [
  {
    slug: "rl-racing",
    poster: rlRacingPoster,
    downloadMb: 0.6,
    copy: {
      en: {
        title: "RL racing",
        category: "Reinforcement learning: six methods on one track",
        summary:
          "Drive one lap against six ghost cars, one per method, from a random policy to PPO. Each ghost replays its method's median run of five seeds, not its best one.",
        requirement: "Driving needs a keyboard. On a phone the ghosts race on their own.",
        posterAlt: "Top-down view of the race track with six cars on the start line and the list of ghosts.",
      },
      es: {
        title: "RL racing",
        category: "Aprendizaje por refuerzo: seis métodos en una pista",
        summary:
          "Una vuelta contra seis autos fantasma, uno por método, desde una política aleatoria hasta PPO. Cada fantasma repite la corrida mediana de cinco semillas de su método, no la mejor.",
        requirement: "Para manejar hace falta un teclado. En un teléfono los fantasmas corren solos.",
        posterAlt: "Vista desde arriba de la pista con seis autos en la línea de largada y la lista de fantasmas.",
      },
    },
  },
  {
    slug: "sketch2landscape",
    poster: sketch2landscapePoster,
    // Computed from the files the page requests, not measured on a deployed preview: the model
    // (11.8 MB, counted uncompressed) plus the runtime's WebAssembly binary (14.8 MB, about 3.1 MB
    // with Brotli). The other files add about 0.3 MB.
    downloadMb: 15,
    frameFitsContent: true,
    copy: {
      en: {
        title: "Sketch to landscape",
        category: "Flow matching: a small generative model that runs in the browser",
        summary:
          "Paint a rough map with seven brushes and a 5.79-million-parameter network turns noise into a landscape that tries to follow it, entirely on the device. It is not photorealistic, and the page tells where it fails.",
        requirement: "What you paint never leaves the device. You can start from an example map.",
        posterAlt:
          "The demo with a painted map of flat colors on the left and the landscape generated from it on the right.",
      },
      es: {
        title: "Del boceto al paisaje",
        category: "Flow matching: un modelo generativo chico que corre en el navegador",
        summary:
          "Se pinta un mapa tosco con siete pinceles y una red de 5,79 millones de parámetros convierte ruido en un paisaje que intenta seguirlo, entera en el dispositivo. No es fotorrealista, y la página cuenta dónde falla.",
        requirement: "Lo que pintás no sale del dispositivo. Se puede empezar con un mapa de ejemplo.",
        posterAlt:
          "La demo con un mapa pintado en colores planos a la izquierda y el paisaje generado a partir de él a la derecha.",
      },
    },
  },
];

type DemosUi = {
  navLabel: string;
  sectionTitle: string;
  sectionIntro: string;
  cardLink: string;
  load: string;
  /** Sizes are rounded, so the button says so. */
  about: string;
  openStandalone: string;
  back: string;
  writeupPending: string;
  account: string;
  theory: string;
  theoryLink: string;
  backToDemo: string;
  contents: string;
};

export const demosUi: Record<Locale, DemosUi> = {
  en: {
    navLabel: "Demos",
    sectionTitle: "Playable demos",
    sectionIntro:
      "Play first, read second. Each demo runs entirely in your browser, with no calls to anyone else's model, and its page tells how it was built, what failed, and how it was evaluated.",
    cardLink: "Play and read how it was built",
    load: "Load the demo",
    about: "about",
    openStandalone: "Open the demo on its own page",
    back: "All demos",
    writeupPending: "The account of how this demo was built is being written.",
    account: "How it was built",
    theory: "Theory",
    theoryLink: "Read the theory behind this demo",
    backToDemo: "Back to the demo",
    contents: "Contents",
  },
  es: {
    navLabel: "Demos",
    sectionTitle: "Demos jugables",
    sectionIntro:
      "Primero jugar, después leer. Cada demo corre entera en el navegador, sin llamar al modelo de nadie más, y su página cuenta cómo se hizo, qué falló y cómo se evaluó.",
    cardLink: "Jugar y leer cómo se hizo",
    load: "Cargar la demo",
    about: "unos",
    openStandalone: "Abrir la demo en su propia página",
    back: "Todas las demos",
    writeupPending: "El relato de cómo se hizo esta demo está en preparación.",
    account: "Cómo se hizo",
    theory: "Teoría",
    theoryLink: "Leer la teoría detrás de esta demo",
    backToDemo: "Volver a la demo",
    contents: "Contenido",
  },
};

export const demoPath = (lang: Locale, slug: string): string => `/${lang}/demos/${slug}/`;

/** Last segment of a theory page, in the language of the page. */
export const theorySegment: Record<Locale, string> = { en: "theory", es: "teoria" };

export const theoryPath = (lang: Locale, slug: string): string =>
  `${demoPath(lang, slug)}${theorySegment[lang]}/`;

/**
 * The generated folder, served as it was packaged. `lang` tells the demo which language to show.
 * `astro dev` does not serve a folder's index.html from `public/`, so try demos with
 * `npm run build && npm run preview`.
 */
export const demoAssetUrl = (lang: Locale, slug: string): string => `/demos/${slug}/?lang=${lang}`;

export const formatDownload = (lang: Locale, megabytes: number): string =>
  `${megabytes.toLocaleString(lang, { maximumFractionDigits: 1 })} MB`;
