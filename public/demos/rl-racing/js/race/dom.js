// Small DOM helpers. All text goes through textContent, so bundle strings are never parsed as HTML.
export function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    Object.assign(el, props);
    el.append(...children);
    return el;
}
export function button(text, onClick) {
    const b = h("button", { type: "button" }, text);
    b.addEventListener("click", () => {
        b.blur(); // so that a later Space reaches the race and does not press the button again
        onClick();
    });
    return b;
}
export function swatch(color) {
    const s = h("span", { className: "swatch" });
    s.style.background = color;
    return s;
}
/** A table whose columns are right-aligned where `header[i].right` says so. */
export function table(header, rows) {
    const cls = (i) => ({ className: header[i].right ? "r" : "" });
    return h("table", {}, h("thead", {}, h("tr", {}, ...header.map((c, i) => h("th", cls(i), c.text)))), h("tbody", {}, ...rows.map((row) => h("tr", {}, ...row.map((cell, i) => h("td", cls(i), ...cell))))));
}
/** The canvas ready to draw in CSS pixels at its current size and display density. */
export function surface(cv) {
    const ctx = cv.getContext("2d");
    if (!ctx)
        throw new Error("this browser gives no 2d canvas context");
    const dpr = window.devicePixelRatio || 1;
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    const w = Math.round(W * dpr);
    const hpx = Math.round(H * dpr);
    if (cv.width !== w || cv.height !== hpx) {
        cv.width = w;
        cv.height = hpx;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, W, H };
}
