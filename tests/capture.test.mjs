import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { captureFilename, captureMarkdown, captureVisibleText, validateCapture } from "../extension/capture-format.js";

const labels = { source: "Fonte", date: "Capturado em", comment: "Comentário", untitled: "Sem título" };
const metadata = {
  title: "# Guias / Notas?",
  date: "2026-12-28T14:30:00.000Z",
  url: "https://example.test/docs?q=markdown#citação",
};

test("captura apenas o trecho ou o texto da região principal por solicitação", () => {
  const script = `(${captureVisibleText})`;
  const context = {
    document: {
      title: metadata.title,
      body: { innerText: "Menu\nTexto principal\nRodapé" },
      querySelector: (selector) => selector.startsWith("main") ? { innerText: "Texto principal" } : null,
    },
    location: { href: metadata.url },
    window: { getSelection: () => "Texto selecionado" },
  };
  const capture = vm.runInNewContext(script, context);
  assert.equal(capture("selection").text, "Texto selecionado");
  assert.equal(capture("page").text, "Texto principal");
  context.window.getSelection = () => " \n ";
  assert.equal(capture("selection").error, "empty");
  context.window.getSelection = () => "x".repeat(200_001);
  assert.equal(capture("selection").error, "limit");
});

test("formata a citação com título, link e data, preservando o lugar do comentário", () => {
  const capture = validateCapture({ ...metadata, text: "Linha um\r\n\r\n![Imagem](https://example.test/píxel)" });
  assert.ok(capture);
  assert.equal(captureFilename(capture), "2026-12-28-Guias-Notas.md");
  const markdown = captureMarkdown(capture, "", labels);
  assert.equal(markdown.split("\n")[0], "# \\# Guias \\/ Notas\\?");
  assert.match(markdown, /Fonte: <https:\/\/example\.test\/docs\?q=markdown#cita%C3%A7%C3%A3o>/);
  assert.match(markdown, /Capturado em: 2026-12-28T14:30:00.000Z/);
  assert.ok(markdown.includes("> Linha um\n>\n> \\!\\[Imagem\\]"));
  assert.ok(markdown.endsWith("## Comentário\n"));
  assert.ok(captureMarkdown(capture, "**Minha nota**", labels).endsWith("## Comentário\n\n**Minha nota**\n"));
});

test("rejeita protocolos ativos e impede que credenciais da URL virem parte da fonte", () => {
  assert.equal(validateCapture({ ...metadata, text: "Texto", url: "javascript:alert(1)" }), null);
  assert.equal(validateCapture({ ...metadata, text: "  " }), null);
  const capture = validateCapture({ ...metadata, text: "Texto", url: "https://nome:senha@example.test/a" });
  assert.equal(capture.url, "https://example.test/a");
});
