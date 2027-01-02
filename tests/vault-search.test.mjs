import test from "node:test";
import assert from "node:assert/strict";
import { loadVaultSearchText, searchVaultContents } from "../extension/vault-search.js";

test("finds accented content and returns an original-text highlight and section", async () => {
  const text = "# Livro\n\n## Referências\n\nUso de uma conexão estável.\n";
  const matches = await searchVaultContents([{path:"Guia.md", text}], "  CONEXAO  ");
  const { snippet, matchStart, matchEnd, hash } = matches.get("Guia.md");
  assert.equal(snippet.slice(matchStart, matchEnd), "conexão");
  assert.equal(hash, "#refer%C3%AAncias");
  assert.equal((await searchVaultContents([{path:"conexao.md", text:""}], "conexao")).size, 0);
});

test("ignores headings inside metadata and code, and distinguishes repeated sections", async () => {
  const text = "---\n# Metadata\n---\n# Secção\nOne thing\n~~~md\n## Code\n~~~\n" +
    "# Secção\nAnother thing\n";
  const notes = [{ path: "Guide.md", text }];
  assert.equal((await searchVaultContents(notes, "another")).get("Guide.md").hash, "#sec%C3%A7%C3%A3o-1");
  assert.equal((await searchVaultContents(notes, "code")).get("Guide.md").hash, "#sec%C3%A7%C3%A3o");
  const setext = [{ path: "Title.md", text: "Seção visível\n===========\nTexto." }];
  assert.equal((await searchVaultContents(setext, "visível")).get("Title.md").hash, "#se%C3%A7%C3%A3o-vis%C3%ADvel");
});

test("finds words after decomposed accents and keeps combining marks highlighted", async () => {
  const map = await searchVaultContents([{path: "Note.md", text: "cafe\u0301 📗 exemplo"}], "café");
  const { snippet, matchStart, matchEnd } = map.get("Note.md");
  assert.equal(snippet.slice(matchStart, matchEnd), "cafe\u0301");
});

test("remote content stays bounded and can be searched repeatedly without more reads", async () => {
  const notes = ["a", "b", "c"].map(path => ({ path }));
  let reads = 0;
  const loaded = await loadVaultSearchText(notes, {
    maxBytes: 8,
    async read(path) { reads++; return path === "a" ? "First" : "Second"; },
  });
  assert.equal(loaded.limited, true);
  assert.deepEqual([...loaded.texts], [["a", "First"]]);
  assert.equal((await searchVaultContents(notes, "first", loaded)).size, 1);
  assert.equal((await searchVaultContents(notes, "second", loaded)).size, 0);
  assert.equal(reads, 3);
});

test("reports failed remote reads, respects the note cap and propagates cancellation", async () => {
  const notes = ["a", "b", "c"].map(path => ({ path }));
  const loaded = await loadVaultSearchText(notes, {
    maxNotes: 2,
    async read(path) { if (path === "a") throw new Error("unavailable"); return "searchable"; },
  });
  assert.equal(loaded.failed, 1);
  assert.equal(loaded.scanned, 2);
  assert.equal(loaded.limited, true);
  const controller = new AbortController();
  await assert.rejects(loadVaultSearchText(notes, {
    signal: controller.signal,
    async read() { controller.abort(); return "ignored"; },
  }), { name: "AbortError" });
});
