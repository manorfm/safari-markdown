// Realce de sintaxe da prévia: shiki com motor JavaScript (sem Wasm extra, sem rede).
// Carregado depois do texto; se falhar, o código continua legível e copiável sem cor.
import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import ts from "shiki/langs/typescript.mjs";
import bash from "shiki/langs/bash.mjs";
import rust from "shiki/langs/rust.mjs";
import json from "shiki/langs/json.mjs";
import claro from "shiki/themes/github-light-default.mjs";
import escuro from "shiki/themes/github-dark-default.mjs";

const ALIAS = { ts: "typescript", typescript: "typescript", bash: "bash", sh: "bash", shell: "bash", rust: "rust", rs: "rust", json: "json" };
let pronto;

export async function realcar(codigo, linguagem) {
  const lang = ALIAS[linguagem];
  if (!lang) return null;
  pronto ??= createHighlighterCore({ themes: [claro, escuro], langs: [ts, bash, rust, json], engine: createJavaScriptRegexEngine() });
  const h = await pronto;
  const r = h.codeToTokens(codigo, { lang, themes: { light: "github-light-default", dark: "github-dark-default" } });
  return r.tokens.map((linha) => linha.map((tk) => [tk.content, tk.htmlStyle?.color ?? null, tk.htmlStyle?.["--shiki-dark"] ?? null]));
}
