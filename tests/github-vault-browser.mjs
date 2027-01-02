// All GitHub responses are synthetic. Only the disposable Chromium profile gets a fixture cookie.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const extension = resolve(process.env.EXT_DIR || "extension");
const temporary = await mkdtemp(join(tmpdir(), "safari-markdown-github-test-"));
const origin = "https://github.com";
const owner = "bridge-fixture";
const repo = "notas";
const scope = `/${owner}/${repo}`;
const tabURL = origin + scope + "/tree/main/Vault";
const commit = "a".repeat(40);
const notePath = "Vault/Nota.md";
const secret = "csrf-only-fixture-example";
const info = { name: "main", currentOid: commit };
const directory = {
  path: "Vault", refInfo: info,
  tree: { totalCount: 1, items: [{ path: notePath, contentType: "file" }] },
};
const rendered = (payload) => `<!doctype html><html><body><react-app app-name="code-view">
<script type="application/json" data-target="react-app.embeddedData">${JSON.stringify({ payload })}</script>
</react-app></body></html>`;

let context;
try {
  context = await chromium.launchPersistentContext(join(temporary, "profile"), {
    headless: true,
    channel: "chromium",
    executablePath: process.env.CHROMIUM_EXECUTABLE,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    locale: "pt-BR",
  });
  const requests = [];
  await context.route("**/*", async (route) => {
    const { protocol, origin: host, pathname: path } = new URL(route.request().url());
    if (host !== origin) return /^https?:$/.test(protocol) ? route.abort() : route.continue();
    if (path === "/favicon.ico") return route.fulfill({ status: 404 });
    const headers = await route.request().allHeaders();
    const type = route.request().resourceType();
    requests.push({ path, type, hasSession: /(?:^|;\s*)test_session=fixture(?:;|$)/.test(headers.cookie ?? "") });
    if (!requests.at(-1).hasSession) return route.fulfill({ status: 401 });
    if (path === `${scope}/tree-list/${commit}`) {
      return route.fulfill({ json: { paths: [notePath], csrf_token: secret } });
    }
    const layout = { repo: { ownerLogin: owner, name: repo }, refInfo: info };
    const payload = { codeViewLayoutRoute: layout, currentUser: { csrf_token: secret }, uploadToken: secret };
    if (path === scope) {
      payload.codeViewLayoutRoute.refInfo = { name: "main" };
      payload.codeViewRepoRoute = { path: "", refInfo: { name: "main" } };
      return route.fulfill({ json: { payload } });
    } else if (path === scope + "/tree/main") {
      payload.codeViewRepoRoute = {
        path: "",
        refInfo: info,
        tree: { totalCount: 1, items: [{ path: "Vault", contentType: "directory" }] },
      };
      return route.fulfill({ json: { payload } });
    } else if (path.startsWith(scope + "/tree/")) {
      if (type !== "document") return route.fulfill({ contentType: "text/html", body: "<html><body>Empty GitHub shell</body></html>" });
      payload.codeViewTreeRoute = directory;
    } else if (path === `${scope}/blob/${commit}/${notePath}`) {
      payload.codeViewBlobLayoutRoute = {
        path: notePath, refInfo: info, blob: { headerInfo: { mode: "file", lineInfo: { truncatedLoc: 2 } } },
      };
      payload["codeViewBlobLayoutRoute.StyledBlob"] = { rawLines: ["# Nota autenticada"] };
    } else {
      return route.fulfill({ status: 404 });
    }
    return route.fulfill({ contentType: "text/html", body: rendered(payload) });
  });
  await context.addCookies([{ url: origin, name: "test_session", value: "fixture", httpOnly: true, secure: true }]);

  const source = await context.newPage();
  await source.goto(tabURL);
  const service = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const extensionURL = "chrome-extension://" + new URL(service.url()).host;
  const sourceId = await service.evaluate(async (url) =>
    (await chrome.tabs.query({ url: "https://github.com/*" })).find((tab) => tab.url === url)?.id, tabURL);
  assert.ok(Number.isInteger(sourceId));

  // The test popup lives in a Chromium tab. Override only its active-tab lookup.
  const popup = await context.newPage();
  await popup.addInitScript((id) => {
    const api = globalThis.chrome;
    globalThis.browser = {
      runtime: api.runtime,
      scripting: api.scripting,
      tabs: {
        query: async () => [await api.tabs.get(id)],
        get: (...args) => api.tabs.get(...args),
        create: (...args) => api.tabs.create(...args),
        sendMessage: (...args) => api.tabs.sendMessage(...args),
      },
    };
  }, sourceId);
  await popup.goto(extensionURL + "/popup.html");
  const load = popup.getByRole("button", { name: "Carregar este vault", exact: true });
  await expect(load).toBeVisible();
  const opened = context.waitForEvent("page");
  await load.click();
  const reader = await opened;
  await expect(reader.locator("#vault-remote-url")).toHaveValue(tabURL);
  const note = reader.locator("#vault-list").getByRole("button", { name: /Nota/ });
  await expect(note).toBeVisible();
  await note.click();
  await expect(reader.locator("safari-markdown-reader").getByRole("heading", { name: "Nota autenticada" })).toBeVisible();

  const requestInTab = ({ tabId, url }) => reader.evaluate(async ({ tabId, url }) => {
    const { requestGithubVault } = await import(chrome.runtime.getURL("github-bridge.js"));
    return requestGithubVault(chrome, url, { tabId });
  }, { tabId, url });
  const returned = await requestInTab({ tabId: sourceId, url: tabURL });
  assert.equal(returned.ok, true);
  assert.doesNotMatch(JSON.stringify(returned), /csrf-only-fixture-example|currentUser|uploadToken/);
  const recovered = await requestInTab({ tabId: 999999, url: tabURL });
  assert.equal(recovered.ok, true);
  const rejected = await requestInTab({
    tabId: sourceId, url: "https://github.com/bridge-fixture/outro/tree/main/Vault",
  });
  assert.equal(rejected.ok, false);
  const manual = await context.newPage();
  await manual.goto(extensionURL + "/reader.html#vault-remote");
  await manual.locator("#vault-remote-url").fill(origin + scope);
  await manual.locator("#vault-remote-form button[type=submit]").click();
  await expect(manual.locator("#vault-list").getByRole("button", { name: /Nota/ })).toBeVisible();
  assert.ok(requests.some(({ path }) => path === `${scope}/blob/${commit}/${notePath}`));
  assert.ok(requests.some(({ path, type }) => path === scope && type !== "document"));
  assert.ok(requests.some(({ path, type }) => path === scope + "/tree/main" && type !== "document"));
  assert.ok(!requests.some(({ path, type }) => path === new URL(tabURL).pathname && type !== "document"));
  assert.ok(requests.every(({ path, hasSession }) => (path === scope || path.startsWith(scope + "/")) && hasSession));
  console.log("PASS: live GitHub listing, JSON catalog fallback, same-origin session, projected payload, and repository scope.");
} finally {
  try { await context?.close(); }
  finally { await rm(temporary, { recursive: true, force: true }); }
}
