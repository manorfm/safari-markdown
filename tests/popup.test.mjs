import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";

const script = await readFile(
  process.env.EXT_DIR
    ? resolve(process.env.EXT_DIR, "popup.js")
    : new URL("../extension/popup.js", import.meta.url),
  "utf8",
);
async function popup({
  url,
  injectionError,
  messageError,
  response = { ok: true },
  queryError,
  openError,
} = {}) {
  const elements = Object.fromEntries(
    ["page", "selection", "reader", "status"].map((id) => [
      id,
      { textContent: "" },
    ]),
  );
  const calls = { injected: 0, messages: [], opened: [], closed: 0 };
  const api = {
    tabs: {
      query: async () => {
        if (queryError) throw queryError;
        return [{ id: 7, url }];
      },
      sendMessage: async (_, message) => {
        calls.messages.push(message);
        if (messageError) throw messageError;
        return response;
      },
      create: async ({ url }) => {
        if (openError) throw openError;
        calls.opened.push(url);
      },
    },
    scripting: {
      executeScript: async () => {
        calls.injected++;
        if (injectionError) throw injectionError;
      },
    },
    runtime: { getURL: (path) => "safari-web-extension://test/" + path },
  };
  vm.runInNewContext(script, {
    browser: api,
    document: { getElementById: (id) => elements[id] },
    window: { close: () => calls.closed++ },
    URL,
  });
  await elements.page.onclick();
  return { elements, calls };
}

test("falha de injeção HTTPS desconhecida não é chamada de permissão negada", async () => {
  const { elements, calls } = await popup({
    url: "https://example.test/a.md",
    injectionError: new Error("Extension context invalidated"),
  });
  assert.match(elements.status.textContent, /iniciar/i);
  assert.doesNotMatch(elements.status.textContent, /autorize|sem permissão/i);
  assert.equal(calls.closed, 0);
});

test("recusa explícita HTTPS orienta conferir autorização só do site", async () => {
  const { elements, calls } = await popup({
    url: "https://example.test/a.md",
    injectionError: new Error("Missing host permission for the tab"),
  });
  assert.match(elements.status.textContent, /autorização deste site/i);
  assert.equal(calls.messages.length, 0);
});

test("sem receptor é falha de comunicação, não de permissão", async () => {
  const { elements, calls } = await popup({
    url: "https://example.test/a.md",
    messageError: new Error(
      "Could not establish connection. Receiving end does not exist.",
    ),
  });
  assert.match(elements.status.textContent, /comunicação/i);
  assert.doesNotMatch(elements.status.textContent, /autorize|permissão/i);
  assert.equal(calls.closed, 0);
});

test("página interna não recebe injeção nem orientação de autorizar", async () => {
  const { elements, calls } = await popup({ url: "safari://settings" });
  assert.equal(calls.injected, 0);
  assert.match(elements.status.textContent, /página/i);
  assert.doesNotMatch(elements.status.textContent, /autorize/i);
});

test("resposta ausente não fecha o popup como sucesso", async () => {
  const missing = await popup({
    url: "https://example.test/a.md",
    response: null,
  });
  assert.equal(missing.calls.closed, 0);
  assert.match(missing.elements.status.textContent, /comunicação/i);
});

test("sucesso HTTP fecha somente depois da confirmação", async () => {
  const { calls } = await popup({ url: "https://example.test/a.md" });
  assert.equal(calls.closed, 1);
  assert.equal(calls.messages[0].type, "read-page");
});

test("erro do leitor preserva motivo e não fecha", async () => {
  const { elements, calls } = await popup({
    url: "https://example.test/a.md",
    response: { error: "Selecione texto na página." },
  });
  assert.equal(elements.status.textContent, "Selecione texto na página.");
  assert.equal(calls.closed, 0);
});

test("URL ausente preserva aba sem inferir permissão nem abrir importação", async () => {
  const { elements, calls } = await popup();
  assert.equal(calls.injected, 0);
  assert.equal(calls.opened.length, 0);
  assert.match(elements.status.textContent, /identificar/i);
  assert.doesNotMatch(elements.status.textContent, /autorize|permissão/i);
});

test("arquivo local recebe o mesmo leitor, sem seletor de protocolo", async () => {
  const { calls } = await popup({ url: "file:///fictional/acao.md" });
  assert.equal(calls.injected, 1);
  assert.deepEqual(calls.opened, []);
  assert.equal(calls.messages[0].type, "read-page");
  assert.equal(calls.closed, 1);
});

test("FTP recebe o mesmo leitor", async () => {
  const { calls } = await popup({ url: "ftp://example.test/docs/a.md" });
  assert.equal(calls.injected, 1);
  assert.equal(calls.closed, 1);
});

test("arquivo local recusado preserva aba e diz o que fazer", async () => {
  const { elements, calls } = await popup({
    url: "file:///fictional/acao.md",
    injectionError: new Error("Cannot access contents of url"),
  });
  assert.deepEqual(calls.opened, []);
  assert.match(elements.status.textContent, /execução.*recusada/i);
  assert.doesNotMatch(elements.status.textContent, /libere|escolher arquivo/i);
  assert.match(elements.status.textContent, /preservada/i);
  assert.equal(calls.closed, 0);
});
