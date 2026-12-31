// Race view: the player against the ghosts, one lap from the standing start. In spectator mode
// (`watch`, for devices with no keyboard) there is no player: the ghosts race and the camera follows
// the one in front.
import { CarSim } from "../src/sim.js";
import { button, h, surface, swatch, table } from "./dom.js";
import { fmtGap, fmtInt, fmtResult, fmtSeconds } from "./format.js";
import { fill, fmtNum, t } from "./i18n.js";
import { lerpPose, sampleAt } from "./playback.js";
import { CreditMeter, creditedUpTo } from "./progress.js";
import { ranked } from "./ranking.js";
import { drawCars, drawGate, drawMinimap, drawTrack, followCamera } from "./render.js";
import { categorical, methodName, PLAYER_COLOR } from "./theme.js";
import { addResult, parseTop } from "./topThree.js";
const FOLLOW_PPM = 8; // pixels per metre
const COUNTDOWN_S = 3;
const GO_S = 0.7; // how long "GO" stays on screen
const EYE_RATE = 5; // 1/s: how fast the spectator camera closes on the car it follows
const DRIVE_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"]);
const START_KEYS = new Set([" ", "Enter"]);
/** The player's three best races, kept in this browser. Storage may be blocked: then they last until the page closes. */
function topStore(key) {
    let top = [];
    try {
        top = parseTop(localStorage.getItem(key));
    }
    catch (e) {
        console.warn("best races not readable", e);
    }
    return {
        get: () => top,
        add(r) {
            top = addResult(top, r);
            try {
                localStorage.setItem(key, JSON.stringify(top));
            }
            catch (e) {
                console.warn("best races not saved", e);
            }
        },
    };
}
/** `limit` (s) ends the race early; it is the full time limit outside tests. `watch`: spectator mode. */
export function createRaceView({ params, track, bundle }, art, limit, watch = false) {
    const { manifest, leaderboard } = bundle;
    // Races on another track, with other physics or with another time limit are not comparable.
    const store = topStore(`rl-racing:top-three:v1:${track.id}:${manifest.params_hash}:${limit}`);
    const ghosts = leaderboard.map(({ method }) => {
        const checkpoints = bundle.ghosts.get(method);
        return { method, name: methodName(method), color: categorical(manifest.methods.indexOf(method)), checkpoints, index: checkpoints.length - 1, visible: true };
    });
    const sim = new CarSim(track, params);
    const tickS = 1 / params.physics_hz;
    let phase = "idle";
    let countdown = 0;
    let acc = 0;
    let ticks = 0;
    let steer = 0;
    let throttle = 0;
    let before = sim.state; // state one tick ago, to draw between ticks
    let clock = 0; // race time that is drawn
    let meter = new CreditMeter(sim.prepared, params, sim.state.x, sim.state.y);
    let outcome = null;
    const keys = new Set();
    const eye = { x: sim.state.x, y: sim.state.y }; // where the spectator camera looks
    // ---------------------------------------------------------------- page elements
    const canvas = h("canvas");
    const time = h("div", { className: "time" });
    const speed = h("div", { className: "num" });
    const best = h("div", { className: "num" });
    const count = h("div", { className: "count" });
    const box = h("div", { className: "box" });
    const topList = h("section", { className: "top" });
    const root = h("div", { className: "view" }, h("section", { className: "stage" }, h("div", { className: "screen" }, canvas, h("div", { className: "hud" }, time, speed, best), count, box)), h("aside", { className: "side" }, topList, h("h2", {}, t().ghosts), h("p", { className: "note" }, t().ghostsNote), ...ghosts.map((g, i) => ghostPanel(g, i))));
    function ghostPanel(g, i) {
        const entry = leaderboard[i];
        const check = h("input", { type: "checkbox" });
        check.checked = true;
        check.addEventListener("change", () => {
            g.visible = check.checked;
            check.blur(); // the keyboard goes back to the race
            showBox();
        });
        const slider = h("input", { type: "range" });
        slider.max = String(g.checkpoints.length - 1);
        slider.value = String(g.index);
        slider.setAttribute("aria-label", fill(t().ghostCheckpoint, { name: g.name }));
        const steps = h("span");
        const result = h("span", { className: "num" });
        result.dataset.role = "checkpoint-result";
        const show = () => {
            const c = g.checkpoints[g.index];
            steps.textContent = fill(t().afterSteps, { n: fmtInt(c.steps) });
            slider.setAttribute("aria-valuetext", steps.textContent);
            result.textContent = fmtResult(c.result);
        };
        slider.addEventListener("input", () => {
            g.index = Number(slider.value);
            show();
            showBox();
        });
        slider.addEventListener("change", () => slider.blur());
        show();
        const panel = h("div", { className: "ghost" }, h("label", { className: "name" }, check, swatch(g.color), g.name, h("span", { className: "median num" }, fmtResult(entry.result))), h("div", { className: "row" }, h("span", {}, fill(t().medianOf, { n: entry.nSeeds })), h("span", {}, fill(t().lapsOn, { k: entry.lapsCompleted, n: entry.nSeeds }))), slider, h("div", { className: "row" }, steps, result));
        panel.dataset.method = g.method;
        return panel;
    }
    // ---------------------------------------------------------------- race flow
    function reset(next) {
        sim.reset();
        before = sim.state;
        meter = new CreditMeter(sim.prepared, params, sim.state.x, sim.state.y);
        phase = next;
        countdown = COUNTDOWN_S;
        acc = ticks = clock = 0;
        outcome = null;
        eye.x = sim.state.x;
        eye.y = sim.state.y;
        showBox();
    }
    /** Start or restart a race. A spectator race needs at least one ghost. */
    function start() {
        if (!watch || ghosts.some((g) => g.visible))
            reset("countdown");
    }
    function finish(lapTime) {
        phase = "finished";
        clock = sim.time;
        before = sim.state;
        outcome = { result: { lapTime, metres: meter.credited }, time: sim.time };
        store.add(outcome.result);
        showBox();
    }
    function tick() {
        // As in the viewer: the keyboard is read once per decision (20 Hz) and held, like an agent's action.
        if (ticks % sim.substeps === 0) {
            const down = (...ks) => Number(ks.some((k) => keys.has(k)));
            steer = down("ArrowLeft", "a") - down("ArrowRight", "d"); // +1 = left
            throttle = down("ArrowUp", "w") - down("ArrowDown", "s");
        }
        before = sim.state;
        const r = sim.tick(steer, throttle);
        ticks++;
        if (ticks % sim.substeps === 0)
            meter.advance(sim.state.x, sim.state.y);
        if (r.lapCompleted)
            finish(r.lapTime);
        else if (sim.time >= limit)
            finish(null);
    }
    function advance(dt) {
        if (phase === "countdown") {
            countdown -= dt;
            if (countdown <= 0)
                phase = "running";
        }
        else if (phase === "running" && watch) {
            const end = watchEnd();
            clock = Math.min(clock + dt, end);
            if (clock >= end) {
                phase = "finished";
                outcome = { result: { lapTime: null, metres: 0 }, time: clock }; // no player: only `time` is read
                showBox();
            }
        }
        else if (phase === "running") {
            acc += dt;
            while (phase === "running" && acc >= tickS) {
                tick();
                acc -= tickS;
            }
            if (phase === "running")
                clock = Math.max(sim.time - tickS + acc, 0);
        }
        else if (phase === "finished") {
            clock = Math.max(clock, Math.min(clock + dt, limit)); // the ghosts drive on behind the result box
        }
    }
    const playerPose = () => (phase === "running" ? lerpPose(before, sim.state, Math.min(acc / tickS, 1)) : sim.state);
    const ghostPose = (g) => sampleAt(g.checkpoints[g.index], params.decision_hz, clock);
    // ---------------------------------------------------------------- spectator mode
    /** Credited metres of a recording after each decision step, computed once per checkpoint. */
    const progress = new WeakMap();
    function creditedAt(c, time) {
        let p = progress.get(c);
        if (!p) {
            const m = new CreditMeter(sim.prepared, params, c.x[0], c.y[0]);
            p = Float64Array.from(c.x, (x, i) => (i ? (m.advance(x, c.y[i]), m.credited) : 0));
            progress.set(c, p);
        }
        return p[Math.min(Math.floor(time * params.decision_hz + 1e-6), p.length - 1)];
    }
    /** The race is over when every shown ghost has finished its lap, or at the time limit. */
    function watchEnd() {
        const laps = ghosts.filter((g) => g.visible).map((g) => g.checkpoints[g.index].result.lapTime ?? Infinity);
        return Math.min(limit, Math.max(0, ...laps));
    }
    /** The ghost the camera follows: the one furthest on that is still lapping, else the winner. */
    function leader() {
        const shown = ghosts.filter((g) => g.visible);
        const lapping = shown.filter((g) => clock < (g.checkpoints[g.index].result.lapTime ?? Infinity));
        if (lapping.length === 0)
            return ranked(shown.map((g) => ({ g, result: g.checkpoints[g.index].result })))[0]?.g ?? null;
        const metres = (g) => creditedAt(g.checkpoints[g.index], clock);
        return lapping.reduce((a, b) => (metres(b) > metres(a) ? b : a));
    }
    function showWatchBox() {
        const none = !ghosts.some((g) => g.visible);
        const action = (text) => {
            const b = button(text, start);
            b.disabled = none;
            return h("div", { className: "actions" }, b);
        };
        if (!outcome) {
            box.replaceChildren(h("h2", {}, t().watchTitle), h("div", {}, t().watchWhy), h("div", {}, fill(t().watchLimit, { limit })), action(t().watchStart));
            return;
        }
        const entries = ranked(ghosts.filter((g) => g.visible).map((g) => {
            const c = g.checkpoints[g.index];
            return { name: g.name, color: g.color, steps: fmtInt(c.steps), result: ghostResult(c) };
        }));
        box.replaceChildren(h("h2", {}, t().watchOver), table([{ text: "" }, { text: "" }, { text: t().colTrained, right: true }, { text: t().colResult, right: true }], entries.map((e, i) => [[String(i + 1)], [swatch(e.color), e.name], [e.steps], [fmtResult(e.result)]])), action(t().watchAgain));
    }
    // ---------------------------------------------------------------- overlays
    /** A ghost's result in a race of `limit` seconds; the bundle's numbers are for the full limit. */
    function ghostResult(c) {
        if (limit >= params.time_limit_s)
            return c.result;
        const lapTime = c.result.lapTime !== null && c.result.lapTime <= limit ? c.result.lapTime : null;
        return { lapTime, metres: creditedUpTo(c, sim.prepared, params, limit) };
    }
    /** The player's best races in the side panel, with the one that just ended marked. Hidden while there are none. */
    function showTop() {
        const top = store.get();
        topList.hidden = watch || top.length === 0;
        if (topList.hidden)
            return;
        const results = table([{ text: "" }, { text: t().colResult, right: true }, { text: "" }], top.map((r, i) => [[String(i + 1)], [fmtResult(r)], [r === outcome?.result ? t().topThisRace : ""]]));
        top.forEach((r, i) => results.tBodies[0].rows[i].classList.toggle("you", r === outcome?.result));
        topList.replaceChildren(h("h2", {}, t().topTitle), results);
    }
    function showBox() {
        showTop();
        box.hidden = phase === "countdown" || phase === "running";
        if (box.hidden)
            return;
        box.classList.toggle("low", !outcome); // before a race the box leaves the cars visible
        if (watch)
            return showWatchBox();
        if (!outcome) {
            box.replaceChildren(h("h2", {}, t().startTitle), h("div", {}, t().startDrive), h("div", {}, fill(t().startLimit, { limit })), h("div", { className: "actions" }, button(t().start, start)));
            return;
        }
        const { result, time: stopped } = outcome;
        const topPlace = store.get().indexOf(result) + 1; // 0: not among the three best
        const newBest = topPlace === 1 && result.lapTime !== null;
        const you = { name: t().you, color: PLAYER_COLOR, steps: "", result, gap: "" };
        const entries = ranked([you, ...ghosts.filter((g) => g.visible).map((g) => {
                const c = g.checkpoints[g.index];
                const r = ghostResult(c);
                return { name: g.name, color: g.color, steps: fmtInt(c.steps), result: r, gap: fmtGap(result, r, creditedUpTo(c, sim.prepared, params, stopped), track.length) };
            })]);
        const place = entries.indexOf(you) + 1;
        const results = table([{ text: "" }, { text: "" }, { text: t().colTrained, right: true }, { text: t().colResult, right: true }, { text: t().colGap, right: true }], entries.map((e, i) => [[String(i + 1)], [swatch(e.color), e.name], [e.steps], [fmtResult(e.result)], [e.gap]]));
        results.tBodies[0].rows[place - 1].className = "you";
        box.replaceChildren(h("h2", {}, result.lapTime === null ? fill(t().timeUp, { result: fmtResult(result) }) : `${fill(t().lapDone, { result: fmtResult(result) })}${newBest ? t().newBest : ""}`), h("p", {}, fill(t().place, { place, n: entries.length }), ...(topPlace ? [` ${fill(t().topEntered, { place: topPlace })}`] : [])), results, h("div", { className: "actions" }, button(t().again, start)));
    }
    function showHud() {
        const shown = outcome ? (outcome.result.lapTime ?? outcome.time) : clock;
        time.textContent = fmtSeconds(shown);
        const kmh = (v) => `${fmtNum(v * 3.6)} km/h`;
        if (watch) {
            const g = leader();
            speed.textContent = g ? `${g.name}  ${kmh(ghostPose(g).speed)}` : "";
        }
        else {
            speed.textContent = `${kmh(sim.state.speed)}${sim.onTrack ? "" : `  ${t().grass}`}`;
            speed.classList.toggle("grass", !sim.onTrack);
            const b = store.get()[0]?.lapTime ?? null; // laps rank above partial races
            best.textContent = fill(t().bestLap, { t: b === null ? "-" : fmtSeconds(b) });
        }
        count.textContent = phase === "countdown" ? String(Math.ceil(countdown)) : phase === "running" && clock < GO_S ? t().go : "";
    }
    // ---------------------------------------------------------------- keyboard
    const keyName = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    addEventListener("keydown", (e) => {
        if (!root.isConnected || root.hidden || e.ctrlKey || e.metaKey || e.altKey)
            return;
        const racing = phase === "countdown" || phase === "running";
        // Outside a race a focused control keeps its own keys.
        if (!racing && e.target instanceof Element && e.target.closest("button, input, select"))
            return;
        const k = keyName(e);
        // A spectator has nothing to drive: the drive keys keep their own use, such as scrolling.
        if (!(DRIVE_KEYS.has(k) && !watch) && !START_KEYS.has(k) && k !== "r")
            return;
        e.preventDefault(); // or the arrows and Space would scroll the page during a race
        if (DRIVE_KEYS.has(k))
            keys.add(k);
        else if (!e.repeat && (k === "r" || !racing))
            start();
    });
    addEventListener("keyup", (e) => keys.delete(keyName(e)));
    addEventListener("blur", () => keys.clear());
    showBox();
    return {
        root,
        frame(dt) {
            advance(dt);
            const { ctx, W, H } = surface(canvas);
            const player = playerPose();
            const followed = watch ? leader() : null;
            if (followed) {
                const target = ghostPose(followed);
                const f = 1 - Math.exp(-EYE_RATE * dt);
                eye.x += f * (target.x - eye.x);
                eye.y += f * (target.y - eye.y);
            }
            const cam = followCamera(watch ? { ...player, ...eye } : player, FOLLOW_PPM, W, H);
            drawTrack(ctx, art, cam, W, H);
            if (phase === "running" && !watch)
                drawGate(ctx, cam, track.gates[sim.nextGate]);
            // The followed ghost last: on top, and the larger dot of the minimap.
            const cars = ghosts.filter((g) => g.visible).sort((a, b) => Number(a === followed) - Number(b === followed))
                .map((g) => ({ pose: ghostPose(g), color: g.color, label: g.name, alpha: watch ? 1 : 0.7 }));
            if (!watch)
                cars.push({ pose: player, color: PLAYER_COLOR, label: "" });
            drawCars(ctx, cam, cars, W, H, 0, false);
            drawMinimap(ctx, art, cars, W, H);
            showHud();
        },
        hide() {
            keys.clear();
            if (phase !== "finished")
                reset("idle");
        },
        snapshot: () => ({ phase, time: clock, player: playerPose(), ghosts: ghosts.map((g) => ({ method: g.method, pose: ghostPose(g) })) }),
    };
}
