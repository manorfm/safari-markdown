import test from "node:test";
import assert from "node:assert/strict";
import { createVaultIndex, createVaultIndexAsync, rewriteWikiLinks } from "../extension/vault-index.js";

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
