// Single-car port of the Python simulator rules the human player must obey: physics substep,
// on-track test, gate crossing and lap timing. Pure and browser-safe: no Node, DOM or I/O.
// Mirrors src/rl_racing/{physics,track,sim}.py; keep the arithmetic order identical.
// Rays, observations and centerline progress are Python-only and deliberately not ported.
export const N_ACTIONS = 9;
const SPEED_EPS = 1e-6;
export function decodeAction(action) {
    if (!Number.isInteger(action) || action < 0 || action >= N_ACTIONS) {
        throw new RangeError(`action must be an integer in 0..${N_ACTIONS - 1}, got ${action}`);
    }
    return { steer: (action % 3) - 1, throttle: Math.floor(action / 3) - 1 };
}
/** One physics substep: the exact contract of `physics.step`, same operation order. */
export function stepPhysics(s, steer, throttle, onGrass, p) {
    const dt = 1 / p.physics_hz;
    const k = onGrass ? p.grass_drag : p.drag;
    const aLat = onGrass ? p.grass_lat_accel : p.lat_accel;
    const aCmd = throttle > 0 ? p.accel : throttle < 0 ? -p.brake : 0.0;
    const v1 = Math.max(0.0, s.speed + (aCmd - k * s.speed) * dt);
    const omega = steer * Math.min(v1 / p.min_turn_radius, aLat / Math.max(v1, SPEED_EPS));
    const h1 = s.heading + omega * dt;
    const x1 = s.x + v1 * Math.cos(h1) * dt;
    const y1 = s.y + v1 * Math.sin(h1) * dt;
    return { x: x1, y: y1, heading: h1, speed: v1 };
}
export function prepareTrack(track) {
    const n = track.points.length;
    const ax = new Float64Array(n);
    const ay = new Float64Array(n);
    const vx = new Float64Array(n);
    const vy = new Float64Array(n);
    const segLen2 = new Float64Array(n);
    for (let i = 0; i < n; i++) {
        const a = track.points[i];
        const b = track.points[(i + 1) % n];
        ax[i] = a[0];
        ay[i] = a[1];
        vx[i] = b[0] - a[0];
        vy[i] = b[1] - a[1];
        const segLen = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
        segLen2[i] = segLen ** 2;
    }
    return { track, ax, ay, vx, vy, segLen2 };
}
/** Distance to the nearest centerline segment, replicating `Track.nearest`. */
export function trackDistance(pt, x, y) {
    // simplification: brute force over all segments, O(N) per query (~616 segments, fine at 60 Hz);
    // a spatial grid or the previous segment index as a hint if this ever shows up in a profile.
    const { ax, ay, vx, vy, segLen2 } = pt;
    let best = Infinity;
    for (let i = 0; i < ax.length; i++) {
        const rx = x - ax[i];
        const ry = y - ay[i];
        const t = Math.min(Math.max((rx * vx[i] + ry * vy[i]) / segLen2[i], 0.0), 1.0);
        const ox = rx - t * vx[i];
        const oy = ry - t * vy[i];
        const d2 = ox * ox + oy * oy;
        if (d2 < best)
            best = d2; // strict: ties keep the lowest index, as np.argmin
    }
    return Math.sqrt(best);
}
export function onTrack(pt, x, y) {
    return trackDistance(pt, x, y) <= pt.track.width / 2;
}
/**
 * Forward crossing of one gate (ax, ay, bx, by) by the displacement (x0, y0) -> (x1, y1),
 * side-of-line rule of `Track.gate_crossings`, same arithmetic order. Returns frac u in (0, 1]
 * if crossed, else -1.
 */
