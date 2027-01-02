import { test } from "node:test";
import assert from "node:assert/strict";
import { isMarkdown, rawMarkdown } from "../extension/detection.js";
const markdown = "# Documento\n\n[Guia](docs/guia.md)\n";
const text = (value) => ({
  nodeType: 3,
  nodeName: "#text",
  textContent: value,
});
const pre = (value, children = 0) => ({
  nodeType: 1,
  nodeName: "PRE",
  textContent: value,
  childElementCount: children,
});
const page = (contentType, nodes, url = "https://example.test/document") => ({
  contentType,
  URL: url,
  body: {
    childNodes: nodes,
    textContent: nodes.map((node) => node.textContent).join(""),
  },
});

test("estrutura bruta não depende de MIME nem de URL acessível", () => {
  for (const mime of [undefined, "", "text/html", "application/octet-stream"]) {
    const owner = page(mime, [text(markdown)], undefined);
    Object.defineProperty(owner, "URL", {
      get() {
        throw new Error("URL não disponível");
      },
    });
    assert.equal(rawMarkdown(owner), markdown);
  }
});

test("sinais Markdown inequívocos não dependem de extensão ou protocolo", () => {
  for (const url of [
    "https://example.test/sem-extensao",
    "http://example.test/a.md",
    "file:///Users/me/a.md",
    "ftp://example.test/a.md",
  ]) {
    assert.equal(
      rawMarkdown(page("text/plain", [pre(markdown)], url)),
      markdown,
    );
  }
  for (const source of [
    markdown,
    "```txt\nação\n```",
    "| Nome | Valor |\n| --- | --- |\n| A | B |",
    "# Título\n\n- um\n- dois",
  ])
    assert.equal(isMarkdown(source), true, source);
});

test("reconhece títulos sublinhados, ênfase forte e código inline em combinação com outros sinais", () => {
  for (const source of [
    "Guia rápido\r\n===========\r\n\r\n[Continuar](guia)",
    "# Guia rápido\n\nUse **esses passos**.",
    "# Guia rápido\n\nExecute `npm test`.",
  ]) {
    assert.equal(rawMarkdown(page("text/plain", [pre(source)])), source);
  }
  const malformed = "# Guia rápido\n\n```txt\nUse **esses passos**.";
  assert.equal(rawMarkdown(page("text/plain", [pre(malformed)])), null);
});

test("MIME Markdown fornecido pelo navegador confirma um título isolado", () => {
  const heading = "# Rascunho";
  for (const mime of ["text/markdown", "TEXT/X-MARKDOWN; charset=utf-8"]) {
    const owner = page(mime, [pre(heading)]);
    assert.equal(rawMarkdown(owner), heading);
    owner.head = { querySelector: () => ({ nodeName: "TITLE" }) };
    assert.equal(rawMarkdown(owner), null);
  }
  assert.equal(rawMarkdown(page("text/plain", [pre(heading)], "https://example.test/README.md")), null);
});

test("texto comum ou ambíguo permanece intacto mesmo com nome Markdown", () => {
  for (const source of [
    "",
    "Texto comum.",
    "# Comentário isolado\n\nUma frase.",
    "Use **essas palavras**.",
    "Apenas `uma palavra`.",
    "[Um link](destino)",
    "- um\n- dois",
    "```txt\nbloco sem fim",
    "[".repeat(10000),
    "|".repeat(10000),
  ]) {
    assert.equal(isMarkdown(source), false, source);
    assert.equal(
      rawMarkdown(
        page("text/plain", [pre(source)], "https://example.test/README.md"),
      ),
      null,
    );
  }
  assert.equal(rawMarkdown(page("text/markdown", [pre("Texto comum.")])), null);
});

test("front matter acompanha a leitura do corpo sem contar seus campos como Markdown", () => {
  const header = "\ufeff---\r\ntitle: Meu documento\r\ntags:\r\n  - um\r\n  - dois\r\n...\r\n";
  const source = header + "# Documento\r\n\r\nUma frase.";
  assert.equal(rawMarkdown(page("text/plain", [pre(source)])), source);
  assert.equal(isMarkdown(header + "Texto comum."), false);
  assert.equal(isMarkdown("---\n# Título isolado\n---\n"), false);
});

test("documento bruto inteiro é obrigatório; página autoral e exemplo em pre não são o documento Markdown", () => {
  for (const mime of [
    "text/html",
    "application/xhtml+xml",
    "application/octet-stream",
  ]) {
    const owner = page(mime, [pre(markdown)]);
    owner.head = { querySelector: () => ({ nodeName: "TITLE" }) };
    assert.equal(rawMarkdown(owner), null);
  }
  for (const nodes of [
    [pre(markdown), pre("outro")],
    [pre(markdown, 1)],
    [pre(markdown), { nodeType: 1, nodeName: "P", textContent: "Página" }],
  ])
    assert.equal(rawMarkdown(page("text/plain", nodes)), null);
  assert.equal(rawMarkdown({ contentType: "text/plain", body: null }), null);
  assert.equal(rawMarkdown(page("text/plain", [text(markdown)])), markdown);
  assert.equal(
    rawMarkdown(
      page("text/x-markdown; charset=utf-8", [text(" \n"), pre(markdown)]),
    ),
    markdown,
  );
});
