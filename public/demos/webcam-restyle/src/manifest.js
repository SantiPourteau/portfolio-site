// The only place that knows the manifest's schema.

/**
 * @param {any} raw parsed manifest; other keys are ignored
 * @returns {{file: string, inputSize: number, styles: string[], parameters: number|null}}
 *   `parameters` is the optional count of weights of the model, shown to the visitor
 */
export function parseManifest(raw) {
  const file = raw?.file;
  const inputSize = raw?.input_size;
  const styles = raw?.styles;
  if (typeof file !== 'string' || file === '') throw new Error('manifest: "file" must be a file name');
  if (!Number.isInteger(inputSize) || inputSize <= 0) throw new Error('manifest: "input_size" must be a positive integer');
  if (!Array.isArray(styles) || styles.length === 0 || !styles.every((s) => typeof s === 'string' && s !== '')) {
    throw new Error('manifest: "styles" must be a non-empty list of names');
  }
  const parameters = raw.parameters ?? null;
  if (parameters !== null && !(Number.isInteger(parameters) && parameters > 0)) {
    throw new Error('manifest: "parameters", if present, must be a positive integer');
  }
  return { file, inputSize, styles, parameters };
}
