// Reward-hacking gallery: every seed trained on one misspecified reward, played together.
import { button, h, swatch, table } from "./dom.js";
import { fmtCode, fmtInt, fmtMetres } from "./format.js";
import { fill, fmtNum, t } from "./i18n.js";
import { Stage } from "./stage.js";
import { categorical, methodName, rewardName, rewardEarly, rewardObserved, rewardPays, rewardPredicted } from "./theme.js";
const rowsOf = () => [
    [t().rowCar, (_r, k) => swatch(categorical(k))],
    [t().rowMeanSpeed, (r) => `${fmtNum(r.meanSpeed, 1)} m/s`],
    [t().rowOnAsphalt, (r) => asphalt(r.onTrackFrac)],
    [t().rowCredited, (r) => fmtMetres(r.result.metres)],
    [t().rowNet, (r) => fmtMetres(r.netProgress)],
    [t().rowFullLaps, (r) => String(r.fullLaps)],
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
        return c.lapTime === null ? asphalt(c.onTrackFrac) : fill(t().lapped, { share: asphalt(c.onTrackFrac) });
    };
    return [
        h("h2", {}, t().byCheckpoint),
        table([{ text: t().colTrainingSteps }, ...runs.map((r) => ({ text: fill(t().seedColumn, { seed: r.seed }), right: true }))], steps.map((s) => [[fmtInt(s)], ...runs.map((_r, k) => [cell(k, s)])])),
    ];
}
export function createGalleryView({ params, bundle: { gallery, manifest } }, art) {
    if (gallery.length === 0) {
        const root = h("div", { className: "view" }, h("p", { className: "empty" }, t().noGallery));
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
            pickFinal.textContent = fill(t().pickFinal, { n: fmtInt(entry.budget) });
            pickEarly.textContent = fill(t().pickEarly, { n: fmtInt(earlyCars[0].scheduledSteps) });
            pickFinal.setAttribute("aria-pressed", String(!early));
            pickEarly.setAttribute("aria-pressed", String(early));
        }
        stage.setActors(cars.map((c, k) => ({ trajectory: c, color: categorical(k), label: fill(t().seedLabel, { seed: entry.runs[k].seed }) })));
        const shown = early
            ? fill(t().shownEarly, { method: methodName(entry.method), at: fmtInt(earlyCars[0].scheduledSteps), budget: fmtInt(entry.budget) })
            : fill(t().shownFinal, { method: methodName(entry.method), budget: fmtInt(entry.budget) });
        details.replaceChildren(h("p", {}, rewardPays(entry.reward)), ...[rewardPredicted(entry.reward), rewardObserved(entry.reward), rewardEarly(entry.reward)]
            .filter((text) => text !== "")
            .map((text) => h("p", { className: "about" }, text)), h("p", { className: "note" }, `${shown} ${fill(t().codeNote, { code: fmtCode(manifest.gallery?.code_versions ?? []) })}`), table([{ text: "" }, ...entry.runs.map((r) => ({ text: fill(t().seedColumn, { seed: r.seed }), right: true }))], rowsOf().map(([name, cell]) => [[name], ...cars.map((c, k) => [cell(c, k)])])), h("p", { className: "note" }, t().creditedNote), ...checkpointTable(entry));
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
    const root = h("div", { className: "view" }, stage.root, h("aside", { className: "side wide" }, h("label", { className: "pick" }, t().reward, select), which, details));
    return { root, frame: (dt) => stage.frame(dt), hide() { } };
}
