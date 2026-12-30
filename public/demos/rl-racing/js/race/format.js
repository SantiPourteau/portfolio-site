// Pure text formatting, in the page's language (i18n.ts).
import { fill, fmtNum, t } from "./i18n.js";
export { fmtInt } from "./i18n.js";
export const fmtSeconds = (s) => `${fmtNum(s, 2)} s`;
export const fmtMetres = (m) => `${fmtNum(m)} m`;
export const fmtResult = (r) => (r.lapTime === null ? fmtMetres(r.metres) : fmtSeconds(r.lapTime));
export const fmtCode = (versions) => versions.map((v) => `${v.commit?.slice(0, 7) ?? t().codeUnknown}${v.dirty ? t().codeDirty : ""}`).join(", ");
/** 1008 -> "1k", 1500000 -> "1.5M" ("1,5M" in Spanish); exact below 1000. */
export function fmtSteps(n) {
    const short = (v, unit) => `${fmtNum(v, 1).replace(/[.,]0$/, "")}${unit}`;
    if (n >= 999_950)
        return short(n / 1e6, "M");
    return n >= 1000 ? short(n / 1000, "k") : String(n);
}
/** How a ghost ended relative to the player. `ghostMetres` is its distance when the player stopped. */
export function fmtGap(player, ghost, ghostMetres, lapMetres) {
    const gap = (d, text) => fill(d >= 0 ? t().gapBehind : t().gapAhead, { d: text });
    if (player.lapTime !== null && ghost.lapTime !== null) {
        const d = ghost.lapTime - player.lapTime;
        return gap(d, fmtSeconds(Math.abs(d)));
    }
    if (ghost.lapTime !== null)
        return t().gapFinished;
    const d = (player.lapTime === null ? player.metres : lapMetres) - ghostMetres;
    return gap(d, fmtMetres(Math.abs(d)));
}
