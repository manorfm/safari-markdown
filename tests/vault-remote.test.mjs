import test from "node:test";
import assert from "node:assert/strict";
import { t } from "../extension/i18n.js";
import { openRemoteVault, parseRemoteDirectory } from "../extension/vault-remote.js";

const root = "https://public.example/notas/";
const index = root + "vault.json";
const json = (value, options) => new Response(JSON.stringify(value), {
  ...options, headers: { "content-type": "application/json", ...options?.headers },
});
const text = (value, mime = "text/plain") =>
  new Response(value, { headers: { "content-type": mime } });

test("opens a published index without downloading notes and reads only the requested entry", async () => {
  const requests = [];
  const route = new Map([
    [index, () => json({
      version: 1, title: "Wiki pública",
      notes: [
        { path: "Guia de uso.md", title: "Guia", links: ["prefacio.md", { target: "Outra", wiki: true }] },
        { path: "prefacio.md", links: [], description: "Resumo do prefácio", metadata: { tags: ["#Introdução", "introdução", false], type: " guia ", status: 7 } },
        { path: "sub/Outra.md" },
      ],
    })],
    [root + "Guia%20de%20uso.md", () => text(Uint8Array.of(0x23, 0x20, 0xe7), "text/markdown; charset=windows-1252")],
  ]);
  const { signal } = new AbortController();
  const vault = await openRemoteVault(index, {
    signal,
    fetcher: async (url, options) => {
      requests.push(url);
      assert.equal(options.method, "GET");
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      assert.equal(options.referrerPolicy, "no-referrer");
      assert.equal(options.cache, "no-store");
      assert.equal(options.signal, signal);
      assert.ok(route.has(url), "unexpected fetch");
      return route.get(url)();
    },
  });
  assert.equal(vault.name, "Wiki pública");
  assert.equal(vault.root, root);
  assert.deepEqual(vault.notes, [
    { path: "Guia de uso.md", title: "Guia", links: [{ target: "prefacio.md", wiki: false }, { target: "Outra", wiki: true }] },
    { path: "prefacio.md", title: "prefacio", links: [], description: "Resumo do prefácio", metadata: { tags: ["Introdução"], type: "guia", status: "" } },
    { path: "sub/Outra.md", title: "Outra" },
  ]);
  assert.deepEqual(requests, [index]);
  await assert.rejects(vault.read("nao-listado.md"), { message: t("vaultRemoteNoteNotIndexed") });
  assert.equal(await vault.read("Guia de uso.md", { signal }), "# ç");
  assert.deepEqual(requests, [index, root + "Guia%20de%20uso.md"]);
});

test("rejects unsafe start addresses before any request", async () => {
  for (const address of [
    "http://public.example/notas/",
    "https://user:password@public.example/notas/",
    "https://public.example/notas/?token=secret",
    "https://public.example/notas/#capitulo",
    "https:///public.example/notas/",
    "https://public.example/notas/../outras/",
    "https://public.example/notas/%2e%2e/",
    "https://public.example/notas/%252e%252e/",
    "https://public.example/notas%2foutras/",
    "https://public.example/notas//outras/",
    "https://public.example/notas/doc.md",
  ]) {
    await assert.rejects(openRemoteVault(address, {
      fetcher: () => assert.fail("no request expected"),
    }), { message: t(address.endsWith("/doc.md") ? "vaultRemoteNoteUrl" : "vaultRemoteBadUrl") });
  }
});

test("rejects unsafe or duplicate paths declared in JSON without requesting them", async () => {
  for (const path of [
    "../outside.md",
    "%2e%2e/outside.md",
    "safe/%252foutside.md",
    "safe/%5coutside.md",
    "safe//nested.md",
    "safe.md?key=value",
    "safe.md#heading",
    "https://elsewhere.example/notes.md",
    "//elsewhere.example/notes.md",
    "/outside.md",
    "safe.txt",
  ]) {
    const calls = [];
    await assert.rejects(openRemoteVault(index, {
      fetcher: (url) => {
        calls.push(url);
        return json({ version: 1, notes: [{ path }] });
      },
    }), { message: t("vaultRemoteUnsafeNote") });
    assert.deepEqual(calls, [index]);
  }
  await assert.rejects(openRemoteVault(index, {
    fetcher: () => json({ version: 1, notes: [{ path: "n.md" }, { path: "%6e.md" }] }),
  }), { message: t("vaultRemoteDuplicateNote") });
});

