// The whole-track player shared by the training and gallery views: several recordings played
// together, with play/pause, restart and speed controls.
import { button, h, surface } from "./dom.js";
import { fmtNum, t } from "./i18n.js";
import { durationOf, sampleAt } from "./playback.js";
import { drawCars, drawTrack, drawTrail, fitCamera } from "./render.js";
const SPEEDS = [1, 2, 4];
const TRAIL_S = 5;
const TRAIL_POINTS = 50;
const MIN_CAR_PX = 16;
export class Stage {
    root;
    time = 0;
    playing = true;
    speed = 1;
    duration = 0;
    actors = [];
    canvas = h("canvas");
    clock = h("span", { className: "clock" });
    playButton;
    art;
    hz;
    constructor(art, hz) {
        this.art = art;
        this.hz = hz;
        this.playButton = button(t().pause, () => {
            if (!this.playing && this.time >= this.duration)
                this.time = 0;
            this.setPlaying(!this.playing);
        });
        const speeds = SPEEDS.map((s) => button(`${s}x`, () => {
            this.speed = s;
            showSpeed();
        }));
        const showSpeed = () => speeds.forEach((b, i) => b.setAttribute("aria-pressed", String(SPEEDS[i] === this.speed)));
        showSpeed();
        this.root = h("section", { className: "stage" }, h("div", { className: "screen" }, this.canvas), h("div", { className: "controls" }, this.playButton, button(t().restart, () => this.restart()), ...speeds, this.clock));
    }
    /** Replace the cars and start again from t = 0. The last actor is drawn on top. */
    setActors(actors) {
        this.actors = actors;
        this.duration = Math.max(...actors.map((a) => durationOf(a.trajectory, this.hz)));
        this.restart();
    }
    poses() {
        return this.actors.map((a) => sampleAt(a.trajectory, this.hz, this.time));
    }
    frame(dt) {
        if (this.playing) {
            this.time = Math.min(this.time + dt * this.speed, this.duration);
            if (this.time >= this.duration)
                this.setPlaying(false);
        }
        this.clock.textContent = `${fmtNum(this.time, 1)} / ${fmtNum(this.duration)} s`;
        const { ctx, W, H } = surface(this.canvas);
        const cam = fitCamera(this.art.bounds, 0, 0, W, H, 36);
        drawTrack(ctx, this.art, cam, W, H);
        for (const a of this.actors) {
            const from = Math.max(this.time - TRAIL_S, 0);
            const trail = Array.from({ length: TRAIL_POINTS + 1 }, (_, i) => sampleAt(a.trajectory, this.hz, from + (i / TRAIL_POINTS) * (this.time - from)));
            drawTrail(ctx, cam, trail, a.color);
        }
        const poses = this.poses();
        drawCars(ctx, cam, this.actors.map((a, i) => ({ pose: poses[i], color: a.color, label: a.label })), W, H, MIN_CAR_PX, true);
    }
    restart() {
        this.time = 0;
        this.setPlaying(true);
    }
    setPlaying(on) {
        this.playing = on;
        this.playButton.textContent = on ? t().pause : t().play;
    }
}
