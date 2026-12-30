// Pure text formatting.
export const fmtSeconds = (s) => `${s.toFixed(2)} s`;
export const fmtMetres = (m) => `${m.toFixed(0)} m`;
export const fmtResult = (r) => (r.lapTime === null ? fmtMetres(r.metres) : fmtSeconds(r.lapTime));
export const fmtInt = (n) => n.toLocaleString("en-US");
export const fmtCode = (versions) => versions.map((v) => `${v.commit?.slice(0, 7) ?? "unknown"}${v.dirty ? " (uncommitted changes)" : ""}`).join(", ");
/** 1008 -> "1k", 1500000 -> "1.5M"; exact below 1000. */
export function fmtSteps(n) {
    const short = (v, unit) => `${v.toFixed(1).replace(/\.0$/, "")}${unit}`;
    if (n >= 999_950)
        return short(n / 1e6, "M");
    return n >= 1000 ? short(n / 1000, "k") : String(n);
}
/** How a ghost ended relative to the player. `ghostMetres` is its distance when the player stopped. */
export function fmtGap(player, ghost, ghostMetres, lapMetres) {
    if (player.lapTime !== null && ghost.lapTime !== null) {
        const d = ghost.lapTime - player.lapTime;
        return `${fmtSeconds(Math.abs(d))} ${d >= 0 ? "behind" : "ahead"}`;
    }
    if (ghost.lapTime !== null)
        return "finished the lap";
    const d = (player.lapTime === null ? player.metres : lapMetres) - ghostMetres;
    return `${fmtMetres(Math.abs(d))} ${d >= 0 ? "behind" : "ahead"}`;
}
