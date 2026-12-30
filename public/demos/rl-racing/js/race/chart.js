// Learning curves of one method: credited metres against training steps, one line per seed.
import { fmtSteps } from "./format.js";
import { t } from "./i18n.js";
const PAD = { left: 46, right: 12, top: 12, bottom: 34 };
const FONT = "11px system-ui, sans-serif";
const MUTED = "#a3abb3";
/** Round tick spacing (1, 2 or 5 times a power of ten) giving at most `n` steps up to `max`. */
export function tickStep(max, n) {
    const raw = max / n;
    const base = 10 ** Math.floor(Math.log10(raw));
    return base * ([1, 2, 5, 10].find((m) => m * base >= raw) ?? 10);
}
const maxSteps = (d) => Math.max(1, ...d.runs.flatMap((r) => r.steps));
/** Index of the checkpoint nearest to canvas x, or null outside the plot. */
export function checkpointAt(d, x, W) {
    if (x < PAD.left - 8 || x > W - PAD.right + 8)
        return null;
    const steps = d.runs[0].steps;
    const at = ((x - PAD.left) / (W - PAD.left - PAD.right)) * maxSteps(d);
    return steps.reduce((best, s, i) => (Math.abs(s - at) < Math.abs(steps[best] - at) ? i : best), 0);
}
export function drawChart({ ctx, W, H }, d, hover) {
    const xMax = maxSteps(d);
    const yStep = tickStep(Math.max(d.maxMetres, d.lapMetres), 5);
    const yMax = Math.ceil(Math.max(d.maxMetres, d.lapMetres) / yStep) * yStep;
    const px = (s) => PAD.left + (s / xMax) * (W - PAD.left - PAD.right);
    const py = (m) => H - PAD.bottom - (m / yMax) * (H - PAD.top - PAD.bottom);
    const line = (x0, y0, x1, y1, style) => {
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.strokeStyle = style;
        ctx.lineWidth = 1;
        ctx.stroke();
    };
    ctx.clearRect(0, 0, W, H);
    ctx.font = FONT;
    ctx.fillStyle = MUTED;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let m = 0; m <= yMax; m += yStep) {
        line(PAD.left, py(m), W - PAD.right, py(m), "#363b41");
        ctx.fillText(String(m), PAD.left - 6, py(m));
    }
    ctx.textBaseline = "top";
    const xStep = tickStep(xMax, 5);
    for (let s = 0; s <= xMax; s += xStep) {
        ctx.textAlign = s === 0 ? "left" : s + xStep > xMax ? "right" : "center";
        ctx.fillText(fmtSteps(s), px(s), H - PAD.bottom + 5);
    }
    ctx.textAlign = "center";
    ctx.fillText(t().axisSteps, (PAD.left + W - PAD.right) / 2, H - 13);
    ctx.setLineDash([5, 4]);
    line(PAD.left, py(d.lapMetres), W - PAD.right, py(d.lapMetres), "#8b939b");
    ctx.setLineDash([]);
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(t().oneLap, PAD.left + 4, py(d.lapMetres) - 2);
    if (hover !== null)
        line(px(d.runs[0].steps[hover]), PAD.top, px(d.runs[0].steps[hover]), H - PAD.bottom, "#8b939b");
    // The median run's seed last, on top of the others.
    const runs = [...d.runs].sort((a, b) => Number(a.seed === d.medianSeed) - Number(b.seed === d.medianSeed));
    for (const r of runs) {
        const median = r.seed === d.medianSeed;
        const color = median ? d.color : "#8b939b";
        ctx.beginPath();
        r.steps.forEach((s, i) => (i ? ctx.lineTo(px(s), py(r.metres[i])) : ctx.moveTo(px(s), py(r.metres[i]))));
        ctx.strokeStyle = color;
        ctx.lineWidth = median ? 2.5 : 1;
        ctx.lineJoin = "round";
        ctx.stroke();
        r.steps.forEach((s, i) => {
            if (r.lapTimes[i] === null)
                return;
            ctx.beginPath();
            ctx.arc(px(s), py(r.metres[i]), median ? 4.5 : 3, 0, 2 * Math.PI);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.strokeStyle = "#202327";
            ctx.lineWidth = 1.5;
            ctx.stroke();
        });
    }
}
