// Canvas drawing shared by the views: cameras, track, cars, labels and minimap.
// World y points up, canvas y points down: the flip lives in `toScreen` and `applyWorld` only.
import { fill, t } from "./i18n.js";
const CAR_LEN = 4;
const CAR_WID = 2;
const OUTLINE = "#111";
const STRIPE_M = 20; // mowing stripes: they make motion visible on the grass
const LABEL_FONT = "600 11px system-ui, sans-serif";
const LABEL_H = 16;
const CROWD_PX = 14; // cars closer than this share a label when there are more than CROWD_MAX
const CROWD_MAX = 3;
export function makeTrackArt(track) {
    const loop = (pts, into = new Path2D()) => {
        pts.forEach(([x, y], i) => (i ? into.lineTo(x, y) : into.moveTo(x, y)));
        into.closePath();
        return into;
    };
    const edges = [...track.left, ...track.right];
    const xs = edges.map((p) => p[0]);
    const ys = edges.map((p) => p[1]);
    return {
        asphalt: loop(track.right, loop(track.left)), // two loops, filled with "evenodd"
        centre: loop(track.points),
        start: [...track.left[0], ...track.right[0]],
        bounds: { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) },
    };
}
/** Camera that fits the bounds into a rectangle of the canvas. */
export function fitCamera(b, x, y, w, h, pad) {
    const scale = Math.max(Math.min((w - 2 * pad) / (b.maxX - b.minX), (h - 2 * pad) / (b.maxY - b.minY)), 0.01);
    return { scale, cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2, ox: x + w / 2, oy: y + h / 2 };
}
export const followCamera = (p, scale, W, H) => ({ scale, cx: p.x, cy: p.y, ox: W / 2, oy: H / 2 });
export const toScreen = (c, x, y) => [c.ox + (x - c.cx) * c.scale, c.oy - (y - c.cy) * c.scale];
const applyWorld = (ctx, c) => ctx.transform(c.scale, 0, 0, -c.scale, c.ox - c.cx * c.scale, c.oy + c.cy * c.scale);
export function drawTrack(ctx, art, cam, W, H) {
    ctx.fillStyle = "#2d5a27";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#315f2b";
    const step = 2 * STRIPE_M * cam.scale;
    const [zero] = toScreen(cam, 0, 0);
    for (let x = (((zero % step) + step) % step) - step; x < W; x += step)
        ctx.fillRect(x, 0, step / 2, H);
    ctx.save();
    applyWorld(ctx, cam);
    const px = 1 / cam.scale;
    ctx.fillStyle = "#444";
    ctx.fill(art.asphalt, "evenodd");
    ctx.strokeStyle = "#d8d8d8";
    ctx.lineWidth = Math.max(0.25, px);
    ctx.stroke(art.asphalt);
    ctx.strokeStyle = "#ffffff55";
    ctx.lineWidth = Math.max(0.15, px);
    ctx.setLineDash([2, 4]);
    ctx.stroke(art.centre);
    // Start line: white with black squares on top.
    const [ax, ay, bx, by] = art.start;
    for (const [style, dash] of [["#fff", []], ["#111", [1, 1]]]) {
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.strokeStyle = style;
        ctx.lineWidth = 1;
        ctx.setLineDash(dash);
        ctx.stroke();
    }
    ctx.restore();
}
/** The gate the player must cross next; it reaches onto the grass on both sides, as in the lap rule. */
export function drawGate(ctx, cam, gate) {
    const [ax, ay, bx, by] = gate;
    ctx.beginPath();
    ctx.moveTo(...toScreen(cam, ax, ay));
    ctx.lineTo(...toScreen(cam, bx, by));
    ctx.strokeStyle = "#ffffff66";
    ctx.lineWidth = 3;
    ctx.stroke();
}
function drawCar(ctx, cam, car, minLenPx) {
    const k = Math.max(cam.scale, minLenPx / CAR_LEN);
    const [sx, sy] = toScreen(cam, car.pose.x, car.pose.y);
    ctx.save();
    ctx.globalAlpha = car.alpha ?? 1;
    ctx.translate(sx, sy);
    ctx.rotate(-car.pose.heading); // heading is counter-clockwise in world coordinates
    const [l, w] = [CAR_LEN * k, CAR_WID * k];
    ctx.beginPath();
    ctx.roundRect(-l / 2, -w / 2, l, w, w / 4);
    ctx.fillStyle = car.color;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(1, 0.2 * k);
    ctx.stroke();
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(l * 0.1, -w * 0.36, l * 0.16, w * 0.72); // windscreen, towards the front
    ctx.restore();
}
/** A car outside the canvas: an arrow on the edge. Returns where the arrow is. */
function drawEdgeArrow(ctx, x, y, W, H, color) {
    const m = 12;
    const ex = Math.min(Math.max(x, m), W - m);
    const ey = Math.min(Math.max(y, m), H - m);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(Math.atan2(y - ey, x - ex));
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    ctx.restore();
    return [ex, ey];
}
/** More than CROWD_MAX cars on one spot (the start, parked agents) become one "n cars" tag. */
export function groupTags(tags) {
    const groups = [];
    for (const t of tags) {
        const g = groups.find(([a]) => Math.hypot(a.x - t.x, a.y - t.y) < CROWD_PX);
        if (g)
            g.push(t);
        else
            groups.push([t]);
    }
    return groups.flatMap((g) => (g.length > CROWD_MAX ? [{ ...g[0], text: fill(t().crowd, { n: g.length }), color: "#fff" }] : g));
}
/** Labels above their cars, moved up (or down, at the top edge) until they overlap no other. */
function drawTags(ctx, tags, W, offset) {
    ctx.font = LABEL_FONT;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const placed = [];
    const hit = (b) => placed.find((o) => b.x < o.x + o.w + 2 && o.x < b.x + b.w + 2 && Math.abs(b.y - o.y) < LABEL_H + 1);
    for (const t of groupTags(tags)) {
        const w = ctx.measureText(t.text).width + 12;
        const b = { x: Math.min(Math.max(t.x - w / 2, 2), W - w - 2), y: t.y - offset - LABEL_H, w };
        for (let o = hit(b); o; o = hit(b))
            b.y = o.y - LABEL_H - 1;
        if (b.y < 2) {
            b.y = t.y + offset;
            for (let o = hit(b); o; o = hit(b))
                b.y = o.y + LABEL_H + 1;
        }
        placed.push(b);
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, w, LABEL_H, 4);
        ctx.fillStyle = "#101214cc";
        ctx.fill();
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.fillText(t.text, b.x + 6, b.y + LABEL_H / 2 + 0.5);
    }
}
/** Cars in order (the last on top) and their labels. */
export function drawCars(ctx, cam, cars, W, H, minLenPx, edgeArrows) {
    const tags = [];
    for (const car of cars) {
        let [x, y] = toScreen(cam, car.pose.x, car.pose.y);
        if (x < 0 || x > W || y < 0 || y > H) {
            if (!edgeArrows)
                continue;
            [x, y] = drawEdgeArrow(ctx, x, y, W, H, car.color);
        }
        else
            drawCar(ctx, cam, car, minLenPx);
        if (car.label)
            tags.push({ x, y, text: car.label, color: car.color });
    }
    drawTags(ctx, tags, W, Math.max((CAR_LEN * cam.scale) / 2, minLenPx / 2) + 5);
}
export function drawTrail(ctx, cam, points, color) {
    ctx.save();
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(...toScreen(cam, p.x, p.y)) : ctx.moveTo(...toScreen(cam, p.x, p.y))));
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
}
/** The whole track in the bottom-left corner, one dot per car; the last car is drawn larger. Smaller on a narrow canvas. */
export function drawMinimap(ctx, art, cars, W, H) {
    const w = Math.min(230, 0.45 * W);
    const [h, margin] = [(w * 125) / 230, 12];
    const [x, y] = [margin, H - h - margin];
    const cam = fitCamera(art.bounds, x, y, w, h, 12);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fillStyle = "#101214cc";
    ctx.fill();
    ctx.save();
    applyWorld(ctx, cam);
    ctx.fillStyle = "#8a9199";
    ctx.fill(art.asphalt, "evenodd");
    ctx.restore();
    const [ax, ay] = toScreen(cam, art.start[0], art.start[1]);
    const [bx, by] = toScreen(cam, art.start[2], art.start[3]);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
    cars.forEach(({ pose, color }, i) => {
        const [cx, cy] = toScreen(cam, pose.x, pose.y);
        ctx.beginPath();
        ctx.arc(Math.min(Math.max(cx, x + 4), x + w - 4), Math.min(Math.max(cy, y + 4), y + h - 4), i === cars.length - 1 ? 5 : 4, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1.5;
        ctx.stroke();
    });
    ctx.restore();
}
