// Estados assíncronos dos recursos externos (R2-01 e R2-03): o que a tela e o anúncio dizem
// tem de ser o que a rede fez, nas duas vistas das figuras, e a atualização da lista não pode
// tirar o foco de quem está nela. Pacote em EXT_DIR (padrão extension/). Chromium, NÃO Safari.
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";

const extension = resolve(process.env.EXT_DIR || "extension");
const evidence = resolve(process.env.EVIDENCE_DIR || "evidence/externos-estados");
await mkdir(evidence, { recursive: true });
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==", "base64");

const mermaid = (url) => `# Diagrama\n\n## Imagem\n\n\`\`\`mermaid\nflowchart LR\n  A@{ img: "${url}", label: "Imagem de teste", pos: "b", h: 60, constraint: "on" } --> B[Final]\n\`\`\`\n`;
const vega = (url) => "# Dados\n\n## Gráfico\n\n```vega-lite\n" + JSON.stringify({ description: "Barras de teste", data: { url }, mark: "bar", encoding: { x: { field: "a", type: "nominal" }, y: { field: "b", type: "quantitative" } } }) + "\n```\n";
const duasImagens = "# Duas imagens\n\n## Imagens\n\n![Primeira](https://imagens.example.test/a.png)\n\n![Segunda](https://imagens.example.test/b.png)\n";

