// Packaged extension with a real directory input in Chromium. Safari's picker is tested separately.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { chromium, expect } from "@playwright/test";

const extension = resolve(process.env.EXT_DIR || "extension");
const temporary = await mkdtemp(join(tmpdir(), "safari-markdown-vault-test-"));
const folder = join(temporary, "Notas de teste");
const replacement = join(temporary, "Outra pasta");
const dense = join(temporary, "Vault grande");
const large = join(temporary, "Vault com milhares");
const profile = join(temporary, "profile");
const notes = {
  "Central.md": "---\ndescription: Ponto de partida do projeto.\ntags: [projeto]\ntype: guia\nstatus: ativo\n---\n# Central\n\n[[Guia#Começo|Ler o guia]]\n",
  "Guia.md": "# Guia\n\n## Começo\n\nTermo exclusivo. [Central](Central.md)\n",
  "areas/Inventario.md": "# Inventário\n\n[Central](/Central.md)\n",
  "Solta.md": "# Solta\n\nCentral é citada aqui. [[Inexistente]]\n",
  ".obsidian/ignorar.md": "# Ignorar\n",
};
const visibleFiles = ["Central.md", "Guia.md", "Inventario.md", "Solta.md"];

let context;
try {
  await mkdir(join(folder, "areas"), { recursive: true });
  await mkdir(join(folder, ".obsidian"), { recursive: true });
  await mkdir(replacement);
  await mkdir(dense);
  await mkdir(large);
  await writeFile(join(replacement, "Nova.md"), "# Nova nota\n");
  await Promise.all(Object.entries(notes).map(([name, text]) => writeFile(join(folder, name), text)));
  const satellites = Array.from({ length: 196 }, (_, index) => `Nota ${index + 1}`);
  await writeFile(join(dense, "Centro.md"), "# Centro\n\n" + satellites.map((title) => `[[${title}]]`).join("\n"));
  await Promise.all(satellites.map((title) => writeFile(join(dense, title + ".md"), `# ${title}\n`)));
  for (let start = 0; start < 1800; start += 128) {
    await Promise.all(Array.from({ length: Math.min(128, 1800 - start) }, (_, index) => {
      const number = String(start + index).padStart(4, "0");
      const title = `Arquivo ${number}`;
      return writeFile(join(large, title + ".md"), `# ${title}\n`);
    }));
  }
  context = await chromium.launchPersistentContext(profile, {
    headless: true,
    channel: "chromium",
    executablePath: process.env.CHROMIUM_EXECUTABLE,
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    viewport: { width: 1280, height: 900 },
    locale: "pt-BR",
    colorScheme: "light",
    hasTouch: true,
  });
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const url = `chrome-extension://${new URL(worker.url()).host}/reader.html#vault`;
  const page = await context.newPage();
  const errors = [], requests = [];
  page.on("pageerror", (error) => { errors.push(error.message); });
  page.on("request", (request) => {
    if (/^https?:/.test(request.url())) requests.push(request.url());
  });
  await page.goto(url);
  const picker = page.locator("#vault-folder");
  const loading = page.locator("#vault-loading");
  const loadingMessage = page.locator("#vault-loading-message");
  const progress = page.locator("#vault-loading-progress");
  const map = page.locator("#vault-graph");
  const viewport = map.locator(".vault-map__viewport");
  const list = page.locator("#vault-list");
  const panel = page.locator("#vault-panel");
  const reader = page.locator("safari-markdown-reader");
  const search = page.getByRole("searchbox", { name: "Buscar notas" });
  const camera = map.locator(".vault-map__camera");
  const node = (name) => map.getByRole("button", { name, exact: true });
  const label = (name) => node(name).locator(".vault-map__label");
  const radius = (name) => node(name).evaluate((button) => parseFloat(button.style.getPropertyValue("--node-size")));
  const scale = () => camera.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
  const position = (name) => node(name).evaluate((button) => {
    const point = button.getBoundingClientRect();
    const bounds = button.closest(".vault-map__viewport").getBoundingClientRect();
    return { x: point.x + point.width / 2 - bounds.x, y: point.y + point.height / 2 - bounds.y };
  });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const back = async () => {
    await reader.getByRole("button", { name: "Voltar à página" }).click();
    await expect(reader).toHaveCount(0);
    await expect(page.locator("#vault")).not.toHaveAttribute("inert", "");
  };
  const pauseFileReads = () => page.evaluate((names) => {
    const arrayBuffer = File.prototype.arrayBuffer;
    const message = document.getElementById("vault-loading-message");
    window.vaultTestLoadingPhases = [];
    new MutationObserver(() => window.vaultTestLoadingPhases.push(message.textContent)).observe(
      message, { childList: true },
    );
    window.vaultTestReads = new Map(names.map((name) => {
      let resume, finish;
      const ready = new Promise((resolve) => { resume = resolve; });
      const finished = new Promise((resolve) => { finish = resolve; });
      return [name, { ready, resume, finished, finish, started: false }];
    }));
    // Hold only the reads, so the actual directory picker and indexing still run.
    File.prototype.arrayBuffer = async function () {
      const read = window.vaultTestReads.get(this.name);
      if (!read) return arrayBuffer.call(this);
      read.started = true;
      await read.ready;
      try {
        return await arrayBuffer.call(this);
      } finally {
        read.finish();
      }
    };
  }, visibleFiles);
  const waitForFileReads = () => expect.poll(() => page.evaluate(() =>
    [...window.vaultTestReads.values()].filter(({ started }) => started).length,
  )).toBe(visibleFiles.length);
  const resumeFileReads = (...names) => page.evaluate(async (resumed) => {
    const reads = resumed.map((name) => window.vaultTestReads.get(name));
    for (const read of reads) read.resume();
    await Promise.all(reads.map(({ finished }) => finished));
  }, names);

  await pauseFileReads();
  await picker.setInputFiles(folder);
  await waitForFileReads();
  await expect(loading).toBeVisible();
  assert.ok((await page.evaluate(() => window.vaultTestLoadingPhases)).some((phase) => /preparando o vault/i.test(phase)));
  await expect(loadingMessage).toHaveText(/lendo notas: 0 de 4/i);
  await expect(progress).toHaveAttribute("max", "4");
  await expect(progress).toHaveAttribute("value", "0");
  const spinner = loading.locator(".vault-loading__spinner");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(spinner).toHaveCSS("animation-name", "vault-loading-spin");
  const animationTime = () => spinner.evaluate((element) => element.getAnimations()[0]?.currentTime ?? 0);
  const initialAnimationTime = await animationTime();
  await expect.poll(animationTime).toBeGreaterThan(initialAnimationTime);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(spinner).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await resumeFileReads("Central.md");
  await expect(progress).toHaveAttribute("value", "1");
  await resumeFileReads(...visibleFiles.slice(1));
  await expect(page.getByRole("heading", { name: "Notas de teste" })).toBeVisible();
  await expect(loading).toBeHidden();
  await expect(page.locator("#vault-count")).toHaveText("4 notas");
  await expect(list.getByRole("button")).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Lista", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(camera).toHaveCount(0);

  await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(map.locator(".vault-map__node")).toHaveCount(4);
  await expect(page.locator("#vault-projection")).toHaveCount(0);
  await expect(map).toHaveAttribute("data-projection", "3d");
  assert.ok((await radius("Central")) > (await radius("Solta")));
  const cluster = await node("Central").getAttribute("data-tone");
  assert.match(cluster, /^\d$/);
  await expect(node("Guia")).toHaveAttribute("data-tone", cluster);
  await expect(node("Solta")).toHaveAttribute("data-tone", "isolated");
  await expect(node("Central")).toHaveAttribute("aria-description", "2 conexões");
  await expect(node("Guia")).toHaveAttribute("aria-description", "1 conexão");
  const pixelAtNode = (name) => map.locator("canvas").evaluate((canvas, label) => {
    const button = [...canvas.parentElement.querySelectorAll(".vault-map__node")]
      .find((item) => item.getAttribute("aria-label") === label);
    const bounds = canvas.getBoundingClientRect();
    const target = button.getBoundingClientRect();
    const x = Math.round((target.x + target.width / 2 - bounds.x) * canvas.width / bounds.width);
    const y = Math.round((target.y + target.height / 2 - bounds.y) * canvas.height / bounds.height);
    return Array.from(canvas.getContext("2d").getImageData(x, y, 1, 1).data).slice(0, 3);
  }, name);
  await expect.poll(async () => {
    // In the globe, the original colors are blended with depth fog.
    const [hubRed, , hubBlue] = await pixelAtNode("Central");
    const [guideRed, , guideBlue] = await pixelAtNode("Guia");
    return hubRed > hubBlue && guideBlue > guideRed;
  }).toBe(true);
  for (const name of ["Central", "Guia", "Inventário", "Solta"]) {
    await expect(label(name)).toHaveCSS("opacity", "0");
  }
  await node("Central").hover();
  for (const name of ["Central", "Guia", "Inventário"]) {
    await expect(label(name)).toHaveCSS("opacity", "1");
  }
  await expect(label("Solta")).toHaveCSS("opacity", "0");
  await expect(node("Central")).toHaveAttribute("aria-pressed", "false");
  await expect(panel).toHaveAttribute("inert", "");
  await search.hover();
  await expect(label("Central")).toHaveCSS("opacity", "0");
  await expect(label("Guia")).toHaveCSS("opacity", "0");
  await node("Central").click();
  await expect(node("Central")).toHaveAttribute("aria-pressed", "true");
  await expect(node("Guia")).toHaveClass(/--related/);
  await expect(label("Solta")).toHaveCSS("opacity", "0");
  await expect.poll(() => map.locator("canvas").evaluate((canvas) => {
    const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    return data.some((value, index) => index % 4 === 3 && value > 220);
  })).toBe(true);
  await expect(panel.getByRole("heading", { name: "Para onde aponta (1)" })).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Quem aponta para ela (2)" })).toBeVisible();
  await expect(panel).toContainText("Inventário");
  await viewport.click({ position: { x: 12, y: 12 } });
  await expect(node("Central")).toHaveAttribute("aria-pressed", "false");
  await expect(panel).toHaveAttribute("inert", "");
  await node("Central").click();
  await node("Solta").hover();
  await expect(label("Solta")).toHaveCSS("opacity", "1");
  await expect(label("Central")).toHaveCSS("opacity", "0");
  await expect(node("Central")).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByRole("heading", { name: "Central", exact: true })).toBeVisible();
  await search.hover();
  await expect(label("Solta")).toHaveCSS("opacity", "0");
  await expect(label("Central")).toHaveCSS("opacity", "1");
  await expect(label("Guia")).toHaveCSS("opacity", "1");

  const beforeZoom = await scale();
  await map.getByRole("button", { name: "Aumentar zoom" }).click();
  const zoom = Math.min(4, beforeZoom * 1.3);
  await expect.poll(scale).toBeCloseTo(zoom, 4);
  await panel.getByRole("button", { name: /Guia/ }).first().click();
  await expect(reader.getByRole("heading", { name: "Guia", exact: true })).toBeVisible();
  await back();
  await expect(node("Central")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(scale).toBeCloseTo(zoom, 4);

  await node("Central").click();
  await expect(reader.getByRole("heading", { name: "Central", exact: true })).toBeVisible();
  await reader.getByRole("link", { name: "Ler o guia" }).click();
  await expect(reader.getByRole("heading", { name: "Começo", exact: true })).toBeVisible();
  await back();
  await expect(node("Central")).toHaveAttribute("aria-pressed", "true");

  await panel.getByRole("button", { name: "Fechar conexões" }).click();
  await expect(node("Central")).toHaveAttribute("aria-pressed", "false");
  await node("Central").dblclick();
  await expect(reader.getByRole("heading", { name: "Central", exact: true })).toBeVisible();
  await back();
  await expect(node("Central")).toHaveAttribute("aria-pressed", "true");

  await search.fill("Inexistente");
  await expect(page.getByRole("status").filter({ hasText: "Nenhuma nota corresponde" })).toBeVisible();
  await expect(map.getByRole("button", { pressed: true })).toHaveCount(0);
  await search.clear();
  await expect(node("Solta")).toBeVisible();
  await node("Solta").click();
  await expect(panel.getByRole("heading", { name: "Para onde aponta (0)" })).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Quem aponta para ela (0)" })).toBeVisible();

  await page.emulateMedia({ reducedMotion: "reduce" });
  await viewport.focus();
  // Start from the fitted camera without the sidebar resize animation.
  await page.keyboard.press("0");
  await viewport.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const beforePan = await position("Central");
  await page.keyboard.press("Shift+ArrowRight");
  await expect.poll(async () => (await position("Central")).x).toBeLessThan(beforePan.x - 10);
  const afterPan = await position("Central");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect.poll(async () => (await position("Central")).x).toBeGreaterThan(afterPan.x + 10);
  await page.keyboard.press("0");
  await expect(node("Solta")).toHaveAttribute("aria-pressed", "true");
  const centerDistance = async (name) => {
    const area = await viewport.boundingBox();
    return distance(await position(name), { x: area.width / 2, y: area.height / 2 });
  };
  await expect.poll(async () => (await centerDistance("Central")) / (await centerDistance("Solta"))).toBeLessThan(0.55);
  await expect.poll(() => centerDistance("Solta")).toBeGreaterThan(55);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await viewport.focus();
  const beforeOrbit = await position("Solta");
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => distance(await position("Solta"), beforeOrbit)).toBeGreaterThan(4);
  const orbitArea = await viewport.boundingBox();
  assert.ok(orbitArea);
  const dragStart = { x: orbitArea.x + orbitArea.width * 0.22, y: orbitArea.y + orbitArea.height * 0.3 };
  const orbitWithKeyboard = await position("Solta");
  await page.mouse.move(dragStart.x, dragStart.y);
  await page.mouse.down();
  await page.mouse.move(dragStart.x + 82, dragStart.y + 35, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => distance(await position("Solta"), orbitWithKeyboard)).toBeGreaterThan(4);
  await expect(node("Solta")).toHaveAttribute("aria-pressed", "true");
  await expect(reader).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await map.getByRole("button", { name: "Mostrar todas as notas" }).click();
  await node("Guia").tap();
  await expect(panel.getByRole("heading", { name: "Guia", exact: true })).toBeVisible();
  await expect(label("Guia")).toHaveCSS("opacity", "1");
  await expect(label("Central")).toHaveCSS("opacity", "1");
  await expect(label("Solta")).toHaveCSS("opacity", "0");
  await node("Guia").tap();
  await expect(reader.getByRole("heading", { name: "Guia", exact: true })).toBeVisible();
  await back();
  await expect(node("Guia")).toHaveAttribute("aria-pressed", "true");
  await expect(panel).toHaveCSS("transition-duration", "0s");
  const mapBox = await map.boundingBox();
  const panelBox = await panel.boundingBox();
  assert.ok(mapBox && panelBox && panelBox.y >= mapBox.y + mapBox.height - 1);
  await panel.getByRole("button", { name: "Fechar conexões" }).focus();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveAttribute("inert", "");
  await expect(node("Guia")).toHaveAttribute("aria-pressed", "false");
  await node("Guia").tap();
  await viewport.tap({ position: { x: 12, y: 12 } });
  await expect(panel).toHaveAttribute("inert", "");
  await node("Guia").tap();

  const beforeTrackpad = await scale();
  await viewport.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const origin = { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
    const gesture = (type, scale) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(event, origin, { scale });
      element.dispatchEvent(event);
    };
    gesture("gesturestart", 1);
    gesture("gesturechange", 1.16);
    element.dispatchEvent(new WheelEvent("wheel", { ...origin, bubbles: true, cancelable: true, deltaY: -80 }));
    gesture("gesturechange", 1.27);
    gesture("gestureend", 1.27);
  });
  await expect.poll(scale).toBeCloseTo(Math.min(4, beforeTrackpad * 1.27), 3);
  await map.getByRole("button", { name: "Mostrar todas as notas" }).click();

  await viewport.scrollIntoViewIfNeeded();
  const touchArea = await viewport.boundingBox();
  assert.ok(touchArea);
  const touchY = Math.round(touchArea.y + touchArea.height * 0.35);
  const touch = (id, fraction) => ({ id, x: Math.round(touchArea.x + touchArea.width * fraction), y: touchY });
  const client = await context.newCDPSession(page);
  const beforePinch = await scale();
  try {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart", touchPoints: [touch(1, 0.31), touch(2, 0.69)],
    });
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove", touchPoints: [touch(1, 0.2), touch(2, 0.8)],
    });
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await client.detach();
  }
  const pinchFactor = (touch(2, 0.8).x - touch(1, 0.2).x) / (touch(2, 0.69).x - touch(1, 0.31).x);
  await expect.poll(scale).toBeCloseTo(Math.min(4, beforePinch * pinchFactor), 3);
  await expect(node("Guia")).toHaveAttribute("aria-pressed", "true");
  await expect(reader).toHaveCount(0);
  const beforeReading = { scale: await scale(), position: await position("Guia") };
  await panel.getByRole("button", { name: "Abrir nota", exact: true }).tap();
  await expect(reader.getByRole("heading", { name: "Guia", exact: true })).toBeVisible();
  await back();
  await expect(node("Guia")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(scale).toBeCloseTo(beforeReading.scale, 4);
  await expect.poll(async () => distance(await position("Guia"), beforeReading.position)).toBeLessThan(1);

  await expect(map).toHaveAttribute("data-projection", "3d");
  await expect(node("Guia")).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await picker.setInputFiles(folder);
  await expect(page.getByRole("button", { name: "Mapa", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(node("Solta")).toBeVisible();

  await pauseFileReads();
  await picker.setInputFiles(folder);
  await waitForFileReads();
  await expect(loading).toBeVisible();
  await picker.setInputFiles(replacement);
  await expect(page.getByRole("heading", { name: "Outra pasta" })).toBeVisible();
  await expect(loading).toBeHidden();
  await resumeFileReads(...visibleFiles);
  await expect(page.getByRole("heading", { name: "Outra pasta" })).toBeVisible();
  await expect(loading).toBeHidden();
  await expect(list.getByRole("button")).toHaveCount(1);
  await expect(list.getByRole("button", { name: /Nova nota/ })).toBeVisible();

  await picker.setInputFiles(dense);
  await expect(page.getByRole("heading", { name: "Vault grande" })).toBeVisible();
  await expect(list.locator("button[data-path]")).toHaveCount(80);
  await list.getByRole("button", { name: /Mostrar mais notas/ }).click();
  await expect(list.locator("button[data-path]")).toHaveCount(160);
  await search.fill("Nota 196.md");
  await expect(list.locator("button[data-path]")).toHaveCount(1);
  await expect(list.locator("strong")).toHaveText("Nota 196");
  await search.clear();
  await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(map).toHaveAttribute("data-dense-orbit", "");
  await expect(map.locator(".vault-map__node")).toHaveCount(satellites.length + 1);
  await viewport.focus();
  await page.keyboard.press("Tab");
  await expect(node("Centro")).toBeFocused();
  await expect(node("Centro")).toHaveClass(/--anchored/);
  const hubPosition = await position("Centro");
  await viewport.click({ position: hubPosition });
  await expect(node("Centro")).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByRole("heading", { name: "Para onde aponta (196)" })).toBeVisible();
  assert.ok(await map.locator(".vault-map__node--anchored").count() <= 13);
  await viewport.click({ position: { x: 12, y: 12 } });
  await expect(node("Centro")).toHaveAttribute("aria-pressed", "false");

  await picker.setInputFiles(large);
  await expect(page.getByRole("heading", { name: "Vault com milhares" })).toBeVisible();
  await expect(page.locator("#vault-count")).toHaveText("1800 notas");
  await page.getByRole("button", { name: "Mapa", exact: true }).click();
  await expect(map).toHaveAttribute("data-projection", "3d");
  await expect(map).toHaveAttribute("data-dense-orbit", "");
  await viewport.focus();
  await page.keyboard.press("Tab");
  await expect(node("Arquivo 0000")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => map.evaluate((root) => root.ownerDocument.activeElement?.getAttribute("aria-label"))).not.toBe("Arquivo 0000");
  const markerTotal = () => map.locator(".vault-map__node").count();
  await expect.poll(markerTotal).toBeLessThan(16);
  await search.fill("Arquivo 1799");
  await viewport.focus();
  await page.keyboard.press("Tab");
  const lastNote = node("Arquivo 1799");
  await expect(lastNote).toBeFocused();
  await page.keyboard.press("Space");
  await expect(lastNote).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Enter");
  await expect(reader.getByRole("heading", { name: "Arquivo 1799", exact: true })).toBeVisible();
  await back();
  await expect(lastNote).toBeFocused();
  await expect(map).toHaveAttribute("data-projection", "3d");
  await expect(lastNote).toHaveAttribute("aria-pressed", "true");
  await expect.poll(markerTotal).toBeLessThan(16);

  await context.addInitScript(() => {
    if (location.pathname.endsWith("/popup.html") && location.hash === "#no-storage") {
      indexedDB.open = () => { throw new Error("Storage unavailable for this regression"); };
    }
    if (location.pathname.endsWith("/popup.html") && location.hash === "#no-channel") {
      window.BroadcastChannel = undefined;
    }
    if (location.pathname.endsWith("/reader.html") && location.hash.startsWith("#vault-import-")) {
      let release;
      const ready = new Promise((resolve) => { release = resolve; });
      window.releaseVaultImportRead = release;
      const read = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = async function () {
        await ready;
        return read.call(this);
      };
    }
  });
  const popup = await context.newPage();
  await popup.goto(new URL("popup.html#no-storage", url).href);
  await expect(popup.locator("#version")).toHaveText("0.3.14");
  const beforePicker = context.pages().length;
  const canceled = popup.waitForEvent("filechooser");
  await popup.getByLabel("Carregar vault", { exact: true }).click();
  assert.equal(context.pages().length, beforePicker);
  await canceled;
  await popup.locator("#popup-folder").dispatchEvent("cancel");
  assert.equal(context.pages().length, beforePicker);
  const picked = popup.waitForEvent("filechooser");
  await popup.getByLabel("Carregar vault", { exact: true }).click();
  assert.equal(context.pages().length, beforePicker);
  const imported = context.waitForEvent("page");
  await (await picked).setFiles(replacement);
  const opened = await imported;
  await expect(opened.locator("#vault-loading")).toBeVisible();
  await expect(opened.locator("#vault-loading-message")).toContainText(/lendo notas/i);
  await expect(opened.locator("#vault-local-picker")).toBeHidden();
  await opened.evaluate(() => window.releaseVaultImportRead());
  await expect(opened.getByRole("heading", { name: "Outra pasta" })).toBeVisible();
  await expect(opened.locator("#vault-list").getByRole("button", { name: /Nova nota/ })).toBeVisible();
  await expect(opened).toHaveURL(/reader\.html#vault$/);
  await opened.locator("#vault-list").getByRole("button", { name: /Nova nota/ }).click();
  await expect(opened.locator("safari-markdown-reader").getByRole("heading", { name: "Nova nota" })).toBeVisible();

  const fallbackPopup = await context.newPage();
  await fallbackPopup.goto(new URL("popup.html#no-channel", url).href);
  const fallbackImport = context.waitForEvent("page");
  await fallbackPopup.locator("#popup-folder").setInputFiles(replacement);
  const fallbackTab = await fallbackImport;
  await expect(fallbackTab.locator("#vault-status")).toContainText(/carregue-o novamente nesta aba/i);
  await expect(fallbackTab.locator("#vault-local-picker")).toBeVisible();
  await fallbackTab.evaluate(() => window.releaseVaultImportRead());
  await fallbackTab.locator("#vault-folder").setInputFiles(replacement);
  await expect(fallbackTab.getByRole("heading", { name: "Outra pasta" })).toBeVisible();
  await expect(fallbackTab).toHaveURL(/reader\.html#vault$/);

  const workspaceFolder = join(temporary, "Segundo cérebro");
  await mkdir(join(workspaceFolder, "areas"), { recursive: true });
  await writeFile(join(workspaceFolder, "Central.md"), notes["Central.md"]);
  await writeFile(join(workspaceFolder, "Guia.md"), notes["Guia.md"]);
  await writeFile(join(workspaceFolder, "Solta.md"), notes["Solta.md"] + "\nAnálise detalhada é citada aqui.\n");
  await writeFile(join(workspaceFolder, "areas/Inventario.md"), notes["areas/Inventario.md"]);
  await writeFile(join(workspaceFolder, "Analise.md"), "# Análise detalhada\n");
  const featurePage = await context.newPage();
  featurePage.on("pageerror", (error) => errors.push(error.message));
  await featurePage.goto(url);
  const featureReader = featurePage.locator("safari-markdown-reader");
  const featureList = featurePage.locator("#vault-list");
  const featureNode = (name) => featurePage.locator("#vault-graph").getByRole("button", { name, exact: true });
  await featurePage.waitForFunction(() => document.getElementById("vault-folder")?.onchange);
  await featurePage.locator("#vault-folder").setInputFiles(workspaceFolder);
  await expect(featurePage.getByRole("heading", { name: "Segundo cérebro" })).toBeVisible();
  await featurePage.getByRole("button", { name: "Lista", exact: true }).click();
  await featurePage.getByText("Busca e organização").click();
  await featurePage.getByLabel("Tag", { exact: true }).selectOption("projeto");
  await expect(featureList.getByRole("button")).toHaveCount(1);
  await expect(featureList.locator("strong")).toHaveText("Central");
  await featurePage.getByLabel("Tag", { exact: true }).selectOption("");
  await featurePage.getByLabel("Buscar no conteúdo das notas").check();
  await featurePage.getByRole("searchbox").fill("TERMO EXCLUSIVO");
  await expect(featureList.locator("mark")).toHaveText("Termo exclusivo");
  await expect(featureList.getByRole("button")).toHaveAttribute("data-hash", "#come%C3%A7o");
  await featureList.getByRole("button").click();
  await expect(featureReader.getByRole("heading", { name: "Começo" })).toBeVisible();
  const card = featureReader.getByRole("tooltip");
  const articleLink = featureReader.locator(".sm-doc").getByRole("link", { name: "Central", exact: true });
  const connections = featureReader.locator(".sm-vault-links");
  await expect(connections).toHaveAttribute("open", "");
  const [textBounds, panelBounds] = await Promise.all([
    featureReader.locator(".sm-doc").boundingBox(), connections.boundingBox(),
  ]);
  assert.ok(panelBounds.x >= textBounds.x + textBounds.width, "connections sit to the right of the article");
  await articleLink.hover();
  await expect(card).toContainText("Ponto de partida do projeto.");
  await expect(card).toBeVisible();
  await featurePage.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await articleLink.click();
  await expect(featureReader.getByRole("heading", { name: "Central", exact: true })).toBeVisible();
  await expect(connections).toContainText("Termo exclusivo");
  await featureReader.getByRole("button", { name: "Mapa ao redor desta nota" }).click();
  await expect(featureReader).toHaveCount(0);
  await expect(featureNode("Solta")).toBeHidden();
  await expect(featureNode("Central")).toHaveAttribute("aria-pressed", "true");
  await featurePage.getByRole("button", { name: "Mostrar o vault inteiro" }).click();
  await expect(featurePage.locator('#vault-graph')).toHaveAttribute('data-projection', '3d');
  await expect(featurePage.locator("#vault-clear-neighborhood")).toBeHidden();
  await featurePage.getByRole("button", { name: "Revisar links" }).click();
  await featurePage.getByText("Links quebrados (1)").click();
  await expect(featurePage.locator("#vault-review-results")).toContainText("Inexistente");
  await featurePage.getByText("Menções sem link (1)").click();
  await expect(featurePage.locator("#vault-review-results")).toContainText("Análise detalhada");

  await featurePage.setViewportSize({ width: 390, height: 844 });
  await featurePage.getByRole("button", { name: "Lista", exact: true }).click();
  await featureList.locator("button[data-path='Guia.md']").click();
  await expect(featureReader.getByRole("heading", { name: "Guia", exact: true })).toBeVisible();
  await expect(connections).not.toHaveAttribute("open", "");
  const [mobileText, mobilePanel] = await Promise.all([
    featureReader.locator(".sm-doc").boundingBox(), connections.boundingBox(),
  ]);
  assert.ok(mobilePanel.y >= mobileText.y + mobileText.height, "mobile connections sit below the article");
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  console.log("PASS: progresso da pasta, substituição, Lista/Mapa 3D, nomes em foco, seleção por clique e toque, abertura ao repetir a seleção e no duplo clique, órbita, pinça, retorno com câmera e zoom, movimento reduzido e ausência de rede.");
} finally {
  await context?.close();
  await rm(temporary, { recursive: true, force: true });
}
