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

test("texto comum ou ambíguo permanece intacto mesmo com nome ou MIME Markdown", () => {
  for (const source of [
    "",
    "Texto comum.",
    "# Comentário isolado\n\nUma frase.",
    "[Um link](destino)",
    "- um\n- dois",
    "```txt\nbloco sem fim",
    "[".repeat(10000),
    "|".repeat(10000),
  ]) {
    assert.equal(isMarkdown(source), false, source);
    assert.equal(
      rawMarkdown(
        page("text/markdown", [pre(source)], "https://example.test/README.md"),
      ),
      null,
    );
  }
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
