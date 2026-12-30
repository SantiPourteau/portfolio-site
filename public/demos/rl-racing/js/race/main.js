// Entry point: loads the bundle, builds the three views and runs the one shown.
// URL parameters: ?bundle=/path (default export/site under the asset root) and, for tests,
// ?limit=<seconds> to end races early. ?lang=es gives Spanish (anything else English) and
// ?mode=watch the spectator race that devices without a keyboard get. The asset root is data-asset-root on <html>, default "/".
import { assetRoot, bundleUrl, loadPageData, trackUrl } from "./data.js";
import { button, h } from "./dom.js";
import { fmtCode, fmtInt } from "./format.js";
import { fill, langFrom, setLang, t } from "./i18n.js";
import { createGalleryView } from "./galleryView.js";
import { createRaceView } from "./raceView.js";
import { makeTrackArt } from "./render.js";
import { createTrainingView } from "./trainingView.js";
const MAX_FRAME_S = 0.1; // clamp, so a background tab cannot cause a burst of ticks
const $ = (id) => {
    const el = document.getElementById(id);
    if (!el)
        throw new Error(`missing #${id}`);
    return el;
};
const message = (e) => (e instanceof Error ? e.message : String(e));
const assetRootAttr = () => document.documentElement.dataset.assetRoot;
function showError(text, base) {
    const attr = assetRootAttr();
    const serving = attr === undefined
        ? t().errorServeRepo
        : fill(t().errorServeFolder, { root: attr });
    const hint = `${fill(t().errorBundle, { base: base ?? t().errorNoBundle })}\n\n${serving}`;
    $("tabs").replaceChildren();
    $("main").replaceChildren(h("div", { className: "error" }, h("h2", {}, t().errorTitle), h("pre", {}, `${text}\n\n${hint}`)));
}
function footerText(m) {
    return [
        t().footerMedian,
        fill(t().footerBudget, { n: fmtInt(m.budget) }), fill(t().footerSeeds, { seeds: m.seeds.join(", ") }), fill(t().footerCode, { code: fmtCode(m.code_versions) }),
    ].join(" | ");
}
async function main() {
    const page = new URL(location.href);
    const lang = langFrom(page.search);
    setLang(lang);
    document.documentElement.lang = lang;
    document.title = t().title;
    $("main").replaceChildren(h("p", { className: "note" }, t().loading));
    let base = null;
    let root;
    let data;
    try {
        root = assetRoot(assetRootAttr(), document.baseURI);
        base = bundleUrl(page, root);
        data = await loadPageData(root, base);
    }
    catch (e) {
        showError(message(e), base);
        return;
    }
    const full = data.params.time_limit_s;
    const asked = Number(page.searchParams.get("limit"));
    const art = makeTrackArt(data.track);
    // Nothing to drive with on a touch device: there the ghosts race on their own.
    const watch = page.searchParams.get("mode") === "watch" || matchMedia("(pointer: coarse)").matches;
    const race = createRaceView(data, art, asked > 0 ? Math.min(asked, full) : full, watch);
    const training = createTrainingView(data, art);
    const views = [[t().tabRace, race], [t().tabTraining, training], [t().tabGallery, createGalleryView(data, art)]];
    let current = race;
    const tabs = views.map(([name, view]) => {
        const b = button(name, () => show(view));
        b.setAttribute("role", "tab");
        return b;
    });
    function show(view) {
        if (view !== current)
            current.hide();
        current = view;
        views.forEach(([, v], i) => {
            v.root.hidden = v !== view;
            tabs[i].setAttribute("aria-selected", String(v === view));
        });
    }
    $("tabs").setAttribute("role", "tablist");
    $("tabs").replaceChildren(...tabs);
    $("main").replaceChildren(...views.map(([, v]) => v.root));
    $("footer").textContent = footerText(data.bundle.manifest);
    show(race);
    // Read-only state for browser checks.
    const rlRace = { race: race.snapshot, trainingPoses: () => training.stage.poses(), bundle: base, trackUrl: trackUrl(root) };
    Object.assign(globalThis, { rlRace });
    let prev = performance.now();
    function frame(now) {
        const dt = Math.min(Math.max((now - prev) / 1000, 0), MAX_FRAME_S);
        prev = now;
        current.frame(dt);
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
}
main().catch((e) => showError(message(e), null));
