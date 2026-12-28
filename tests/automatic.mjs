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
  "/ambiguous.md": ["text/plain", "# Rascunho"],
};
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
      if (["/opaque", "/raw", "/wrapped"].includes(route)) {
        await expect(page.locator("safari-markdown-reader h1")).toHaveText(
          "Guia de campo",
        );
        assert.deepEqual(await state(), {
          executed: true,
          automatic: "rendered",
        });
        await expect(page.locator("safari-markdown-reader img")).toHaveCount(0);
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
          source,
        );
        if (route === "/opaque")
          await page.screenshot({ path: join(out, "content-only.png") });
        await page.getByRole("button", { name: "Voltar à página" }).click();
        assert.equal(await page.locator("body").textContent(), source);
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
