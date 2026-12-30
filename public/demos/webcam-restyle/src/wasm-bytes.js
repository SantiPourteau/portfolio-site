const startsWith = (bytes, magic) => magic.every((byte, i) => bytes[i] === byte);
const GZIP = [0x1f, 0x8b];
const WASM = [0x00, 0x61, 0x73, 0x6d]; // "\0asm"

/**
 * The WebAssembly bytes in `buffer`, the body of the gzipped file `name`. A host may have
 * decompressed it on the way, so the content decides what is done, not the name.
 * @param {ArrayBuffer} buffer
 * @returns {Promise<Uint8Array>}
 */
export async function wasmBytes(buffer, name) {
  const bytes = new Uint8Array(buffer);
  if (startsWith(bytes, WASM)) return bytes;
  const expected = `${name}: expected WebAssembly, gzipped or not`;
  if (!startsWith(bytes, GZIP)) throw new Error(expected);
  let unzipped;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    unzipped = new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (cause) {
    throw new Error(`${expected}; it could not be decompressed`, { cause });
  }
  if (!startsWith(unzipped, WASM)) throw new Error(expected);
  return unzipped;
}
