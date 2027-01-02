// Realce local com Shiki e motor JavaScript, sem outro Wasm nem acesso à rede.
import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import ts from "shiki/langs/typescript.mjs";
import js from "shiki/langs/javascript.mjs";
import tsx from "shiki/langs/tsx.mjs";
import jsx from "shiki/langs/jsx.mjs";
import bash from "shiki/langs/bash.mjs";
import rust from "shiki/langs/rust.mjs";
import swift from "shiki/langs/swift.mjs";
import go from "shiki/langs/go.mjs";
import json from "shiki/langs/json.mjs";
import jsonc from "shiki/langs/jsonc.mjs";
import json5 from "shiki/langs/json5.mjs";
import jsonl from "shiki/langs/jsonl.mjs";
import python from "shiki/langs/python.mjs";
import yaml from "shiki/langs/yaml.mjs";
import toml from "shiki/langs/toml.mjs";
import html from "shiki/langs/html.mjs";
import css from "shiki/langs/css.mjs";
import sql from "shiki/langs/sql.mjs";
import diff from "shiki/langs/diff.mjs";

const ALIAS = {
  ts: "typescript", typescript: "typescript", js: "javascript", javascript: "javascript", tsx: "tsx", jsx: "jsx",
  bash: "bash", sh: "bash", shell: "bash", shellscript: "bash", zsh: "bash", rs: "rust", rust: "rust",
  swift: "swift", go: "go", golang: "go", py: "python", python: "python", yml: "yaml", yaml: "yaml",
  json: "json", jsonc: "jsonc", json5: "json5", jsonl: "jsonl", ndjson: "jsonl",
  toml: "toml", html: "html", css: "css", sql: "sql", diff: "diff", patch: "diff",
};
// As cores do Shiki identificam grupos do TextMate. A folha do leitor define as cores visíveis.
const OPERADOR = "#414340";
const GRUPOS = [
  { classe: "comment", cor: "#62635d", scope: ["comment", "punctuation.definition.comment"] },
  { classe: "keyword", cor: "#315a82", scope: ["keyword", "storage", "meta.diff.header", "meta.diff.range"] },
  { classe: null, cor: OPERADOR, scope: ["keyword.operator", "storage.type.function.arrow"] },
  { classe: "string", cor: "#476442", scope: ["string", "markup.inline.raw", "markup.inserted"] },
  { classe: "constant", cor: "#87552e", scope: ["constant", "support.constant"] },
  {
    classe: "json-key",
    cor: "#254676",
    scope: [
      "support.type.property-name.json", "punctuation.support.type.property-name.begin.json",
      "punctuation.support.type.property-name.end.json", "string.key.json5",
    ],
  },
  { classe: "json-literal", cor: "#72326b", scope: ["constant.language.json", "constant.language.json5"] },
  {
    classe: "symbol",
    cor: "#744e72",
    scope: [
      "entity.name.function", "support.function", "variable.function", "meta.function-call.generic.python",
      "entity.name.command", "entity.name.type", "entity.name.tag",
      "entity.other.attribute-name", "support.type", "support.class",
    ],
  },
  { classe: "deleted", cor: "#934d47", scope: ["markup.deleted"] },
  { classe: null, cor: "#272522", scope: ["string.interpolated", "meta.interpolation"] },
];
const CLASSES = new Map(GRUPOS.map(({ cor, classe }) => [cor, classe]));
const tema = {
  name: "safari-markdown",
  type: "light",
  colors: { "editor.foreground": "#272522" },
  tokenColors: GRUPOS.map(({ scope, cor: foreground }) => ({ scope, settings: { foreground } })),
};
let pronto;

export async function realcar(codigo, linguagem) {
  if (!Object.hasOwn(ALIAS, linguagem)) return null;
  pronto ??= createHighlighterCore({
    themes: [tema],
    langs: [ts, js, tsx, jsx, bash, rust, swift, go, json, jsonc, json5, jsonl, python, yaml, toml, html, css, sql, diff],
    // O compilador de regex do WebKit pode consumir o orçamento da primeira linha no alvo automático.
    engine: createJavaScriptRegexEngine({ target: "ES2018" }),
  });
  const h = await pronto;
  const { tokens } = h.codeToTokens(codigo, {
    lang: ALIAS[linguagem],
    theme: tema.name,
  });
  return tokens.map((linha) => linha.map(({ content, color }) => {
    const cor = color?.toLowerCase();
    // Operadores que são palavras (typeof, and, as?) também funcionam como palavras-chave.
    if (cor === OPERADOR && /^\p{L}[\p{L}\p{N}_]*[!?]?$/u.test(content)) return [content, "keyword"];
    return [content, CLASSES.get(cor) ?? null];
  }));
}
