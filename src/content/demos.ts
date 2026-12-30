import type { ImageMetadata } from "astro";
import rlRacingPoster from "../assets/demos/rl-racing.jpg";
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
  },
};

export const demoPath = (lang: Locale, slug: string): string => `/${lang}/demos/${slug}/`;

/**
 * The generated folder, served as it was packaged. `lang` tells the demo which language to show.
 * `astro dev` does not serve a folder's index.html from `public/`, so try demos with
 * `npm run build && npm run preview`.
 */
export const demoAssetUrl = (lang: Locale, slug: string): string => `/demos/${slug}/?lang=${lang}`;

export const formatDownload = (lang: Locale, megabytes: number): string =>
  `${megabytes.toLocaleString(lang, { maximumFractionDigits: 1 })} MB`;
