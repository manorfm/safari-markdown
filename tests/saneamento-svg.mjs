// Saneamento do SVG das figuras (smLimparSvg): nada que o navegador buscaria sai do documento
// inerte sem permissão. Roda as funções reais de extension/leitor.js numa página servida por
// HTTP real (endereço relativo resolve contra essa origem), com vetores do Mermaid do pacote e
// SVG montado à mão, e conta os pedidos de rede por fase:
//   1. sem permissão: todos os vetores inseridos; exige zero pedidos;
//   2. permissão (o "clique"): só a imagem do nó permitida; exige exatamente esse pedido;
//   3. controle negativo: SVG cru, sem saneamento; prova que a contagem enxerga o pedido.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { createServer } from "node:http";

const server = createServer((req, res) => {
  if (req.url === "/pasta/doc.html") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end("<!doctype html><html><body></body></html>"); }
  res.writeHead(404); res.end("");
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const origem = `http://127.0.0.1:${server.address().port}`;
const pagina = origem + "/pasta/doc.html";

const browser = await chromium.launch(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {});
const page = await browser.newPage();
const pedidos = [];
// Tudo o que sai, da própria origem ou de fora, exceto o documento da página.
page.on("request", (r) => { if (/^https?:/.test(r.url()) && r.url() !== pagina) pedidos.push(r.url()); });
await page.route(/ext\.test/, (r) => r.fulfill({ status: 404, body: "" }));
await page.goto(pagina);
await page.addScriptTag({ path: "extension/vendor/mermaid.min.js" });
await page.addScriptTag({ path: "extension/leitor.js" });
// Espera a rede assentar e devolve (e zera) o que foi pedido na fase.
const fase = async () => { await page.waitForTimeout(800); return pedidos.splice(0); };
assert.deepEqual(await fase(), [], "carregar o leitor não pede nada");

const mermaid = {
  imagemNo: 'flowchart LR\n  A@{ img: "https://ext.test/no.png", label: "Imagem", pos: "b", h: 60, constraint: "on" } --> B',
  imagemRelativa: 'flowchart LR\n  A@{ img: "rel/no.png", label: "Imagem", h: 40 } --> B',
  themeCSS: '%%{init: {"themeCSS": ".node rect { fill: url(https://ext.test/a.png); } @import url(https://ext.test/b.css); @font-face{font-family:X;src:url(https://ext.test/f.woff)}"}}%%\nflowchart LR\n A-->B',
  fontFamily: '%%{init: {"fontFamily": "x;} @import url(https://ext.test/e.css);"}}%%\nflowchart LR\n A-->B',
  linkClique: 'flowchart LR\n A-->B\n click A href "https://ext.test/j"',
};
const manuais = {
  imagemXlink: '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><image xlink:href="https://ext.test/x.png" width="10" height="10"/></svg>',
  usoExterno: '<svg xmlns="http://www.w3.org/2000/svg"><use href="https://ext.test/s.svg#a"/><use href="#interno"/></svg>',
  estiloEscapado: '<svg xmlns="http://www.w3.org/2000/svg"><style>.a{background:u\\72l(https://ext.test/m.png)} .b{fill:url(#grad)}</style><rect style="fill:image-set(&quot;https://ext.test/i.png&quot; 1x)" filter="url(https://ext.test/f.svg#f)"/></svg>',
  feImagem: '<svg xmlns="http://www.w3.org/2000/svg"><filter id="f"><feImage href="https://ext.test/fe.png"/></filter></svg>',
  proibidos: '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><img xmlns="http://www.w3.org/1999/xhtml" src="https://ext.test/fo.png"/></foreignObject><script href="https://ext.test/s.js"/></svg>',
  dataImagem: '<svg xmlns="http://www.w3.org/2000/svg"><image href="data:image/png;base64,iVBORw0KGgo=" width="1" height="1"/></svg>',
  imagemRelativaManual: '<svg xmlns="http://www.w3.org/2000/svg"><image href="rel/manual.png" width="10" height="10"/></svg>',
};

// A mesma função de inserção nas três fases.
await page.evaluate(() => {
  globalThis.mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "base", flowchart: { htmlLabels: false } });
  globalThis.__limpar = (marcacao, permitido = () => false) => {
    const svg = new DOMParser().parseFromString(marcacao, "image/svg+xml").documentElement;
    const r = smLimparSvg(svg, permitido);
    const html = new XMLSerializer().serializeToString(svg);
    document.body.append(document.importNode(svg, true));
    return { retiradas: r.retiradas, mantidas: r.mantidas.map(([u]) => u), externos: html.match(/https?:\/\/ext\.test[^"')\s<]*/g) ?? [], relativos: html.match(/rel\/[\w.]+/g) ?? [], dataImagem: html.includes("data:image/png"), interno: html.includes('href="#interno"') || html.includes("url(#grad)") };
  };
});

// ---- fase 1: sem permissão ----
const resultado = await page.evaluate(async ({ mermaid: casos, manuais }) => {
  const saida = {};
  let i = 0;
  for (const [k, src] of Object.entries(casos)) saida[k] = __limpar((await globalThis.mermaid.render("t" + ++i, src)).svg);
  for (const [k, m] of Object.entries(manuais)) saida[k] = __limpar(m);
  return saida;
}, { mermaid, manuais });
const semPermissao = await fase();
assert.deepEqual(semPermissao, [], `pedidos antes da permissão: ${semPermissao}`);

// ---- fase 2: permissão só da imagem do nó ----
resultado.imagemPermitida = await page.evaluate(async (src) => {
  // Com permissão, a imagem do nó fica (e só ela).
  return __limpar((await globalThis.mermaid.render("tp", src)).svg, (u) => u === "https://ext.test/no.png");
}, mermaid.imagemNo);
const comPermissao = await fase();
assert.deepEqual(comPermissao, ["https://ext.test/no.png"], `com permissão, só a imagem permitida: ${comPermissao}`);

// ---- fase 3: controle negativo (absoluto e relativo, na origem HTTP real) ----
await page.evaluate((m) => {
  document.body.insertAdjacentHTML("beforeend", m.imagemXlink.replace("x.png", "controle.png"));
  document.body.insertAdjacentHTML("beforeend", m.imagemRelativaManual.replace("manual.png", "controle.png"));
}, manuais);
const controle = await fase();
await browser.close();
await new Promise((r) => server.close(r));
assert.deepEqual(controle.sort(), [origem + "/pasta/rel/controle.png", "https://ext.test/controle.png"].sort(), `controle negativo: SVG cru seria buscado (${controle})`);

const sem = (k) => assert.deepEqual(resultado[k].externos.filter((u) => !/ext\.test\/j$/.test(u)), [], `${k}: sobrou ${resultado[k].externos}`);
for (const k of ["imagemNo", "themeCSS", "fontFamily", "imagemXlink", "usoExterno", "estiloEscapado", "feImagem", "proibidos"]) sem(k);
assert.ok(resultado.imagemNo.retiradas.includes("https://ext.test/no.png"), "imagem do nó entra na lista de consentimento");
assert.ok(resultado.imagemRelativa.retiradas.some((u) => u.endsWith("rel/no.png")), "endereço relativo do Mermaid retido");
assert.ok(resultado.imagemRelativaManual.retiradas.some((u) => u.endsWith("rel/manual.png")) && !resultado.imagemRelativaManual.relativos.length, "endereço relativo manual retido e fora do SVG");
assert.ok(resultado.usoExterno.interno && resultado.estiloEscapado.interno, "referências internas (#id) preservadas");
assert.ok(resultado.dataImagem.dataImagem, "imagem embutida (data:image) preservada");
assert.deepEqual(resultado.imagemPermitida.mantidas, ["https://ext.test/no.png"], "com permissão a imagem fica");
console.log(JSON.stringify({ ok: true, casos: Object.keys(resultado).length, origem, fases: { semPermissao, comPermissao, controle } }, null, 1));
