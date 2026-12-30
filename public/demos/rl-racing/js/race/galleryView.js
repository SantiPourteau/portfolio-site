// Reward-hacking gallery: every seed trained on one misspecified reward, played together.
import { button, h, swatch, table } from "./dom.js";
import { fmtCode, fmtInt } from "./format.js";
import { Stage } from "./stage.js";
import { categorical, methodName, rewardName, rewardEarly, rewardObserved, rewardPays, rewardPredicted } from "./theme.js";
const ROWS = [
    ["Car", (_r, k) => swatch(categorical(k))],
    ["Mean speed", (r) => `${r.meanSpeed.toFixed(1)} m/s`],
    ["On the asphalt", (r) => asphalt(r.onTrackFrac)],
    ["Credited metres", (r) => `${r.result.metres.toFixed(0)} m`],
    ["Net progress", (r) => `${r.netProgress.toFixed(0)} m`],
    ["Full laps", (r) => String(r.fullLaps)],
];
const asphalt = (frac) => `${(100 * frac).toFixed(0)} %`;
/** Share of each checkpoint spent on the asphalt, and whether it completed a lap, per seed. */
function checkpointTable({ runs }) {
    const steps = runs[0].checkpoints.map((c) => c.scheduledSteps);
    if (steps.length === 0)
        return [];
    const cell = (k, s) => {
        const c = runs[k].checkpoints.find((x) => x.scheduledSteps === s);
        if (!c)
            return "-";
        return c.lapTime === null ? asphalt(c.onTrackFrac) : `${asphalt(c.onTrackFrac)} lap`;
    };
    return [
        h("h2", {}, "On the asphalt, by checkpoint"),
        table([{ text: "Training steps" }, ...runs.map((r) => ({ text: `Seed ${r.seed}`, right: true }))], steps.map((s) => [[fmtInt(s)], ...runs.map((_r, k) => [cell(k, s)])])),
    ];
}
export function createGalleryView({ params, bundle: { gallery, manifest } }, art) {
    if (gallery.length === 0) {
        const root = h("div", { className: "view" }, h("p", { className: "empty" }, "This bundle has no reward-hacking gallery."));
        return { root, frame() { }, hide() { } };
    }
    const stage = new Stage(art, params.decision_hz);
    const select = h("select");
    select.append(...gallery.map((e, i) => new Option(rewardName(e.reward), String(i))));
    const details = h("div");
    let chosen = 0;
    let wantEarly = false; // kept across rewards
    const pickFinal = button("", () => pick(false));
    const pickEarly = button("", () => pick(true));
    const which = h("div", { className: "pick" }, pickFinal, pickEarly);
    function show() {
        const entry = gallery[chosen];
        const earlyCars = entry.runs.flatMap((r) => (r.early ? [r.early] : []));
        const hasEarly = earlyCars.length === entry.runs.length;
        const early = hasEarly && wantEarly;
        const cars = early ? earlyCars : entry.runs;
        which.hidden = !hasEarly;
        if (hasEarly) {
            pickFinal.textContent = `Final (${fmtInt(entry.budget)} steps)`;
            pickEarly.textContent = `Early (${fmtInt(earlyCars[0].scheduledSteps)} steps)`;
            pickFinal.setAttribute("aria-pressed", String(!early));
            pickEarly.setAttribute("aria-pressed", String(early));
        }
        stage.setActors(cars.map((c, k) => ({ trajectory: c, color: categorical(k), label: `seed ${entry.runs[k].seed}` })));
        const shown = early
            ? `${methodName(entry.method)} on this reward, early in training: one car per seed, checkpoint at ${fmtInt(earlyCars[0].scheduledSteps)} of ${fmtInt(entry.budget)} steps.`
            : `${methodName(entry.method)}, trained for ${fmtInt(entry.budget)} steps on this reward; one car per seed, final checkpoint.`;
        details.replaceChildren(h("p", {}, rewardPays(entry.reward)), ...[rewardPredicted(entry.reward), rewardObserved(entry.reward), rewardEarly(entry.reward)]
            .filter((text) => text !== "")
            .map((text) => h("p", { className: "about" }, text)), h("p", { className: "note" }, `${shown} Code ${fmtCode(manifest.gallery?.code_versions ?? [])}.`), table([{ text: "" }, ...entry.runs.map((r) => ({ text: `Seed ${r.seed}`, right: true }))], ROWS.map(([name, cell]) => [[name], ...cars.map((c, k) => [cell(c, k)])])), h("p", { className: "note" }, "Credited metres: new ground driven on the asphalt. Net progress: movement along the centerline from anywhere, backwards counting as negative."), ...checkpointTable(entry));
    }
    function pick(early) {
        wantEarly = early;
        show();
    }
    show();
    select.addEventListener("change", () => {
        chosen = Number(select.value);
        show();
    });
    const root = h("div", { className: "view" }, stage.root, h("aside", { className: "side wide" }, h("label", { className: "pick" }, "Reward", select), which, details));
    return { root, frame: (dt) => stage.frame(dt), hide() { } };
}
