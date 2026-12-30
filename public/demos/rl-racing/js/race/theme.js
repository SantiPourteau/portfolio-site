// Colours and display names. Unknown methods and rewards fall back to their raw name.
import { methodTexts, rewardTexts } from "./i18n.js";
export const PLAYER_COLOR = "#ffffff";
// Light enough for asphalt and grass; order checked for colour-blind separation of neighbours.
const CATEGORICAL = ["#3d9bff", "#ff9a2e", "#7df5dc", "#ff6fae", "#f7e463", "#dcb4ff", "#ff7a5c", "#c0ef5a"];
const RAMP = [[128, 92, 255], [226, 84, 160], [255, 150, 60], [255, 242, 130]]; // dark to light
export const categorical = (i) => CATEGORICAL[i % CATEGORICAL.length];
/** Early (violet) to late (yellow), for item i of n. */
export function rampColor(i, n) {
    const f = (n > 1 ? i / (n - 1) : 1) * (RAMP.length - 1);
    const k = Math.min(Math.floor(f), RAMP.length - 2);
    const c = RAMP[k].map((a, j) => Math.round(a + (f - k) * (RAMP[k + 1][j] - a)));
    return `rgb(${c.join(",")})`;
}
// The names and the explanatory texts are in i18n.ts, in both languages.
export const methodName = (m) => methodTexts(m)?.name ?? m;
export const methodHow = (m) => methodTexts(m)?.how ?? "";
export const methodWatch = (m) => methodTexts(m)?.watch ?? "";
export const rewardName = (r) => rewardTexts(r)?.name ?? r;
export const rewardPays = (r) => rewardTexts(r)?.pays ?? "";
export const rewardPredicted = (r) => rewardTexts(r)?.predicted ?? "";
export const rewardObserved = (r) => rewardTexts(r)?.observed ?? "";
export const rewardEarly = (r) => rewardTexts(r)?.early ?? "";
