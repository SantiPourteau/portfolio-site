// Playback of recorded trajectories: states at `hz`, from the standing start at t = 0.
const TAU = 2 * Math.PI;
/** Between two poses; the heading takes the shortest arc. */
export function lerpPose(a, b, f) {
    const turn = b.heading - a.heading;
    return {
        x: a.x + f * (b.x - a.x),
        y: a.y + f * (b.y - a.y),
        heading: a.heading + f * (turn - TAU * Math.round(turn / TAU)),
        speed: a.speed + f * (b.speed - a.speed),
    };
}
const poseAt = (tr, i) => ({ x: tr.x[i], y: tr.y[i], heading: tr.heading[i], speed: tr.speed[i] });
/** Pose at time t (s); the first or last sample is held outside the recording. */
export function sampleAt(tr, hz, t) {
    const last = tr.x.length - 1;
    const f = Math.min(Math.max(t * hz, 0), last);
    const i = Math.min(Math.floor(f), last - 1);
    return lerpPose(poseAt(tr, i), poseAt(tr, i + 1), f - i);
}
export const durationOf = (tr, hz) => (tr.x.length - 1) / hz;
