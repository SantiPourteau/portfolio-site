import assert from "node:assert/strict";
import test from "node:test";
import { satteri } from "@astrojs/markdown-satteri";
import { mathToMathml } from "./math.mjs";

const renderer = await satteri({ features: { math: true }, mdastPlugins: [mathToMathml] }).createRenderer({});
const render = async (/** @type {string} */ markdown) =>
  (await renderer.render(markdown, { fileURL: new URL("file:///theory.es.md") })).code;

test("renders inline and block formulas as MathML", async () => {
  const inline = await render("Señal $\\gamma = 0{,}99$ y \\$5.");
  assert.match(inline, /<math>.*<annotation encoding="application\/x-tex">\\gamma/);
  assert.match(inline, /y \$5\./);
  for (const block of ["$$x^2$$", "$$\nx^2\n$$"]) {
    assert.match(await render(block), /<span class="math-block"><math display="block"/);
  }
});

test("stops the build, with file and line, on anything that would publish a broken formula", async () => {
  for (const [markdown, reason] of [
    ["\n\n$\\frac{a$", /theory\.es\.md:3: the formula .* does not compile/],
    ["$\\nope$", /does not compile/],
    ["$$\n\\left( x\n$$", /does not compile/],
    ["Cierra $x + 1", /unpaired \$/],
    ["De US$ 5 a US$ 7", /two prices/],
    ["De US$5 a US$7", /two prices/],
    ["## Con $x$", /headings/],
    ["<figcaption>$x$</figcaption>", /HTML block/],
  ]) {
    await assert.rejects(render(/** @type {string} */ (markdown)), /** @type {RegExp} */ (reason), String(markdown));
  }
});