let documento = "";
const server = createServer((req, res) => {
  if (req.url === "/pasta/doc.md") { res.writeHead(200, { "content-type": "text/plain; charset=utf-8" }); return res.end(documento); }
  res.writeHead(404); res.end("não encontrado");
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${server.address().port}`;

const results = [], perfis = [], falhas = [];
let context, failure;
const ok = (caso, extra = {}) => { results.push({ case: caso, status: "PASS", ...extra }); console.log("PASS", caso); };
// Cada caso roda no seu perfil; uma falha é registrada e os demais seguem (o comando sai com 1).
async function caso(nome, fn) {
  try { await fn(); } catch (e) { falhas.push({ case: nome, status: "FAIL", erro: String(e?.message ?? e).split("\n").slice(0, 6).join("\n") }); console.error("FAIL", nome, "\n", String(e?.message ?? e).split("\n").slice(0, 6).join("\n")); }
  finally { await fechar(); }
}

// Abre o documento num perfil novo. `segurar` retém a resposta de URLs até `soltar(url)`.
async function abrir(md, { falhar = [], segurar = [] } = {}) {
  documento = md;
  const perfil = await mkdtemp(join(process.env.TMPDIR || tmpdir(), "externos-estados-"));
  perfis.push(perfil);
  context = await chromium.launchPersistentContext(perfil, {
    locale: "pt-BR",
    headless: true, channel: "chromium",
    ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {}),
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    viewport: { width: 1440, height: 900 }, reducedMotion: "reduce",
  });
  const pedidos = [], erros = [], portoes = new Map(segurar.map((u) => { let soltar; const p = new Promise((r) => (soltar = r)); return [u, { p, soltar }]; }));
  await context.route(/example\.test/, async (route) => {
    const url = route.request().url();
    pedidos.push(url);
    await portoes.get(url)?.p;
    if (falhar.includes(url)) return route.fulfill({ status: 404, contentType: "text/plain", body: "falha sintética" });
    if (url.endsWith(".json")) return route.fulfill({ contentType: "application/json", body: JSON.stringify([{ a: "A", b: 2 }, { a: "B", b: 3 }]) });
    if (url.endsWith(".png")) return route.fulfill({ contentType: "image/png", body: png });
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto(base + "/pasta/doc.md");
  const h = page.locator("safari-markdown-reader");
  await expect(h.locator("h1")).toBeVisible();
  return { page, h, pedidos, erros, soltar: (u) => portoes.get(u).soltar() };
}
const fechar = async () => { await context?.close().catch(() => {}); context = null; };
const anuncio = (h) => h.locator(".sr-only[aria-live]");
const ativo = (h) => h.evaluate((el) => { const a = el.shadowRoot.activeElement; return a ? { tag: a.tagName, texto: a.textContent.trim(), rotulo: a.getAttribute("aria-label"), conectado: a.isConnected } : null; });
async function abrirExternos(h) {
  await h.getByRole("button", { name: "Leitura", exact: true }).click();
  await h.locator(".externos").click();
  await expect(h.locator(".dialogo--externos")).toBeVisible();
}

try {
  // ---- R2-01: permitir com a figura na vista arte e na vista código, nos dois renderizadores ----
  const figuras = [
    { nome: "mermaid", md: mermaid("https://mermaid.example.test/img.png"), url: "https://mermaid.example.test/img.png", sel: "figure.sm-diagrama", volta: "Ver diagrama", pronto: (f) => f.locator(".sm-diagrama__arte image") },
    { nome: "vega", md: vega("https://dados.example.test/dados.json"), url: "https://dados.example.test/dados.json", sel: "figure.sm-grafico", volta: "Ver gráfico", pronto: (f) => f.locator(".sm-grafico__arte svg") },
  ];
  for (const fig of figuras) for (const vista of ["arte", "codigo"]) await caso(`${fig.nome}-${vista}`, async () => {
    const { page, h, pedidos, erros } = await abrir(fig.md);
    const f = h.locator(fig.sel);
    await f.scrollIntoViewIfNeeded();
    await expect(f.getByRole("button", { name: "Ver código", exact: true })).toBeEnabled({ timeout: 15000 });
    await page.waitForTimeout(400);
    if (vista === "codigo") await f.getByRole("button", { name: "Ver código", exact: true }).click();
    assert.deepEqual(pedidos, [], `${fig.nome}/${vista}: nada pedido antes da permissão`);
    await abrirExternos(h);
    const inicio = Date.now();
    await h.locator(".dialogo--externos").getByRole("button", { name: "Carregar todos", exact: true }).click();
    await expect(h.locator(".dialogo--externos")).not.toBeVisible({ timeout: 4000 });
    const decorrido = Date.now() - inicio;
    await expect(h.locator(".externos")).toHaveAttribute("data-estado", "liberado");
    await expect(h.locator(".lista-externos li")).toHaveAttribute("data-estado", "carregado");
    await expect(anuncio(h)).toHaveText(/^Carregado de /);
    assert.deepEqual(pedidos, [fig.url], `${fig.nome}/${vista}: um pedido, só depois do clique`);
    if (vista === "codigo") {
      // Continua na vista que a pessoa escolheu; o código segue visível.
      await expect(f.locator(".sm-vista-codigo")).toBeVisible();
      await expect(f.getByRole("button", { name: fig.volta, exact: true })).toBeVisible();
      await page.screenshot({ path: join(evidence, `${fig.nome}-codigo-carregado.png`) });
      const voltar = f.getByRole("button", { name: fig.volta, exact: true });
      await voltar.focus();
      await page.keyboard.press("Enter");
      await expect(fig.pronto(f)).toBeVisible({ timeout: 10000 });
      assert.deepEqual(pedidos, [fig.url], `${fig.nome}: voltar à arte não pede de novo`);
      const a = await ativo(h);
      assert.equal(a?.rotulo, "Ver código", `${fig.nome}: o foco fica no comando de vista ao voltar`);
      await expect(h.locator(".externos")).toHaveAttribute("data-estado", "liberado");
    } else await expect(fig.pronto(f)).toBeVisible();
    await page.screenshot({ path: join(evidence, `${fig.nome}-${vista}-arte.png`) });
    assert.deepEqual(erros, []);
    ok(`${fig.nome}: permitir na vista ${vista} carrega, anuncia a verdade e preserva a vista`, { decorrido, pedidos: [...pedidos] });
  });

  // Falha real com a figura na vista código: anúncio e lista dizem falha; nada vira sucesso.
  for (const fig of figuras) await caso(`${fig.nome}-codigo-falha`, async () => {
    const { page, h, pedidos } = await abrir(fig.md, { falhar: [fig.url] });
    const f = h.locator(fig.sel);
    await f.scrollIntoViewIfNeeded();
    await expect(f.getByRole("button", { name: "Ver código", exact: true })).toBeEnabled({ timeout: 15000 });
    await f.getByRole("button", { name: "Ver código", exact: true }).click();
    await abrirExternos(h);
    await h.locator(".dialogo--externos").getByRole("button", { name: "Carregar todos", exact: true }).click();
    await expect(h.locator(".dialogo--externos")).not.toBeVisible({ timeout: 4000 });
    await expect(h.locator(".externos")).toHaveAttribute("data-estado", "falhou");
    await expect(anuncio(h)).toHaveText(/^Não foi possível carregar de /);
    assert.deepEqual(pedidos, [fig.url]);
    await f.getByRole("button", { name: fig.volta, exact: true }).click();
    await expect(f.getByText(/não carregou|não carregaram/)).toBeVisible();
    assert.deepEqual(pedidos, [fig.url], `${fig.nome}: voltar à arte não repete o pedido que falhou sem pedido da pessoa`);
    await page.screenshot({ path: join(evidence, `${fig.nome}-codigo-falha.png`) });
    ok(`${fig.nome}: falha na vista código é anunciada como falha e voltar não repete o pedido`);
  });

  // Resposta mais lenta que a espera: o anúncio diz que ainda carrega, nunca que carregou.
  await caso("lenta", async () => {
    const url = "https://mermaid.example.test/lenta.png";
    const { page, h, pedidos, soltar } = await abrir(mermaid(url), { segurar: [url] });
    const f = h.locator("figure.sm-diagrama");
    await f.scrollIntoViewIfNeeded();
    await expect(f.getByRole("button", { name: "Ver código", exact: true })).toBeEnabled({ timeout: 15000 });
    await f.getByRole("button", { name: "Ver código", exact: true }).click();
    await abrirExternos(h);
    await h.locator(".dialogo--externos").getByRole("button", { name: "Carregar todos", exact: true }).click();
    await expect(h.locator(".dialogo--externos")).not.toBeVisible({ timeout: 12000 });
    await expect(anuncio(h)).toHaveText(/^Ainda carregando de /);
    await expect(h.locator(".externos")).toHaveAttribute("data-estado", "carregando");
    assert.deepEqual(pedidos, [url], "o pedido saiu e está pendente");
    soltar(url);
    await expect(h.locator(".externos")).toHaveAttribute("data-estado", "liberado", { timeout: 5000 });
    await expect(anuncio(h)).toHaveText(/^Carregado de /);
    ok("resposta além da espera é anunciada como pendente e depois como carregada");
  });

  // ---- R2-03: a conclusão de A não tira o foco de B nem o devolve a outro lugar ----
  await caso("foco-vizinha", async () => {
    const a = "https://imagens.example.test/a.png", b = "https://imagens.example.test/b.png";
    const { page, h, pedidos, soltar } = await abrir(duasImagens, { segurar: [a, b] });
    await h.locator("figure.sm-figura").first().scrollIntoViewIfNeeded();
    await h.locator("figure.sm-figura").first().getByRole("button", { name: /Carregar imagem/ }).click();
    await abrirExternos(h);
    const botaoB = h.locator(".lista-externos li").nth(1).getByRole("button");
    for (let n = 0; n < 10 && !(await botaoB.evaluate((e) => e === e.getRootNode().activeElement)); n++) await page.keyboard.press("Tab");
    const marca = await botaoB.evaluate((e) => (e.dataset.sonda = "b"));
    soltar(a);
    await expect(h.locator(".lista-externos li").first()).toHaveAttribute("data-estado", "carregado");
    await page.waitForTimeout(150);
    const depois = await botaoB.evaluate((e) => ({ mesmo: e.dataset.sonda === "b", focado: e === e.getRootNode().activeElement }));
    assert.deepEqual(depois, { mesmo: true, focado: true }, "o botão de B é o mesmo e continua com o foco");
    await page.keyboard.press("Tab");
    const proximo = await ativo(h);
    assert.equal(proximo?.texto, "Manter bloqueados", "o próximo Tab segue a ordem a partir de B");
    // Ativar B pelo teclado: o botão vira "Carregando…" sem perder o foco.
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter");
    await expect(botaoB).toHaveText("Carregando…");
    assert.equal((await ativo(h))?.texto, "Carregando…", "o foco fica no botão ativado");
    soltar(b);
    await expect(h.locator(".lista-externos li").nth(1)).toHaveAttribute("data-estado", "carregado");
    await page.waitForTimeout(150);
    assert.equal((await ativo(h))?.texto, "Carregado", "depois do último retorno o foco continua no mesmo botão");
    await page.keyboard.press("Tab");
    assert.equal((await ativo(h))?.texto, "Manter bloqueados", "e o próximo Tab real segue a ordem");
    await page.screenshot({ path: join(evidence, "foco-conclusao-vizinha.png") });
    assert.deepEqual(pedidos.sort(), [a, b]);
    ok("conclusão vizinha preserva identidade e foco; próximo Tab real depois do último retorno", { marca });
  });

  // A conclusão de uma imagem não puxa o foco de volta à figura se a pessoa já foi para outro lugar.
  await caso("foco-intencao-nova", async () => {
    const a = "https://imagens.example.test/a.png";
    const { page, h, soltar } = await abrir(duasImagens, { segurar: [a] });
    const fa = h.locator("figure.sm-figura").first();
    await fa.scrollIntoViewIfNeeded();
    await fa.getByRole("button", { name: /Carregar imagem/ }).click();
    const leitura = h.getByRole("button", { name: "Leitura", exact: true });
    await leitura.focus();
    soltar(a);
    await expect(fa.locator("img")).toBeVisible();
    await page.waitForTimeout(200);
    assert.equal((await ativo(h))?.texto, "Leitura", "o foco fica onde a pessoa o levou");
    ok("conclusão não rouba o foco de uma intenção mais nova");
  });
  // Duas cargas inline: iniciar A, escolher B (teclado ou ponteiro) e soltar as respostas nas
  // duas ordens. A intenção mais nova é B: nenhuma conclusão pode deixar o foco em A.
  const figuraAtiva = (h) => h.evaluate((el) => {
    const a = el.shadowRoot.activeElement, figs = [...el.shadowRoot.querySelectorAll("figure.sm-figura")];
    return a ? { tag: a.tagName, figura: figs.findIndex((f) => f.contains(a)), focusVisible: a.matches(":focus-visible") } : null;
  });
  for (const modo of ["teclado", "ponteiro"]) for (const ordem of [["a", "b"], ["b", "a"]]) await caso(`foco-inline-${modo}-${ordem.join("")}`, async () => {
    const url = { a: "https://imagens.example.test/a.png", b: "https://imagens.example.test/b.png" };
    const { page, h, pedidos, soltar } = await abrir(duasImagens, { segurar: [url.a, url.b] });
    const figs = h.locator("figure.sm-figura");
    await figs.first().scrollIntoViewIfNeeded();
    await figs.first().getByRole("button", { name: /Carregar imagem/ }).click();
    const botaoB = figs.nth(1).getByRole("button", { name: /Carregar imagem/ });
    if (modo === "teclado") {
      for (let n = 0; n < 40 && !(await botaoB.evaluate((e) => e === e.getRootNode().activeElement)); n++) await page.keyboard.press("Tab");
      assert.ok(await botaoB.evaluate((e) => e === e.getRootNode().activeElement), "Tab real alcança o Carregar de B");
      await page.keyboard.press("Enter");
    } else await botaoB.click();
    await expect.poll(() => pedidos.length).toBe(2);
    const passos = [];
    for (const k of ordem) {
      soltar(url[k]);
      await expect(figs.nth(k === "a" ? 0 : 1).locator("img")).toBeVisible();
      await page.waitForTimeout(200);
      const estado = await figuraAtiva(h);
      passos.push({ solto: k, ativo: estado });
      assert.notEqual(estado?.figura, 0, `depois de soltar ${k}, o foco não volta para A`);
    }
    const final = passos.at(-1).ativo;
    assert.equal(final?.figura, 1, "depois do último retorno, o foco está na figura B, a intenção mais nova");
    await page.keyboard.press("Tab");
    const proximoTab = await ativo(h);
    await page.screenshot({ path: join(evidence, `foco-inline-${modo}-${ordem.join("")}.png`) });
    assert.deepEqual(pedidos.sort(), [url.a, url.b]);
    ok(`inline ${modo}, respostas ${ordem.join("→")}: foco final em B`, { passos, proximoTab });
  });
  // E, se ninguém tirou o foco, ele vai para a figura (o botão clicado some ao carregar).
  await caso("foco-figura", async () => {
    const { page, h } = await abrir(duasImagens);
    const fa = h.locator("figure.sm-figura").first();
    await fa.scrollIntoViewIfNeeded();
    await fa.getByRole("button", { name: /Carregar imagem/ }).click();
    await expect(fa.locator("img")).toBeVisible();
    await page.waitForTimeout(200);
    const a = await ativo(h);
    assert.equal(a?.tag, "FIGURE", "foco na figura depois que o botão sai");
    ok("sem outra intenção, o foco vai para a figura carregada");
  });
  if (falhas.length) failure = falhas.map((f) => f.case).join(", ");
} catch (e) {
  failure = String(e?.stack ?? e);
  console.error(failure);
} finally {
  await fechar();
  await new Promise((r) => server.close(r));
  for (const p of perfis) await rm(p, { recursive: true, force: true });
  await writeFile(join(evidence, "externos-estados.json"), JSON.stringify({ engine: "Chromium do Playwright, NÃO Safari", extension, results: [...results, ...falhas], failure: failure ?? null }, null, 2));
}
console.log(JSON.stringify({ passed: results.length, failed: falhas.length, failure: failure ?? null }));
if (failure) process.exit(1);
