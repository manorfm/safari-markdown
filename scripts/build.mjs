// Monta o pacote em extension/: núcleo Wasm, content script, folha do leitor, bibliotecas das
// figuras (do lockfile da prévia), fontes e ícones. Nada vem da rede durante o uso.
import { readFile, writeFile, copyFile, mkdir, cp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { smEstilosLeitor } from "../extension/leitor.js";

const prev = "preview/";
const require = createRequire(new URL("../preview/package.json", import.meta.url));
const { build } = require("esbuild");

await mkdir("extension", { recursive: true });
await copyFile(
  "core/target/wasm32-unknown-unknown/release/safari_markdown_core.wasm",
  "extension/markdown.wasm",
);

let bundled = "";
for (const name of ["detection.js", "charset.js", "dom.js", "leitor.js", "content-entry.js"])
  bundled +=
    (await readFile("extension/" + name, "utf8")).replaceAll(
      "export function ",
      "function ",
    ) + "\n";
await build({
  stdin: { contents: bundled, resolveDir: process.cwd() + "/extension" },
  outfile: "extension/content.js",
  bundle: true,
  format: "iife",
});

// Folha do leitor = folha aprovada da prévia + moldura da aba.
const aviso = "/* Gerado por scripts/build.mjs. Não editar. */\n";
const base = await readFile(prev + "reader-core.css", "utf8");
const moldura = (await readFile(prev + "estilos.css", "utf8")).replace(/\bbody\s*\{/g, ".sm-shell {") + "\n" + (await readFile("extension/moldura.css", "utf8"));
await writeFile("extension/leitor.css", aviso + moldura);
await writeFile("extension/leitor-sombra.css", aviso + smEstilosLeitor(base + "\n" + moldura));
await copyFile(prev + "reader-core.css", "extension/reader-core.css");
await copyFile(prev + "fonts.css", "extension/fonts.css");
await rm("extension/fonts", { recursive: true, force: true });
await cp(prev + "fonts", "extension/fonts", { recursive: true });
await rm("extension/images", { recursive: true, force: true });
await cp("design/icone-barra/extensao/images", "extension/images", { recursive: true });

await rm("extension/vendor", { recursive: true, force: true });
await mkdir("extension/vendor", { recursive: true });
await copyFile(prev + "node_modules/mermaid/dist/mermaid.min.js", "extension/vendor/mermaid.min.js");
await copyFile(prev + "node_modules/vega/build/vega.min.js", "extension/vendor/vega.min.js");
await copyFile(prev + "node_modules/vega-lite/build/vega-lite.min.js", "extension/vendor/vega-lite.min.js");
const comum = { bundle: true, minify: true, logLevel: "warning", absWorkingDir: process.cwd() + "/" + prev };
// O interpretador do Vega entra na aba como script clássico e publica uma função global.
await build({
  ...comum,
  format: "iife",
  stdin: { contents: 'import { expressionInterpreter } from "vega-interpreter"; globalThis.__smVegaInterpreter = expressionInterpreter;', resolveDir: process.cwd() + "/" + prev },
  outfile: process.cwd() + "/extension/vendor/vega-interpreter.js",
});
// O processo da extensão importa o realce como módulo, sem injetá-lo na aba.
await build({
  ...comum,
  format: "esm",
  entryPoints: ["src/realce.js"],
  outfile: process.cwd() + "/extension/vendor/realce.js",
});
await build({
  ...comum,
  format: "esm",
  stdin: {
    contents: 'export { forceSimulation, forceLink, forceManyBody, forceCollide, forceX, forceY } from "d3-force";',
    resolveDir: process.cwd() + "/" + prev,
  },
  outfile: process.cwd() + "/extension/vendor/vault-layout.js",
});
await build({
  ...comum,
  format: "esm",
  entryPoints: ["src/astra-map.ts"],
  outfile: process.cwd() + "/extension/vendor/astra-map.js",
});

// Avisos das bibliotecas JavaScript empacotadas, gerados do lockfile da prévia.
const pacotes = ["mermaid", "vega", "vega-lite", "vega-interpreter", "shiki", "@shikijs/core", "@shikijs/engine-javascript", "@shikijs/langs", "@shikijs/themes", "@shikijs/types", "@shikijs/vscode-textmate", "oniguruma-to-es", "oniguruma-parser", "regex", "regex-recursion", "regex-utilities", "d3-force", "d3-dispatch", "d3-quadtree", "d3-timer"];
let avisos = "# Avisos das bibliotecas JavaScript\n\nGerado por scripts/build.mjs a partir do lockfile e das fontes vendorizadas da prévia. Os avisos do núcleo Rust/Wasm estão em THIRD-PARTY.md.\n\nLimitação conhecida: mermaid.min.js já vem empacotado pelo projeto Mermaid com dependências próprias (d3, dompurify e outras), cobertas pelo aviso do pacote Mermaid e pelos comentários do próprio arquivo. As fontes (IBM Plex, Literata, Source Serif 4) são OFL-1.1; textos integrais e atribuições em THIRD-PARTY-FONTS.md.\n";
for (const nome of pacotes) {
  const pasta = prev + "node_modules/" + nome + "/";
  let p;
  try { p = JSON.parse(await readFile(pasta + "package.json", "utf8")); } catch { continue; }
  let licenca = "";
  for (const arq of ["LICENSE", "LICENSE.md", "LICENSE.txt", "license"]) {
    try { licenca = await readFile(pasta + arq, "utf8"); break; } catch {}
  }
  avisos += `\n## ${p.name} ${p.version} — ${p.license}\n\n${licenca.trim()}\n`;
}
const astra = await readFile(prev + "src/astra-graph/LICENSE", "utf8");
avisos += `\n## Astra Graph 1.0.1 — 0BSD\n\nFonte: https://github.com/mithil-dorle/Astra-Graph/tree/3930b222492e66a79f36b90be4624d7fc09571b1\n\n${astra.trim()}\n`;
await writeFile("extension/THIRD-PARTY-JS.md", avisos);
let fontes = "# Fontes distribuídas — OFL-1.1\n\nArquivos WOFF2 em fonts/; licenças integrais preservadas abaixo.\n";
for (const [nome, origem] of [
  ["ibm-plex", "https://raw.githubusercontent.com/IBM/plex/master/LICENSE.txt"],
  ["literata", "https://raw.githubusercontent.com/google/fonts/main/ofl/literata/OFL.txt"],
  ["source-serif-4", "https://raw.githubusercontent.com/google/fonts/main/ofl/sourceserif4/OFL.txt"],
]) {
  const licenca = await readFile(prev + "font-licenses/" + nome + "-OFL.txt", "utf8");
  fontes += `\n## ${nome}\n\nFonte: ${origem} (obtida em 2026-12-27).\n\n${licenca}\n`;
}
await writeFile("extension/THIRD-PARTY-FONTS.md", fontes);
