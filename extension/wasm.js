export const MAX_BYTES = 1048576;
export async function loadMarkdown(
  url = new URL("./markdown.wasm", import.meta.url),
) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Não foi possível carregar o Wasm local.");
  const { instance } = await WebAssembly.instantiate(
    await response.arrayBuffer(),
    {},
  );
  const api = instance.exports;
  return function render(source) {
    const bytes = new TextEncoder().encode(source);
    if (bytes.length > MAX_BYTES)
      throw new Error("Limite do ensaio: 1 MiB de texto UTF-8.");
    const input = api.alloc(bytes.length) >>> 0;
    if (bytes.length && !input) throw new Error("Memória indisponível.");
    let output = 0,
      length = 0;
    try {
      new Uint8Array(api.memory.buffer, input, bytes.length).set(bytes);
      const packed = api.render(input, bytes.length);
      output = Number(packed & 0xffffffffn);
      length = Number(packed >> 32n);
      const result = JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(
          new Uint8Array(api.memory.buffer, output, length),
        ),
      );
      if (
        result.version !== 1 ||
        result.error ||
        typeof result.html !== "string"
      )
        throw new Error(result.error || "Contrato Wasm inválido.");
      return result.html;
    } finally {
      if (output) api.dealloc(output, length);
      api.dealloc(input, bytes.length);
    }
  };
}
