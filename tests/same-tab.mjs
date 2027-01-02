import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir, platform, release } from "node:os";
import { pathToFileURL } from "node:url";
import { startFixtures, source } from "./fixtures.mjs";

const extension = resolve(process.env.EXT_DIR || "extension");
const evidence = resolve(process.env.EVIDENCE_DIR || "evidence/same-tab");
await mkdir(evidence, { recursive: true });
const scratch = await mkdtemp(
  join(process.env.TMPDIR || tmpdir(), "same-tab-"),
);
let context, server, base;
const results = [],
  errors = [],
  requests = [];
let failure, version;
try {
  // Self-signed loopback fixture only; no production TLS setting is changed.
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      join(scratch, "key.pem"),
      "-out",
      join(scratch, "cert.pem"),
      "-days",
      "1",
      "-subj",
      "/CN=127.0.0.1",
      "-addext",
      "subjectAltName=IP:127.0.0.1",
    ],
    { stdio: "ignore" },
  );
  const fixture = await startFixtures(0, {
    key: await readFile(join(scratch, "key.pem")),
    cert: await readFile(join(scratch, "cert.pem")),
  });
  server = fixture.server;
  base = fixture.base;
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
      });
  });
  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent("serviceworker"));
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await context.newPage();
  const tabs = () =>
    worker.evaluate(async () =>
      (await chrome.tabs.query({})).map(({ id, url }) => ({ id, url })),
    );
  const initialTabs = await tabs();
  let identity;
  const count = initialTabs.length;
  const action = "# ação\n\n```txt\nação\n```";
  const mojibake = "# aÃ§Ã£o\n\n```txt\naÃ§Ã£o\n```";
  const cases = [
    ...["/readme.md", "/readme.markdown", "/mime"].map((route) => ({
      route,
      title: "Ensaio Markdown",
      code: 'const ação = "😀";\n',
      original: source,
      tables: 1,
    })),
    {
      route: "/wrong.md",
      title: "ação",
      code: "ação\n",
      original: mojibake,
      tables: 0,
    },
    {
      route: "/legacy.md",
      title: "ação",
      code: "ação\n",
      original: action,
      tables: 0,
    },
    {
      route: "/literal.md",
      title: "aÃ§Ã£o",
      code: "aÃ§Ã£o\n",
      original: mojibake,
      tables: 0,
    },
  ];
  for (const { route, title, code, original, tables } of cases) {
    const wrong = route === "/wrong.md";
    const url = base + route;
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      else await page.goto(url);
      await expect(page.locator("safari-markdown-reader h1")).toHaveText(title);
      await expect(
        page.locator("safari-markdown-reader article"),
      ).toContainText(tables ? "Ação 😀 漢字." : title);
      assert.equal(
        await page.locator("safari-markdown-reader code").textContent(),
        code,
      );
      await expect(page.locator("safari-markdown-reader table")).toHaveCount(
        tables,
      );
      await expect(page.locator("safari-markdown-reader img")).toHaveCount(0);
      assert.equal(page.url(), url);
      const current = await tabs();
      assert.equal(current.length, count);
      // Identify by exact URL: initial blank tabs need not have a unique URL.
      const target = current.find((tab) => tab.url === url);
      assert.ok(target);
      identity ??= target.id;
      assert.equal(target.id, identity);
      assert.equal(await page.locator("body > pre").textContent(), original);
      if (wrong) {
        await expect(page.getByRole("status")).toContainText(
          "bytes HTTP não capturados",
        );
        if (!reload)
          await page.screenshot({
            path: join(evidence, "charset-automatico.png"),
          });
      }
      await page.getByRole("button", { name: /^Copiar código/ }).click();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        code,
      );
      await page
        .getByRole("button", { name: "Ver fonte", exact: true })
        .click();
      assert.equal(
        await page.locator("safari-markdown-reader pre").last().textContent(),
        original,
      );
      await page
        .getByRole("button", { name: "Ver leitura", exact: true })
        .click();
      assert.equal(
        requests.filter((request) => request.url === url).length,
        reload ? 2 : 1,
        "nenhum fetch automático além da navegação/reload",
      );
      if (wrong) {
        await page.getByRole("button", { name: "Leitura", exact: true }).click();
        await page
          .getByRole("button", { name: "Restaurar fonte", exact: true })
          .click();
        await expect(page.locator("safari-markdown-reader h1")).toHaveText(
          "aÃ§Ã£o",
        );
      }
      results.push({
        case: route + (reload ? " reload" : " navigation"),
        status: "PASS",
        url,
        tabId: target.id,
        tabCount: current.length,
      });
    }
  }
  await page.goto(base + "/readme.md");
  await expect(page.locator("safari-markdown-reader h1")).toHaveText(
    "Ensaio Markdown",
  );
  await page.getByRole("button", { name: "Ver fonte", exact: true }).click();
  assert.equal(
    await page.locator("safari-markdown-reader pre").last().textContent(),
    source,
  );
  await page.getByRole("button", { name: "Voltar à página" }).click();
  assert.equal(await page.locator("body > pre").textContent(), source);
  results.push({ case: "fonte e DOM originais intactos", status: "PASS" });
  await page.goto(base + "/formatted");
  await expect(page.locator("safari-markdown-reader")).toHaveCount(0);
  const target = (await tabs()).find((tab) => tab.url === page.url());
  assert.equal(
    (
      await worker.evaluate(
        (id) => chrome.tabs.sendMessage(id, { type: "read-page" }),
        target.id,
      )
    ).ok,
    true,
  );
  await expect(page.locator("safari-markdown-reader article")).toContainText(
    "Página formatada",
  );
  assert.equal(page.url(), base + "/formatted");
  assert.equal((await tabs()).length, count);
  results.push({
    case: "HTML somente por comando na mesma aba",
    status: "PASS",
  });
  await page.goto(base + "/plain");
  await expect(page.locator("safari-markdown-reader")).toHaveCount(0);
  results.push({ case: "texto comum sem transformação", status: "PASS" });
  const file = join(scratch, "ação.md");
  await writeFile(file, source);
  const localURL = pathToFileURL(file).href;
  await page.goto(localURL);
  assert.equal(page.url(), localURL);
  // O manifest cobre <all_urls>. No Chromium o acesso a file:// ainda depende do interruptor
  // "Permitir acesso a URLs de arquivo"; o resultado é registrado como observado, não presumido.
  const leuLocal = await page
    .locator("safari-markdown-reader h1")
    .waitFor({ timeout: 4000 })
    .then(() => true, () => false);
  assert.equal((await tabs()).length, count);
  assert.equal(await readFile(file, "utf8"), source);
  results.push({
    case: "file:// com o mesmo pacote (controle Chromium, NÃO prova Safari)",
    status: leuLocal ? "PASS" : "BLOCKED_BY_BROWSER_FILE_ACCESS_TOGGLE",
    url: localURL,
    tabCount: count,
  });
  const httpRequests = requests;
  assert.ok(httpRequests.length > 0);
  assert.ok(
    httpRequests.every(
      (request) =>
        request.url.startsWith(base + "/") &&
        request.method === "GET" &&
        request.body === null,
    ),
  );
  results.push({
    case: "só GET da fixture; sem envio de conteúdo nem recursos externos",
    status: "PASS",
  });
  await page.screenshot({ path: join(evidence, "local-file.png") });
  await page.goto(base + "/readme.md");
  await expect(page.locator("safari-markdown-reader h1")).toHaveText(
    "Ensaio Markdown",
  );
  await page.screenshot({
    path: join(evidence, "https-mesma-aba.png"),
    fullPage: true,
  });
} catch (error) {
  failure = error.stack;
} finally {
  try {
    if (context) await context.close();
  } catch (error) {
    failure ||= error.stack;
  }
  try {
    if (server)
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
  } catch (error) {
    failure ||= error.stack;
  }
  await rm(scratch, { recursive: true, force: true });
}
// Seal only after close: include late callback errors in the verdict.
if (errors.length) failure ||= JSON.stringify(errors);
if (
  requests.some(
    (request) =>
      !request.url.startsWith(base + "/") ||
      request.method !== "GET" ||
      request.body !== null,
  )
)
  failure ||= "Unexpected request after finalization";
const expectedRequestCounts = {
  "/readme.md": 4,
  "/readme.markdown": 2,
  "/mime": 2,
  "/wrong.md": 2,
  "/legacy.md": 2,
  "/literal.md": 2,
  "/formatted": 1,
  "/plain": 1,
};
const requestCounts = {};
for (const request of requests) {
  const path = new URL(request.url).pathname;
  requestCounts[path] = (requestCounts[path] || 0) + 1;
}
try {
  assert.deepEqual(
    requestCounts,
    expectedRequestCounts,
    "só as navegações programadas, inclusive após fechamento",
  );
} catch (error) {
  failure ||= error.stack;
}
const report = {
  engine: "Chromium (não Safari)",
  version,
  os: platform() + " " + release(),
  extension,
  results,
  errors,
  requests,
  failure: failure || null,
};
await writeFile(
  join(evidence, "results.json"),
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
if (failure) process.exitCode = 1;