function templateOwner({ title, explicit = false, links = [] }) {
  // Node lacks a DOM. The browser integration uses a real, never-mounted HTML template.
  const anchor = (href, label) => ({ getAttribute: () => href, textContent: label });
  return {
    createElement(name) {
      assert.equal(name, "template");
      return {
        content: {
          querySelector(selector) {
            assert.equal(selector, "[data-safari-markdown-vault]");
            return explicit ? { getAttribute: () => "Coleção" } : null;
          },
          querySelectorAll(selector) {
            if (selector === "title, h1") return title ? [{ textContent: title }] : [];
            assert.equal(selector, "a[href]");
            return links.map(([href, label]) => anchor(href, label));
          },
        },
      };
    },
  };
}

test("accepts an HTML directory listing and skips everything outside its origin and folder", async () => {
  const owner = templateOwner({
    title: "Index of /notas/",
    links: [
      ["../", "Parent directory"],
      ["./introducao.md", "Introdução"],
      ["https://public.example/notas/sub/mais.md", "Mais"],
      ["/notas/caf%C3%A9.md", "Café"],
      ["/notas-vazadas/outro.md", "Outro"],
      ["https://elsewhere.example/notas/note.md", "Outra origem"],
      ["https://user@public.example/notas/privado.md", "Credenciais"],
      ["http://public.example/notas/inseguro.md", "HTTP"],
      ["//public.example/notas/inseguro.md", "Sem esquema"],
      ["arquivo.md?token=secret", "Query"],
      ["subdir/%2F../../../arquivo.md", "Travessia"],
      ["imagem.png", "Imagem"],
      ["subdir/", "Subpasta"],
    ],
  });
  const requested = [];
  const vault = await openRemoteVault(root.slice(0, -1), {
    owner,
    fetcher: (url) => {
      requested.push(url);
      return text("<h1>Index of /notas/</h1>", "text/html");
    },
  });
  assert.equal(vault.name, "notas");
  assert.equal(vault.root, root);
  assert.deepEqual(vault.notes, [
    { path: "introducao.md", title: "Introdução" },
    { path: "sub/mais.md", title: "Mais" },
    { path: "café.md", title: "Café" },
  ]);
  assert.deepEqual(requested, [root]);
});

test("requires an explicit HTML directory marker or a directory heading", () => {
  assert.throws(() => parseRemoteDirectory("<html></html>", templateOwner({
    title: "Site público", links: [["note.md", "Uma nota"]],
  })), { message: t("vaultRemoteUnknownListing") });
  assert.deepEqual(parseRemoteDirectory("<main></main>", templateOwner({
    explicit: true, links: [["note.md", "Note"]],
  })), { title: "Coleção", rows: [{ location: "note.md", title: "Note" }] });
});

test("reports network failure without replacing cancellation", async () => {
  await assert.rejects(openRemoteVault(index, {
    fetcher: () => { throw new TypeError("Failed to fetch"); },
  }), { message: t("vaultRemoteFetchError") });
  const cancelled = new DOMException("cancelled", "AbortError");
  await assert.rejects(openRemoteVault(index, {
    fetcher: () => Promise.reject(cancelled),
  }), (error) => error === cancelled);
});

test("limits streamed responses, supports cancellation, and rejects redirects and non-text notes", async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(openRemoteVault(index, {
    signal: controller.signal,
    fetcher: () => assert.fail("aborted call performed a request"),
  }), { name: "AbortError" });

  const response = json({ version: 1, notes: [{ path: "doc.md" }] });
  Object.defineProperty(response, "redirected", { value: true });
  await assert.rejects(openRemoteVault(index, { fetcher: () => response }), { message: t("vaultRemoteUnavailable") });

  let cancelled = false;
  const large = new ReadableStream({
    pull(stream) { stream.enqueue(new Uint8Array(512 * 1024)); },
    cancel() { cancelled = true; },
  });
  await assert.rejects(openRemoteVault(index, {
    fetcher: () => new Response(large, { headers: { "content-type": "application/json" } }),
  }), { message: t("vaultRemoteByteLimit") });
  assert.equal(cancelled, true);

  const vault = await openRemoteVault(index, {
    fetcher: (url) => url === index
      ? json({ version: 1, notes: [{ path: "doc.md" }] })
      : text("<!doctype html><title>Login</title>", "text/plain"),
  });
  await assert.rejects(vault.read("doc.md"), { message: t("vaultRemoteNotMarkdown") });
});
