// Native extension integration plus fault injection of the exact packaged bundle.
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
const extension = resolve(process.env.EXT_DIR || "extension");
const out = resolve(process.env.EVIDENCE_DIR || "evidence/automatic");
await mkdir(out, { recursive: true });
const code = await readFile(join(extension, "content.js"), "utf8");
const source =
  "# Guia de campo\n\n- Preparar roteiro\n- Conferir referências\n\n[Continuar](guia)\n\n![externa](https://example.invalid/image.png)\n";
const paritySource = source + "\n```mermaid\nflowchart LR\n  A[Origem] --> B[Destino]\n```\n";
const metadataSource = "---\ntitle: Guia de campo\ntags: [roteiro, referências]\n---\n\n" + source;
const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const cases = {
  "/opaque": ["text/html", source],
  "/raw": ["text/plain", source],
  "/wrapped": ["text/html", "<pre>" + escape(source) + "</pre>"],
  "/formatted.md": [
    "text/html",
    "<h1>Guia de campo</h1><ul><li>Um</li><li>Dois</li></ul>",
  ],
  "/example.md": [
    "text/html",
    "<h1>Tutorial</h1><pre>" + escape(source) + "</pre>",
  ],
  "/authored.md": [
    "text/html",
    "<head><title>Tutorial</title></head><body><pre>" +
      escape(source) +
      "</pre></body>",
  ],
  "/plain.md": ["text/plain", "Lembrar de conferir as referências amanhã."],
  "/metadata.md": ["text/plain", metadataSource],
  "/ambiguous.md": ["text/plain", "# Rascunho"],
  "/parity.md": ["text/plain", paritySource],
};
async function readerGeometry(host) {
  return host.evaluate(({ shadowRoot }) => {
    const box = (selector) => shadowRoot.querySelector(selector).getBoundingClientRect();
    const bar = box(".barra__linha");
    const back = box(".barra__voltar");
    const source = box(".barra__acoes .botao");
    const trigger = box(".barra__ajustes");
    const panel = box(".ajustes");
    return {
      backOffset: back.left - bar.left,
      sourceOffset: bar.right - source.right,
      triggerOffset: bar.right - trigger.right,
      panelOffset: bar.right - panel.right,
      panelBelowBar: panel.top - bar.bottom,
      panelBelowTrigger: panel.top - trigger.bottom,
      panelWidth: panel.width,
      panelAlignment: panel.right - trigger.right,
    };
  });
}
const hits = {},
  errors = [],
  results = [];
