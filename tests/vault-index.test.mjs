import test from "node:test";
import assert from "node:assert/strict";
import { createVaultIndex, createVaultIndexAsync, rewriteWikiLinks, vaultBacklink, vaultFacetKey, vaultNoteDescription } from "../extension/vault-index.js";

const note = (path, text = "") => ({ path, text });

test("Indexa Markdown relativo e OKF enraizado com backlinks distintos", () => {
  const index = createVaultIndex([
    note("docs/intro.md", "---\ntitle: 'Introdução'\n---\n" +
      "[Uso](../Guia%20rápido.md#Exemplo) [Uso novamente](/Guia%20rápido.md)\n" +
      "[Nota][ref] [ref]\n\n[ref]: <./detalhes.markdown> \"Detalhes\""),
    note("docs/detalhes.markdown", "# Detalhes\n[Anterior](intro.md)"),
    note("Guia rápido.md"),
    note("isolada.md"),
    note("imagem.png"),
  ]);
  assert.equal(index.byPath.get("docs/intro.md").title, "Introdução");
  assert.equal(index.byPath.has("imagem.png"), false);
  assert.deepEqual([...index.outgoing.get("docs/intro.md")], ["Guia rápido.md", "docs/detalhes.markdown"]);
  assert.deepEqual([...index.incoming.get("Guia rápido.md")], ["docs/intro.md"]);
  assert.deepEqual([...index.incoming.get("docs/intro.md")], ["docs/detalhes.markdown"]);
  assert.deepEqual([...index.incoming.get("isolada.md")], []);
  assert.deepEqual([...index.outgoing.get("isolada.md")], []);
  assert.deepEqual(index.resolve("docs/intro.md", "../Guia%20rápido.md#Exemplo"), { path: "Guia rápido.md", hash: "#Exemplo" });
});

test("Wikilinks resolvem caminhos explícitos, alias e seções sem adivinhar nomes duplicados", () => {
  const index = createVaultIndex([
    note("Início.md", "[[Guia|Leia antes]]\n[[docs/Duplicada#Atenção ao nome]]\n[[Duplicada]]\n[[Ausente]]"),
    note("Guia.md", "Título sublinhado\n================"),
    note("docs/Duplicada.md"),
    note("outro/Duplicada.markdown"),
  ]);
  assert.equal(index.byPath.get("Guia.md").title, "Título sublinhado");
  assert.deepEqual([...index.outgoing.get("Início.md")], ["Guia.md", "docs/Duplicada.md"]);
  assert.deepEqual(index.resolve("Início.md", "docs/Duplicada#Atenção ao nome", true), {
    path: "docs/Duplicada.md", hash: "#aten%C3%A7%C3%A3o-ao-nome",
  });
  assert.deepEqual(index.resolve("Início.md", "#Seção", true), { path: "Início.md", hash: "#se%C3%A7%C3%A3o" });
  assert.equal(index.resolve("Início.md", "Duplicada", true), null);
});

test("Mantém o índice e as reescritas fora de exemplos, metadados, embeds e imagens", () => {
  const examples = [
    "---", 'exemplo: "[[Exemplo]]"', "---", "",
    "```md", "[[Exemplo]]", "[link](Exemplo.md)", "```", "",
    "> ~~~md", "> [[Exemplo]]", "> ~~~", "",
    "    [[Exemplo]]", "",
    "`[[Exemplo]]` [Link real](Real.md)",
    "\\[[Exemplo]] ![[Exemplo]] ![Imagem](Exemplo.md)",
    "<!-- [[Exemplo]] [link](Exemplo.md) -->",
  ].join("\n");
  const source = examples + "\n[[Real#Parte um|Abrir]]";
  const index = createVaultIndex([note("Origem.md", source), note("Real.md"), note("Exemplo.md")]);
  assert.deepEqual([...index.outgoing.get("Origem.md")], ["Real.md"]);
  assert.deepEqual([...index.incoming.get("Exemplo.md")], []);
  const rewritten = rewriteWikiLinks(source, (target, label) => {
    assert.equal(target, "Real#Parte um");
    assert.equal(label, "Abrir");
    return "[Abrir](/Real.md#parte-um)";
  });
  assert.equal(rewritten, examples + "\n[Abrir](/Real.md#parte-um)");
});

test("Ignora destinos externos e saídas da pasta e preserva caracteres codificados", () => {
  const index = createVaultIndex([note("docs/nota.md"), note("Café #2.md"), note("fora.md")]);
  for (const target of [
    "https://site.test/fora.md", "//site.test/fora.md", "file:///fora.md", "javascript:fora.md",
    "../../fora.md", "/../fora.md", "%2e%2e/%2e%2e/fora.md", "%5cfora.md",
    "../fo%00ra.md", "%ZZ", "C:\\fora.md",
  ]) assert.equal(index.resolve("docs/nota.md", target), null, target);
  assert.deepEqual(index.resolve("docs/nota.md", "/Caf%C3%A9%20%232.md#qu%C3%AA"), {
    path: "Café #2.md", hash: "#qu%C3%AA",
  });
});

