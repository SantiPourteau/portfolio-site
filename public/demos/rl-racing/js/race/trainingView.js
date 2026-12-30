// Training view: the checkpoints of one method race each other, next to its learning curves.
import { checkpointAt, drawChart } from "./chart.js";
import { h, surface, swatch, table } from "./dom.js";
import { fmtInt, fmtMetres, fmtResult, fmtSteps } from "./format.js";
import { fill, t } from "./i18n.js";
import { Stage } from "./stage.js";
import { categorical, methodHow, methodName, methodWatch, rampColor } from "./theme.js";
export function createTrainingView({ params, track, bundle }, art) {
    const { leaderboard, ghosts, curves, manifest } = bundle;
    const stage = new Stage(art, params.decision_hz);
    const maxMetres = Math.max(...[...curves.values()].flatMap((runs) => runs.flatMap((r) => r.metres)));
    const select = h("select");
    select.append(...leaderboard.map(({ method }) => new Option(methodName(method), method)));
    const how = h("p", { className: "about" });
    const watchText = h("span");
    const watch = h("p", { className: "about" }, h("strong", {}, t().lookFor), watchText);
    const legend = h("div");
    const canvas = h("canvas");
    const readout = h("p", { className: "note readout" });
    let chart;
    let hover = null;
    function showReadout() {
        if (hover === null) {
            readout.textContent = fill(t().readoutIdle, { seed: chart.medianSeed });
            return;
        }
        const i = hover;
        const seeds = chart.runs.map((r) => fill(t().readoutSeed, { seed: r.seed, result: fmtResult({ lapTime: r.lapTimes[i], metres: r.metres[i] }) }));
        readout.textContent = fill(t().readoutAt, { n: fmtInt(chart.runs[0].steps[i]), seeds: seeds.join(", ") });
    }
    function choose(method) {
        const checkpoints = ghosts.get(method);
        const entry = leaderboard.find((e) => e.method === method);
        const n = checkpoints.length;
        stage.setActors(checkpoints.map((c, i) => ({ trajectory: c, color: rampColor(i, n), label: fmtSteps(c.steps) })));
        const rows = checkpoints.map((c, i) => [
            [swatch(rampColor(i, n)), fmtInt(c.steps)], [c.result.lapTime === null ? "-" : fmtResult(c.result)], [fmtMetres(c.result.metres)],
        ]);
        const steps = table([{ text: t().colTrainingSteps }, { text: t().colLapTime, right: true }, { text: t().colDistance, right: true }], rows);
        steps.className = "legend";
        legend.replaceChildren(steps);
        chart = {
            runs: curves.get(method), medianSeed: entry.medianSeed, lapMetres: track.length, maxMetres,
            color: categorical(manifest.methods.indexOf(method)),
        };
        how.textContent = methodHow(method);
        how.hidden = how.textContent === "";
        watchText.textContent = methodWatch(method);
        watch.hidden = watchText.textContent === "";
        hover = null;
        showReadout();
    }
    // Start on the best-ranked method whose result changes during training: the others show nothing.
    const learned = leaderboard.find(({ method }) => new Set(ghosts.get(method).map((c) => fmtResult(c.result))).size > 1);
    select.value = (learned ?? leaderboard[0]).method;
    choose(select.value);
    select.addEventListener("change", () => choose(select.value));
    canvas.addEventListener("pointermove", (e) => {
        hover = checkpointAt(chart, e.offsetX, canvas.clientWidth);
        showReadout();
    });
    canvas.addEventListener("pointerleave", () => {
        hover = null;
        showReadout();
    });
    const root = h("div", { className: "view" }, stage.root, h("aside", { className: "side wide" }, h("label", { className: "pick" }, t().method, select), how, watch, h("p", { className: "note" }, t().oneCarPerCheckpoint), legend, h("h2", {}, t().curves), h("p", { className: "note" }, fill(t().curvesNote, { limit: params.time_limit_s })), h("div", { className: "chart" }, canvas), readout));
    return {
        root,
        stage,
        frame(dt) {
            stage.frame(dt);
            drawChart(surface(canvas), chart, hover);
        },
        hide() { },
    };
}
