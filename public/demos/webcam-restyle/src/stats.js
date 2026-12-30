const FPS_WINDOW_MS = 2000;
const LATENCY_WINDOW = 30;

/** Rolling output frame rate and mean inference latency. */
export class Stats {
  #times = [];
  #latencies = [];

  add(now, inferenceMs) {
    this.#times.push(now);
    this.#latencies.push(inferenceMs);
    if (this.#latencies.length > LATENCY_WINDOW) this.#latencies.shift();
  }

  /** @returns {{fps: number|null, latencyMs: number|null}} null until measurable */
  read(now) {
    // Two samples are always kept, so rates below one per window still show.
    while (this.#times.length > 2 && now - this.#times[0] > FPS_WINDOW_MS) this.#times.shift();
    const t = this.#times;
    const l = this.#latencies;
    return {
      // Measured up to `now`, so a stall lowers the figure instead of freezing it.
      fps: t.length > 1 ? ((t.length - 1) * 1000) / (now - t[0]) : null,
      latencyMs: l.length ? l.reduce((a, b) => a + b, 0) / l.length : null,
    };
  }
}
