import temml from "temml";

/**
 * Turns `$...$` and `$$...$$` into MathML at build time, so formulas need no script, style sheet or
 * font in the browser. Anything that would be published as a broken formula stops the build instead.
 *
 * @param {import("satteri").PluginFactoryContext} context
 * @returns {import("satteri").MdastPluginDefinition}
 */
export const mathToMathml = ({ fileURL, source }) => {
  /** @returns {never} */
  const fail = (/** @type {any} */ node, /** @type {string} */ reason, /** @type {unknown} */ cause) => {
    const file = fileURL ? decodeURIComponent(fileURL.pathname) : "Markdown";
    throw new Error(`${file}:${node.position?.start.line ?? "?"}: ${reason}`, { cause });
  };

  const render = (/** @type {any} */ node, /** @type {boolean} */ displayMode) => {
    if (!node.value.trim()) fail(node, "empty formula.");
    try {
      const mathml = temml.renderToString(node.value, { displayMode, annotate: true, throwOnError: true });
      // A span, because a one-line $$...$$ sits inside a paragraph.
      return { type: /** @type {const} */ ("html"), value: displayMode ? `<span class="math-block">${mathml}</span>` : mathml };
    } catch (error) {
      const detail = error instanceof Error ? error.message.trim() : String(error);
      return fail(node, `the formula "${node.value.trim()}" does not compile. ${detail}`, error);
    }
  };

  return {
    name: "math-to-mathml",
    options: { position: true },
    math: (node) => render(node, true),
    inlineMath(node, context) {
      const start = node.position?.start.offset ?? 0;
      const end = node.position?.end.offset ?? 0;
      if (context.parent(node)?.type === "heading") {
        fail(node, "formulas are not supported in headings, because the table of contents would lose them.");
      }
      if (source.startsWith("$$", start)) return render(node, true);
      if (/^\s|\s$/.test(node.value) || /\d/.test(source[end] ?? "")) {
        fail(node, `"$${node.value}$" reads like two prices, not a formula. Write a literal dollar sign as \\$, and a formula without inner spaces.`);
      }
      return render(node, false);
    },
    text(node) {
      const written = source.slice(node.position?.start.offset, node.position?.end.offset);
      if (/(?<!\\)\$/.test(written)) fail(node, "unpaired $. Close the formula, or write a literal dollar sign as \\$.");
    },
    html(node) {
      if (node.value.includes("$")) fail(node, "$ inside an HTML block is not read as a formula. Leave a blank line between the tags and the text.");
    },
  };
};
