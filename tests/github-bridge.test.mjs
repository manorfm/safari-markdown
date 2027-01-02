import assert from "node:assert/strict";
import test from "node:test";
import { githubReadTarget, githubRepositoryPage, readGithubPage, readGithubPageFromTab } from "../extension/github-bridge.js";

const repo = "https://github.com/example/notes";
const tree = repo + "/tree/main/docs";
const index = repo + "/tree-list/" + "a".repeat(40);

test("a ponte aceita páginas GitHub do repositório e endpoints de leitura fixos", () => {
  assert.equal(githubRepositoryPage(tree + "?tab=overview#ref").href, tree);
  assert.equal(githubReadTarget(index).kind, "paths");
  assert.equal(githubReadTarget(repo + "/blob/main/A%20%23%20B.md").kind, "note");
  for (const url of [
    "http://github.com/example/notes", "https://github.com.evil.test/example/notes",
    "https://user:password@github.com/example/notes", "https://github.com:8443/example/notes",
    repo + "/raw/main/notes.md", repo + "/settings", repo + "/tree-list/main",
    repo + "/tree/main/a%2fb", repo + "/tree/main/a%252fb", repo + "/blob/main/readme.md?token=ignored",
    repo + "#file", repo + "/tree/main/%00", repo + "/tree/main/%5C", "https://github.com/example/notes/tree/",
    "https://github.com/settings/appearance",
  ]) assert.equal(githubReadTarget(url), null, url);
});

test("a ponte recusa outro repositório e redirecionamentos antes de devolver dados", async () => {
  const blocked = await readGithubPage("https://github.com/demo/outro/tree/main", tree,
    () => assert.fail("Uma URL de outro repositório chegou a fetch"));
  assert.deepEqual(blocked, { ok: false, reason: "forbidden" });
  assert.deepEqual(await readGithubPage(index, tree, async () => ({
    ok: true, redirected: true, url: "https://github.com/login",
  })), { ok: false, reason: "forbidden" });
});

test("a leitura usa credenciais same-origin e entrega somente o payload mínimo", async () => {
  const result = await readGithubPage(index, tree, async (target, request) => {
    assert.equal(target, index);
    assert.equal(request.method, "GET");
    assert.equal(request.mode, "same-origin");
    assert.equal(request.credentials, "same-origin");
    assert.equal(request.redirect, "error");
    assert.equal(request.cache, "no-store");
    assert.deepEqual(request.headers, { Accept: "application/json" });
    return new Response(JSON.stringify({ paths: ["Guia.md"], csrf_token: "synthetic-secret" }), {
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  });
  assert.deepEqual(result, {
    ok: true,
    contentType: "application/json",
    text: JSON.stringify({ paths: ["Guia.md"], partial: false }),
  });
});

test("a ponte limita bytes mesmo sem Content-Length e rejeita tipos inesperados", async () => {
  const chunk = new Uint8Array(1024 * 1024);
  let remaining = 9;
  const body = new ReadableStream({ pull(controller) {
    if (remaining--) controller.enqueue(chunk);
    else controller.close();
  } });
  assert.deepEqual(await readGithubPage(index, tree, () => new Response(body, {
    headers: { "content-type": "application/json" },
  })), { ok: false, reason: "too-large", status: 413 });
  assert.deepEqual(await readGithubPage(index, tree, () => new Response("html", {
    headers: { "content-type": "text/html" },
  })), { ok: false, reason: "unsupported", detail: "response-type" });
});

test("uma aba GitHub anterior à extensão recebe uma única reinjeção no quadro principal", async () => {
  const tab = { id: 7, url: tree, incognito: false };
  const target = githubReadTarget(index);
  const calls = [];
  const result = { ok: true, text: '{"paths":[]}', contentType: "application/json" };
  const api = {
    tabs: {
      async get(id) {
        assert.equal(id, tab.id);
        calls.push("get");
        return tab;
      },
    },
    scripting: {
      async executeScript(injection) {
        assert.deepEqual(injection.target, { tabId: tab.id, frameIds: [0] });
        if (injection.files) {
          assert.deepEqual(injection.files, ["content.js"]);
          calls.push("inject");
          return [{ frameId: 0 }];
        }
        assert.equal(typeof injection.func, "function");
        assert.deepEqual(injection.args, [index]);
        calls.push("read");
        return [{ frameId: 0, result: calls.includes("inject") ? result : undefined }];
      },
    },
  };
  assert.deepEqual(await readGithubPageFromTab(api, tab, target, false), result);
  assert.deepEqual(calls, ["read", "get", "inject", "read"]);
  calls.length = 0;
  api.tabs.get = async () => ({ ...tab, url: "https://github.com/example/other" });
  assert.equal(await readGithubPageFromTab(api, tab, target, false), null);
  assert.deepEqual(calls, ["read"]);
  calls.length = 0;
  assert.equal(await readGithubPageFromTab(api, tab, target, true), null);
  assert.deepEqual(calls, []);
});
