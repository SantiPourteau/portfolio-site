// Training view: the checkpoints of one method race each other, next to its learning curves.
import { checkpointAt, drawChart } from "./chart.js";
import { h, surface, swatch, table } from "./dom.js";
import { fmtInt, fmtResult, fmtSteps } from "./format.js";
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
    const watch = h("p", { className: "about" }, h("strong", {}, "What to look for: "), watchText);
    const legend = h("div");
    const canvas = h("canvas");
    const readout = h("p", { className: "note readout" });
    let chart;
    let hover = null;
    function showReadout() {
        if (hover === null) {
            readout.textContent = `Thick line: seed ${chart.medianSeed}, the median run and the one on the map. Dots: a lap was completed. Point at the chart for numbers.`;
            return;
        }
        const i = hover;
        const seeds = chart.runs.map((r) => `seed ${r.seed}: ${fmtResult({ lapTime: r.lapTimes[i], metres: r.metres[i] })}`);
        readout.textContent = `${fmtInt(chart.runs[0].steps[i])} steps - ${seeds.join(", ")}`;
    }
    function choose(method) {
        const checkpoints = ghosts.get(method);
        const entry = leaderboard.find((e) => e.method === method);
        const n = checkpoints.length;
        stage.setActors(checkpoints.map((c, i) => ({ trajectory: c, color: rampColor(i, n), label: fmtSteps(c.steps) })));
        const rows = checkpoints.map((c, i) => [
            [swatch(rampColor(i, n)), fmtInt(c.steps)], [c.result.lapTime === null ? "-" : fmtResult(c.result)], [`${c.result.metres.toFixed(0)} m`],
        ]);
        const t = table([{ text: "Training steps" }, { text: "Lap time", right: true }, { text: "Distance", right: true }], rows);
        t.className = "legend";
        legend.replaceChildren(t);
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
    const root = h("div", { className: "view" }, stage.root, h("aside", { className: "side wide" }, h("label", { className: "pick" }, "Method", select), how, watch, h("p", { className: "note" }, "One car per checkpoint of the same agent, started together."), legend, h("h2", {}, "Learning curves"), h("p", { className: "note" }, `Metres driven in the ${params.time_limit_s} s evaluation (new ground on the asphalt), one line per seed.`), h("div", { className: "chart" }, canvas), readout));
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
