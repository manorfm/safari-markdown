import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { uiMessages } from "../extension/locale-ui.js";
import { githubRepositoryPage } from "../extension/github-bridge.js";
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
  id = 7,
  injectionError,
  frames = [{ frameId: 0, result: null }],
  messageError,
  response = { ok: true },
  remoteCandidate,
  githubSource,
  explore = false,
  queryError,
  button = "page",
} = {}) {
  const elements = Object.fromEntries(
    ["page", "selection", "try-markdown", "status", "explore-remote-vault"].map((id) => [
      id,
      { textContent: "", hidden: id === "explore-remote-vault" },
    ]),
  );
  const calls = { injected: 0, messages: [], opened: [], closed: 0, order: [] };
  const api = {
    tabs: {
      query: async () => {
        if (queryError) throw queryError;
        return [{ id, url }];
      },
      get: async (tabId) => {
        assert.equal(tabId, id);
        calls.order.push("get");
        return githubSource ?? { url };
      },
      sendMessage: async (tabId, message, options) => {
        assert.equal(tabId, id);
        assert.equal(options.frameId, 0);
        calls.order.push("message");
        calls.messages.push(message);
        if (messageError) throw messageError;
        if (message.type === "remote-vault-candidate") return remoteCandidate;
        return response;
      },
      create: async ({ url }) => {
        calls.opened.push(url);
      },
    },
    scripting: {
      executeScript: async ({ target, files }) => {
        assert.equal(target.tabId, id);
        assert.deepEqual([...target.frameIds], [0]);
        assert.deepEqual([...files], ["content.js"]);
        calls.injected++;
        calls.order.push("execute");
        if (injectionError) throw injectionError;
        return frames;
      },
    },
    runtime: { getURL: (path) => "safari-web-extension://test/" + path },
  };
  vm.runInNewContext(script.replace(/^import[^\n]+\n/gm, ""), {
    t: (key) => uiMessages.pt[key],
    githubRepositoryPage,
    browser: api,
    document: { getElementById: (id) => elements[id] },
    window: { close: () => calls.closed++ },
    URL,
  });
  await elements[button].onclick();
  if (explore) await elements["explore-remote-vault"].onclick();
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
  assert.equal(calls.messages.length, 0);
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

test("URL ausente e execução recusada preservam a aba", async () => {
  const { elements, calls } = await popup({
    injectionError: new Error("tab not found: /private/arquivo.md"),
  });
  assert.equal(calls.injected, 1);
  assert.equal(calls.messages.length, 0);
  assert.equal(calls.opened.length, 0);
  assert.equal(calls.closed, 0);
  assert.match(elements.status.textContent, /recusou a execução/i);
  assert.match(elements.status.textContent, /não disponibilizou a URL/i);
  assert.match(elements.status.textContent, /selecione-o abaixo/i);
  assert.doesNotMatch(elements.status.textContent, /autorize|permissão|private/);
});

test("URL ausente permite ler após a execução no quadro principal", async () => {
  const { calls } = await popup();
  assert.equal(calls.injected, 1);
  assert.equal(calls.opened.length, 0);
  assert.equal(calls.messages.length, 1);
  assert.equal(calls.messages[0].type, "read-page");
  assert.deepEqual(calls.order, ["execute", "message"]);
  assert.equal(calls.closed, 1);
});

test("ativar a extensão pede leitura conservadora e deixa outros documentos intactos", async () => {
  const { elements, calls } = await popup({
    button: "try-markdown",
    response: { ok: false, code: "NOT_MARKDOWN" },
  });
  assert.equal(calls.messages[0].type, "read-markdown");
  assert.deepEqual(calls.opened, []);
  assert.equal(calls.closed, 0);
  assert.match(elements.status.textContent, /Nenhum Markdown bruto/);
});

test("índice remoto oferece exploração sem injetar nem abrir aba antes do clique", async () => {
  const url = "https://example.test/minhas%20notas/index.html";
  const input = { url, button: "try-markdown", remoteCandidate: { url } };
  const first = await popup(input);
  assert.equal(first.elements["explore-remote-vault"].hidden, false);
  assert.deepEqual(first.calls.messages.map(({ type }) => type), ["remote-vault-candidate"]);
  assert.equal(first.calls.injected, 0);
  assert.deepEqual(first.calls.opened, []);
  assert.equal(first.calls.closed, 0);
  const clicked = await popup({ ...input, explore: true });
  assert.deepEqual(clicked.calls.opened, [
    "safari-web-extension://test/reader.html#vault-remote=" + encodeURIComponent(url),
  ]);
  assert.equal(clicked.calls.closed, 1);
});

test("explorar rejeita URL ambígua ou resposta que diverge da aba atual", async () => {
  for (const url of [
    "http://example.test/docs/",
    "https://example.test/docs/?token=synthetic",
    "https://example.test/docs/#arquivo",
    "https://usuario:teste@example.test/docs/",
    "https://example.test/docs%2fnotas/",
  ]) {
    const result = await popup({ url, button: "try-markdown", remoteCandidate: { url } });
    assert.equal(result.elements["explore-remote-vault"].hidden, true);
    assert.deepEqual(result.calls.messages.map(({ type }) => type), ["read-markdown"]);
    assert.deepEqual(result.calls.opened, []);
  }
  const mismatch = await popup({
    url: "https://example.test/docs/",
    button: "try-markdown",
    remoteCandidate: { url: "https://other.test/docs/" },
  });
  assert.equal(mismatch.elements["explore-remote-vault"].hidden, true);
  assert.deepEqual(mismatch.calls.opened, []);
});

test("abre o vault GitHub depois de confirmar o endereço atual da aba", async () => {
  const url = "https://github.com/fixture/notas/tree/main/vault";
  const offered = await popup({ url, button: "try-markdown" });
  assert.equal(offered.elements["explore-remote-vault"].hidden, false);
  assert.deepEqual(offered.calls.order, []);

  const opened = await popup({ url, button: "try-markdown", explore: true });
  assert.deepEqual(opened.calls.order, ["get"]);
  assert.deepEqual(opened.calls.opened, [`safari-web-extension://test/reader.html#vault-remote=${encodeURIComponent(url)}&githubTab=7`]);
  const changed = await popup({
    url, button: "try-markdown", explore: true,
    githubSource: { url: "https://github.com/fixture/outro" },
  });
  assert.deepEqual(changed.calls.opened, []);
});

const contentScript = await readFile(new URL("../extension/content-entry.js", import.meta.url), "utf8");

function remoteCandidateFromPage({
  url = "https://example.test/docs/",
  mime = "text/html",
  title,
  heading,
  explicit,
  links = [],
  text = "",
} = {}) {
  let messageHandler;
  vm.runInNewContext(contentScript.replace(/^import[^\n]+\n/gm, ""), {
    browser: { runtime: { id: "extension", onMessage: { addListener: (handler) => { messageHandler = handler; } } } },
    document: {
      title,
      body: {
        textContent: text,
        querySelector: (selector) => selector === "[data-safari-markdown-vault]" && explicit ? {} : null,
      },
      contentType: mime,
      readyState: "complete",
      addEventListener() {},
      querySelector: (selector) => selector === "h1"
        ? { textContent: heading }
        : null,
      querySelectorAll: (selector) => selector === "a[href]"
        ? links.map((href) => ({ getAttribute: () => href }))
        : [],
    },
    window: { addEventListener() {} },
    location: new URL(url),
    rawMarkdown: () => null,
    URL,
  });
  let response;
  messageHandler({ type: "remote-vault-candidate" }, { id: "extension" }, (reply) => { response = reply; });
  return response?.url;
}

test("reconhece índice HTTPS com notas dentro da pasta e recusa HTML comum", () => {
  assert.equal(remoteCandidateFromPage({
    title: "Index of /docs/",
    links: ["sub/guia.md", "../arquivos/fora.md"],
  }), "https://example.test/docs/");
  assert.equal(remoteCandidateFromPage({
    url: "https://example.test/docs/index.html",
    explicit: true,
    links: ["guia.markdown"],
  }), "https://example.test/docs/index.html");
  assert.equal(remoteCandidateFromPage({ title: "Boas-vindas", links: ["guia.md"] }), null);
  for (const link of [
    "../outside.md",
    "https://other.test/docs/guia.md",
    "https://example.test/docset/guia.md",
    "folder%2fguia.md",
    "guia.md?token=synthetic",
  ]) {
    assert.equal(remoteCandidateFromPage({
      heading: "Directory listing for /docs/",
      links: [link],
    }), null);
  }
});

test("reconhece índice JSON explícito com nota sob a mesma pasta", () => {
  const url = "https://example.test/docs/index.json";
  const text = '{"version":1,"notes":[{"path":"intro.md"}]}';
  assert.equal(remoteCandidateFromPage({ url, mime: "application/json", text }), url);
  assert.equal(remoteCandidateFromPage({ url, mime: "text/html", text }), null);
  assert.equal(remoteCandidateFromPage({
    url, mime: "application/json", text: '{"version":1,"notes":[{"path":"../fora.md"}]}',
  }), null);
});

test("ID de aba negativo não recebe consultas nem injeção", async () => {
  const { elements, calls } = await popup({
    id: -1,
    url: "file:///fictional/acao.md",
  });
  assert.equal(calls.injected, 0);
  assert.equal(calls.messages.length, 0);
  assert.match(elements.status.textContent, /identificar a página ativa/);
});

for (const [name, frames] of [
  ["sem resultado", []],
  ["subquadro", [{ frameId: 1 }]],
  ["erro de execução", [{ frameId: 0, error: "private/path" }]],
  ["resultado duplicado", [{ frameId: 0 }, { frameId: 0 }]],
]) {
  test(`resultado de execução ${name} nunca autoriza a leitura`, async () => {
    const { elements, calls } = await popup({ frames });
    assert.deepEqual(calls.order, ["execute"]);
    assert.equal(calls.closed, 0);
    assert.match(elements.status.textContent, /quadro principal/);
    assert.doesNotMatch(elements.status.textContent, /private/);
  });
}

test("arquivo local recebe o mesmo leitor, sem seletor de protocolo", async () => {
  const { calls } = await popup({
    url: "file:///fictional/acao.md",
  });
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
  assert.match(elements.status.textContent, /recusou a execução/i);
  assert.match(elements.status.textContent, /selecione o arquivo abaixo/i);
  assert.equal(calls.closed, 0);
});
