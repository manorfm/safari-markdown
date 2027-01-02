const legacy = new TextDecoder("windows-1252");
const utf8 = new TextDecoder("utf-8", { fatal: true });
const reverseLegacy = new Map(
  Array.from({ length: 256 }, (_, byte) => [
    legacy.decode(Uint8Array.of(byte)),
    byte,
  ]),
);
export function decodeBytes(bytes, declared = "") {
  try {
    const text = utf8.decode(bytes);
    return {
      text,
      encoding: "UTF-8",
      warning:
        declared && !/utf-?8/i.test(declared)
          ? "Bytes UTF-8 válidos prevaleceram sobre o cabeçalho declarado."
          : "",
    };
  } catch {
    return {
      text: legacy.decode(bytes),
      encoding: "Windows-1252 / Latin-1 compatível",
      warning:
        "UTF-8 inválido: interpretação Windows-1252. Latin-1 coincide nos acentos; confira a leitura. Bytes originais preservados.",
    };
  }
}
export function decodeDocument(text, charset) {
  // Invert only the browser's known single-byte decoder, never Markdown tokens.
  // These are reconstructed DOM bytes, not custody of the HTTP response bytes.
  if (charset?.toLowerCase() !== "windows-1252" || text.length > 1048576)
    return { text, warning: "" };
  const bytes = new Uint8Array(text.length);
  let offset = 0;
  for (const character of text) {
    const byte = reverseLegacy.get(character);
    if (byte === undefined) return { text, warning: "" };
    bytes[offset++] = byte;
  }
  if (legacy.decode(bytes) !== text) return { text, warning: "" };
  try {
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return {
      text: decoded,
      warning:
        decoded === text
          ? ""
          : "Interpretação UTF-8 automática por inversão Windows-1252 do documento inteiro. Fonte recebida preservada; bytes HTTP não capturados. Use Restaurar fonte para ver a interpretação do navegador.",
    };
  } catch {
    return { text, warning: "" };
  }
}
export function repairText(text) {
  if (text.includes("\ufffd"))
    return {
      text,
      warning:
        "Há U+FFFD (�), possível perda irreversível. Sem bytes não é possível recuperar com segurança. Escolha o arquivo original.",
    };
  let fence = null;
  let inlineRun = null;
  const repaired = text
    .split("\n")
    .map((line) => {
      const nested = line.replace(/^\s*(?:>\s*)*(?:[-+*]\s+|\d+[.)]\s+)?/, "");
      const marker = /^(`{3,}|~{3,})/.exec(nested);
      if (marker) {
        const run = marker[1];
        if (!fence) fence = run;
        else if (
          run[0] === fence[0] &&
          run.length >= fence.length &&
          /^[`~]+\s*$/.test(nested)
        )
          fence = null;
        return line;
      }
      if (fence) return line;
      // Ambiguous inline code is kept verbatim, even at the cost of not repairing prose on that line.
      const runs = [...line.matchAll(/`+/g)].map((match) => match[0]);
      if (runs.length || inlineRun) {
        for (const run of runs) {
          if (inlineRun === null) inlineRun = run;
          else if (run === inlineRun) inlineRun = null;
        }
        return line;
      }
      if (/^(\s|>)/.test(line)) return line;
      return line
        .split(/(`+[^`]*`+)/g)
        .map((part) =>
          part.startsWith("`")
            ? part
            : part.replace(
                /(?:Ã[\u0080-\u00bf]|Â[\u0080-\u00bf]|â[\u0080-\u00bf\u2000-\u2122]{2})+/g,
                (token) => {
                  const bytes = Array.from(token, (character) =>
                    reverseLegacy.get(character),
                  );
                  if (bytes.some((byte) => byte === undefined)) return token;
                  try {
                    const decoded = new TextDecoder("utf-8", {
                      fatal: true,
                    }).decode(Uint8Array.from(bytes));
                    return legacy.decode(new TextEncoder().encode(decoded)) ===
                      token
                      ? decoded
                      : token;
                  } catch {
                    return token;
                  }
                },
              ),
        )
        .join("");
    })
    .join("\n");
  return {
    text: repaired,
    warning:
      repaired === text
        ? "Nenhum reparo reversível confiável encontrado."
        : "Interpretação corrigida por sua ação; fonte recebida preservada. Código não foi alterado.",
  };
}
