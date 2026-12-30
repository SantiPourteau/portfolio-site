// Which styles the page shows first, and what each one is called.
import { DEFAULT_LANGUAGE, STRINGS } from './i18n.js';

// The styles shown without asking. The other styles of a model sit behind the control "Show the
// styles that did not come out as well". To feature another style, add its id to this list.
export const FEATURED_STYLES = ['neon', 'pop_art'];

/**
 * Splits the styles of a manifest, keeping their order, into the featured ones and the rest.
 * A model with no featured style (the four-style model, a test fixture) shows all of them.
 * @param {string[]} styles
 * @returns {{featured: string[], rest: string[]}}
 */
export function splitStyles(styles) {
  const featured = styles.filter((id) => FEATURED_STYLES.includes(id));
  if (featured.length === 0) return { featured: [...styles], rest: [] };
  return { featured, rest: styles.filter((id) => !FEATURED_STYLES.includes(id)) };
}

/** The label of a style id in a language (src/i18n.js), or the id itself if it has none. */
export function styleLabel(id, lang = DEFAULT_LANGUAGE) {
  const labels = STRINGS[lang].styles;
  return Object.hasOwn(labels, id) ? labels[id] : id;
}
