// Real HTTPS requests from the packaged extension. The certificate is trusted only
// by this disposable Chromium profile, using its generated public-key pin.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const extension = resolve(process.env.EXT_DIR || "extension");
const temporary = await mkdtemp(join(tmpdir(), "safari-markdown-vault-remote-"));
const requests = [];
const errors = [];
let context, server;

const notes = [
  { path: "Central.md", title: "Central" },
  { path: "Guia.md", title: "Guia" },
  { path: "Solta.md", title: "Solta" },
];
const content = {
  "Central.md": "# Central\n\n[[Guia#Começo|Ler o guia]]\n\n[Externo](/fora.md)\n",
  "Guia.md": "# Guia\n\n## Começo\n\n[Central](Central.md)\n",
  "Solta.md": "# Solta\n\nSem conexões.\n",
};
const publishedNotes = [
  { ...notes[0], links: [{ target: "Guia#Começo", wiki: true }, "/fora.md"] },
  { ...notes[1], links: ["Central.md"] },
  { ...notes[2], links: [] },
];
const listing = `<!doctype html><html><head><title>Index of /publica/</title></head>
  <body><h1>Index of /publica/</h1><a href="Central.md">Central.md</a>
  <a href="../fora.md">fora.md</a></body></html>`;

function fixture(request, response) {
  const path = new URL(request.url, "https://127.0.0.1").pathname;
  if (path !== "/favicon.ico") requests.push({ path, method: request.method, headers: request.headers });
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Cache-Control", "no-store");
  const send = (type, body) => {
    response.setHeader("Content-Type", type + "; charset=utf-8");
    response.end(body);
  };
  if (path === "/leitura/indice.json") {
    send("application/json", JSON.stringify({ version: 1, title: "Pasta remota", notes }));
  } else if (path === "/pronto/indice.json") {
    send("application/json", JSON.stringify({ version: 1, title: "Mapa publicado", notes: publishedNotes }));
  } else if (path === "/publica/") {
    send("text/html", listing);
  } else {
    const match = /^\/(?:leitura|pronto|publica)\/(Central|Guia|Solta)\.md$/.exec(path);
    if (match) send("text/markdown", content[match[1] + ".md"]);
    else response.writeHead(404).end();
  }
}

const pathsSince = (start) => requests.slice(start).map(({ path }) => path);

