import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";

const extension = resolve(process.env.EXT_DIR || "extension");
const samples = resolve(process.env.SAMPLES_DIR || join(extension, "exemplos"));
const evidence = resolve(process.env.EVIDENCE_DIR || "evidence/navigation");
await mkdir(evidence, { recursive: true });
const scratch = await mkdtemp(
  join(process.env.TMPDIR || tmpdir(), "navigation-"),
);
const results = [],
  errors = [],
  requests = [],
  served = [];
let context, worker, failure, version;
let rendered = [];
const servers = [];
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
try {
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      join(scratch, "key"),
      "-out",
      join(scratch, "cert"),
      "-days",
      "1",
      "-subj",
      "/CN=127.0.0.1",
      "-addext",
      "subjectAltName=IP:127.0.0.1",
    ],
    { stdio: "ignore" },
  );
  const tls = {
    key: await readFile(join(scratch, "key")),
    cert: await readFile(join(scratch, "cert")),
  };
  context = await chromium.launchPersistentContext(join(scratch, "profile"), {
    locale: "pt-BR",
    headless: true,
    channel: "chromium",
    ignoreHTTPSErrors: true,
    ...(process.env.CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.CHROMIUM_EXECUTABLE }
      : {}),
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
    ],
  });
  version = context.browser().version();
  context.on("page", (page) =>
    page.on("pageerror", (error) => errors.push(error.message)),
  );
  context.on("request", (request) => {
    if (/^https?:/.test(request.url()))
      requests.push({
        url: request.url(),
        method: request.method(),
        body: request.postData(),
        navigation: request.isNavigationRequest(),
      });
  });
  await context.addInitScript(() => {
    globalThis.readerInsertions = 0;
    new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes)
          if (node.nodeName === "SAFARI-MARKDOWN-READER")
            globalThis.readerInsertions++;
    }).observe(document, { childList: true, subtree: true });
  });
  worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent("serviceworker"));
  await worker.evaluate(() => {
    globalThis.renderMessages = [];
    chrome.runtime.onMessage.addListener((message, sender) => {
      if (message?.type === "render")
        globalThis.renderMessages.push({
          url: sender.url,
          documentId: sender.documentId,
          tabId: sender.tab?.id,
        });
      return false;
    });
  });
  const tabs = () =>
    worker.evaluate(async () =>
      (await chrome.tabs.query({})).map(({ id, url }) => ({ id, url })),
    );
  const page = await context.newPage();
  const tabCount = (await tabs()).length;
  let tabId;
  for (const scheme of ["http", "https"]) {
    const { startNavigationFixtures } = await import(
      pathToFileURL(join(extension, "TESTAR-NAVEGACAO.mjs")).href
    );
    const fixture = await startNavigationFixtures(samples, {
      tls: scheme === "https" ? tls : null,
      onResponse: (response) => served.push(response),
    });
    const { base, files, server } = fixture;
    servers.push(server);
    const reader = page.locator("safari-markdown-reader");
    const link = (name) => reader.getByRole("link", { name, exact: true });
    async function check(path, title, anchor = null) {
      await expect(reader.locator("h1")).toHaveText(title);
      await expect(reader).toHaveCount(1);
      await expect(
        reader.getByRole("button", { name: "Reler bytes desta URL" }),
      ).toHaveCount(0);
      assert.equal(page.url(), new URL(path, base).href);
      assert.equal(
        await page.evaluate(() => globalThis.readerInsertions),
        1,
        "uma montagem por documento, não por fragmento",
      );
      const current = await tabs();
      assert.equal(current.length, tabCount);
      const tab = current.find((t) => t.url === page.url());
      assert.ok(tab);
      tabId ??= tab.id;
      assert.equal(tab.id, tabId);
      const pathname = decodeURIComponent(new URL(page.url()).pathname);
      if (files.has(pathname)) {
        const original = files.get(pathname).toString("utf8");
        assert.equal(await page.locator("body > pre").textContent(), original);
        assert.equal(
          await reader.locator(".sm-shell > pre").textContent(),
          original,
        );
      }
      if (anchor) {
        await expect
          .poll(() =>
            reader.locator(`[id="${anchor}"]`).evaluate((node) => {
              const target = node.getBoundingClientRect(),
                frame = node.getRootNode().host.getBoundingClientRect();
              return (
                target.top >= frame.top - 1 &&
                target.bottom <= frame.bottom &&
                target.top < frame.top + 100
              );
            }),
          )
          .toBe(true);
      }
      results.push({
        scheme,
        url: page.url(),
        title,
        anchor,
        tabId: tab.id,
        tabs: current.length,
        status: "PASS",
      });
    }
    async function click(name, path, title, anchor = null, keyboard = false) {
      const destination = link(name);
      assert.equal(
        await destination.getAttribute("target"),
        null,
        "navegação normal sem aba extra",
      );
      assert.equal(
        await destination.getAttribute("href"),
        new URL(path, base).href,
      );
      if (keyboard) {
        await destination.focus();
        await page.keyboard.press("Enter");
      } else await destination.click();
      await check(path, title, anchor);
    }
    await page.goto(base + "/README.md");
    await check("/README.md", "Documentos navegáveis");
    await click("Guia", "/docs/guia.md", "Guia");
    await click(
      "Referência",
      "/referencia.md#exemplo",
      "Referência",
      "exemplo",
      true,
    );
    await page.screenshot({ path: join(evidence, scheme + "-ancora.png") });
    await page.goBack();
    await check("/docs/guia.md", "Guia");
    await page.goForward();
    await check("/referencia.md#exemplo", "Referência", "exemplo");
    await page.reload();
    await check("/referencia.md#exemplo", "Referência", "exemplo");
    await click(
      "Outro exemplo",
      "/referencia.md#exemplo-1",
      "Referência",
      "exemplo-1",
    );
    await page.goBack();
    await check("/referencia.md#exemplo", "Referência", "exemplo");
    await page.goForward();
    await check("/referencia.md#exemplo-1", "Referência", "exemplo-1");
    await click(
      "Seção acentuada",
      "/referencia.md#ação-com-espaço",
      "Referência",
      "ação-com-espaço",
    );
    // Same hash again after manually leaving it must still scroll, not render/fetch.
    await reader.evaluate((node) => (node.scrollTop = 0));
    await click(
      "Seção acentuada",
      "/referencia.md#ação-com-espaço",
      "Referência",
      "ação-com-espaço",
    );
    await click("Início", "/README.md", "Documentos navegáveis");
    await click(
      "Espaços e acentos",
      "/docs/ação%20e%20espaços.md",
      "Ação e espaços",
    );
    await click("Início", "/README.md", "Documentos navegáveis");
    await page.goto(base + "/absolute.md");
    await check("/absolute.md", "Absolutos");
    await expect(reader.locator('a[href^="javascript:"]')).toHaveCount(0);
    await click("Absoluto", "/README.md", "Documentos navegáveis");
    await link("HTML").click();
    await expect(page.getByRole("heading")).toHaveText("HTML intacto");
    await expect(reader).toHaveCount(0);
    await page.getByRole("link", { name: "Início" }).click();
    await check("/README.md", "Documentos navegáveis");
    await link("Texto comum").click();
    await expect(reader).toHaveCount(0);
    assert.equal(
      await page.locator("body > pre").textContent(),
      files.get("/comum.txt").toString(),
    );
    await page.goto(base + "/README.md");
    await check("/README.md", "Documentos navegáveis");
    const download = page.waitForEvent("download");
    await page.evaluate((url) => location.assign(url), base + "/download");
    const downloaded = await download;
    assert.equal(
      digest(await readFile(await downloaded.path())),
      digest(files.get("/README.md")),
    );
    assert.equal(page.url(), base + "/README.md");
    assert.equal((await tabs()).length, tabCount);
    await check("/README.md", "Documentos navegáveis");
    for (const path of [
      "/formatado.md",
      "/pre-exemplo.md",
      "/ambiguo.md",
      "/comum.md",
    ]) {
      await page.goto(base + path);
      const originalDOM = await page.locator("body").innerHTML();
      const fixtureSource = files.get(path).toString();
      if (path === "/formatado.md" || path === "/pre-exemplo.md") {
        assert.equal(
          originalDOM,
          await page.evaluate(
            (html) =>
              new DOMParser().parseFromString(html, "text/html").body.innerHTML,
            fixtureSource,
          ),
        );
      } else
        assert.equal(
          await page.locator("body > pre").textContent(),
          fixtureSource,
        );
      await page.waitForTimeout(200);
      await expect(reader).toHaveCount(0);
      assert.equal(await page.locator("body").innerHTML(), originalDOM);
      assert.equal(await page.evaluate(() => globalThis.readerInsertions), 0);
      assert.equal(page.url(), base + path);
      assert.equal((await tabs()).length, tabCount);
      await page.screenshot({
        path: join(evidence, scheme + path.replaceAll("/", "-") + ".png"),
      });
      results.push({
        scheme,
        case: path + " intacto sem controles",
        status: "PASS",
      });
    }
    await page.screenshot({
      path: join(evidence, scheme + "-texto-comum.png"),
    });
    await page.goto(base + "/sem-extensao");
    await check("/sem-extensao", "Documentos navegáveis");
    await page.screenshot({
      path: join(evidence, scheme + "-sem-extensao.png"),
    });
    results.push({
      scheme,
      case: "HTML/texto intactos; download nativo com bytes idênticos, sem aba/importação",
      status: "PASS",
    });
  }
} catch (error) {
  failure = error.stack;
} finally {
  if (worker)
    rendered = await worker
      .evaluate(() => globalThis.renderMessages)
      .catch((error) => {
        failure ||= error.stack;
        return [];
      });
  if (context)
    await context.close().catch((error) => {
      failure ||= error.stack;
    });
  for (const server of servers) await new Promise((r) => server.close(r));
  await rm(scratch, { recursive: true, force: true });
}
if (errors.length) failure ||= JSON.stringify(errors);
try {
  assert.ok(requests.length > 0);
  assert.ok(rendered.length > 0);
  const documentIds = rendered.map((message) => message.documentId);
  assert.ok(documentIds.every(Boolean));
  assert.equal(
    new Set(documentIds).size,
    rendered.length,
    "uma chamada Rust/Wasm por documento, nenhuma ao mudar só fragmento",
  );
  assert.ok(
    requests.every(
      (r) =>
        r.navigation &&
        r.method === "GET" &&
        r.body === null &&
        new URL(r.url).hostname === "127.0.0.1",
    ),
    "só navegações nativas, sem fetch/importação",
  );
  assert.deepEqual(
    requests.map((r) => r.url.split("#")[0]),
    served.map((r) => r.url),
    "cada pedido observado corresponde a um único GET no servidor",
  );
  if (!failure) {
    for (const protocol of ["http:", "https:"]) {
      const counts = {};
      for (const r of served.filter(
        (r) => new URL(r.url).protocol === protocol,
      )) {
        const path = decodeURIComponent(new URL(r.url).pathname);
        counts[path] = (counts[path] || 0) + 1;
      }
      assert.deepEqual(
        counts,
        {
          "/README.md": 6,
          "/docs/guia.md": 2,
          "/referencia.md": 3,
          "/docs/ação e espaços.md": 1,
          "/absolute.md": 1,
          "/pagina.html": 1,
          "/comum.txt": 1,
          "/download": 1,
          "/formatado.md": 1,
          "/pre-exemplo.md": 1,
          "/ambiguo.md": 1,
          "/comum.md": 1,
          "/sem-extensao": 1,
        },
        "GETs exatos, fragmentos não pedem novamente o documento",
      );
    }
  }
} catch (error) {
  failure ||= error.stack;
}
const report = {
  engine: "Chromium, não Safari",
  version,
  extension,
  samples,
  results,
  errors,
  requests,
  served,
  rendered,
  failure: failure || null,
};
await writeFile(
  join(evidence, "results.json"),
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
if (failure) process.exitCode = 1;
