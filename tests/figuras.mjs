// Conferência das figuras no pacote extraído (EXT_DIR), com Markdown que não é o da prévia.
// Motor: Chromium do Playwright. NÃO é Safari; serve de controle até a prova no Mac.
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, mkdtemp, rm, copyFile } from "node:fs/promises";
import { resolve, join, dirname } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const aqui = dirname(fileURLToPath(import.meta.url));
const extension = resolve(process.env.EXT_DIR || "extension");
const evidence = resolve(process.env.EVIDENCE_DIR || "evidence/ux-conferencia");
await mkdir(evidence, { recursive: true });
const scratch = await mkdtemp(join(process.env.TMPDIR || tmpdir(), "figuras-"));
const fonte = await readFile(join(aqui, "fixtures/conferencia.md"), "utf8") + [
  "", "", "## Exemplo de palavras-chave", "", "```js",
  "// return dentro do comentário",
  'function validar(item) { if (typeof item !== "return") return String(item); }',
  "```", "", "## Exemplo de JSON", "", "```json",
  '{ "nome": "estação", "lote": 42, "ativo": true, "vazio": null }',
  "```", "", "```",
  '{ "resultados": ["aberto", -1.2e3, false, null] }',
  "```", "", "```",
  "{ exemplo_sem_aspas: true }",
  "```", "",
].join("\n");
const bloco = (ling, n = 0) => [...fonte.matchAll(new RegExp("```" + ling + "\\n([\\s\\S]*?)```", "g"))][n][1];
const results = [], errors = [], externos = [];
let context, server, failure, version;
const ok = (caso, extra = {}) => results.push({ case: caso, status: "PASS", ...extra });