export function crossGate(gate, x0, y0, x1, y1) {
    const [ax, ay, bx, by] = gate;
    const gx = bx - ax;
    const gy = by - ay;
    const s0 = gy * (x0 - ax) - gx * (y0 - ay);
    const s1 = gy * (x1 - ax) - gx * (y1 - ay);
    if (!(s0 < 0 && s1 >= 0))
        return -1;
    const u = s0 / (s0 - s1);
    const cx = x0 + u * (x1 - x0);
    const cy = y0 + u * (y1 - y0);
    const w = ((cx - ax) * gx + (cy - ay) * gy) / (gx * gx + gy * gy);
    return w >= 0 && w <= 1 ? u : -1;
}
/** Fracs of every gate for one displacement (-1 where not crossed). */
export function gateCrossings(track, x0, y0, x1, y1) {
    return track.gates.map((g) => crossGate(g, x0, y0, x1, y1));
}
/** One car from a standing start, same gate and lap rules as `RacingSim.step`. */
export class CarSim {
    params;
    prepared;
    state = { x: 0, y: 0, heading: 0, speed: 0 };
    nextGate = 1;
    laps = 0;
    onTrack = true;
    substepCount = 0;
    inOrder = 0;
    lapStart = 0;
    constructor(track, params) {
        if (params.physics_hz % params.decision_hz !== 0) {
            throw new RangeError("physics_hz must be divisible by decision_hz");
        }
        this.params = params;
        this.prepared = prepareTrack(track);
        this.reset();
    }
    get time() {
        return this.substepCount / this.params.physics_hz;
    }
    get timeUp() {
        return this.time >= this.params.time_limit_s;
    }
    get substeps() {
        return this.params.physics_hz / this.params.decision_hz;
    }
    reset() {
        const [x, y, heading] = this.prepared.track.start_pose;
        this.state = { x, y, heading, speed: 0 };
        // Standing start just past gate 0: the lap clock runs from t = 0.
        this.nextGate = 1;
        this.inOrder = 0;
        this.lapStart = 0;
        this.laps = 0;
        this.substepCount = 0;
        this.onTrack = onTrack(this.prepared, x, y);
    }
    /** One physics substep with the given controls. */
    tick(steer, throttle) {
        const p = this.params;
        const nGates = this.prepared.track.n_gates;
        const old = this.state;
        // The grass decision uses the position at the start of the substep.
        const next = stepPhysics(old, steer, throttle, !this.onTrack, p);
        const fracs = gateCrossings(this.prepared.track, old.x, old.y, next.x, next.y);
        const gatesCrossedAny = fracs.filter((u) => u >= 0).length;
        // simplification: at most one in-order gate per substep, as in Python (gates ~30 m apart,
        // a substep moves < 1 m); process crossings by frac if gate spacing ever allows two.
        let lapCompleted = false;
        let lapTime = null;
        let gatesCrossed = 0;
        const g = this.nextGate;
        if (fracs[g] >= 0) {
            const tCross = (this.substepCount + fracs[g]) / p.physics_hz;
            if (g === 0) {
                if (this.inOrder === nGates - 1) {
                    lapCompleted = true;
                    lapTime = tCross - this.lapStart;
                    this.laps++;
                }
                this.lapStart = tCross;
                this.inOrder = 0;
            }
            else {
                this.inOrder++;
            }
            this.nextGate = (g + 1) % nGates;
            gatesCrossed = 1;
        }
        this.state = next;
        this.substepCount++;
        this.onTrack = onTrack(this.prepared, next.x, next.y);
        return { lapCompleted, lapTime, gatesCrossed, gatesCrossedAny };
    }
    /** One decision step: the action held for `substeps` physics substeps. */
    step(action) {
        if (this.timeUp)
            throw new Error("time limit reached: call reset()");
        const { steer, throttle } = decodeAction(action);
        const r = {
            lapCompleted: false,
            lapTime: null,
            gatesCrossed: 0,
            gatesCrossedAny: 0,
            onTrack: this.onTrack,
            time: 0,
        };
        for (let i = 0; i < this.substeps; i++) {
            const t = this.tick(steer, throttle);
            if (t.lapCompleted) {
                r.lapCompleted = true;
                r.lapTime = t.lapTime;
            }
            r.gatesCrossed += t.gatesCrossed;
            r.gatesCrossedAny += t.gatesCrossedAny;
        }
        r.onTrack = this.onTrack;
        r.time = this.time;
        return r;
    }
}