const server = createServer((req, res) => {
  hits[req.url] = (hits[req.url] || 0) + 1;
  const [mime, body] = cases[req.url] || ["text/html", ""];
  res.setHeader("Content-Type", mime + "; charset=utf-8");
  res.end(body);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;
const profile = await mkdtemp(
  join(process.env.TMPDIR || tmpdir(), "sm-automatic-"),
);
let context, browser, failure;
const options = {
  headless: true,
  channel: "chromium",
  ...(process.env.CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.CHROMIUM_EXECUTABLE }
    : {}),
};
try {
  if (!process.env.FAULT_ONLY) {
    context = await chromium.launchPersistentContext(profile, {
      locale: "pt-BR",
      ...options,
      colorScheme: "dark",
      args: [
        `--disable-extensions-except=${extension}`,
        `--load-extension=${extension}`,
      ],
    });
    context.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
    context.on("request", (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(base + "/"))
        errors.push("unexpected external request");
    });
    const worker =
      context.serviceWorkers()[0] ||
      (await context.waitForEvent("serviceworker"));
    const page = await context.newPage();
    const tabs = () =>
      worker.evaluate(async () =>
        (await chrome.tabs.query({})).map(({ id, url }) => ({ id, url })),
      );
    const count = (await tabs()).length;
    let tabId;
    for (const [route, [, body]] of Object.entries(cases)) {
      if (route === "/parity.md") continue;
      await page.goto(base + route);
      const tab = (await tabs()).find((t) => t.url === base + route);
      tabId ??= tab.id;
      assert.equal(tab.id, tabId);
      assert.equal((await tabs()).length, count);
      const state = () =>
        worker.evaluate(
          (id) => chrome.tabs.sendMessage(id, { type: "reader-state" }),
          tab.id,
        );
      if (["/opaque", "/raw", "/wrapped", "/metadata.md"].includes(route)) {
        await expect(page.locator("safari-markdown-reader h1")).toHaveText(
          "Guia de campo",
        );
        assert.deepEqual(await state(), {
          executed: true,
          automatic: "rendered",
        });
        await expect(page.locator("safari-markdown-reader img")).toHaveCount(0);
        if (route === "/metadata.md") {
          const metadata = page.locator("details.sm-metadados");
          const summary = metadata.locator("summary");
          await expect(summary).toHaveText("Guia de campo");
          await expect(metadata).toHaveJSProperty("open", false);
          await expect(metadata.locator("dl")).toBeHidden();
          await summary.click();
          await expect(metadata.locator("dl")).toBeVisible();
          await expect(metadata.locator("dt")).toHaveText(["title", "tags"]);
          await expect(metadata.locator("li")).toHaveText(["roteiro", "referências"]);
          await summary.click();
          await expect(metadata.locator("dl")).toBeHidden();
        }
        const initialHost = await page
          .locator("safari-markdown-reader")
          .elementHandle();
        await worker.evaluate(async (id) => {
          await chrome.scripting.executeScript({
            target: { tabId: id },
            files: ["content.js"],
          });
        }, tab.id);
        await expect(page.locator("safari-markdown-reader")).toHaveCount(1);
        assert.equal(
          await initialHost.evaluate((node) => node.isConnected),
          true,
          "reinjection must not remount",
        );
        await initialHost.dispose();
        await page
          .getByRole("button", { name: "Ver fonte", exact: true })
          .click();
        assert.equal(
          await page.locator("safari-markdown-reader pre").last().textContent(),
          route === "/metadata.md" ? metadataSource : source,
        );
        if (route === "/opaque")
          await page.screenshot({ path: join(out, "content-only.png") });
        await page.getByRole("button", { name: "Voltar à página" }).click();
        assert.equal(await page.locator("body").textContent(), route === "/metadata.md" ? metadataSource : source);
      } else {
        assert.deepEqual(await state(), {
          executed: true,
          automatic: "ineligible",
        });
        assert.equal(await page.locator("safari-markdown-reader").count(), 0);
        if (cases[route][0] === "text/html")
          assert.equal(
            await page
              .locator("html")
              .evaluate(
                (html, input) =>
                  html.outerHTML ===
                  new DOMParser().parseFromString(input, "text/html")
                    .documentElement.outerHTML,
                body,
              ),
            true,
            "formatted DOM untouched: " + route,
          );
        if (route === "/plain.md" || route === "/ambiguous.md")
          assert.equal(await page.locator("body").textContent(), body);
      }
      assert.equal(page.url(), base + route);
      results.push({ case: route, status: "PASS", tabId: tab.id });
    }
    const popup = await context.newPage();
    await popup.setViewportSize({ width: 350, height: 760 });
    await popup.goto(new URL("/popup.html", worker.url()).href);
    // A tab page is not the native toolbar: substitute only active-tab selection.
    // Runtime messaging and the packaged popup/content scripts remain real.
    await popup.evaluate(
      ({ id }) => {
        chrome.tabs.query = async () => [{ id }]; // Deliberately no URL.
        chrome.scripting.executeScript = () => {
          throw new Error("Activation check must not inject");
        };
      },
      { id: tabId },
    );
    await popup.getByText("Mais opções", { exact: true }).click();
    await popup.locator("details details > summary").click();
    await popup
      .getByRole("button", { name: "Verificar ativação automática" })
      .click();
    await expect(popup.locator("#activation-status")).toContainText(
      "AUTO_INELIGIBLE",
    );
    await popup.screenshot({
      path: join(out, "activation-popup.png"),
      fullPage: true,
    });
    await popup.evaluate(() => {
      chrome.tabs.query = async () => [{ id: -1 }];
    });
    await popup
      .getByRole("button", { name: "Verificar ativação automática" })
      .click();
    await expect(popup.locator("#activation-status")).toContainText(
      "SCRIPT_UNCONFIRMED",
    );
    results.push({
      case: "packaged popup activation, absent URL, real messaging, no injection; tab-selection seam only",
      status: "PASS",
    });
    const imported = context.waitForEvent("page");
    await popup.locator("#popup-file").setInputFiles({
      name: "nota.md", mimeType: "text/markdown", buffer: Buffer.from(paritySource),
    });
    const reader = await imported;
    const localHost = reader.locator("safari-markdown-reader");
    const web = await context.newPage();
    await web.goto(base + "/parity.md");
    const webHost = web.locator("safari-markdown-reader");
    await expect(localHost.locator(".sm-doc h1")).toHaveText("Guia de campo");
    await expect(webHost.locator(".sm-doc h1")).toHaveText("Guia de campo");
    await expect(reader.locator("#entry")).toBeHidden();
    for (const width of [1280, 390]) {
      const viewport = { width, height: 900 };
      await reader.setViewportSize(viewport);
      await web.setViewportSize(viewport);
      const localTrigger = localHost.getByRole("button", { name: "Leitura", exact: true });
      const webTrigger = webHost.getByRole("button", { name: "Leitura", exact: true });
      await localTrigger.click();
      await webTrigger.click();
      await expect(localHost.locator(".ajustes")).toBeVisible();
      await expect(webHost.locator(".ajustes")).toBeVisible();
      await expect.poll(async () => {
        const local = await readerGeometry(localHost);
        const remote = await readerGeometry(webHost);
        return Math.max(...Object.keys(local).map((key) => Math.abs(local[key] - remote[key])));
      }).toBeLessThanOrEqual(2);
      const localGeometry = await readerGeometry(localHost);
      assert.ok(Math.abs(localGeometry.panelAlignment) <= 20, "Leitura opens below its own trigger");
      assert.ok(localGeometry.panelBelowTrigger >= 0 && localGeometry.panelBelowTrigger <= 16,
        "Leitura panel opens directly below its trigger");
      await localTrigger.click();
      await webTrigger.click();
    }
    for (const host of [localHost, webHost]) {
      await expect(host.locator(".sm-diagrama__arte svg")).toBeVisible();
      await host.getByRole("button", { name: "Ver código", exact: true }).click();
      await expect(host.locator(".sm-diagrama pre")).toContainText("A[Origem] --> B[Destino]");
      await host.getByRole("button", { name: "Ver diagrama", exact: true }).click();
      await expect(host.locator(".sm-diagrama__arte svg")).toBeVisible();
    }
    await localHost.getByRole("button", { name: "Leitura", exact: true }).click();
    await expect(localHost.getByRole("link", { name: "Baixar bytes originais" })).toBeVisible();
    await reader.getByRole("radio", { name: "Livro" }).check();
    await reader.getByRole("radio", { name: "Escuro" }).check();
    await reader.getByRole("switch", { name: "Reduzir movimento" }).check();
    await expect(localHost).toHaveAttribute("data-estilo", "livro");
    await expect(localHost).toHaveAttribute("data-tema", "escuro");
    await expect(localHost).toHaveCSS("color-scheme", "dark");
    await expect(localHost).toHaveAttribute("data-movimento", "reduzido");
    await localHost.getByRole("button", { name: "Leitura", exact: true }).click();
    await reader.getByRole("button", { name: "Ver fonte", exact: true }).click();
    assert.equal(await localHost.locator(".sm-fonte--doc").textContent(), paritySource);
    await reader.getByRole("button", { name: "Ver leitura", exact: true }).click();
    await expect(localHost.locator(".sm-doc h1")).toBeVisible();
    await localHost.getByRole("button", { name: "Voltar à página" }).click();
    await expect(reader.locator("#entry")).toBeVisible();
    await expect(localHost).toBeHidden();
    assert.equal(page.url(), base + "/ambiguous.md");
    results.push({ case: "arquivo selecionado e HTTP compartilham layout, menu, fonte e diagramas", status: "PASS" });
    await context.close();
    context = null;
    for (const route of Object.keys(cases))
      assert.equal(
        hits[route],
        1,
        "one document navigation, no reread: " + route,
      );
    assert.equal(
      Object.keys(hits).filter((r) => r !== "/favicon.ico").length,
      Object.keys(cases).length,
    );
    results.push({
      case: "native Rust/WASM, same tab, no second document request or external resource",
      status: "PASS",
    });
  }
  browser = await chromium.launch(options);
  const sharedContext = await browser.newContext();
  try {
    const page = await sharedContext.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) =>
      route.fulfill({ contentType: "text/plain; charset=utf-8", body: source }),
    );
    await page.goto("https://synthetic.invalid/toolbar");
    await page.evaluate(() => {
      const previous = document.createElement("safari-markdown-reader");
      const shadow = previous.attachShadow({ mode: "open" });
      const shell = document.createElement("section");
      shell.className = "sm-shell";
      shell.textContent = "Convertido nesta aba pelo núcleo local";
      shadow.append(shell);
      document.documentElement.append(previous);
    });
    const session = await sharedContext.newCDPSession(page);
    const { frameTree } = await session.send("Page.getFrameTree");
    const worlds = await Promise.all(["declarative", "manual"].map((worldName) =>
      session.send("Page.createIsolatedWorld", { frameId: frameTree.frame.id, worldName }),
    ));
    for (const { executionContextId } of worlds) {
      const result = await session.send("Runtime.evaluate", {
        contextId: executionContextId,
        expression: `
          globalThis.chrome = { runtime: {
            id: "fixture", getURL: (file) => file,
            onMessage: { addListener: () => {} },
            sendMessage: async (message) => {
              if (message.type === "render") {
                await new Promise((resolve) => setTimeout(resolve, 60));
                return { html: "<h1>Guia de campo</h1>", css: "[hidden]{display:none}" };
              }
              return message.type === "fontes" ? { faces: [] } : { valor: null };
            },
          } };
          ${code}
        `,
      });
      assert.equal(result.exceptionDetails, undefined);
    }
    const overlay = page.locator("safari-markdown-reader");
    await expect(overlay.getByRole("heading", { name: "Guia de campo" })).toBeVisible();
    await expect(overlay.getByText("Convertido nesta aba pelo núcleo local")).toHaveCount(0);
    await expect(overlay).toHaveCount(1);
    await overlay.getByRole("button", { name: "Ver fonte", exact: true }).click();
    await expect(overlay.locator(".sm-fonte--doc")).toBeVisible();
    await expect(overlay.locator(".sm-fonte--doc")).toHaveText(source);
    await overlay.getByRole("button", { name: "Ver leitura", exact: true }).click();
    await expect(overlay.getByRole("heading", { name: "Guia de campo" })).toBeVisible();
    await overlay.getByRole("button", { name: "Leitura", exact: true }).click();
    await expect(overlay.getByRole("button", { name: "Leitura", exact: true })).toHaveAttribute("aria-expanded", "true");
    await overlay.getByRole("button", { name: "Voltar à página" }).click();
    await expect(overlay).toHaveCount(0);
    assert.equal(await page.locator("body > pre").textContent(), source);
    results.push({ case: "dois contextos isolados mantêm uma barra ativa e fechar restaura o DOM", status: "PASS" });
  } finally {
    await sharedContext.close();
  }
  const blockedContext = await browser.newContext();
  try {
    const page = await blockedContext.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    const imageURL = "https://example.invalid/image.png";
    const requests = [];
    await page.route("**/*", async (route) => {
      if (route.request().url() === imageURL) {
        const headers = await route.request().allHeaders();
        requests.push({ navigation: route.request().isNavigationRequest(), referrer: headers.referer });
        await route.fulfill({ body: "Imagem de teste" });
      } else {
        await route.fulfill({ contentType: "text/plain; charset=utf-8", body: metadataSource });
      }
    });
    await page.goto("https://synthetic.invalid/blocked-controls");
    const sandboxCSS = await readFile(new URL("../extension/moldura.css", import.meta.url), "utf8");
    await page.evaluate(({ sandboxCSS, imageURL }) => {
      // Some browser extension worlds run callbacks even with CSP sandbox. Suppress
      // click/change callbacks here to exercise the Safari fallback independently.
      const add = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, ...rest) {
        if (!(this instanceof Element) || !["click", "change"].includes(type)) {
          add.call(this, type, ...rest);
        }
      };
      globalThis.chrome = { runtime: {
        id: "fixture", getURL: (file) => file,
        onMessage: { addListener: (listener) => { globalThis.readerCommand = listener; } },
        sendMessage: async (message) => message.type === "render"
          ? { html: `<details class="sm-metadados" open><summary>Guia de campo</summary><dl><dt>name</dt><dd>Guia de campo</dd></dl></details><h1>Guia de campo</h1><p>[imagem bloqueada: ${imageURL} | Figura de teste]</p><p>[imagem bloqueada: javascript:alert(1) | Inválida]</p>`, css: sandboxCSS }
          : message.type === "fontes" ? { faces: [] } : { valor: null },
      } };
    }, { sandboxCSS, imageURL });
    await page.evaluate(code);
    const overlay = page.locator("safari-markdown-reader");
    const shell = overlay.locator(".sm-shell");
    const fonte = overlay.getByRole("checkbox", { name: "Ver fonte" });
    await expect(overlay).toHaveAttribute("data-sm-native", "");
    const metadata = overlay.locator(".sm-metadados");
    await expect(metadata).toHaveJSProperty("open", false);
    await metadata.locator("summary").click();
    await expect(metadata.locator("dl")).toBeVisible();
    await metadata.locator("summary").click();
    await expect(metadata.locator("dl")).toBeHidden();
    await fonte.check();
    await expect(overlay.locator(".sm-fonte--doc")).toBeVisible();
    await expect(overlay.locator(".sm-fonte--doc")).toContainText("title: Guia de campo");
    await fonte.uncheck();
    await expect(overlay.locator(".pagina")).toBeVisible();
    const settings = overlay.locator(".sm-native-settings");
    await settings.locator("summary").click();
    await expect(settings).toHaveAttribute("open", "");
    await overlay.locator('label').filter({ hasText: "Livro" }).click();
    await expect(overlay.locator(".sm-doc")).toHaveCSS("--sm-medida", "42em");
    await overlay.getByRole("checkbox", { name: "Voltar à página" }).check();
    await expect(shell).toBeHidden();
    await expect(overlay).toHaveCSS("pointer-events", "none");
    assert.equal(await page.locator("body > pre").textContent(), metadataSource);
    await page.evaluate(() => new Promise((resolve) =>
      globalThis.readerCommand({ type: "read-markdown" }, { id: "fixture" }, resolve),
    ));
    await expect(shell).toBeVisible();
    await expect(overlay).toHaveCount(1);
    results.push({ case: "controles nativos sem callbacks reabrem a fonte, ajustes e página original", status: "PASS" });
    const imageLink = overlay.getByRole("link", { name: "Abrir imagem de example.invalid" });
    await expect(imageLink).toHaveAttribute("href", imageURL);
    await expect(imageLink).toHaveAttribute("target", "_self");
    await expect(overlay.locator(".sm-figura").filter({ hasText: "Inválida" }).locator("a")).toHaveCount(0);
    await expect(overlay.locator(".sm-figura button, img")).toHaveCount(0);
    assert.deepEqual(requests, []);
    await imageLink.click();
    await expect(page).toHaveURL(imageURL);
    assert.deepEqual(requests, [{ navigation: true, referrer: undefined }]);
    assert.equal(blockedContext.pages().length, 1);
    results.push({ case: "imagem em modo nativo só abre após clique, na mesma aba e sem referência", status: "PASS" });
  } finally {
    await blockedContext.close();
  }
  for (const mode of ["error", "reject", "css", "mount"]) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (r) =>
      r.fulfill({ contentType: "text/plain; charset=utf-8", body: source }),
    );
    await page.goto("https://synthetic.invalid/document");
    await page.evaluate(
      ({ mode }) => {
        const nodes = [...document.body.childNodes],
          html = document.documentElement.outerHTML,
          records = [],
          listeners = [],
          sources = [];
        new MutationObserver((batch) =>
          records.push(...batch.map((r) => r.type)),
        ).observe(document.documentElement, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
        globalThis.testState = {
          nodes,
          html,
          records,
          listeners,
          sources,
          recovered: false,
        };
        const create = document.createElement.bind(document);
        document.createElement = (...args) => {
          if (mode === "mount" && !testState.recovered && args[0] === "canvas")
            throw new Error("private/path/document");
          return create(...args);
        };
        globalThis.chrome = {
          runtime: {
            id: "fixture",
            getURL: (p) => p,
            onMessage: { addListener: (f) => listeners.push(f) },
            sendMessage: async (m) => {
              if (m.type === "render") {
                sources.push(m.source);
                if (!testState.recovered) {
                  if (mode === "reject")
                    throw new Error("private/path/document");
                  if (mode === "error")
                    return { error: "private/path/document" };
                  if (mode === "css")
                    return { html: "<h1>Guia de campo</h1>", css: null };
                }
                return { html: "<h1>Guia de campo</h1>", css: "" };
              }
              if (m.type === "fontes") return { faces: [] };
              return { valor: null };
            },
          },
        };
      },
      { mode },
    );
    await page.evaluate(code);
    await page.evaluate(() => new Promise((r) => setTimeout(r, 20)));
    const original = await page.evaluate(() => ({
      same: document.documentElement.outerHTML === testState.html,
      records: testState.records,
      retained: testState.nodes.every((n) => n.parentNode === document.body),
    }));
    assert.deepEqual(
      original,
      { same: true, records: [], retained: true },
      mode + " failure preserves original DOM",
    );
    const state = await page.evaluate(() => {
      let state;
      testState.listeners[0](
        { type: "reader-state" },
        { id: "fixture" },
        (r) => (state = r),
      );
      return state;
    });
    assert.deepEqual(state, { executed: true, automatic: "failed" });
    await page.evaluate(code);
    assert.equal(await page.evaluate(() => testState.listeners.length), 1);
    const reply = await page.evaluate(() => {
      testState.recovered = true;
      return new Promise((r) =>
        testState.listeners[0]({ type: "read-page" }, { id: "fixture" }, r),
      );
    });
    assert.deepEqual(reply, { ok: true });
    await expect(page.locator("safari-markdown-reader h1")).toHaveText(
      "Guia de campo",
    );
    assert.deepEqual(await page.evaluate(() => testState.sources), [
      source,
      source,
    ]);
    results.push({
      case: "exact bundle fault " + mode + " -> untouched DOM -> manual retry",
      status: "PASS",
      api: "synthetic, not Safari",
    });
    await ctx.close();
  }
} catch (e) {
  failure = e.stack;
  process.exitCode = 1;
} finally {
  if (context) await context.close();
  if (browser) await browser.close();
  await new Promise((r) => server.close(r));
  await rm(profile, { recursive: true, force: true });
}
if (errors.length) {
  failure ||= JSON.stringify(errors);
  process.exitCode = 1;
}
await writeFile(
  join(out, "results.json"),
  JSON.stringify(
    { extension, results, hits, errors, failure: failure || null },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({ results, hits, errors, failure: failure || null }, null, 2),
);
