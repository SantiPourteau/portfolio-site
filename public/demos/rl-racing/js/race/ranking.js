// The leaderboard's ranking rule (`rank_key` in scripts/export_site.py), for the result box.
/** Negative if `a` ranks above `b`: finishers by lap time, then the rest by distance. */
export function compareResults(a, b) {
    if (a.lapTime !== null && b.lapTime !== null)
        return a.lapTime - b.lapTime;
    if (a.lapTime !== null)
        return -1;
    if (b.lapTime !== null)
        return 1;
    return b.metres - a.metres;
}
/** Best first; ties keep the given order. */
export const ranked = (entries) => [...entries].sort((a, b) => compareResults(a.result, b.result));
