import assert from "node:assert/strict";
import test from "node:test";
import { satteri } from "@astrojs/markdown-satteri";
import { dropComments } from "./comments.mjs";
import { mathToMathml } from "./math.mjs";

// The same order as astro.config.mjs.
const renderer = await satteri({ features: { math: true }, mdastPlugins: [dropComments, mathToMathml] }).createRenderer({});
const render = async (/** @type {string} */ markdown) => (await renderer.render(markdown)).code;

test("drops comments, on their own or inside a paragraph, even with a $ in them", async () => {
  const html = await render(
    "Antes.\n\n<!-- fuente: a.py:3 / cuesta $5 -->\n\n<!--\nvarias\n\nlíneas $x\n-->\n\nMedio <!-- aparte $y --> y $x$.",
  );
  assert.doesNotMatch(html, /<!--|-->|fuente|varias|líneas|aparte/);
  assert.match(html, /Antes\./);
  assert.match(html, /Medio .* y <math>/);
});

test("keeps other HTML, and still rejects a $ in it", async () => {
  assert.match(await render("<aside>\n\nTexto.\n\n</aside>"), /<aside>\s*<p>Texto\.<\/p>\s*<\/aside>/);
  await assert.rejects(render("<!-- a --><b>$x$</b><!-- b -->"), /HTML block/);
});
