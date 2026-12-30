/**
 * Keeps `<!-- ... -->` notes in the Markdown, where they trace each claim to its source, and out of the
 * published HTML. Register it before mathToMathml, which rejects a `$` in any HTML it still sees.
 *
 * @type {import("satteri").MdastPluginDefinition}
 */
export const dropComments = {
  name: "drop-comments",
  html(node, context) {
    // Only a node that is one whole comment: a comment inside a larger HTML block is left alone.
    if (/^<!--(?:(?!-->)[\s\S])*-->$/.test(node.value.trim())) context.removeNode(node);
  },
};