try {
  const keyPath = join(temporary, "key.pem");
  const certPath = join(temporary, "cert.pem");
  execFileSync("openssl", [
    "req", "-x509", "-newkey", "rsa:2048", "-nodes",
    "-keyout", keyPath, "-out", certPath, "-days", "1",
    "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1",
  ], { stdio: "ignore" });
  const [key, cert] = await Promise.all([readFile(keyPath), readFile(certPath)]);
  const spki = new X509Certificate(cert).publicKey.export({ type: "spki", format: "der" });
  const pin = createHash("sha256").update(spki).digest("base64");
  server = createServer({ key, cert }, fixture);
  await new Promise((listening, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", listening);
  });
  const base = "https://127.0.0.1:" + server.address().port;

  context = await chromium.launchPersistentContext(join(temporary, "profile"), {
    headless: true,
    channel: "chromium",
    executablePath: process.env.CHROMIUM_EXECUTABLE,
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
      `--ignore-certificate-errors-spki-list=${pin}`,
    ],
    viewport: { width: 1280, height: 900 },
    locale: "pt-BR",
  });
  context.on("page", (page) => {
    page.on("pageerror", (error) => errors.push(error.message));
  });
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const extensionURL = "chrome-extension://" + new URL(worker.url()).host;
  const popup = await context.newPage();
  await popup.goto(extensionURL + "/popup.html");
  await popup.getByText("Mais opções", { exact: true }).click();
  const opened = context.waitForEvent("page");
  await popup.locator("#open-remote-vault").click();
  const page = await opened;
  const form = page.locator("#vault-remote-form");
  const address = form.locator("#vault-remote-url");
  const list = page.locator("#vault-list");
  const map = page.locator("#vault-graph");
  const panel = page.locator("#vault-panel");
  const reader = page.locator("safari-markdown-reader");
  const mapButton = page.getByRole("button", { name: "Mapa", exact: true });
  const buildMap = page.getByRole("button", { name: "Ler notas e montar mapa", exact: true });
  const chooseRemote = async (suffix) => {
    await expect(form).toBeVisible();
    await address.fill(base + suffix);
    await form.getByRole("button", { name: "Carregar vault remoto", exact: true }).click();
    await expect(list.getByRole("button")).toHaveCount(3);
  };

  await expect(page).toHaveURL(extensionURL + "/reader.html#vault-remote");
  await expect(address).toBeVisible();
  assert.deepEqual(pathsSince(0), []);
  await chooseRemote("/leitura/indice.json");
  await expect(list).toBeVisible();
  assert.deepEqual(pathsSince(0), ["/leitura/indice.json"]);

  await list.getByRole("button", { name: /Central/ }).click();
  await expect(reader.getByRole("heading", { name: "Central", exact: true })).toBeVisible();
  assert.deepEqual(pathsSince(0), ["/leitura/indice.json", "/leitura/Central.md"]);
  await reader.getByRole("link", { name: "Ler o guia" }).click();
  await expect(reader.getByRole("heading", { name: "Começo", exact: true })).toBeVisible();
  assert.deepEqual(pathsSince(0), ["/leitura/indice.json", "/leitura/Central.md", "/leitura/Guia.md"]);
  await reader.getByRole("button", { name: "Voltar à página" }).click();
  await expect(reader).toHaveCount(0);
  await expect(list).toBeVisible();

  const beforeConsent = requests.length;
  await mapButton.click();
  await expect(buildMap).toBeVisible();
  await expect(map.locator(".vault-map__node")).toHaveCount(0);
  assert.deepEqual(pathsSince(beforeConsent), []);
  await buildMap.click();
  await expect(map.locator(".vault-map__node")).toHaveCount(3);
  assert.ok(pathsSince(beforeConsent).includes("/leitura/Solta.md"));
  assert.ok(pathsSince(beforeConsent).every((path) => /^\/leitura\/(?:Central|Guia|Solta)\.md$/.test(path)));
  await map.getByRole("button", { name: "Central", exact: true }).click();
  await expect(panel.getByRole("heading", { name: "Para onde aponta (1)" })).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Quem aponta para ela (1)" })).toBeVisible();

  await page.goto("about:blank");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(extensionURL + "/reader.html#vault-remote");
  const publishedStart = requests.length;
  await chooseRemote("/pronto/indice.json");
  await mapButton.click();
  await expect(map.locator(".vault-map__node")).toHaveCount(3);
  await expect(buildMap).toBeHidden();
  assert.deepEqual(pathsSince(publishedStart), ["/pronto/indice.json"]);
  await map.getByRole("button", { name: "Solta", exact: true }).click();
  await expect(panel.getByRole("heading", { name: "Para onde aponta (0)" })).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Quem aponta para ela (0)" })).toBeVisible();

  await page.goto(extensionURL + "/reader.html#vault-remote");
  await chooseRemote("/leitura/indice.json");
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await page.getByText("Busca e organização", { exact: true }).click();
  const searchStart = requests.length;
  await page.getByLabel("Buscar no conteúdo das notas").check();
  await page.getByRole("searchbox").fill("Sem conexões");
  assert.deepEqual(pathsSince(searchStart), []);
  await page.getByRole("button", { name: "Ler notas remotas", exact: true }).click();
  await expect(list.locator("mark")).toHaveText("Sem conexões");
  assert.deepEqual(pathsSince(searchStart).sort(),
    ["/leitura/Central.md", "/leitura/Guia.md", "/leitura/Solta.md"]);
  const indexedAt = requests.length;
  await list.getByRole("button").click();
  await expect(reader.getByRole("heading", { name: "Solta", exact: true })).toBeVisible();
  await reader.getByRole("button", { name: "Voltar à página" }).click();
  await expect(reader).toHaveCount(0);
  await page.getByRole("searchbox").clear();
  await mapButton.click();
  await expect(map.locator(".vault-map__node")).toHaveCount(3);
  await expect(buildMap).toBeHidden();
  assert.deepEqual(pathsSince(indexedAt), []);

  const detectionStart = requests.length;
  const directory = await context.newPage();
  await directory.goto(base + "/publica/");
  const directoryTabId = await worker.evaluate(async (url) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find((tab) => tab.url === url)?.id;
  }, base + "/publica/");
  assert.ok(Number.isInteger(directoryTabId));

  // A popup opened as a test tab is itself active. Only tab selection is doubled
  // here, so the lookup of the already-loaded directory still uses real messaging.
  async function openPopupOnDirectory() {
    const openedPopup = await context.newPage();
    await openedPopup.addInitScript((tabId) => {
      const real = globalThis.chrome;
      globalThis.browser = {
        runtime: real.runtime,
        scripting: real.scripting,
        tabs: {
          query: async () => [await real.tabs.get(tabId)],
          sendMessage: (...args) => real.tabs.sendMessage(...args),
          create: (...args) => real.tabs.create(...args),
        },
      };
    }, directoryTabId);
    await openedPopup.goto(extensionURL + "/popup.html");
    return openedPopup;
  }
  const explorer = await openPopupOnDirectory();
  const explore = explorer.locator("#explore-remote-vault");
  await expect(explore).toBeVisible();
  const prefilled = context.waitForEvent("page");
  await explore.click();
  const offered = await prefilled;
  await expect(offered.locator("#vault-remote-url")).toHaveValue(base + "/publica/");
  assert.deepEqual(pathsSince(detectionStart), ["/publica/"]);
  await offered.locator("#vault-remote-form").getByRole("button", { name: "Carregar vault remoto", exact: true }).click();
  await expect(offered.locator("#vault-list").getByRole("button")).toHaveCount(1);
  assert.deepEqual(pathsSince(detectionStart), ["/publica/", "/publica/"]);

  await directory.evaluate(() => {
    const selection = getSelection();
    const range = document.createRange();
    range.selectNodeContents(document.querySelector("h1"));
    selection.removeAllRanges();
    selection.addRange(range);
  });
  const capturePopup = await openPopupOnDirectory();
  await capturePopup.getByText("Mais opções", { exact: true }).click();
  const capturing = context.waitForEvent("page");
  await capturePopup.getByRole("button", { name: "Capturar seleção", exact: true }).click();
  const captured = await capturing;
  await expect(captured.getByRole("heading", { name: "Revisar captura" })).toBeVisible();
  await captured.getByLabel("Comentário", { exact: true }).fill("Uma observação para o vault.");
  const capturedText = await captured.getByLabel("Prévia do Markdown").inputValue();
  assert.ok(capturedText.split("\n").includes(String.raw`> Index of \/publica\/`));
  assert.ok(capturedText.includes(base + "/publica/"));
  assert.ok(capturedText.includes("Uma observação para o vault."));
  const downloading = captured.waitForEvent("download");
  await captured.getByRole("button", { name: "Baixar .md" }).click();
  const download = await downloading;
  assert.match(download.suggestedFilename(), /Index-of-publica\.md$/);
  assert.equal(await readFile(await download.path(), "utf8"), capturedText);
  assert.deepEqual(pathsSince(detectionStart), ["/publica/", "/publica/"]);

  assert.deepEqual(errors, []);
  assert.ok(requests.every(({ path }) => path.startsWith("/leitura/") || path.startsWith("/pronto/") || path.startsWith("/publica/")));
  assert.ok(requests.every(({ method, headers }) => method === "GET" && !headers.cookie && !headers.authorization && !headers.referer));
  console.log("PASS: confirmação de pasta remota, leitura sob demanda, mapa autorizado ou publicado e sugestão passiva de diretório HTTPS.");
} finally {
  try {
    await context?.close();
  } finally {
    if (server) await new Promise((closed) => server.close(closed));
    await rm(temporary, { recursive: true, force: true });
  }
}
