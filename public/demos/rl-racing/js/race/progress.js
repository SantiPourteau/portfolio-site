// Credited progress in metres, the distance the leaderboard ranks non-finishers by. Port of
// `advance_high_water` and `credited_progress` in src/rl_racing/sim.py: src/sim.ts leaves progress
// out, and the page needs it for the player and for ghosts part-way through a recording.
export class CreditMeter {
    credited = 0;
    pos = 0; // unwrapped position since the start
    mark = 0; // its high-water mark
    s;
    prepared;
    segLen;
    segStart; // arc length at the start of each segment
    length;
    stepMax;
    constructor(prepared, params, x, y) {
        this.prepared = prepared;
        this.segLen = prepared.segLen2.map(Math.sqrt);
        let sum = 0;
        this.segStart = this.segLen.map((l) => (sum += l) - l);
        this.length = sum;
        this.stepMax = params.accel / params.drag / params.decision_hz; // v_ref / decision_hz
        this.s = this.project(x, y).s;
    }
    /** Call once per decision step, with the position at its end. */
    advance(x, y) {
        const { s, dist } = this.project(x, y);
        const half = this.length / 2;
        const wrapped = (((half - (s - this.s)) % this.length) + this.length) % this.length;
        this.s = s;
        this.pos += half - wrapped;
        const gained = Math.max(this.pos - this.mark, 0);
        this.mark = Math.max(this.mark, this.pos);
        if (dist <= this.prepared.track.width / 2)
            this.credited += Math.min(gained, this.stepMax);
    }
    project(x, y) {
        const { ax, ay, vx, vy, segLen2 } = this.prepared;
        let best = Infinity;
        let s = 0;
        for (let i = 0; i < ax.length; i++) {
            const rx = x - ax[i];
            const ry = y - ay[i];
            const t = Math.min(Math.max((rx * vx[i] + ry * vy[i]) / segLen2[i], 0), 1);
            const ox = rx - t * vx[i];
            const oy = ry - t * vy[i];
            const d2 = ox * ox + oy * oy;
            if (d2 < best) {
                best = d2;
                s = this.segStart[i] + t * this.segLen[i];
            }
        }
        return { s, dist: Math.sqrt(best) };
    }
}
/** Credited metres of a recording from its start to time t. */
export function creditedUpTo(tr, prepared, params, t) {
    const meter = new CreditMeter(prepared, params, tr.x[0], tr.y[0]);
    const steps = Math.min(Math.floor(t * params.decision_hz + 1e-6), tr.x.length - 1);
    for (let i = 1; i <= steps; i++)
        meter.advance(tr.x[i], tr.y[i]);
    return meter.credited;
}
