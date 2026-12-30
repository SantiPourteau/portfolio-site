// Loads and validates everything the page reads: the track, the physics constants and the bundle
// written by scripts/export_site.py. Only the fields the page uses are checked and typed.
const FORMAT_VERSION = 1;
// ---------------------------------------------------------------------- field readers
/** A JSON object with its place in the file, so that every error says what is wrong and where. */
class JsonObject {
    where;
    v;
    constructor(v, where) {
        if (typeof v !== "object" || v === null || Array.isArray(v))
            throw new Error(`${where} is not an object`);
        this.where = where;
        this.v = v;
    }
    has(key) {
        return this.v[key] !== undefined;
    }
    read(key, ok, what) {
        if (!ok(this.v[key]))
            throw new Error(`${this.where}: "${key}" is not ${what}`);
        return this.v[key];
    }
    num(key) {
        return this.read(key, Number.isFinite, "a finite number");
    }
    numOrNull(key) {
        return this.read(key, (x) => x === null || Number.isFinite(x), "a finite number or null");
    }
    str(key) {
        return this.read(key, (x) => typeof x === "string", "a string");
    }
    strOrNull(key) {
        return this.read(key, (x) => x === null || typeof x === "string", "a string or null");
    }
    flag(key) {
        return this.v[key] === true;
    }
    list(key, ok, what) {
        return this.read(key, (x) => Array.isArray(x) && x.length > 0 && x.every(ok), `a non-empty list of ${what}`);
    }
    nums(key) {
        return this.list(key, Number.isFinite, "finite numbers");
    }
    node(key) {
        return new JsonObject(this.v[key], `${this.where}: "${key}"`);
    }
    nodes(key) {
        return toNodes(this.v[key], `${this.where}: "${key}"`);
    }
}
function toNodes(v, where) {
    if (!Array.isArray(v) || v.length === 0)
        throw new Error(`${where} is not a non-empty list`);
    return v.map((x, i) => new JsonObject(x, `${where}[${i}]`));
}
function sameLength(n, lists, min) {
    const lengths = Object.values(lists).map((l) => l.length);
    if (lengths.some((l) => l !== lengths[0]) || lengths[0] < min) {
        throw new Error(`${n.where}: ${Object.keys(lists).join(", ")} need one common length of at least ${min}, got ${lengths.join(", ")}`);
    }
}
// ---------------------------------------------------------------------- one parser per file
const PARAM_KEYS = [
    "physics_hz", "decision_hz", "time_limit_s", "accel", "brake", "drag", "min_turn_radius", "lat_accel",
    "grass_drag", "grass_lat_accel",
];
function parseParams(raw) {
    const n = new JsonObject(raw, "params.json");
    for (const k of PARAM_KEYS)
        if (n.num(k) <= 0)
            throw new Error(`params.json: "${k}" must be positive`);
    return raw;
}
function parseTrack(raw, where) {
    const n = new JsonObject(raw, where);
    const tuple = (len) => (x) => Array.isArray(x) && x.length === len && x.every(Number.isFinite);
    const lists = { points: n.list("points", tuple(2), "points"), left: n.list("left", tuple(2), "points"), right: n.list("right", tuple(2), "points") };
    sameLength(n, lists, 3);
    const gates = n.list("gates", tuple(4), "gates (4 numbers)");
    if (gates.length !== n.num("n_gates"))
        throw new Error(`${where}: "n_gates" does not match the gates`);
    if (n.nums("start_pose").length !== 3)
        throw new Error(`${where}: "start_pose" needs 3 numbers`);
    n.str("id");
    n.num("width");
    n.num("length");
    return raw;
}
const parseVersions = (n) => n.nodes("code_versions").map((v) => ({ commit: v.strOrNull("commit"), dirty: v.flag("dirty") }));
function parseManifest(raw, params, track) {
    const n = new JsonObject(raw, "manifest.json");
    if (n.num("version") !== FORMAT_VERSION) {
        throw new Error(`manifest.json: this page reads format version ${FORMAT_VERSION}, the bundle has ${n.num("version")}`);
    }
    if (n.str("track_id") !== track.id)
        throw new Error(`the bundle is for track "${n.str("track_id")}", the page has "${track.id}"`);
    for (const k of ["decision_hz", "time_limit_s"]) {
        if (n.num(k) !== params[k])
            throw new Error(`the bundle was made with ${k} = ${n.num(k)}, params.json has ${params[k]}`);
    }
    const g = n.has("gallery") ? n.node("gallery") : null;
    return {
        track_id: n.str("track_id"),
        params_hash: n.str("params_hash"),
        reward: n.str("reward"),
        budget: n.num("budget"),
        methods: n.list("methods", (x) => typeof x === "string", "strings"),
        seeds: n.nums("seeds"),
        code_versions: parseVersions(n),
        gallery: g && { code_versions: parseVersions(g), earlyStep: g.has("early_step") ? g.num("early_step") : null },
    };
}
const parseResult = (n) => ({ lapTime: n.numOrNull("lap_time_s"), metres: n.num("credited_progress_m") });
function parseTrajectory(n) {
    const tr = { x: n.nums("x"), y: n.nums("y"), heading: n.nums("heading"), speed: n.nums("speed") };
    sameLength(n, tr, 2);
    return tr;
}
function parseLeaderboard(raw) {
    return toNodes(raw, "leaderboard.json").map((n) => ({
        method: n.str("method"), medianSeed: n.num("median_seed"), lapsCompleted: n.num("laps_completed"),
        nSeeds: n.num("n_seeds"), result: parseResult(n),
    }));
}
function parseCurves(raw) {
    return new Map(new JsonObject(raw, "curves.json").nodes("methods").map((m) => [m.str("method"), m.nodes("runs").map((r) => {
            const steps = r.nums("steps");
            const metres = r.nums("credited_progress_m");
            const lapTimes = r.list("lap_time_s", (x) => x === null || Number.isFinite(x), "numbers or nulls");
            sameLength(r, { steps, credited_progress_m: metres, lap_time_s: lapTimes }, 1);
            return { seed: r.num("seed"), steps, metres, lapTimes };
        })]));
}
const parseGhost = (raw, where) => new JsonObject(raw, where).nodes("checkpoints").map((c) => ({ ...parseTrajectory(c), steps: c.num("steps"), result: parseResult(c) }));
const parseGalleryCar = (n) => ({
    ...parseTrajectory(n), result: parseResult(n), meanSpeed: n.num("mean_speed_mps"),
    onTrackFrac: n.num("on_track_frac"), netProgress: n.num("progress_m"), fullLaps: n.num("full_laps"),
});
function parseGalleryRun(n) {
    const early = n.has("early") ? n.node("early") : null;
    return {
        ...parseGalleryCar(n),
        seed: n.num("seed"),
        early: early && { ...parseGalleryCar(early), scheduledSteps: early.num("scheduled_steps") },
        checkpoints: n.has("checkpoints") ? n.nodes("checkpoints").map((c) => ({
            scheduledSteps: c.num("scheduled_steps"), steps: c.num("steps"), lapTime: c.numOrNull("lap_time_s"),
            metres: c.num("credited_progress_m"), netProgress: c.num("progress_m"), onTrackFrac: c.num("on_track_frac"),
        })) : [],
    };
}
function parseGallery(raw) {
    return toNodes(raw, "gallery.json").map((e) => ({
        reward: e.str("reward"),
        method: e.str("method"),
        budget: e.num("budget"),
        runs: e.nodes("runs").map(parseGalleryRun),
    }));
}
// ---------------------------------------------------------------------- loading
async function getJson(url) {
    const r = await fetch(url);
    if (!r.ok)
        throw new Error(`GET ${url} failed: HTTP ${r.status}`);
    try {
        return await r.json();
    }
    catch (e) {
        throw new Error(`${url} is not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
    }
}
/**
 * The folder the page reads its files from, as a path ending in "/". `attr` is the value of
 * data-asset-root on <html> (undefined when absent, which means the server's root) and may be
 * relative to `baseUri`. A value that does not name a folder on this server is an error.
 */
export function assetRoot(attr, baseUri) {
    const where = `data-asset-root="${attr}" on <html>`;
    if (attr === "")
        throw new Error(`${where} is empty`);
    let url;
    try {
        url = new URL(attr ?? "/", baseUri);
    }
    catch {
        throw new Error(`${where} is not a valid URL`);
    }
    if (url.origin !== new URL(baseUri).origin)
        throw new Error(`${where} must be on this server, got ${url.href}`);
    if (url.search || url.hash)
        throw new Error(`${where} must be a folder, without a query or a fragment`);
    return url.pathname.replace(/\/*$/, "/");
}
export const trackUrl = (root) => `${root}tracks/track01.compiled.json`;
/** The bundle directory of a page URL, without a trailing slash. Other origins are refused. */
export function bundleUrl(page, root) {
    const url = new URL(page.searchParams.get("bundle") || `${root}export/site`, page);
    if (url.origin !== page.origin)
        throw new Error(`the bundle must be on this server, got ${url.href}`);
    return url.pathname.replace(/\/+$/, "");
}
export async function loadPageData(root, base) {
    const trackFile = trackUrl(root);
    const [rawParams, rawTrack, rawManifest] = await Promise.all([`${root}params.json`, trackFile, `${base}/manifest.json`].map(getJson));
    const params = parseParams(rawParams);
    const track = parseTrack(rawTrack, trackFile);
    const manifest = parseManifest(rawManifest, params, track);
    // The manifest says whether there is a gallery, so a bundle without one costs no failed request.
    const [rawBoard, rawCurves, rawGallery] = await Promise.all([
        getJson(`${base}/leaderboard.json`), getJson(`${base}/curves.json`),
        manifest.gallery ? getJson(`${base}/gallery.json`) : null,
    ]);
    const leaderboard = parseLeaderboard(rawBoard);
    const curves = parseCurves(rawCurves);
    const ghosts = new Map(await Promise.all(leaderboard.map(async ({ method }) => {
        if (!curves.has(method))
            throw new Error(`curves.json has no method "${method}", leaderboard.json does`);
        const name = `ghosts/${method}.json`;
        return [method, parseGhost(await getJson(`${base}/${name}`), name)];
    })));
    return { params, track, bundle: { manifest, leaderboard, curves, ghosts, gallery: manifest.gallery ? parseGallery(rawGallery) : [] } };
}
