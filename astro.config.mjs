import { readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// The sitemap is written after the pages, so the built page itself says whether it is indexed.
// (This file cannot import src/content/demos.ts, which imports images.)
const isNoindex = (page) =>
  readFileSync(new URL(`./dist${new URL(page).pathname}index.html`, import.meta.url), "utf8")
    .includes('<meta name="robots" content="noindex">');

export default defineConfig({
  site: "https://santiagopourteau.com",
  output: "static",
  trailingSlash: "always",
  integrations: [
    sitemap({
      filter: (page) => page !== "https://santiagopourteau.com/" && !isNoindex(page),
    }),
  ],
  i18n: {
    defaultLocale: "en",
    locales: ["en", "es"],
    routing: {
      prefixDefaultLocale: true,
      redirectToDefaultLocale: false,
    },
  },
});