try {
  server = createServer((req, res) => {
    const rotas = {
      "/conferencia.md": ["text/markdown; charset=utf-8", fonte],
      "/pagina.html": ["text/html; charset=utf-8", "<!doctype html><title>HTML</title><h1>HTML intacto</h1><pre># Não sou Markdown bruto</pre>"],
      "/nota.txt": ["text/plain; charset=utf-8", "Lista de compras\nleite\npão\n"],
    };
    const r = rotas[req.url];
    res.writeHead(r ? 200 : 404, { "content-type": r ? r[0] : "text/plain" });
    res.end(r ? r[1] : "não encontrado");
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}`;

  context = await chromium.launchPersistentContext(join(scratch, "perfil"), {
    locale: "pt-BR",
    headless: true,
    channel: "chromium",
    ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {}),
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    viewport: { width: 1440, height: 900 },
    colorScheme: "light",
  });
  version = context.browser()?.version() ?? "persistente";
  context.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  // Endereços de fora: registrados; só respondem (com dados de teste) depois da permissão.
  await context.route(/example\.test/, async (route) => {
    const url = route.request().url();
    externos.push(url);
    if (url.endsWith(".json"))
      return route.fulfill({ contentType: "application/json", body: JSON.stringify([1, 2, 3, 4, 5].map((m) => ({ minuto: m, erros: (m * 7) % 11 }))) });
    if (url.endsWith(".png")) return route.fulfill({ contentType: "image/png", body: await readFile(join(extension, "images/icon-256.png")) });
    return route.abort();
  });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const leitor = page.locator("safari-markdown-reader");
  const copiado = () => page.evaluate(() => navigator.clipboard.readText());
  const foto = (nome, opts = {}) => page.screenshot({ path: join(evidence, nome), ...opts });

  // ---- ativação: só Markdown bruto ----
  await page.goto(base + "/pagina.html");
  await page.waitForTimeout(800);
  await expect(leitor).toHaveCount(0);
  await page.goto(base + "/nota.txt");
  await page.waitForTimeout(800);
  await expect(leitor).toHaveCount(0);
  ok("HTML e texto comum ficam intocados");

  await page.goto(base + "/conferencia.md");
  await expect(leitor.locator("h1")).toHaveText("Diário de uma migração de banco");
  assert.equal(await page.locator("body > pre").textContent(), fonte);
  ok("Markdown bruto vira leitura na mesma aba; fonte original intacta");

  // ---- figuras desenhadas ----
  const diagrama = leitor.locator("figure.sm-diagrama");
  const graficos = leitor.locator("figure.sm-grafico");
  const tabela = leitor.locator("figure.sm-tabela-bloco");
  await diagrama.scrollIntoViewIfNeeded();
  await expect(diagrama.locator(".sm-diagrama__arte svg")).toBeVisible({ timeout: 15000 });
  await graficos.first().scrollIntoViewIfNeeded();
  await expect(graficos.first().locator(".sm-grafico__arte svg")).toBeVisible({ timeout: 15000 });
  ok("Mermaid e Vega-Lite desenhados pelo pacote, sem rede");
  assert.equal(externos.length, 0, "nada pedido a endereços externos antes da permissão");
  ok("recursos externos bloqueados até a permissão", { pedidosExternos: 0 });

  await page.evaluate(() => document.querySelector("safari-markdown-reader").scrollTo(0, 0));
  await foto("1440-editorial-claro-topo.png");

  // ---- tabela ↔ gráfico no mesmo quadro ----
  await tabela.scrollIntoViewIfNeeded();
  const alturaTabela = (await tabela.boundingBox()).height;
  await foto("1440-tabela.png");
  await tabela.getByRole("button", { name: "Ver como gráfico" }).click();
  await expect(tabela.locator(".sm-grafico__arte svg")).toBeVisible({ timeout: 15000 });
  await expect(tabela.locator(".sm-tabela")).toBeHidden();
  const alturaGrafico = (await tabela.boundingBox()).height;
  assert.ok(alturaGrafico >= alturaTabela - 1, `quadro não encolhe na troca (${alturaTabela} → ${alturaGrafico})`);
  await foto("1440-tabela-como-grafico.png");
  await tabela.getByRole("button", { name: "Ver como tabela" }).click();
  await expect(tabela.locator(".sm-tabela table")).toBeVisible();
  ok("tabela ↔ gráfico no mesmo quadro, sem empurrar o texto", { alturaTabela, alturaGrafico });

  // ---- Mermaid ↔ fonte, cópia fiel ----
  await diagrama.getByRole("button", { name: "Ver código" }).click();
  const codigoDiagrama = diagrama.locator("pre.sm-vista-codigo");
  await expect(codigoDiagrama).toBeVisible();
  await expect(diagrama.locator(".sm-diagrama__arte")).toBeHidden();
  assert.equal(await codigoDiagrama.textContent(), bloco("mermaid").replace(/\n$/, ""));
  await diagrama.getByRole("button", { name: "Copiar código Mermaid" }).click();
  assert.equal(await copiado(), bloco("mermaid"));
  await page.waitForTimeout(500); // fim da troca (180 ms) antes da foto
  await foto("1440-mermaid-fonte.png");
  await diagrama.getByRole("button", { name: "Ver diagrama" }).click();
  await expect(diagrama.locator(".sm-diagrama__arte svg")).toBeVisible();
  ok("Mermaid ↔ fonte no mesmo quadro; cópia byte a byte");

  // ---- Vega ↔ fonte, cópia fiel ----
  const grafico = graficos.first();
  await grafico.scrollIntoViewIfNeeded();
  await grafico.getByRole("button", { name: "Ver código" }).click();
  await expect(grafico.locator("pre.sm-vista-codigo")).toBeVisible();
  await grafico.getByRole("button", { name: "Copiar código Vega-Lite" }).click();
  assert.equal(await copiado(), bloco("vega-lite"));
  await page.waitForTimeout(500);
  await foto("1440-vega-fonte.png");
  // rolagem interna da fonte quando ela é maior que o quadro
  const rola = await grafico.locator("pre.sm-vista-codigo").evaluate((p) => {
    p.scrollTop = 60;
    return { cabe: p.clientHeight, total: p.scrollHeight, topo: p.scrollTop };
  });
  assert.ok(rola.total <= rola.cabe || rola.topo > 0, "fonte longa rola dentro do quadro");
  await grafico.getByRole("button", { name: "Ver gráfico" }).click();
  await expect(grafico.locator(".sm-grafico__arte svg")).toBeVisible();
  ok("Vega-Lite ↔ fonte no mesmo quadro; cópia byte a byte; fonte rola no quadro", rola);

  // ---- código comum ----
  await leitor.getByRole("button", { name: "Copiar código Terminal" }).click();
  assert.equal(await copiado(), bloco("bash"));
  await leitor.getByRole("button", { name: "Copiar código Rust" }).click();
  assert.equal(await copiado(), bloco("rust"));
  ok("blocos de código copiados byte a byte");
  const exemplosJS = leitor.locator("pre > code.language-js");
  const javascript = exemplosJS.first();
  const palavraChave = javascript.locator(".sm-tk--keyword", { hasText: /^const$/ });
  await expect(palavraChave).toHaveCount(1);
  await expect(palavraChave).toHaveCSS("font-weight", "500");
  await expect(javascript.locator("[style]")).toHaveCount(0);
  assert.equal(await javascript.textContent(), bloco("js"));
  await expect(javascript.locator("em")).toHaveCount(0);
  await leitor.getByRole("button", { name: "Copiar código JavaScript" }).first().click();
  assert.equal(await copiado(), bloco("js"));

  const contexto = exemplosJS.nth(1);
  const retorno = contexto.locator(".sm-tk--keyword", { hasText: /^return$/ });
  const identificador = contexto.locator(".sm-tk--symbol", { hasText: /^validar$/ });
  const comentario = contexto.locator(".sm-tk--comment", { hasText: "return dentro do comentário" });
  const texto = contexto.locator(".sm-tk--string", { hasText: '"return"' });
  await expect(retorno).toHaveCount(1);
  await expect(contexto.locator(".sm-tk--keyword", { hasText: /^typeof$/ })).toHaveCount(1);
  await expect(contexto.locator(".sm-tk--keyword", { hasText: "!==" })).toHaveCount(0);
  assert.equal(await contexto.textContent(), bloco("js", 1));
  const corDoCodigo = (node) => node.evaluate((el) => getComputedStyle(el).color);
  const coresDeContexto = () => Promise.all([retorno, identificador, comentario, texto, contexto].map(corDoCodigo));
  const coresClaras = await coresDeContexto();
  assert.equal(new Set(coresClaras).size, coresClaras.length);
  const json = leitor.locator("pre > code.language-json", { hasText: '"estação"' });
  const chaveJSON = json.locator(".sm-tk--json-key", { hasText: /^"nome"$/ });
  const valorJSON = json.locator(".sm-tk--string", { hasText: /^"estação"$/ });
  const numeroJSON = json.locator(".sm-tk--constant", { hasText: /^42$/ });
  const literalJSON = json.locator(".sm-tk--json-literal", { hasText: /^true$/ });
  await expect(json.locator(".sm-tk--json-literal", { hasText: /^null$/ })).toHaveCount(1);
  const coresJSON = () => Promise.all([json, chaveJSON, valorJSON, numeroJSON, literalJSON].map(corDoCodigo));
  const coresJSONClaras = await coresJSON();
  assert.equal(new Set(coresJSONClaras).size, coresJSONClaras.length);
  assert.equal(await json.textContent(), bloco("json"));
  await leitor.locator(".sm-codigo", { hasText: '"estação"' }).getByRole("button", { name: "Copiar código JSON" }).click();
  assert.equal(await copiado(), bloco("json"));
  const jsonInferido = leitor.locator("pre > code.language-json", { hasText: '"resultados"' });
  await expect(jsonInferido.locator(".sm-tk--json-literal", { hasText: /^false$/ })).toHaveCount(1);
  await expect(jsonInferido.locator(".sm-tk--constant", { hasText: /^-1\.2e3$/ })).toHaveCount(1);
  assert.equal(await jsonInferido.textContent(), '{ "resultados": ["aberto", -1.2e3, false, null] }\n');
  const codigoSemLinguagem = leitor.locator("pre > code", { hasText: "exemplo_sem_aspas" });
  await expect(codigoSemLinguagem.locator(".sm-tk")).toHaveCount(0);
  assert.equal(await codigoSemLinguagem.textContent(), "{ exemplo_sem_aspas: true }\n");
  const diff = leitor.locator("pre > code.language-diff");
  const removida = diff.locator(".sm-tk--deleted").first();
  const adicionada = diff.locator(".sm-tk--string").first();
  await expect(removida).toBeVisible();
  await expect(adicionada).toBeVisible();
  assert.notEqual(await corDoCodigo(removida), await corDoCodigo(adicionada));
  assert.equal(await diff.textContent(), bloco("diff"));

  // ---- permissão de recursos externos ----
  const externo = graficos.nth(1);
  await externo.scrollIntoViewIfNeeded();
  await expect(externo.getByText("Dados externos não carregados")).toBeVisible();
  const imagem = leitor.locator("figure.sm-figura");
  await expect(imagem.getByText("Imagem externa não carregada")).toBeVisible();
  await foto("1440-externos-bloqueados.png");
  assert.equal(externos.length, 0);
  await externo.getByRole("button", { name: /^Carregar dados de painel\.example\.test/ }).click();
  await expect(externo.locator(".sm-grafico__arte svg")).toBeVisible({ timeout: 15000 });
  assert.deepEqual(externos, ["https://painel.example.test/erros.json"]);
  await imagem.getByRole("button", { name: /^Carregar imagem de monitor\.example\.test/ }).click();
  await expect(imagem.locator("img")).toBeVisible();
  assert.equal(externos.length, 2);
  await foto("1440-externos-permitidos.png");
  ok("cada recurso externo só é pedido depois do clique", { pedidos: externos });

  // ---- navegação e rolagem ----
  const host = page.locator("safari-markdown-reader");
  await leitor.getByRole("link", { name: "início" }).click();
  // O título volta para logo abaixo da barra fixa (nem escondido sob ela, nem longe).
  await expect.poll(async () => {
    const barra = (await leitor.locator(".barra").boundingBox()).height;
    const t = (await leitor.locator("h1").boundingBox()).y;
    return t >= barra - 1 && t < barra + 160;
  }).toBe(true);
  assert.equal(new URL(page.url()).hash, "#di%C3%A1rio-de-uma-migra%C3%A7%C3%A3o-de-banco");
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 1200);
  await expect.poll(() => host.evaluate((h) => h.scrollTop)).toBeGreaterThan(300);
  assert.equal(await leitor.getByRole("link", { name: "diário de operação" }).getAttribute("href"), "https://example.test/diario");
  ok("âncora interna, rolagem por roda e link externo preservado");

  // ---- três estilos, tema e larguras ----
  const ajuste = async (grupo, valor) => {
    const painel = leitor.locator("#sm-ajustes");
    if (!(await painel.isVisible())) await leitor.getByRole("button", { name: "Leitura" }).click();
    await painel.locator(`input[name="sm-${grupo}"][value="${valor}"]`).check({ force: true });
    await leitor.getByRole("button", { name: "Leitura" }).click();
    await page.waitForTimeout(1600); // a troca segura o ponto de leitura por 1,5 s
  };
  await ajuste("estilo", "editorial");
  await page.evaluate(() => document.querySelector("safari-markdown-reader").scrollTo(0, 0));
  await leitor.getByRole("button", { name: "Leitura" }).click();
  await foto("1440-painel-leitura.png");
  await leitor.getByRole("button", { name: "Leitura" }).click();
  for (const estilo of ["editorial", "documentacao", "livro"]) {
    await ajuste("estilo", estilo);
    assert.equal(await host.getAttribute("data-estilo"), estilo);
    for (const [w, h] of [[1440, 900], [768, 1024], [390, 844]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => document.querySelector("safari-markdown-reader").scrollTo(0, 0));
      await page.waitForTimeout(400);
      await foto(`${w}-${estilo}-claro.png`);
      const transborda = await host.evaluate((h) => h.shadowRoot.querySelector(".sm-shell").scrollWidth > h.clientWidth + 1);
      assert.equal(transborda, false, `sem rolagem lateral da página em ${w}px (${estilo})`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  ok("três estilos em 1440, 768 e 390 px sem rolagem lateral da página");
  await ajuste("tema", "escuro");
  const coresEscuras = await coresDeContexto();
  assert.equal(new Set(coresEscuras).size, coresEscuras.length);
  coresEscuras.forEach((cor, i) => assert.notEqual(cor, coresClaras[i]));
  const coresJSONEscuras = await coresJSON();
  assert.equal(new Set(coresJSONEscuras).size, coresJSONEscuras.length);
  coresJSONEscuras.forEach((cor, i) => assert.notEqual(cor, coresJSONClaras[i]));
  ok("JSON explícito e inferido com cores em ambos os temas e cópia intacta");
  await expect(retorno).toHaveCSS("font-weight", "500");
  assert.notEqual(await corDoCodigo(removida), await corDoCodigo(adicionada));
  ok("palavras-chave, funções, comentários e strings têm destaque por contexto nos dois temas");
  for (const estilo of ["editorial", "livro"]) {
    await ajuste("estilo", estilo);
    await diagrama.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await foto(`1440-${estilo}-escuro-figuras.png`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await tabela.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await foto("390-livro-escuro-tabela.png");
  ok("tema escuro redesenha as figuras com as cores do estilo");

  // ---- movimento reduzido ----
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await expect(leitor.locator("h1")).toBeVisible();
  await tabela.scrollIntoViewIfNeeded();
  await tabela.getByRole("button", { name: "Ver como gráfico" }).click();
  const animacoes = await host.evaluate((h) =>
    h.shadowRoot.getAnimations().map((a) => ({
      tipo: a.constructor.name, nome: a.animationName || a.transitionProperty || "",
      alvo: a.effect?.target?.className?.baseVal ?? a.effect?.target?.className ?? "",
      duracao: a.effect?.getTiming().duration,
    })),
  );
  // Movimento reduzido tira deslocamento; esmaecer a dica do botão (opacidade) continua permitido.
  const movem = animacoes.filter((a) => Number(a.duracao) > 20 && !["opacity", "visibility"].includes(a.nome));
  assert.deepEqual(movem, [], "sem animação de troca com movimento reduzido: " + JSON.stringify(animacoes));
  ok("movimento reduzido: troca sem animação");

  // ---- arquivo local com o mesmo pacote ----
  const local = join(scratch, "conferência.md");
  await writeFile(local, fonte);
  await page.goto(pathToFileURL(local).href);
  const leu = await leitor.locator("h1").waitFor({ timeout: 6000 }).then(() => true, () => false);
  if (leu) await foto("1440-file-local.png");
  results.push({ case: "file:// com o mesmo pacote (Chromium, não Safari)", status: leu ? "PASS" : "BLOCKED_BY_BROWSER_FILE_ACCESS_TOGGLE" });
} catch (error) {
  failure = error.stack;
} finally {
  await context?.close().catch(() => {});
  server?.close();
  await rm(scratch, { recursive: true, force: true });
}
if (errors.length) failure ||= JSON.stringify(errors);
const relatorio = { engine: "Chromium do Playwright, NÃO Safari", version, extension, evidence, results, errors, pedidosExternos: externos, failure: failure ?? null };
await writeFile(join(evidence, "resultado.json"), JSON.stringify(relatorio, null, 2));
console.log(JSON.stringify(relatorio, null, 2));
if (failure) process.exitCode = 1;
