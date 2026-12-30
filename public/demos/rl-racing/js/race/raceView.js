// Race view: the player against the ghosts, one lap from the standing start.
import { CarSim } from "../src/sim.js";
import { button, h, surface, swatch, table } from "./dom.js";
import { fmtGap, fmtInt, fmtResult, fmtSeconds } from "./format.js";
import { lerpPose, sampleAt } from "./playback.js";
import { CreditMeter, creditedUpTo } from "./progress.js";
import { ranked } from "./ranking.js";
import { drawCars, drawGate, drawMinimap, drawTrack, followCamera } from "./render.js";
import { categorical, methodName, PLAYER_COLOR } from "./theme.js";
const FOLLOW_PPM = 8; // pixels per metre
const COUNTDOWN_S = 3;
const GO_S = 0.7; // how long "GO" stays on screen
const DRIVE_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"]);
const START_KEYS = new Set([" ", "Enter"]);
/** The best lap is kept per track and physics version. Storage may be blocked: then it is not kept. */
function bestLapStore(key) {
    let best = null;
    try {
        const v = Number(localStorage.getItem(key));
        if (Number.isFinite(v) && v > 0)
            best = v;
    }
    catch (e) {
        console.warn("best lap not readable", e);
    }
    return {
        get: () => best,
        set(v) {
            best = v;
            try {
                localStorage.setItem(key, String(v));
            }
            catch (e) {
                console.warn("best lap not saved", e);
            }
        },
    };
}
/** `limit` (s) ends the race early; it is the full time limit outside tests. */
export function createRaceView({ params, track, bundle }, art, limit) {
    const { manifest, leaderboard } = bundle;
    const store = bestLapStore(`rl-racing:best-lap:${track.id}:${manifest.params_hash}`);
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
    // ---------------------------------------------------------------- page elements
    const canvas = h("canvas");
    const time = h("div", { className: "time" });
    const speed = h("div", { className: "num" });
    const best = h("div", { className: "num" });
    const count = h("div", { className: "count" });
    const box = h("div", { className: "box" });
    const root = h("div", { className: "view" }, h("section", { className: "stage" }, h("div", { className: "screen" }, canvas, h("div", { className: "hud" }, time, speed, best), count, box)), h("aside", { className: "side" }, h("h2", {}, "Ghosts"), h("p", { className: "note" }, "In leaderboard order. The slider picks how long the agent had trained."), ...ghosts.map((g, i) => ghostPanel(g, i))));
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
        slider.setAttribute("aria-label", `${g.name} checkpoint`);
        const steps = h("span");
        const result = h("span", { className: "num" });
        result.dataset.role = "checkpoint-result";
        const show = () => {
            const c = g.checkpoints[g.index];
            steps.textContent = `after ${fmtInt(c.steps)} steps`;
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
        const panel = h("div", { className: "ghost" }, h("label", { className: "name" }, check, swatch(g.color), g.name, h("span", { className: "median num" }, fmtResult(entry.result))), h("div", { className: "row" }, h("span", {}, `median of ${entry.nSeeds} seeds`), h("span", {}, `laps on ${entry.lapsCompleted} of ${entry.nSeeds} seeds`)), slider, h("div", { className: "row" }, steps, result));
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
        showBox();
    }
    function finish(lapTime) {
        const previous = store.get();
        const newBest = lapTime !== null && (previous === null || lapTime < previous);
        if (newBest)
            store.set(lapTime);
        phase = "finished";
        clock = sim.time;
        before = sim.state;
        outcome = { result: { lapTime, metres: meter.credited }, time: sim.time, newBest };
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
    // ---------------------------------------------------------------- overlays
    /** A ghost's result in a race of `limit` seconds; the bundle's numbers are for the full limit. */
    function ghostResult(c) {
        if (limit >= params.time_limit_s)
            return c.result;
        const lapTime = c.result.lapTime !== null && c.result.lapTime <= limit ? c.result.lapTime : null;
        return { lapTime, metres: creditedUpTo(c, sim.prepared, params, limit) };
    }
    function showBox() {
        box.hidden = phase === "countdown" || phase === "running";
        if (box.hidden)
            return;
        box.classList.toggle("low", !outcome); // before a race the box leaves the cars visible
        if (!outcome) {
            box.replaceChildren(h("h2", {}, "One lap against the ghosts"), h("div", {}, "Drive with the arrow keys or WASD. Grass slows you down."), h("div", {}, `You have ${limit} s, with the same car and controls as the agents.`), h("div", { className: "actions" }, button("Start (Space)", () => reset("countdown"))));
            return;
        }
        const { result, time: stopped, newBest } = outcome;
        const you = { name: "You", color: PLAYER_COLOR, steps: "", result, gap: "" };
        const entries = ranked([you, ...ghosts.filter((g) => g.visible).map((g) => {
                const c = g.checkpoints[g.index];
                const r = ghostResult(c);
                return { name: g.name, color: g.color, steps: fmtInt(c.steps), result: r, gap: fmtGap(result, r, creditedUpTo(c, sim.prepared, params, stopped), track.length) };
            })]);
        const place = entries.indexOf(you) + 1;
        const t = table([{ text: "" }, { text: "" }, { text: "Trained steps", right: true }, { text: "Result", right: true }, { text: "Gap to you", right: true }], entries.map((e, i) => [[String(i + 1)], [swatch(e.color), e.name], [e.steps], [fmtResult(e.result)], [e.gap]]));
        t.tBodies[0].rows[place - 1].className = "you";
        box.replaceChildren(h("h2", {}, result.lapTime === null ? `Time is up: ${fmtResult(result)}` : `Lap time ${fmtResult(result)}${newBest ? " - new best" : ""}`), h("p", {}, `You are ${place} of ${entries.length}.`), t, h("div", { className: "actions" }, button("Again (Space)", () => reset("countdown"))));
    }
    function showHud() {
        const shown = outcome ? (outcome.result.lapTime ?? outcome.time) : clock;
        time.textContent = fmtSeconds(shown);
        speed.textContent = `${(sim.state.speed * 3.6).toFixed(0)} km/h${sim.onTrack ? "" : "  GRASS"}`;
        speed.classList.toggle("grass", !sim.onTrack);
        const b = store.get();
        best.textContent = `Best lap ${b === null ? "-" : fmtSeconds(b)}`;
        count.textContent = phase === "countdown" ? String(Math.ceil(countdown)) : phase === "running" && clock < GO_S ? "GO" : "";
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
        if (!DRIVE_KEYS.has(k) && !START_KEYS.has(k) && k !== "r")
            return;
        e.preventDefault();
        if (DRIVE_KEYS.has(k))
            keys.add(k);
        else if (!e.repeat && (k === "r" || !racing))
            reset("countdown");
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
            const cam = followCamera(player, FOLLOW_PPM, W, H);
            drawTrack(ctx, art, cam, W, H);
            if (phase === "running")
                drawGate(ctx, cam, track.gates[sim.nextGate]);
            const cars = ghosts.filter((g) => g.visible).map((g) => ({ pose: ghostPose(g), color: g.color, label: g.name, alpha: 0.7 }));
            cars.push({ pose: player, color: PLAYER_COLOR, label: "" });
            drawCars(ctx, cam, cars, W, H, 0, false);
            drawMinimap(ctx, art, cars, H);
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
