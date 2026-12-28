import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decodeBytes,
  decodeDocument,
  repairText,
} from "../extension/charset.js";

test("documento Windows-1252 reversível é interpretado inteiro como UTF-8, inclusive código", () => {
  const expected = '# ação 😀 漢字\n\n```js\nconst ação = "😀";\n```\n`ação`';
  const original = new TextDecoder("windows-1252").decode(
    new TextEncoder().encode(expected),
  );
  const result = decodeDocument(original, "windows-1252");
  assert.equal(result.text, expected);
  assert.match(result.warning, /bytes HTTP não capturados/);
  assert.notEqual(original, result.text);
});

test("não interpreta charset correto, ausente, distinto ou fonte com perda como bytes legados", () => {
  for (const charset of ["UTF-8", "utf-16le", "shift_jis", "", undefined]) {
    const original = "# aÃ§Ã£o\n\n```txt\naÃ§Ã£o\n```";
    assert.deepEqual(decodeDocument(original, charset), {
      text: original,
      warning: "",
    });
  }
  for (const original of [
    "# ação",
    "# a�ão",
    "# 😀 aÃ§Ã£o",
    "# ASCII",
    "x".repeat(1048577),
  ]) {
    assert.deepEqual(decodeDocument(original, "windows-1252"), {
      text: original,
      warning: "",
    });
  }
});
test("bytes UTF-8 são autoridade mesmo com cabeçalho errado e BOM", () => {
  for (const prefix of [[], [239, 187, 191]]) {
    const bytes = new Uint8Array([
      ...prefix,
      ...new TextEncoder().encode("ação 😀 漢字"),
    ]);
    const snapshot = bytes.slice();
    assert.equal(decodeBytes(bytes, "windows-1252").text, "ação 😀 漢字");
    assert.deepEqual(bytes, snapshot);
  }
});
test("fallback legado local preserva acentos Windows-1252 e Latin-1", () => {
  assert.equal(
    decodeBytes(Uint8Array.from([97, 231, 227, 111, 32, 147, 120, 148])).text,
    "ação “x”",
  );
  assert.equal(
    decodeBytes(Uint8Array.from([97, 231, 227, 111]), "iso-8859-1").text,
    "ação",
  );
});
test("reparo preserva código cercado em lista/citação e spans multilinha", () => {
  const source =
    "aÃ§Ã£o\n\n> ```txt\n> aÃ§Ã£o\n> ```\n\n- ```txt\n  aÃ§Ã£o\n  ```\n\n``a`b\naÃ§Ã£o``\n\n    aÃ§Ã£o";
  assert.equal(repairText(source).text, source.replace(/^aÃ§Ã£o/, "ação"));
});

test("reparo explícito reversível não altera emoji, código nem inventa substituição", () => {
  const original = "aÃ§Ã£o 😀\n```txt\naÃ§Ã£o\n```\n`aÃ§Ã£o`";
  assert.equal(
    repairText(original).text,
    "ação 😀\n```txt\naÃ§Ã£o\n```\n`aÃ§Ã£o`",
  );
  assert.equal(repairText("ação 😀 漢字").text, "ação 😀 漢字");
  assert.match(repairText("a�ão").warning, /irreversível/);
});
