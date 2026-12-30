// Page-side handle to the inference worker.

/** Resolves a user-supplied URL and refuses anything outside this page's origin. */
export function sameOriginUrl(path, base = document.baseURI) {
  const url = new URL(path, base);
  if (url.origin !== location.origin) throw new Error(`refusing to load from another origin: ${url.origin}`);
  return url;
}

export async function fetchOk(url) {
  let response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new Error(`could not fetch ${url.pathname}: ${error.message}`);
  }
  if (!response.ok) throw new Error(`could not fetch ${url.pathname}: HTTP ${response.status}`);
  return response;
}

export class Engine {
  #worker;
  #pending = null;

  constructor() {
    this.#worker = new Worker(new URL('./inference-worker.js', import.meta.url), { type: 'module' });
    this.#worker.onmessage = ({ data }) => {
      if (data.type === 'error') this.#settle('reject', new Error(data.message));
      else this.#settle('resolve', data);
    };
    this.#worker.onerror = (event) => {
      this.#settle('reject', new Error(event.message || 'the inference worker failed to start'));
    };
  }

  #settle(how, value) {
    const pending = this.#pending;
    this.#pending = null;
    pending?.[how](value);
  }

  // One request at a time: the caller awaits each answer before asking again.
  #request(message, transfer) {
    if (this.#pending) throw new Error('inference request already in flight');
    return new Promise((resolve, reject) => {
      this.#pending = { resolve, reject };
      this.#worker.postMessage(message, transfer);
    });
  }

  async load({ model, inputSize, styleCount, ep }) {
    const { backend } = await this.#request({ type: 'load', model, inputSize, styleCount, ep }, [model]);
    return backend;
  }

  /** @returns {Promise<{rgba: Uint8ClampedArray, inferenceMs: number}>} */
  run(rgba, style) {
    return this.#request({ type: 'run', rgba, style }, [rgba.buffer]);
  }
}
