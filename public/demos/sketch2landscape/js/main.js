import { applyStrings, language, strings } from "./strings.js";

document.documentElement.lang = language;
applyStrings();
document.title = strings.pageTitle;

// The scripts that check and measure the page drive it through this handle.
window.s2l = {};

async function start(name, root, load) {
  try {
    // Imported on demand so that a missing vendor/ directory also ends in the error message.
    window.s2l[name] = await load(root);
  } catch (error) {
    root.querySelector("[role=status]").textContent = strings.error;
    console.error(error);
  }
}

start("demo", document.querySelector("#demo"), async (root) =>
  (await import("./demo.js")).createDemo(root),
);
start("toy", document.querySelector("#toy"), async (root) =>
  (await import("./toy.js")).createToyFigure(root),
);
