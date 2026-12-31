// The player's three best races, by the ranking rule of the result box. Pure: raceView.ts stores it.
// This file must not use the DOM: the unit test imports it under Node.
import { ranked } from "./ranking.js";
const KEPT = 3;
const best = (results) => ranked(results.map((result) => ({ result }))).slice(0, KEPT).map((e) => e.result);
/** The new list, best first. It holds `result` itself if it got in; on a tie the older race stays ahead. */
export const addResult = (top, result) => best([...top, result]);
function isResult(v) {
    if (typeof v !== "object" || v === null)
        return false;
    const { lapTime, metres } = v;
    return (lapTime === null || (Number.isFinite(lapTime) && lapTime > 0)) && Number.isFinite(metres) && metres >= 0;
}
/** The list in a stored text. Entries that are not results are dropped; any other text gives an empty list. */
export function parseTop(text) {
    let v;
    try {
        v = JSON.parse(text ?? "[]");
    }
    catch {
        return [];
    }
    return Array.isArray(v) ? best(v.filter(isResult).map(({ lapTime, metres }) => ({ lapTime, metres }))) : [];
}
