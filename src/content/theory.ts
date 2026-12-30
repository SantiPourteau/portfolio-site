import type { MarkdownInstance } from "astro";
import { demoPath, theoryPath } from "./demos";
import type { Locale } from "./site";

type TheoryFrontmatter = { title: string; description: string };

// Optional, one Markdown file per demo and locale: src/content/demos/<slug>/theory.<lang>.md.
const pages = import.meta.glob<MarkdownInstance<TheoryFrontmatter>>("./demos/*/theory.*.md", { eager: true });

for (const { file, frontmatter } of Object.values(pages)) {
  for (const key of ["title", "description"] as const) {
    const value: unknown = frontmatter[key];
    if (typeof value !== "string" || !value.trim()) {
      throw new Error(`${file}: a theory page needs a non-empty "${key}" in its frontmatter.`);
    }
  }
}

export const getTheory = (lang: Locale, slug: string): MarkdownInstance<TheoryFrontmatter> | undefined =>
  pages[`./demos/${slug}/theory.${lang}.md`];

/** Where each language goes from a theory page: its own version, or the demo page if there is none. */
export const theoryPaths = (slug: string): Record<Locale, string> => ({
  en: getTheory("en", slug) ? theoryPath("en", slug) : demoPath("en", slug),
  es: getTheory("es", slug) ? theoryPath("es", slug) : demoPath("es", slug),
});
