import { chromium, expect } from "@playwright/test";
import { source, startFixtures } from "./fixtures.mjs";
import { readFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir, platform, release } from "node:os";
const extension = resolve(process.env.EXT_DIR || "extension");
const evidence = resolve(process.env.EVIDENCE_DIR || "evidence/local");
await mkdir(evidence, { recursive: true });
let externalHits = 0;
const { server, base } = await startFixtures();
const userData = await mkdtemp(
  join(process.env.TMPDIR || tmpdir(), "safari-markdown-browser-"),
);
const executablePath = process.env.CHROMIUM_EXECUTABLE;
let context;
const results = [],
  errors = [];
try {
  context = await chromium.launchPersistentContext(userData, {
    locale: "pt-BR",
    headless: true,
    channel: "chromium",
    ...(executablePath ? { executablePath } : {}),
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
    ],
    viewport: { width: 1440, height: 1000 },
    colorScheme: "dark",
  });
  context.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  context.on("request", (request) => {
    if (/^https?:/.test(request.url()) && !request.url().startsWith(base))
      externalHits++;
  });
  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent("serviceworker"));
  const id = new URL(worker.url()).host;
  const page = await context.newPage();
  for (const route of ["/readme.md", "/readme.markdown", "/mime"]) {
    await page.goto(base + route);
    await expect(page.locator("safari-markdown-reader h1")).toHaveText(
      "Ensaio Markdown",
    );
    await expect(page.locator("safari-markdown-reader table")).toHaveCount(1);
    await expect(page.locator("safari-markdown-reader img")).toHaveCount(0);
    assertEqual(await page.evaluate(() => globalThis.pwned), undefined);
    results.push({ case: route, status: "PASS", url: page.url() });
  }
  await expect(page.locator("safari-markdown-reader")).toHaveCSS(
    "background-color",
    "oklch(0.195 0.006 70)",
  );
  await page.screenshot({
    path: join(evidence, "raw-dark-1440.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Ver fonte", exact: true }).click();
  await expect(
    page.locator("safari-markdown-reader").locator("pre").last(),
  ).toHaveText(source);
  await page.getByRole("button", { name: "Voltar à página" }).click();
  for (const route of ["/plain", "/formatted"]) {
    await page.goto(base + route);
    await expect(page.locator("safari-markdown-reader")).toHaveCount(0);
    results.push({ case: "controle " + route, status: "PASS" });
  }
  const response = await worker.evaluate(async (url) => {
    const tabs = await chrome.tabs.query({});
    return chrome.tabs.sendMessage(tabs.find((t) => t.url === url).id, {
      type: "read-page",
    });
  }, base + "/formatted");
  assertEqual(response.ok, true);
  await expect(page.locator("safari-markdown-reader article")).toContainText(
    "Página formatada",
  );
  results.push({ case: "comando página HTML (texto visível)", status: "PASS" });
  await page.goto(base + "/formatted");
  await page.locator("p").click({ clickCount: 3 });
  const selected = await page.evaluate(() => window.getSelection().toString());
  assertEqual(selected.trim(), "Somente por comando.");
  const selectionResponse = await worker.evaluate(async (url) => {
    const tabs = await chrome.tabs.query({});
    const target = tabs.find((tab) => tab.url === url).id;
    await chrome.scripting.executeScript({
      target: { tabId: target },
      files: ["content.js"],
    });
    await chrome.scripting.executeScript({
      target: { tabId: target },
      files: ["content.js"],
    });
    return chrome.tabs.sendMessage(target, { type: "read-selection" });
  }, base + "/formatted");
  assertEqual(selectionResponse.ok, true);
  await expect(page.locator("safari-markdown-reader article")).toHaveText(
    "Somente por comando.",
  );
  results.push({
    case: "seleção nativa e reinjeção repetida sem duplicação",
    status: "PASS",
  });
  const restricted = await context.newPage();
  await restricted.goto("chrome://version/");
  await restricted.bringToFront();
  const denial = await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"],
      });
      return false;
    } catch {
      return true;
    }
  });
  assertEqual(denial, true);
  await expect(restricted.locator("safari-markdown-reader")).toHaveCount(0);
  await restricted.close();
  results.push({
    case: "navegador recusa injeção em página protegida (não equivale a negar site no Safari)",
    status: "PASS",
  });
  await page.goto(base + "/wrong.md");
  await expect(page.locator("safari-markdown-reader h1")).toHaveText("ação");
  await expect(page.locator("safari-markdown-reader code")).toHaveText(
    "ação\n",
  );
  await page.getByRole("button", { name: "Leitura", exact: true }).click();
  await page.getByRole("button", { name: "Restaurar fonte" }).click();
  await expect(page.locator("safari-markdown-reader h1")).toHaveText("aÃ§Ã£o");
  await page.getByRole("button", { name: "Leitura", exact: true }).click();
  await page.getByRole("button", { name: "Corrigir interpretação" }).click();
  await expect(page.locator("safari-markdown-reader h1")).toHaveText("ação");
  await expect(page.locator("safari-markdown-reader code")).toHaveText(
    "aÃ§Ã£o\n",
  );
  await page.getByRole("button", { name: "Leitura", exact: true }).click();
  await page.getByRole("button", { name: "Restaurar fonte" }).click();
  await expect(page.locator("safari-markdown-reader h1")).toHaveText("aÃ§Ã£o");
  await expect(
    page.getByRole("button", { name: "Reler bytes desta URL" }),
  ).toHaveCount(0);
  await page.reload();
  await expect(page.locator("safari-markdown-reader h1")).toHaveText("ação");
  await expect(page.locator("safari-markdown-reader code")).toHaveText(
    "ação\n",
  );
  results.push({
    case: "página cabeçalho incorreto: reparar/restaurar/reload nativo, sem releitura pela extensão",
    status: "PASS",
  });
  await page.goto(base + "/legacy.md");
  await expect(page.locator("safari-markdown-reader h1")).toHaveText("ação");
  await expect(
    page.getByRole("button", { name: "Reler bytes desta URL" }),
  ).toHaveCount(0);
  await expect(page.locator("safari-markdown-reader h1")).toHaveText("ação");
  results.push({ case: "página Windows-1252", status: "PASS" });
  const downloadPromise = page.waitForEvent("download");
  await page.goto(base + "/download").catch(() => {});
  const download = await downloadPromise;
  assertEqual(download.suggestedFilename(), "ensaio.md");
  results.push({ case: "download forçado permanece download", status: "PASS" });
  const reader = await context.newPage();
  const localHost = reader.locator("safari-markdown-reader");
  const documentView = localHost.locator(".sm-doc");
  const localMenu = localHost.getByRole("button", { name: "Leitura", exact: true });
  const openLocalMenu = async () => {
    if (!(await localHost.locator(".ajustes").isVisible())) await localMenu.click();
  };
  const openLocalForm = () => localHost.getByRole("button", { name: "Voltar à página" }).click();
  await reader.goto(`chrome-extension://${id}/reader.html#file`);
  await expect(reader.locator("#status")).toContainText("abertura direta");
  await expect(reader.locator("#file")).toBeFocused();
  await expect(reader.locator("#file")).toBeVisible();
  await reader.setViewportSize({ width: 390, height: 1000 });
  await reader.screenshot({
    path: join(evidence, "entrada-local-390.png"),
    fullPage: true,
  });
  results.push({
    case: "entrada histórica #file informa ausência de homologação; importação opcional, não prova acesso file",
    status: "PASS",
  });
  await reader.locator("#source").fill(source);
  await reader
    .getByRole("button", { name: "Ler Markdown", exact: true })
    .click();
  await expect(documentView.locator("h1")).toHaveText("Ensaio Markdown");
  await expect(documentView.locator("table")).toHaveCount(1);
  await expect(documentView.locator("pre > code.language-js .sm-tk").first()).toBeVisible();
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await localHost.getByRole("button", { name: "Copiar código JavaScript", exact: true }).click();
  assertEqual(
    await reader.evaluate(() => navigator.clipboard.readText()),
    'const ação = "😀";\n',
  );
  results.push({
    case: "colagem, Wasm CSP, tabela e cópia literal",
    status: "PASS",
  });
  await context.setOffline(true);
  await openLocalMenu();
  await localHost.getByRole("button", { name: "Restaurar fonte" }).click();
  await expect(documentView.locator("h1")).toHaveText("Ensaio Markdown");
  await context.setOffline(false);
  results.push({
    case: "processamento offline após carregar Wasm",
    status: "PASS",
  });
  for (const width of [1440, 768, 390])
    for (const theme of ["light", "dark"]) {
      await reader.setViewportSize({ width, height: 1000 });
      await reader.emulateMedia({ colorScheme: theme });
      await reader.screenshot({
        path: join(evidence, `reader-${theme}-${width}.png`),
        fullPage: true,
      });
      assertEqual(
        await localHost.evaluate((host) => host.scrollWidth <= host.clientWidth),
        true,
      );
    }
  for (const [name, header] of [
    ["utf8", Buffer.from("# ação 😀")],
    [
      "bom",
      Buffer.concat([Buffer.from([239, 187, 191]), Buffer.from("# ação 😀")]),
    ],
    [
      "windows1252",
      Buffer.from([35, 32, 97, 231, 227, 111, 32, 147, 120, 148]),
    ],
    ["latin1", Buffer.from([35, 32, 97, 231, 227, 111])],
  ]) {
    const bytes = Buffer.concat([
      header,
      Buffer.from(
        "\n\n```js\nconst ação = 1;\n```",
        ["latin1", "windows1252"].includes(name) ? "latin1" : "utf8",
      ),
    ]);
    if (!(await reader.locator("#entry").isVisible())) await openLocalForm();
    await reader.locator("#file").setInputFiles({
      name: name + ".md",
      mimeType: "text/plain",
      buffer: bytes,
    });
    await expect(documentView.locator("h1")).toBeVisible();
    await expect(documentView.locator("h1")).toContainText("ação");
    await openLocalMenu();
    const downloadOriginal = localHost.getByRole("link", { name: "Baixar bytes originais" });
    const originalDownload = reader.waitForEvent("download");
    await downloadOriginal.click();
    const dl = await originalDownload;
    const actual = await readFile(await dl.path());
    if (!actual.equals(bytes)) throw new Error("Bytes originais alterados");
    assertEqual(
      await documentView.locator("code").textContent(),
      "const ação = 1;\n",
    );
    const beforeCancel = await documentView.textContent();
    const originalHref = await downloadOriginal.getAttribute("href");
    const readerBeforeCancel = await localHost.elementHandle();
    await openLocalForm();
    await expect(localHost).toBeHidden();
    await reader.locator("#file").setInputFiles([]);
    await reader.locator("#file").dispatchEvent("cancel");
    await expect(reader.locator("#entry")).toBeVisible();
    await reader.getByRole("button", { name: "Continuar leitura" }).click();
    await expect(localHost).toBeVisible();
    assertEqual(await readerBeforeCancel.evaluate((host) => host.isConnected), true);
    await readerBeforeCancel.dispose();
    assertEqual(await documentView.textContent(), beforeCancel);
    await openLocalMenu();
    assertEqual(await downloadOriginal.getAttribute("href"), originalHref);
    await localMenu.click();
    results.push({
      case:
        "arquivo " +
        name +
        " + bytes idênticos, código literal e cancelamento preserva leitura",
      status: "PASS",
    });
  }
  await openLocalForm();
  await reader.locator("#source").fill("aÃ§Ã£o 😀\n\n```txt\naÃ§Ã£o\n```");
  await reader.locator("#render").click();
  await openLocalMenu();
  await localHost.getByRole("button", { name: "Corrigir interpretação" }).click();
  await expect(documentView.locator("p")).toHaveText("ação 😀");
  await expect(documentView.locator("code")).toHaveText("aÃ§Ã£o\n");
  await localHost.getByRole("button", { name: "Ver fonte", exact: true }).click();
  await expect(localHost.locator(".sm-fonte--doc")).toContainText("aÃ§Ã£o 😀");
  await openLocalMenu();
  await localHost.getByRole("button", { name: "Restaurar fonte" }).click();
  await expect(documentView.locator("p")).toHaveText("aÃ§Ã£o 😀");
  results.push({
    case: "colagem reparo reversível, fonte e código intactos",
    status: "PASS",
  });
  await openLocalForm();
  await reader.locator("#source").fill("a�ão");
  await reader.locator("#render").click();
  await openLocalMenu();
  await localHost.getByRole("button", { name: "Corrigir interpretação" }).click();
  await expect(localHost.locator(".sm-aviso__estado")).toContainText("irreversível");
  await expect(documentView.locator("p")).toHaveText("a�ão");
  results.push({ case: "perda irreversível sinalizada", status: "PASS" });
  assertEqual(externalHits, 0);
  assertEqual(errors.length, 0);
  results.push({
    case: "zero pedidos externos e zero pageerror",
    status: "PASS",
  });
  console.log(
    JSON.stringify(
      {
        engine: "Chromium",
        version: context.browser().version(),
        os: platform() + " " + release(),
        extension,
        results,
        errors,
        externalHits,
      },
      null,
      2,
    ),
  );
  await writeFile(
    join(evidence, "results.json"),
    JSON.stringify(
      {
        engine: "Chromium (não Safari)",
        version: context.browser().version(),
        os: platform() + " " + release(),
        extension,
        results,
        errors,
        externalHits,
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error(error);
  if (context)
    await context
      .pages()
      .at(-1)
      ?.screenshot({ path: join(evidence, "failure.png"), fullPage: true })
      .catch(() => {});
  await writeFile(
    join(evidence, "failed.json"),
    JSON.stringify({ message: error.message, results, errors }, null, 2),
  );
  process.exitCode = 1;
} finally {
  if (context) await context.close();
  await new Promise((r) => server.close(r));
  await rm(userData, { recursive: true, force: true });
}
function assertEqual(actual, expected) {
  if (actual !== expected)
    throw new Error(
      `Esperado ${JSON.stringify(expected)}, recebido ${JSON.stringify(actual)}`,
    );
}