test("O índice deferido abre links antes do mapa e pode refazer uma indexação cancelada", async () => {
  const notes = Array.from({ length: 68 }, (_, i) =>
    note(`origens/${i}.md`, `# Origem ${i}\n[[Destino#Cabeçalho]]`));
  notes.push(note("Destino.md", "# Destino\n[Origem](/origens/0.md)"));
  const index = await createVaultIndexAsync(notes, { deferLinks: true });
  assert.equal(index.linksReady, false);
  assert.equal(index.byPath.get("origens/0.md").title, "Origem 0");
  assert.deepEqual(index.resolve("origens/0.md", "Destino#Cabeçalho", true),
    { path: "Destino.md", hash: "#cabe%C3%A7alho" });

  const controller = new AbortController(), updates = [];
  const cancelled = await index.buildLinks({
    signal: controller.signal,
    onProgress(done, total) {
      updates.push([done, total]);
      controller.abort();
    },
  });
  assert.deepEqual(updates, [[64, 69]]);
  assert.equal(cancelled, false);
  assert.equal(index.linksReady, false);
  assert.equal(index.outgoing.size, 0);
  assert.equal(index.incoming.size, 0);

  assert.equal(await index.buildLinks(), true);
  assert.equal(index.linksReady, true);
  const full = createVaultIndex(notes);
  assert.deepEqual(index.notes, full.notes);
  assert.deepEqual(index.outgoing, full.outgoing);
  assert.deepEqual(index.incoming, full.incoming);
});

test("Lê facetas YAML do nível superior e conta cada tag uma vez por nota", () => {
  const index = createVaultIndex([
    note("a.md", `---
tags: [Safari, 'A, B', "#Documentação", safari] # comentário
type: guia
status: "Em revisão"
---
Texto`),
    note("b.md", `---
tags:
  - SAFARI
  - "docs/web"
outro:
  status: oculto
  type: segredo
type: Guia
...`),
    note("c.md", "Texto comum\n\nstatus: oculto"),
  ], { deferLinks: true });
  assert.deepEqual(index.byPath.get("a.md").metadata, {
    tags: ["Safari", "A, B", "Documentação"], type: "guia", status: "Em revisão",
  });
  assert.equal(index.byPath.get("b.md").metadata.status, "");
  assert.deepEqual(index.facets.tags.find(({ value }) => vaultFacetKey(value) === "safari"), { value: "Safari", count: 2 });
  assert.deepEqual(index.facets.type, [{ value: "guia", count: 2 }]);
  assert.deepEqual(index.facets.status, [{ value: "Em revisão", count: 1 }]);
  assert.equal(index.linksReady, false);
});

test("Revisa destinos de nota, mantém links resolvidos e filtra menções de alta confiança", async () => {
  const source = `---
title: Origem
tags: [Referência Lunar]
---
[[Duplicada]] [[Esquecida|Abrir]] [Outra](ausente.md) [Outra](ausente.md)
[externa](https://example.test/externa.md) [página](rota) [imagem](ui.png) [fora](../externa.md)
[lista útil](Lista.md) Lista de Recados está ligada.
Referência Lunar serve como base. "Referência Lunar" novamente.
referência lunar sem caixa inicial. Manual Operacional duplicado.
` + "`Instrução Técnica` [Instrução Técnica](https://example.test/) ![[Instrução Técnica]]\n" +
    "<!-- Instrução Técnica -->\n~~~text\nInstrução Técnica\n~~~";
  const index = await createVaultIndexAsync([
    note("Origem.md", source),
    note("a/Duplicada.md"),
    note("b/Duplicada.markdown"),
    note("Referência Lunar.md"),
    note("Instrução Técnica.md"),
    note("Lista.md", "# Lista de Recados"),
    note("outro/manual.md", "# Manual Operacional"),
    note("manual.md", "# Manual Operacional"),
  ], { deferLinks: true });
  assert.equal(index.review, null);
  const controller = new AbortController();
  controller.abort();
  assert.equal(await index.buildReview({ signal: controller.signal }), null);
  assert.equal(index.linksReady, false);
  const review = await index.buildReview();
  assert.equal(await index.buildReview(), review);
  assert.deepEqual([...index.outgoing.get("Origem.md")], ["Lista.md"]);
  assert.deepEqual(review.unresolved, [
    { source: "Origem.md", target: "Duplicada", label: "Duplicada", kind: "ambiguous",
      offset: source.indexOf("[[Duplicada]]"), candidates: ["a/Duplicada.md", "b/Duplicada.markdown"] },
    { source: "Origem.md", target: "Esquecida", label: "Abrir", kind: "missing",
      offset: source.indexOf("[[Esquecida"), candidates: [] },
    { source: "Origem.md", target: "ausente.md", label: "Outra", kind: "missing",
      offset: source.indexOf("[Outra]"), candidates: [] },
  ]);
  assert.deepEqual(review.mentions, [{ source: "Origem.md", target: "Referência Lunar.md", text: "Referência Lunar" }]);
  const ref = vaultBacklink(source, (target) => target === "Lista.md");
  assert.equal(ref.offset, source.indexOf("[lista útil]"));
  assert.match(ref.text, /Lista de Recados está ligada/);
  assert.equal(vaultBacklink("```md\n[[falso]]\n```", () => true), null);
});

test("Resume a nota pelo YAML ou pelo primeiro parágrafo legível", () => {
  assert.equal(vaultNoteDescription("---\ndescription: 'Resumo da nota' # comentário\n---\n# Título\nTexto"), "Resumo da nota");
  assert.equal(vaultNoteDescription("Título\n======\n\n~~~js\nconsole.log('skip')\n~~~\n\nVeja **isto** e [[Projeto|o plano]].\nOutra linha.\n\nTerceiro."), "Veja isto e o plano. Outra linha.");
  assert.equal(vaultNoteDescription("# Sem texto\n\n<!-- Comentário -->"), "");
  const brief = vaultNoteDescription("# Longa\n\n" + "palavra ".repeat(50));
  assert.ok(brief.endsWith("…") && brief.length <= 180);
});
