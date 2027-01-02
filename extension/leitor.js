import { language, uiText } from "./i18n.js";

// Leitor de figuras dentro da própria aba (ShadowRoot do content script).
// Porta da prévia aprovada (preview/app.js): código com cópia e realce,
// Mermaid e Vega-Lite com vista de código no mesmo quadro, tabela↔gráfico, imagens e dados
// externos só com permissão, sumário, três estilos, tema e movimento.
// Esta camada NÃO interpreta Markdown: recebe o DOM já filtrado por safeDocument().
// As bibliotecas das figuras vêm do pacote e só entram quando o documento tem a figura.

const SM_API = globalThis.browser || globalThis.chrome;
const SM_ESTILOS = { editorial: uiText("Editorial técnico"), documentacao: uiText("Documentação"), livro: uiText("Livro") };
const SM_TEMAS = { sistema: uiText("Sistema"), claro: uiText("Claro"), escuro: uiText("Escuro") };
const SM_LINGUAGENS = {
  ts: "TypeScript", typescript: "TypeScript", js: "JavaScript", javascript: "JavaScript",
  tsx: "TSX", jsx: "JSX",
  bash: "Terminal", sh: "Terminal", shell: "Terminal", shellscript: "Terminal", zsh: "Terminal",
  rust: "Rust", rs: "Rust", python: "Python", py: "Python", yaml: "YAML", yml: "YAML",
  go: "Go", golang: "Go", swift: "Swift", toml: "TOML", diff: "Diff", patch: "Diff",
  json: "JSON", jsonc: "JSONC", json5: "JSON5", jsonl: "JSONL", ndjson: "JSONL",
};
const SM_CLASSES_REALCE = new Set(["comment", "keyword", "string", "constant", "json-key", "json-literal", "symbol", "deleted"]);
const SM_SAIDA = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const SM_RE_IMAGEM = /^\[imagem bloqueada: (\S+) \| ([\s\S]*)\]$/;
const SM_ALERTAS = { NOTE: uiText("Nota"), TIP: uiText("Dica"), IMPORTANT: uiText("Importante"), WARNING: uiText("Atenção"), CAUTION: uiText("Cuidado") };

function smEl(tag, attrs = {}, ...filhos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const f of filhos) if (f != null) n.append(f);
  return n;
}

export function smRealcarCodigo(article) {
  const codes = [...article.querySelectorAll("pre > code[class^='language-']")];
  if (!codes.length) return Promise.resolve();
  const blocos = codes.map((code) => ({
    codigo: code.textContent,
    linguagem: code.className.slice("language-".length).toLowerCase(),
  }));
  // O processo da extensão faz o trabalho fora do sandbox da página.
  return SM_API.runtime.sendMessage({ type: "realce", blocos }).then((result) => {
    codes.forEach((code, index) => {
      const linhas = result?.tokens?.[index];
      const { codigo } = blocos[index];
      if (!linhas || !code.isConnected || code.textContent !== codigo) return;
      const realcado = code.ownerDocument.createDocumentFragment();
      const quebras = codigo.match(/\r\n|[\r\n]/g) ?? [];
      linhas.forEach((linha, i) => {
        if (i) realcado.append(quebras[i - 1] ?? "\n");
        for (const [text, classe] of linha) {
          if (!SM_CLASSES_REALCE.has(classe)) {
            realcado.append(text);
            continue;
          }
          const token = code.ownerDocument.createElement("span");
          token.className = `sm-tk sm-tk--${classe}`;
          token.textContent = text;
          realcado.append(token);
        }
      });
      if (realcado.textContent === codigo) code.replaceChildren(realcado);
    });
  }).catch(() => {});
}

// Desenhos constantes deste arquivo (nunca conteúdo do documento), montados por createElementNS.
const SM_DESENHOS = {
  copiar: [["rect", { x: 6.5, y: 6.5, width: 10, height: 10, rx: 2 }], ["path", { d: "M13.5 6.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v7A1.5 1.5 0 0 0 5 13.5h1.5" }]],
  ok: [["path", { d: "m4.5 10.5 3.5 3.5 7.5-8" }]],
  ampliar: [["path", { d: "M11.5 3.5h5v5M8.5 16.5h-5v-5M16.5 3.5l-5.5 5.5M3.5 16.5 9 11" }]],
  fonte: [["path", { d: "m7 6-4 4 4 4M13 6l4 4-4 4" }]],
  grafico: [["path", { d: "M3.5 16.5h13M6 13.5v-4M10 13.5v-8M14 13.5v-6" }]],
  tabela: [["rect", { x: 3.5, y: 4.5, width: 13, height: 11, rx: 1.5 }], ["path", { d: "M3.5 8.5h13M3.5 12h13M8 8.5v7" }]],
  diagrama: [["rect", { x: 2.75, y: 7.75, width: 4.5, height: 4.5, rx: 1 }], ["rect", { x: 12.75, y: 3.25, width: 4.5, height: 4.5, rx: 1 }], ["rect", { x: 12.75, y: 12.25, width: 4.5, height: 4.5, rx: 1 }], ["path", { d: "M7.25 10h2.25M9.5 5.5v9M9.5 5.5h3.25M9.5 14.5h3.25" }]],
  externo: [["path", { d: "M10 3.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM3.5 10h13M10 3.5c1.8 2 2.6 4.1 2.6 6.5S11.8 14.5 10 16.5M10 3.5C8.2 5.5 7.4 7.6 7.4 10s.8 4.5 2.6 6.5" }]],
  ajustes: [["path", { d: "M3 6h9M15 6h2M3 14h2M8 14h9" }], ["circle", { cx: 13.5, cy: 6, r: 1.9 }], ["circle", { cx: 6.5, cy: 14, r: 1.9 }]],
  voltar: [["path", { d: "M8.5 5 3.5 10l5 5M4 10h12.5" }]],
};
function smIcone(nome) {
  const NS = "http://www.w3.org/2000/svg";
  const t = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 20 20", "aria-hidden": "true", fill: "none", stroke: "currentColor", "stroke-width": "1.5", "stroke-linecap": "round", "stroke-linejoin": "round" }))
    t.setAttribute(k, v);
  for (const [tag, attrs] of SM_DESENHOS[nome]) {
    const p = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, String(v));
    t.append(p);
  }
  return t;
}

function smHost(url) {
  try { return new URL(url).host || url; } catch { return url; }
}

function smMotivo(e) {
  // O carregador do Vega lança "503Service Unavailable" (status e texto colados).
  const m = String(e?.message ?? e).match(/(?:^|\D)([45]\d\d)(?!\d)/);
  return m ? uiText("o servidor respondeu $1", m[1]) : uiText("a rede não respondeu");
}
function smNumero(t) {
  const s = t.trim().replace(/\s/g, "");
  if (!/^-?[\d.,]+%?$/.test(s)) return null;
  const n = Number(s.replace(/%$/, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

// Referências que o navegador buscaria ao inserir um SVG na página. Roda no documento inerte do
// DOMParser, antes de qualquer nó entrar na página (lá nada é buscado). Ficam só as referências
// internas (#id) e imagens embutidas (data:image); <image> externo fica se já tem permissão, e o
// resto é retirado. CSS com url(), image-set() ou @import perde o recurso (não há uso legítimo
// num diagrama). Devolve os endereços retirados e as imagens mantidas.
const SM_ATRIBUTOS_URL = new Set(["href", "xlink:href", "src", "srcset", "poster", "data", "background"]);
const SM_ELEMENTOS_PROIBIDOS = new Set(["script", "foreignobject", "iframe", "object", "embed", "audio", "video", "link", "meta"]);
function smRefInterna(v) {
  const s = v.trim();
  return s === "" || s.startsWith("#") || /^data:image\//i.test(s);
}
function smLimparCss(css) {
  const t = css.replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff) || 0xfffd))
    .replace(/\\(.)/g, "$1");
  if (!/url\s*\(|image-set|cross-fade|@import|@font-face/i.test(t)) return css;
  return t.replace(/@import[^;]*;?/gi, "").replace(/@font-face\s*\{[^}]*\}/gi, "")
    .replace(/(?:-webkit-)?(?:image-set|cross-fade)\s*\((?:[^()]|\([^()]*\))*\)/gi, "none")
    .replace(/url\s*\(\s*(["']?)(.*?)\1\s*\)/gi, (todo, _, alvo) => (alvo.trim().startsWith("#") ? todo : "none"));
}
function smMarcarImagemSvg(el) {
  const r = el.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "rect");
  for (const k of ["x", "y", "width", "height", "transform"]) if (el.hasAttribute(k)) r.setAttribute(k, el.getAttribute(k));
  r.setAttribute("rx", "4");
  r.setAttribute("class", "sm-imagem-ausente");
  el.replaceWith(r);
}
function smLimparSvg(svg, resolver, permitido) {
  const retiradas = [], mantidas = [];
  for (const el of [svg, ...svg.querySelectorAll("*")]) {
    if (el !== svg && !svg.contains(el)) continue; // já saiu com um ancestral removido
    const nome = el.localName.toLowerCase();
    if (SM_ELEMENTOS_PROIBIDOS.has(nome)) { el.remove(); continue; }
    if (nome === "style") { el.textContent = smLimparCss(el.textContent); continue; }
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase();
      if (n.startsWith("on")) { el.removeAttribute(a.name); continue; }
      if (nome === "a" && (n === "href" || n === "xlink:href")) {
        if (/^\s*(javascript|data|vbscript):/i.test(a.value)) el.removeAttribute(a.name);
        continue;
      }
      if (SM_ATRIBUTOS_URL.has(n)) {
        if (smRefInterna(a.value)) continue;
        const url = resolver(a.value);
        if (nome === "image" && url && permitido(url)) { mantidas.push([url, el]); continue; }
        el.removeAttribute(a.name);
        if (url) retiradas.push(url);
        if (nome === "image") {
          // Lugar da imagem marcado, do mesmo tamanho: o diagrama não muda de forma.
          smMarcarImagemSvg(el);
          break;
        }
      } else if (/url\s*\(|image-set|@import|\\/i.test(a.value)) a.value = smLimparCss(a.value);
    }
  }
  return { retiradas: [...new Set(retiradas)], mantidas };
}

// Bibliotecas e fontes do pacote: pedidas uma vez por documento ao processo da extensão.
const smBibliotecas = new Map();
function smBiblioteca(nome) {
  if (!smBibliotecas.has(nome))
    smBibliotecas.set(nome, SM_API.runtime.sendMessage({ type: "biblioteca", nome }).then(async (r) => {
      if (!r || r.error) throw new Error(r?.error || uiText("biblioteca indisponível"));
      // O processo devolve a lista fixa apenas para reader.html, sob script-src 'self'.
      for (const arquivo of r.arquivos ?? []) {
        await new Promise((resolve, reject) => {
          const script = smEl("script", { src: SM_API.runtime.getURL(arquivo) });
          script.addEventListener("load", () => { script.remove(); resolve(); }, { once: true });
          script.addEventListener("error", () => {
            script.remove();
            reject(new Error(uiText("biblioteca indisponível")));
          }, { once: true });
          document.head.append(script);
        });
      }
    }).catch((e) => { smBibliotecas.delete(nome); throw e; }));
  return smBibliotecas.get(nome);
}
let smFontesProntas;
function smFontes() {
  // FontFace a partir dos bytes do pacote: não depende do CSP da página nem expõe arquivos dela.
  smFontesProntas ??= SM_API.runtime.sendMessage({ type: "fontes" }).then((r) => {
    if (!r || r.error) return;
    for (const f of r.faces) {
      const bin = atob(f.dados);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const face = new FontFace(f.familia, bytes, { style: f.estilo, weight: f.peso, unicodeRange: f.faixa, display: "swap" });
      document.fonts.add(face);
      face.load().catch(() => {});
    }
  }).catch(() => {});
  return smFontesProntas;
}

export function smCriarSuporteLeitor() {
  const raiz = document.createElement("safari-markdown-reader");
  raiz.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:block;overflow:auto";
  return { raiz, sombra: raiz.attachShadow({ mode: "open" }) };
}

export function smEstilosLeitor(css, nativeControls = false) {
  const shadowStyles = css.replace(
    /:root((?:\[[^\]]+\])*)((?::not\([^)]*\))*)/g,
    (_, attrs, nots) => ":host" + (attrs || nots ? "(" + attrs + nots + ")" : ""),
  ).replace(/\bhtml\s*\{/g, ":host {");
  if (!nativeControls) return shadowStyles;
  // Ações nativas permanecem disponíveis em páginas que bloqueiam callbacks.
  return shadowStyles.replace(
    /:host\(((?:\[data-(?:tema|estilo)="[\w-]+"\]|:not\(\[data-(?:tema|estilo)="[\w-]+"\]\))+?)\)/g,
    (_, selectors) => ".sm-shell" + selectors.replace(
      /(:not\()?\[data-(tema|estilo)="([\w-]+)"\]\)?/g,
      (_, negated, group, value) => {
        const checked = `:has(input[name="sm-${group}"][value="${value}"]:checked)`;
        return negated ? `:not(${checked})` : checked;
      },
    ),
  );
}

function smAplicarPreferencias(raiz, preferencias) {
  raiz.dataset.estilo = Object.hasOwn(SM_ESTILOS, preferencias?.estilo) ? preferencias.estilo : "editorial";
  raiz.dataset.tema = Object.hasOwn(SM_TEMAS, preferencias?.tema) ? preferencias.tema : "sistema";
  if (preferencias?.movimento === "reduzido" || preferencias?.movimento === "normal") {
    raiz.dataset.movimento = preferencias.movimento;
  }
}

function smControlesLeitura(raiz, movimento) {
  function grupo(nome, rotulo, opcoes) {
    return smEl("fieldset", { class: "seg", "data-grupo": nome }, smEl("legend", { text: rotulo }),
      ...Object.entries(opcoes).map(([valor, texto]) => smEl("label", {},
        smEl("input", { type: "radio", name: "sm-" + nome, value: valor, checked: valor === raiz.dataset[nome] }),
        smEl("span", { text: texto }))));
  }
  return [
    grupo("estilo", uiText("Estilo"), SM_ESTILOS),
    grupo("tema", uiText("Tema"), SM_TEMAS),
    movimento && smEl("label", { class: "interruptor" }, movimento, smEl("span", { text: uiText("Reduzir movimento") })),
  ];
}

// Monta a leitura completa dentro de `raiz` (o elemento hospedeiro) e `sombra` (seu ShadowRoot).
// Devolve o que o content script precisa para navegação e foco.
export function smMontarLeitor({ raiz, sombra, fragmento, original, explicacao, preferencias, baseURL = location.href, nativeControls = false, aoFechar, aoCorrigir, aoRestaurar, aoPreferir, arquivo, imagemLocal, tituloDocumento, painelVault }) {
  const obterImagemComoBlob = !baseURL || location.protocol.endsWith("-extension:");
  const reduzSO = matchMedia("(prefers-reduced-motion: reduce)");
  const escuroSO = matchMedia("(prefers-color-scheme: dark)");
  const renderizadores = new Set();
  // Consentimento: cada endereço guarda todos os que dependem dele (várias figuras podem usar o
  // mesmo) e o estado real: bloqueado → carregando → carregado | falhou. Permissão não é carga.
  const externos = new Map();
  const permitidos = new Set();
  const cargas = new Map(); // dados de gráfico já pedidos: um pedido por endereço, por leitura
  const recursosLocais = new AbortController();
  const imagensLocais = new Map();
  function resolverRecurso(endereco) {
    try {
      const url = new URL(endereco.trim(), baseURL ?? undefined);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
    } catch {
      return null;
    }
  }
  function obterImagemLocal(url) {
    if (!imagensLocais.has(url)) {
      // No importador, só um recurso autorizado chega aqui. O CSP conserva bloqueadas
      // as referências diretas que bibliotecas ou SVGs possam criar.
      const carga = fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: recursosLocais.signal })
        .then((resposta) => {
          if (!resposta.ok) throw new Error(uiText("Falha ao obter imagem."));
          return resposta.blob();
        })
        .then((imagem) => {
          if (recursosLocais.signal.aborted) throw new Error(uiText("Leitor fechado."));
          return URL.createObjectURL(imagem);
        })
        .catch((erro) => { imagensLocais.delete(url); throw erro; });
      imagensLocais.set(url, carga);
    }
    return imagensLocais.get(url);
  }
  function registrarExterno(url, tipo, descricao, consumidor) {
    let x = externos.get(url);
    if (!x) externos.set(url, (x = { host: smHost(url), tipo, descricoes: new Set(), consumidores: new Set(), estado: "carregando", detalhe: "" }));
    if (descricao) x.descricoes.add(descricao);
    if (consumidor) x.consumidores.add(consumidor);
    agendarExternos();
  }
  const estadoExterno = (url) => (permitidos.has(url) ? externos.get(url)?.estado ?? "carregando" : "bloqueado");
  function marcarExterno(url, estado, detalhe = "") {
    const x = externos.get(url);
    if (!x || (x.estado === estado && x.detalhe === detalhe)) return;
    x.estado = estado;
    x.detalhe = detalhe;
    agendarExternos();
    for (const ver of [...esperasExternos]) ver();
  }
  // Quem espera um conjunto de endereços sair de "carregando" (ver externosAssentados).
  const esperasExternos = new Set();
  let externosAgendado = false;
  function agendarExternos() {
    if (externosAgendado) return;
    externosAgendado = true;
    queueMicrotask(() => { externosAgendado = false; atualizarExternos(); });
  }
  const temporizadores = new WeakMap();
  let seqDiagrama = 0, seqTabela = 0, seqVista = 0;
  const $ = (s) => sombra.querySelector(s);

  smAplicarPreferencias(raiz, preferencias);

  // ---------------- moldura ----------------
  const anuncioEl = smEl("div", { class: "sr-only", "aria-live": "polite" });
  const titulo = smEl("span", { class: "barra__titulo", text: "" });
  const voltar = [smIcone("voltar"), smEl("span", { class: "barra__rotulo", text: uiText("Voltar à página") })];
  const fechar = nativeControls
    ? smEl("label", { class: "botao barra__voltar sm-native-toggle" },
      smEl("input", { type: "checkbox", class: "sm-native-input sm-native-close", "aria-label": uiText("Voltar à página") }), ...voltar)
    : smEl("button", { type: "button", class: "botao barra__voltar", "aria-label": uiText("Voltar à página") }, ...voltar);
  const verFonte = nativeControls
    ? smEl("label", { class: "botao sm-native-toggle" },
      smEl("input", { type: "checkbox", class: "sm-native-input sm-native-source", "aria-label": uiText("Ver fonte") }),
      smEl("span", { class: "sm-native-source-label", text: uiText("Ver fonte") }),
      smEl("span", { class: "sm-native-reading-label", text: uiText("Ver leitura") }))
    : smEl("button", { type: "button", class: "botao", "aria-pressed": "false", text: uiText("Ver fonte") });
  const abrirAjustes = nativeControls
    ? smEl("summary", { class: "barra__ajustes" }, smIcone("ajustes"), uiText("Leitura"))
    : smEl("button", { type: "button", class: "barra__ajustes", "aria-expanded": "false", "aria-controls": "sm-ajustes" }, smIcone("ajustes"), uiText("Leitura"));
  const movimento = smEl("input", { type: "checkbox", role: "switch" });
  const botaoExternos = smEl("button", { type: "button", class: "externos", "aria-haspopup": "dialog", hidden: true }, smEl("span", { class: "externos__ponto", "aria-hidden": "true" }), smEl("span", { class: "externos__rotulo", text: uiText("Recursos externos") }));
  const ajustes = smEl("div", { class: "ajustes", id: "sm-ajustes" },
    ...smControlesLeitura(raiz, nativeControls ? null : movimento),
    nativeControls ? null : botaoExternos);
  const painel = nativeControls
    ? smEl("details", { class: "barra__menu sm-native-settings" }, abrirAjustes, ajustes)
    : smEl("div", { class: "barra__menu" }, abrirAjustes, ajustes);
  const barra = smEl("header", { class: "barra" }, smEl("div", { class: "barra__linha" },
    fechar,
    smEl("p", { class: "barra__doc" }, smEl("span", { class: "barra__marca", text: "Safari Markdown" }), titulo),
    smEl("nav", { class: "barra__acoes", "aria-label": uiText("Leitor Markdown") }, verFonte, painel)));
  const estado = smEl("span", { role: "status", class: "sm-aviso__estado", text: explicacao || "" });
  const corrigir = smEl("button", { type: "button", class: "botao botao--fino", text: uiText("Corrigir interpretação") });
  const restaurar = smEl("button", { type: "button", class: "botao botao--fino", text: uiText("Restaurar fonte") });
  if (!nativeControls) ajustes.append(smEl("div", { class: "sm-aviso__acoes" }, corrigir, restaurar,
    arquivo && smEl("a", { class: "botao botao--fino", href: arquivo.url, download: arquivo.nome, text: uiText("Baixar bytes originais") })));
  const aviso = smEl("p", { class: "sm-aviso" }, estado);
  const doc = smEl("article", { class: "sm-doc" });
  const sumario = smEl("nav", { class: "sumario", "aria-label": uiText("Neste documento"), hidden: true });
  const main = smEl("main", { tabindex: "-1" }, doc);
  if (painelVault) {
    main.classList.add("sm-vault-main");
    main.append(smEl("aside", { class: "sm-vault-sidebar" }, painelVault));
  }
  const pagina = smEl("div", { class: painelVault ? "pagina pagina--vault" : "pagina" }, sumario, main);
  const bruto = smEl("pre", { class: "sm-fonte sm-fonte--doc", tabindex: "0", "aria-label": uiText("Markdown recebido"), hidden: !nativeControls });
  bruto.textContent = original;

  // Diálogos
  const fecharBotao = (texto, forte) => smEl("button", { type: "button", class: forte ? "botao botao--forte" : "botao", "data-fechar": true, text: texto });
  const zoomValor = smEl("output", { class: "dialogo__zoom", text: "100%" });
  const palco = smEl("div", { class: "dialogo__palco", tabindex: "0", "aria-label": uiText("Diagrama; use as setas para rolar") });
  const dlgDiagrama = smEl("dialog", { class: "dialogo dialogo--diagrama", "aria-labelledby": "sm-dlg-diagrama" },
    smEl("div", { class: "dialogo__cabeca" }, smEl("h2", { id: "sm-dlg-diagrama", text: uiText("Diagrama ampliado") }),
      smEl("div", { class: "dialogo__acoes" },
        smEl("button", { type: "button", class: "botao", "data-zoom": "-1", "aria-label": uiText("Diminuir"), text: "−" }), zoomValor,
        smEl("button", { type: "button", class: "botao", "data-zoom": "1", "aria-label": uiText("Aumentar"), text: "+" }),
        smEl("button", { type: "button", class: "botao", "data-zoom": "0", text: uiText("Ajustar") }), fecharBotao(uiText("Fechar"), true))),
    palco);
  const listaExternos = smEl("ul", { class: "lista-externos" });
  const permitirTodos = smEl("button", { type: "button", class: "botao botao--forte", text: uiText("Carregar todos") });
  const dlgExternos = smEl("dialog", { class: "dialogo dialogo--externos", "aria-labelledby": "sm-dlg-externos" },
    smEl("div", { class: "dialogo__corpo" },
      smEl("h2", { id: "sm-dlg-externos", text: uiText("Recursos de fora do documento") }),
      smEl("p", { text: uiText("Este documento aponta para endereços externos. Carregar revela a esses sites que você abriu o documento (endereço IP e horário). Sem permissão, o texto alternativo e a fonte continuam na página.") }),
      listaExternos,
      smEl("p", { class: "dica", text: uiText("A permissão vale só para esta leitura. Ao recarregar ou navegar, volta a ser pedida.") }),
      smEl("div", { class: "dialogo__rodape" }, fecharBotao(uiText("Manter bloqueados")), permitirTodos)));

  const shell = smEl("section", { class: "sm-shell", lang: language }, barra, aviso, pagina, bruto, anuncioEl, dlgDiagrama, dlgExternos);
  sombra.append(shell);
  smFontes();

  function abrirTrecho(hash, busca = "") {
    if (!raiz.isConnected || raiz.hidden) return;
    soltarAncora?.();
    let titulo;
    try { titulo = hash && sombra.getElementById(decodeURIComponent(hash.slice(1))); }
    catch {} // Um fragmento inválido não interrompe a leitura.
    if (busca) {
      const normalizar = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ");
      const termo = normalizar(busca);
      let noTrecho = !titulo;
      for (const bloco of doc.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,pre,td,dt,dd")) {
        if (bloco === titulo) noTrecho = true;
        else if (noTrecho && titulo && /^H[1-6]$/.test(bloco.tagName)) break;
        if (noTrecho && normalizar(bloco.textContent).includes(termo)) {
          bloco.scrollIntoView({ block: "center" });
          return;
        }
      }
    }
    if (titulo) titulo.scrollIntoView({ block: "start" });
    else if (!hash) raiz.scrollTop = 0;
  }
  const navegarTrecho = () => abrirTrecho(location.hash);
  shell.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest("a[href]");
    if (!anchor || anchor.target === "_blank") return;
    const destination = new URL(anchor.href);
    if (destination.origin === location.origin && destination.pathname === location.pathname &&
        destination.search === location.search && destination.hash) {
      // Preserva o histórico nativo, inclusive ao clicar de novo na mesma âncora.
      requestAnimationFrame(navegarTrecho);
    }
  });

  // ---------------- utilidades ----------------
  function anunciar(texto) {
    anuncioEl.textContent = "";
    setTimeout(() => (anuncioEl.textContent = texto), 30);
  }
  const movimentoReduzido = () => raiz.dataset.movimento === "reduzido" || (raiz.dataset.movimento !== "normal" && reduzSO.matches);
  const temaEfetivo = () => (raiz.dataset.tema === "sistema" ? (escuroSO.matches ? "escuro" : "claro") : raiz.dataset.tema);
  const sonda = smEl("span", { "aria-hidden": "true" });
  sonda.style.position = "absolute";
  sonda.style.visibility = "hidden";
  const tela = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  function cor(variavel) {
    if (!sonda.isConnected) shell.append(sonda);
    sonda.style.color = `var(${variavel})`;
    tela.clearRect(0, 0, 1, 1);
    tela.fillStyle = getComputedStyle(sonda).color;
    tela.fillRect(0, 0, 1, 1);
    const [r, g, b] = tela.getImageData(0, 0, 1, 1).data;
    return "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  const fonteUI = () => getComputedStyle(raiz).getPropertyValue("--sm-fonte-ui").trim();

  // ---------------- código ----------------
  async function copiarTexto(fonte, pre) {
    try {
      await navigator.clipboard.writeText(fonte);
      return true;
    } catch {
      const sel = sombra.getSelection?.() || getSelection();
      const r = document.createRange();
      r.selectNodeContents(pre);
      sel.removeAllRanges();
      sel.addRange(r);
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      if (ok) sel.removeAllRanges();
      return ok;
    }
  }
  function blocoCodigo(pre) {
    const fonte = pre.textContent;
    let ling = pre.querySelector("code")?.className.match(/^language-([\w+-]+)$/)?.[1]?.toLowerCase() ?? null;
    // Aplica a mesma faixa de tamanho do realce a objetos e arrays JSON sem rótulo.
    if (ling === null && fonte.length <= 16_384 && /^\s*[\[{]/.test(fonte)) {
      try {
        JSON.parse(fonte);
        ling = "json";
      } catch { /* O bloco pode ser código sem uma linguagem identificável. */ }
    }
    const nome = Object.hasOwn(SM_LINGUAGENS, ling) ? SM_LINGUAGENS[ling] : ling?.toUpperCase() ?? uiText("Código");
    const rotulo = smEl("span", { class: "sm-codigo__copiar-rotulo", text: uiText("Copiar") });
    const botao = smEl("button", { type: "button", class: "sm-copiar", "aria-label": uiText("Copiar código $1", nome) }, smIcone("copiar"), rotulo);
    const novoPre = smEl("pre", { tabindex: "0", "aria-label": uiText("Código $1", nome) },
      smEl("code", { class: ling ? `language-${ling}` : null, text: fonte }));
    const fig = smEl("figure", { class: "sm-codigo" },
      smEl("figcaption", { class: "sm-codigo__barra" }, smEl("span", { class: "sm-codigo__titulo", text: nome }), botao), novoPre);
    botao.addEventListener("click", async () => {
      const ok = await copiarTexto(fonte, novoPre);
      botao.dataset.estado = ok ? "copiado" : "falhou";
      botao.replaceChild(smIcone(ok ? "ok" : "copiar"), botao.firstChild);
      rotulo.textContent = ok ? "Copiado" : "Selecionado: use ⌘C";
      anunciar(ok ? uiText("Código copiado.") : uiText("Não foi possível copiar. O código está selecionado; use Command C."));
      clearTimeout(temporizadores.get(botao));
      temporizadores.set(botao, setTimeout(() => {
        delete botao.dataset.estado;
        botao.replaceChild(smIcone("copiar"), botao.firstChild);
        rotulo.textContent = uiText("Copiar");
      }, 2200));
    });
    return fig;
  }

  // ---------------- figuras: uma figura, duas vistas, uma ativa ----------------
  function botaoIcone(desenho, dica, attrs = {}) {
    return smEl("button", { type: "button", class: "sm-icone", "data-dica": dica, "aria-label": dica, ...attrs }, desenho);
  }
  function botaoCopiarIcone(fonte, pre, nome) {
    const dica = uiText("Copiar código $1", nome);
    const b = botaoIcone(smIcone("copiar"), dica);
    b.addEventListener("click", async () => {
      const ok = await copiarTexto(fonte, pre);
      b.dataset.estado = ok ? "copiado" : "falhou";
      b.replaceChildren(smIcone(ok ? "ok" : "copiar"));
      b.dataset.dica = ok ? "Copiado" : "Selecionado: use ⌘C";
      anunciar(ok ? uiText("Código copiado.") : uiText("Não foi possível copiar. O código está selecionado; use Command C."));
      clearTimeout(temporizadores.get(b));
      temporizadores.set(b, setTimeout(() => { delete b.dataset.estado; b.replaceChildren(smIcone("copiar")); b.dataset.dica = dica; }, 2200));
    });
    return b;
  }
  function painelFonte(fonte, rotulo) {
    return smEl("pre", { class: "sm-fonte", tabindex: "0", "aria-label": rotulo }, smEl("code", { text: fonte.replace(/\n$/, "") }));
  }
  function falha(fig, mensagem, fonte, rotuloFonte) {
    fig.replaceChildren(
      smEl("div", { class: "sm-falha", role: "note" },
        smEl("p", { class: "sm-falha__titulo", text: mensagem }),
        smEl("p", { class: "sm-falha__texto", text: uiText("A fonte do bloco segue abaixo, sem alteração.") })),
      painelFonte(fonte, rotuloFonte));
  }
  function vistaCodigo(fonte, rotulo) {
    const pre = smEl("pre", { class: "sm-vista-codigo", tabindex: "0", "aria-label": rotulo, hidden: true }, smEl("code", { text: fonte.replace(/\n$/, "") }));
    pre.addEventListener("scroll", () => pre.toggleAttribute("data-rolado", pre.scrollTop > 0), { passive: true });
    return pre;
  }
  function alternadorDeVistas({ vistas, principal, alternativa, ferramentas, rotulos, aoTrocar }) {
    const id = "sm-vista-" + ++seqVista;
    vistas.id = id;
    const comando = botaoIcone(smIcone(rotulos.principal.icone), rotulos.principal.dica, { "aria-controls": id, "data-comando": "vista" });
    let naAlternativa = false;
    const aplicar = (alternar) => {
      naAlternativa = alternar;
      const r = alternar ? rotulos.alternativa : rotulos.principal;
      const sai = alternar ? principal : alternativa, entra = alternar ? alternativa : principal;
      vistas.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      if (alternar) {
        // O quadro guarda a altura da vista principal: o texto abaixo não pula na troca.
        const altura = vistas.offsetHeight;
        vistas.style.minHeight = altura + "px";
        if (entra.classList.contains("sm-vista-codigo")) {
          entra.style.maxHeight = Math.max(0, altura - parseFloat(getComputedStyle(entra).marginTop || 0)) + "px";
          entra.scrollTop = 0;
          entra.toggleAttribute("data-rolado", false);
        }
      } else vistas.style.minHeight = "";
      sai.hidden = true;
      entra.hidden = false;
      comando.replaceChildren(smIcone(r.icone));
      comando.dataset.dica = r.dica;
      comando.setAttribute("aria-label", r.dica);
      comando.toggleAttribute("data-alternativa", alternar);
      comando.classList.remove("sm-sem-dica");
      aoTrocar?.(alternar);
      if (!movimentoReduzido()) entra.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
      anunciar(r.anuncio);
    };
    comando.addEventListener("click", () => aplicar(!naAlternativa));
    ferramentas.append(comando);
    return { emAlternativa: () => naAlternativa };
  }

  // ---- Mermaid ----
  function blocoMermaid(fonte) {
    const arte = smEl("div", { class: "sm-diagrama__arte", role: "img", "aria-label": uiText("Diagrama em preparo") }, smEl("p", { class: "sm-espera", text: uiText("Desenhando diagrama…") }));
    const codigo = vistaCodigo(fonte, uiText("Código do diagrama Mermaid"));
    const vistas = smEl("div", { class: "sm-vistas" }, arte, codigo);
    const ferramentas = smEl("div", { class: "sm-ferramentas", role: "group", "aria-label": "Diagrama" });
    const ampliar = botaoIcone(smIcone("ampliar"), uiText("Ampliar diagrama"), { disabled: true, "aria-haspopup": "dialog" });
    const copiarCodigo = botaoCopiarIcone(fonte, codigo, "Mermaid");
    ferramentas.append(ampliar);
    const quadro = smEl("div", { class: "sm-quadro sm-diagrama__quadro" }, ferramentas, vistas);
    const fig = smEl("figure", { class: "sm-diagrama sm-larga" }, quadro);
    ampliar.addEventListener("click", () => abrirDiagrama(arte.querySelector("svg"), ampliar, quadro));
    let redesenharNaVolta = false, medirNaVolta = false;
    const urlsDiagrama = new Set();
    // Imagem que o documento pede no diagrama: o desenho sai sem ela, com o lugar marcado, e o
    // aviso abaixo do quadro diz de onde viria e como permitir (ou que falhou e como tentar de novo).
    const avisoImagens = () => {
      fig.querySelector(".sm-externo-aviso")?.remove();
      const falhas = [...urlsDiagrama].filter((u) => estadoExterno(u) === "falhou");
      const bloqueadas = [...urlsDiagrama].filter((u) => estadoExterno(u) === "bloqueado");
      const urls = falhas.length ? falhas : bloqueadas;
      if (!urls.length || !fig.contains(quadro)) return;
      const h = smHost(urls[0]);
      quadro.after(falhas.length
        ? avisoExterno({ urls, classe: "sm-externo-aviso", titulo: uiText("A imagem de $1 não carregou", h), texto: uiText("O diagrama aparece com o lugar da imagem marcado."), rotulo: uiText("Tentar de novo") })
        : avisoExterno({ urls, classe: "sm-externo-aviso", titulo: urls.length > 1 ? uiText("Imagens externas não carregadas") : uiText("Imagem externa não carregada"), texto: uiText("O diagrama aparece com o lugar da imagem marcado. Sem permissão, nada é pedido a $1.", h), rotulo: urls.length > 1 ? uiText("Carregar imagens ($1)", urls.length) : uiText("Carregar imagem de $1", h) }));
    };
    const alternador = alternadorDeVistas({
      vistas, principal: arte, alternativa: codigo, ferramentas,
      rotulos: {
        principal: { icone: "fonte", dica: uiText("Ver código"), anuncio: uiText("Mostrando o diagrama.") },
        alternativa: { icone: "diagrama", dica: uiText("Ver diagrama"), anuncio: uiText("Mostrando o código do diagrama, pronto para copiar.") },
      },
      aoTrocar: (alt) => {
        (alt ? ampliar : copiarCodigo).replaceWith(alt ? copiarCodigo : ampliar);
        const dica = fig.querySelector(".sm-dica-rolar");
        if (dica) dica.style.visibility = alt ? "hidden" : "";
        if (!alt && redesenharNaVolta) { redesenharNaVolta = false; desenhar(); }
        else if (!alt && medirNaVolta) { medirNaVolta = false; medir(); }
      },
    });
    // Largura só se mede com a arte à vista; desenhada por trás do código, mede na volta.
    const medir = () => {
      const novo = arte.querySelector("svg");
      if (!novo) return;
      const larguraNatural = novo.viewBox.baseVal?.width || 0;
      novo.style.minWidth = larguraNatural ? `${Math.round(larguraNatural * 0.8)}px` : "";
      const transborda = larguraNatural * 0.8 > arte.clientWidth;
      arte.tabIndex = transborda ? 0 : -1;
      fig.querySelector(".sm-dica-rolar")?.remove();
      if (transborda) quadro.after(smEl("p", { class: "sm-dica-rolar", text: uiText("Diagrama largo: role para o lado ou amplie.") }));
    };
    // Com o código à vista, só um pedido de carga explícito (permissão) desenha por trás dele:
    // a imagem é buscada agora, e o estado e o anúncio refletem a carga real, não a vista.
    const desenhar = async ({ carregar = false } = {}) => {
      const oculto = alternador.emAlternativa();
      if (oculto && !carregar) { redesenharNaVolta = true; return; }
      redesenharNaVolta = false; // este desenho já usa o tema e as permissões de agora
      try {
        await smBiblioteca("mermaid");
        const m = globalThis.mermaid;
        const fontes = fonteUI();
        m.initialize({
          startOnLoad: false, securityLevel: "strict", suppressErrorRendering: true, theme: "base",
          fontFamily: fontes,
          flowchart: { htmlLabels: false, curve: "basis", padding: 10, nodeSpacing: 26, rankSpacing: 30, diagramPadding: 4 },
          themeVariables: {
            fontFamily: fontes, fontSize: "15px", background: cor("--sm-papel"),
            primaryColor: cor("--sm-papel-2"), primaryTextColor: cor("--sm-tinta"), primaryBorderColor: cor("--sm-regra-forte"),
            lineColor: cor("--sm-tinta-2"), secondaryColor: cor("--sm-papel-2"), tertiaryColor: cor("--sm-papel"),
            edgeLabelBackground: cor("--sm-papel"), textColor: cor("--sm-tinta"), mainBkg: cor("--sm-papel-2"), nodeBorder: cor("--sm-regra-forte"),
          },
        });
        const valido = await m.parse(fonte, { suppressErrors: true });
        if (!valido) throw new Error(uiText("sintaxe Mermaid inválida"));
        const { svg: marcacao } = await m.render("sm-mermaid-" + Date.now().toString(36) + "-" + ++seqDiagrama, fonte);
        // Documento inerte: nada daqui é buscado até o SVG limpo entrar na página.
        const s = new DOMParser().parseFromString(marcacao, "image/svg+xml").documentElement;
        if (s.localName !== "svg") throw new Error(uiText("saída inesperada"));
        const { retiradas, mantidas } = smLimparSvg(s, resolverRecurso, (u) => permitidos.has(u));
        urlsDiagrama.clear();
        for (const u of retiradas) { urlsDiagrama.add(u); registrarExterno(u, uiText("Imagem de diagrama"), uiText("Diagrama Mermaid"), desenhar); }
        for (const [u, el] of mantidas) {
          urlsDiagrama.add(u);
          registrarExterno(u, uiText("Imagem de diagrama"), uiText("Diagrama Mermaid"), desenhar);
          el.setAttribute("data-sm-externo", u);
        }
        if (obterImagemComoBlob) {
          await Promise.all(mantidas.map(async ([u, el]) => {
            try {
              const objeto = await obterImagemLocal(u);
              el.removeAttributeNS("http://www.w3.org/1999/xlink", "href");
              el.setAttribute("href", objeto);
            } catch {
              marcarExterno(u, "falhou", uiText("a imagem não chegou"));
              smMarcarImagemSvg(el);
            }
          }));
          if (recursosLocais.signal.aborted) return;
        }
        s.querySelectorAll(".sm-imagem-ausente").forEach((r) => { r.setAttribute("fill", cor("--sm-papel-2")); r.setAttribute("stroke", cor("--sm-regra-forte")); r.setAttribute("stroke-dasharray", "4 3"); });
        s.removeAttribute("height");
        s.setAttribute("aria-hidden", "true");
        s.setAttribute("focusable", "false");
        const novo = document.importNode(s, true);
        for (const img of novo.querySelectorAll("image[data-sm-externo]")) {
          const u = img.getAttribute("data-sm-externo");
          if (estadoExterno(u) !== "carregado") marcarExterno(u, "carregando");
          img.addEventListener("load", () => { marcarExterno(u, "carregado"); avisoImagens(); }, { once: true });
          img.addEventListener("error", () => { marcarExterno(u, "falhou", uiText("a imagem não chegou")); avisoImagens(); }, { once: true });
        }
        arte.replaceChildren(novo);
        avisoImagens();
        // Rótulos nunca abaixo de ~80% do tamanho de origem: se não couber, rola na horizontal.
        if (alternador.emAlternativa()) medirNaVolta = true; else medir();
        const primeira = fonte.trim().split("\n")[0];
        arte.setAttribute("aria-label", (/flowchart|graph/.test(primeira) ? uiText("Diagrama de fluxo.") : "Diagrama.") + uiText(" O código em texto abre em “Ver código”."));
        ampliar.disabled = false;
      } catch (e) {
        renderizadores.delete(desenhar);
        falha(fig, uiText("Não foi possível desenhar este diagrama ($1).", String(e?.message ?? e).split("\n")[0].slice(0, 90)), fonte, uiText("Fonte do diagrama Mermaid"));
      }
    };
    renderizadores.add(desenhar);
    return { fig, desenhar };
  }

  // ---- Vega-Lite (interpretador de expressões: sem eval, sob o CSP do mundo isolado) ----
  function configVega() {
    const f = fonteUI();
    const tinta = cor("--sm-tinta"), tinta2 = cor("--sm-tinta-2"), regra = cor("--sm-regra"), forte = cor("--sm-regra-forte");
    return {
      background: null, font: f, padding: { left: 4, right: 4, top: 8, bottom: 4 },
      view: { stroke: null },
      axis: { labelColor: tinta2, titleColor: tinta2, gridColor: regra, domainColor: forte, tickColor: forte, labelFontSize: 12, titleFontSize: 12, titleFontWeight: 500, labelPadding: 6 },
      axisY: { domain: false, ticks: false },
      text: { color: tinta, fontSize: 12.5, font: f },
      range: { category: [cor("--sm-serie-1"), cor("--sm-serie-2"), cor("--sm-serie-3"), cor("--sm-serie-4")] },
      bar: { fill: cor("--sm-serie-1") },
      line: { strokeCap: "round" },
      title: { color: tinta, font: f },
      legend: { labelColor: tinta2, titleColor: tinta2 },
    };
  }
  async function desenharVega(alvo, spec, rotulo) {
    await smBiblioteca("vega");
    const { vega, vegaLite } = globalThis;
    const s = structuredClone(spec);
    if (s.width == null) s.width = "container";
    s.height ??= 260;
    s.autosize = { type: "fit-x", contains: "padding" };
    s.config = { ...configVega(), ...(s.config ?? {}) };
    const vg = vegaLite.compile(s).spec;
    const loader = vega.loader();
    const sanitizarOriginal = loader.sanitize.bind(loader);
    const carregarOriginal = loader.load.bind(loader);
    // Nenhum endereço sai sem permissão explícita, qualquer que seja o esquema.
    loader.sanitize = async (uri, opt) => {
      if (!permitidos.has(resolverRecurso(uri))) throw new Error(uiText("recurso externo sem permissão: ") + smHost(uri));
      return sanitizarOriginal(uri, opt);
    };
    // Um pedido por endereço, compartilhado pelas figuras que o usam; o resultado (e não a
    // permissão) decide o estado. O Vega engole a falha de carga e desenha vazio: o estado guarda.
    loader.load = (uri, opt) => {
      const url = resolverRecurso(uri);
      const chave = url + "\u0000" + (opt?.response ?? "text");
      if (!cargas.has(chave)) {
        marcarExterno(url, "carregando");
        cargas.set(chave, carregarOriginal(uri, opt).then(
          (r) => { marcarExterno(url, "carregado"); return r; },
          (e) => { cargas.delete(chave); marcarExterno(url, "falhou", smMotivo(e)); throw e; }));
      }
      return cargas.get(chave);
    };
    alvo._view?.finalize();
    alvo.replaceChildren();
    const nomeAntes = alvo.getAttribute("aria-label"), papelAntes = alvo.getAttribute("role");
    const view = new vega.View(vega.parse(vg, null, { ast: true }), { renderer: "svg", container: alvo, hover: true, loader, expr: globalThis.__smVegaInterpreter });
    alvo._view = view;
    await view.runAsync();
    for (const [attr, valor] of [["aria-label", nomeAntes], ["role", papelAntes]]) {
      if (valor == null) alvo.removeAttribute(attr); else alvo.setAttribute(attr, valor);
    }
    alvo.removeAttribute("aria-roledescription");
    const svgEl = alvo.querySelector("svg");
    if (svgEl) { svgEl.setAttribute("role", "img"); svgEl.setAttribute("aria-label", rotulo); }
  }
  function blocoVega(fonte) {
    const fig = smEl("figure", { class: "sm-grafico sm-larga" });
    let spec;
    try { spec = JSON.parse(fonte); } catch {
      falha(fig, uiText("Este gráfico tem um erro na especificação Vega-Lite (JSON inválido)."), fonte, uiText("Fonte do gráfico Vega-Lite"));
      return { fig, desenhar: async () => {} };
    }
    const descricao = typeof spec?.description === "string" ? spec.description : uiText("Gráfico");
    const arte = smEl("div", { class: "sm-grafico__arte" }, smEl("p", { class: "sm-espera", text: uiText("Desenhando gráfico…") }));
    const codigo = vistaCodigo(fonte, uiText("Código do gráfico Vega-Lite"));
    const vistas = smEl("div", { class: "sm-vistas" }, arte, codigo);
    const ferramentas = smEl("div", { class: "sm-ferramentas", role: "group", "aria-label": uiText("Gráfico") });
    const copiarCodigo = botaoCopiarIcone(fonte, codigo, "Vega-Lite");
    const quadro = smEl("div", { class: "sm-quadro sm-quadro--faixa sm-grafico__quadro" }, ferramentas, vistas);
    fig.append(quadro, smEl("figcaption", { class: "sm-legenda" }, smEl("span", { text: descricao })));
    // A cópia de trabalho usa o endereço do documento quando ele está disponível.
    const especificacao = structuredClone(spec);
    const urls = new Set();
    let enderecoIndisponivel = false;
    (function trocar(o) {
      if (!o || typeof o !== "object") return;
      for (const [k, v] of Object.entries(o)) {
        if (k === "url" && typeof v === "string") {
          const url = resolverRecurso(v);
          if (url) {
            o[k] = url;
            urls.add(url);
          } else enderecoIndisponivel = true;
        } else trocar(v);
      }
    })(especificacao);
    const enderecos = [...urls];
    let redesenharNaVolta = false;
    const alternador = alternadorDeVistas({
      vistas, principal: arte, alternativa: codigo, ferramentas,
      rotulos: {
        principal: { icone: "fonte", dica: uiText("Ver código"), anuncio: uiText("Mostrando o gráfico.") },
        alternativa: { icone: "grafico", dica: uiText("Ver gráfico"), anuncio: uiText("Mostrando o código do gráfico, pronto para copiar.") },
      },
      aoTrocar: (alt) => {
        if (alt) ferramentas.prepend(copiarCodigo); else copiarCodigo.remove();
        if (!alt && redesenharNaVolta) { redesenharNaVolta = false; desenhar(); }
      },
    });
    // Como no diagrama: com o código à vista, só a permissão desenha por trás (os dados chegam
    // agora); a volta redesenha na largura certa com os dados já recebidos, sem novo pedido.
    const desenhar = async ({ carregar = false } = {}) => {
      const oculto = alternador.emAlternativa();
      if (oculto && !carregar) { redesenharNaVolta = true; return; }
      if (enderecoIndisponivel) {
        arte.replaceChildren(smEl("p", {
          class: "sm-bloqueado",
          text: uiText("O gráfico precisa de um endereço HTTP ou HTTPS válido para carregar os dados. O conteúdo continua disponível em Ver código."),
        }));
        return;
      }
      const bloqueadas = enderecos.filter((u) => !permitidos.has(u));
      if (bloqueadas.length) {
        const h = smHost(bloqueadas[0]);
        arte._view?.finalize();
        arte.replaceChildren(avisoExterno({ urls: bloqueadas, titulo: uiText("Dados externos não carregados"), texto: uiText("Este gráfico busca dados em $1. Sem permissão, nada é pedido a esse endereço.", h), rotulo: uiText("Carregar dados de $1", h) }));
        return;
      }
      try {
        if (!arte.querySelector("svg")) arte.replaceChildren(smEl("p", { class: "sm-espera", role: "status", text: enderecos.length ? uiText("Carregando dados de $1…", smHost(enderecos[0])) : uiText("Desenhando gráfico…") }));
        await desenharVega(arte, especificacao, descricao);
        const falhas = enderecos.filter((u) => estadoExterno(u) === "falhou");
        // Falha não se repete sozinha na volta: tentar de novo é decisão da pessoa.
        if (oculto) redesenharNaVolta = !falhas.length;
        if (falhas.length) {
          const x = externos.get(falhas[0]);
          arte._view?.finalize();
          arte.replaceChildren(avisoExterno({ urls: falhas, falha: true, titulo: uiText("Os dados de $1 não carregaram", x.host), texto: `${x.detalhe ? x.detalhe[0].toUpperCase() + x.detalhe.slice(1) + ". " : ""}${uiText("O gráfico precisa desses dados; o código continua em Ver código.")}`, rotulo: uiText("Tentar de novo") }));
        }
      } catch (e) {
        const msg = String(e?.message ?? e);
        renderizadores.delete(desenhar);
        falha(fig, /fetch|load|network|Failed/i.test(msg) ? uiText("Os dados do gráfico não chegaram. A fonte segue abaixo.") : uiText("Não foi possível desenhar este gráfico ($1).", msg.slice(0, 90)), fonte, uiText("Fonte do gráfico Vega-Lite"));
      }
    };
    if (!enderecoIndisponivel) {
      for (const u of enderecos) registrarExterno(u, uiText("Dados de gráfico"), descricao, desenhar);
    }
    renderizadores.add(desenhar);
    return { fig, desenhar };
  }

  // ---- Tabela, com gráfico opcional ----
  function blocoTabela(table) {
    const id = "sm-tabela-" + ++seqTabela;
    const cab = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
    const linhas = [...table.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((td) => td.textContent.trim()));
    const rotulo = cab.length ? `Tabela: ${cab[0]} × ${cab.slice(1).join(", ")}` : "Tabela";
    const regiao = smEl("div", { class: "sm-tabela", role: "region", "aria-label": rotulo, tabindex: "0", id }, table);
    const fig = smEl("figure", { class: "sm-tabela-bloco sm-larga" }, regiao);
    const colunasNum = cab.map((_, j) => j > 0 && linhas.length > 0 && linhas.every((l) => smNumero(l[j] ?? "") != null));
    if (!colunasNum.some(Boolean)) return { fig };
    const dados = [];
    linhas.forEach((l) => cab.forEach((c, j) => { if (colunasNum[j]) dados.push({ categoria: l[0], serie: c, valor: smNumero(l[j]) }); }));
    const series = cab.filter((_, j) => colunasNum[j]);
    const primeira = linhas[0][0];
    const arte = smEl("div", { class: "sm-grafico__arte", role: "region", tabindex: "0", hidden: true });
    const vistas = smEl("div", { class: "sm-vistas" }, regiao, arte);
    const ferramentas = smEl("div", { class: "sm-ferramentas", role: "group", "aria-label": "Tabela" });
    fig.replaceChildren(smEl("div", { class: "sm-quadro sm-quadro--faixa sm-tabela__quadro" }, ferramentas, vistas));
    fig.classList.add("sm-tabela-bloco--alternavel");
    let mostrandoGrafico = false;
    const spec = {
      data: { values: dados.map((d) => ({ ...d, rotulo: d.categoria === primeira ? `${d.valor} · ${d.serie}` : String(d.valor) })) },
      height: { step: 15 },
      encoding: {
        y: { field: "categoria", type: "nominal", sort: null, title: null, axis: { labelFontSize: 13, labelPadding: 10 } },
        yOffset: { field: "serie", sort: series },
        x: { field: "valor", type: "quantitative", title: null, axis: { grid: true, tickCount: 5 } },
        color: { field: "serie", type: "nominal", sort: series, legend: null },
      },
      layer: [
        { mark: { type: "bar", height: 11, cornerRadiusEnd: 2 } },
        { mark: { type: "text", align: "left", dx: 5, baseline: "middle" }, encoding: { text: { field: "rotulo" }, color: { value: null } } },
      ],
    };
    const descricao = uiText("Gráfico de barras da tabela: $1 por $2.", series.join(", "), (cab[0] || uiText("linha")).toLowerCase());
    arte.setAttribute("aria-label", descricao);
    const desenhar = async () => {
      if (!mostrandoGrafico) return;
      try {
        const s = structuredClone(spec);
        s.layer[1].encoding.color = { value: cor("--sm-tinta") };
        s.padding = { right: 110 };
        await desenharVega(arte, s, descricao);
      } catch {
        arte.replaceChildren(smEl("p", { class: "sm-falha__titulo", text: uiText("Não foi possível desenhar o gráfico. A tabela continua disponível.") }));
      }
    };
    renderizadores.add(desenhar);
    alternadorDeVistas({
      vistas, principal: regiao, alternativa: arte, ferramentas,
      rotulos: {
        principal: { icone: "grafico", dica: uiText("Ver como gráfico"), anuncio: uiText("Mostrando a tabela.") },
        alternativa: { icone: "tabela", dica: uiText("Ver como tabela"), anuncio: uiText("Mostrando o gráfico da tabela.") },
      },
      aoTrocar: (alt) => {
        mostrandoGrafico = alt;
        if (alt && !arte.querySelector("svg")) arte.replaceChildren(smEl("p", { class: "sm-espera", text: uiText("Desenhando gráfico…") }));
        if (alt) desenhar();
      },
    });
    return { fig };
  }

  // ---- Imagem que o núcleo bloqueou ----
  function blocoImagem(endereco, alt) {
    const fig = smEl("figure", { class: "sm-figura sm-larga" });
    const local = imagemLocal?.(endereco);
    if (local) {
      fig.append(smEl("img", { src: local, alt, decoding: "async" }), smEl("figcaption", { class: "sm-legenda", text: alt }));
      return { fig };
    }
    const url = resolverRecurso(endereco);
    const descricaoAlt = smEl("p", { class: "sm-bloqueado__alt" }, smEl("span", { class: "sr-only", text: uiText("Descrição: ") }), alt || uiText("Sem descrição"));
    if (!url) {
      fig.append(avisoExterno({
        urls: [], classe: "sm-bloqueado--imagem", titulo: uiText("Endereço de imagem indisponível"), extra: descricaoAlt,
        texto: uiText("A imagem precisa de um endereço HTTP ou HTTPS válido."), acao: null,
      }));
      return { fig };
    }
    const h = smHost(url);
    const abrirImagem = () => smEl("a", { href: url, target: "_self", class: "botao", rel: "noreferrer", referrerpolicy: "no-referrer" },
      smIcone("externo"), uiText("Abrir imagem de $1", h));
    if (nativeControls) {
      const link = abrirImagem();
      fig.append(avisoExterno({
        urls: [url], classe: "sm-bloqueado--imagem", titulo: uiText("Imagem externa não carregada"), extra: descricaoAlt,
        texto: link ? uiText("Esta página bloqueia o carregamento no leitor. O link abre a imagem nesta aba.") : uiText("O endereço da imagem não pode ser aberto pelo leitor."),
        acao: link,
      }));
      return { fig };
    }
    fig.append(avisoExterno({ urls: [url], classe: "sm-bloqueado--imagem", titulo: uiText("Imagem externa não carregada"), extra: descricaoAlt, rotulo: uiText("Carregar imagem de $1", h) }));
    const desenhar = async () => {
      if (!permitidos.has(url)) return;
      const img = smEl("img", { alt: alt || "", decoding: "async", referrerpolicy: "no-referrer" });
      img.addEventListener("load", () => marcarExterno(url, "carregado"), { once: true });
      function falhaImagem() {
        marcarExterno(url, "falhou", uiText("a imagem não chegou"));
        const aviso = avisoExterno({ urls: [url], falha: true, titulo: uiText("A imagem de $1 não carregou", h), extra: descricaoAlt.cloneNode(true), rotulo: uiText("Tentar de novo") });
        aviso.append(abrirImagem());
        fig.replaceChildren(aviso);
      }
      img.addEventListener("error", falhaImagem, { once: true });
      if (!obterImagemComoBlob) img.src = url;
      else {
        try {
          img.src = await obterImagemLocal(url);
          if (recursosLocais.signal.aborted) return;
        } catch {
          if (!recursosLocais.signal.aborted) falhaImagem();
          return;
        }
      }
      fig.replaceChildren(img, smEl("figcaption", { class: "sm-legenda", text: alt }));
    };
    registrarExterno(url, uiText("Imagem"), alt, desenhar);
    return { fig };
  }

  function talvezAlerta(bq) {
    const p = bq.firstElementChild;
    const t = p?.firstChild;
    if (p?.localName !== "p" || t?.nodeType !== Node.TEXT_NODE) return bq;
    const m = t.data.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/);
    if (!m) return bq;
    t.data = t.data.slice(m[0].length);
    return smEl("aside", { class: "sm-alerta", "data-variante": m[1].toLowerCase(), "aria-label": SM_ALERTAS[m[1]] },
      smEl("p", { class: "sm-alerta__rotulo", text: SM_ALERTAS[m[1]] }), ...bq.childNodes);
  }

  // ---------------- montagem ----------------
  const pendentes = [];
  const usados = new Set();
  const saida = [];
  // Um bloco reconhecido vira o seu componente onde estiver: no topo, num item de lista, numa
  // citação ou num alerta. A estrutura (ul/ol/li/blockquote) e a ordem ficam como vieram.
  function transformar(n) {
    const tag = n.localName;
    if (tag === "pre") {
      const ling = n.querySelector("code")?.className.match(/^language-([\w+-]+)$/)?.[1];
      if (ling === "mermaid") { const b = blocoMermaid(n.textContent); pendentes.push([b.fig, b.desenhar]); return b.fig; }
      if (ling === "vega-lite" || ling === "vegalite") { const b = blocoVega(n.textContent); pendentes.push([b.fig, b.desenhar]); return b.fig; }
      return blocoCodigo(n);
    }
    if (tag === "table") return blocoTabela(n).fig;
    if (tag === "p") {
      const m = n.childNodes.length === 1 && n.firstChild.nodeType === Node.TEXT_NODE && n.textContent.trim().match(SM_RE_IMAGEM);
      return m ? blocoImagem(m[1], m[2]).fig : n;
    }
    if (tag === "blockquote") { const bq = talvezAlerta(n); percorrer(bq); return bq; }
    percorrer(n);
    return n;
  }
  const SM_CONTEINERES = new Set(["ul", "ol", "li", "blockquote", "aside", "details", "div", "section", "dl", "dd"]);
  function percorrer(conteiner) {
    if (!SM_CONTEINERES.has(conteiner.localName)) return;
    for (const filho of [...conteiner.children]) {
      // O original sai e o componente entra no mesmo lugar (alguns blocos copiam, outros movem nós).
      const lugar = document.createComment("");
      filho.replaceWith(lugar);
      lugar.replaceWith(transformar(filho));
    }
  }
  for (const n of [...fragmento.childNodes]) {
    if (n.nodeType === Node.TEXT_NODE) { if (n.data.trim()) saida.push(smEl("p", { text: n.data })); continue; }
    if (n.nodeType !== Node.ELEMENT_NODE) continue;
    saida.push(transformar(n));
  }
  saida.forEach((b, i) => (b.dataset.bloco = String(i)));
  doc.replaceChildren(...saida);
  // Identificadores: minúsculas, letras acentuadas mantidas, espaços viram hífens, repetidos -1, -2.
  for (const h of doc.querySelectorAll("h1,h2,h3,h4,h5,h6")) {
    const base = h.textContent.toLowerCase().trim().replace(/[^\p{L}\p{N}_\-\s]/gu, "").replace(/\s/g, "-") || "secao";
    let id = base, n = 0;
    while (usados.has(id)) id = `${base}-${++n}`;
    usados.add(id);
    h.id = id;
  }
  // Mesmos identificadores dentro do quadro (tabelas, vistas) não podem colidir com títulos.
  const h1 = doc.querySelector("h1");
  const nome = baseURL ? location.pathname.split("/").pop() || location.host : "";
  let tituloPadrao = tituloDocumento || arquivo?.nome || nome || "Documento";
  if (!tituloDocumento && !arquivo && nome) {
    try { tituloPadrao = decodeURIComponent(nome); } catch {}
  }
  titulo.textContent = h1?.textContent || tituloPadrao;

  // Sumário (aparece no estilo Documentação, em telas largas)
  const titulos = [...doc.querySelectorAll("h2")];
  if (titulos.length > 1) {
    const lista = smEl("ol");
    for (const h of titulos) lista.append(smEl("li", {}, smEl("a", { href: "#" + encodeURIComponent(h.id), text: h.textContent.trim() })));
    sumario.replaceChildren(smEl("p", { class: "sumario__titulo", text: uiText("Neste documento") }), lista);
    sumario.hidden = false;
    const links = new Map([...lista.querySelectorAll("a")].map((a, i) => [titulos[i].id, a]));
    const obs = new IntersectionObserver((entradas) => {
      for (const e of entradas) if (e.isIntersecting) {
        links.forEach((a) => a.removeAttribute("aria-current"));
        links.get(e.target.id)?.setAttribute("aria-current", "location");
      }
    }, { root: raiz, rootMargin: "-15% 0px -75% 0px" });
    titulos.forEach((h) => obs.observe(h));
  }

  // ---------------- consentimento de recursos externos ----------------
  const SM_ESTADO_ROTULO = { bloqueado: "Carregar", carregando: "Carregando…", carregado: "Carregado", falhou: uiText("Tentar de novo") };
  const itensExternos = new Map();
  function atualizarExternos() {
    const contagem = { bloqueado: 0, carregando: 0, carregado: 0, falhou: 0 };
    for (const u of externos.keys()) contagem[estadoExterno(u)]++;
    const total = externos.size;
    botaoExternos.hidden = total === 0;
    const [estado, rotulo] = contagem.bloqueado ? ["bloqueado", uiText("Externos bloqueados ($1)", contagem.bloqueado)]
      : contagem.falhou ? ["falhou", uiText("Externos com falha ($1)", contagem.falhou)]
      : contagem.carregando ? ["carregando", uiText("Carregando externos…")]
      : ["liberado", uiText("Externos carregados ($1)", total)];
    botaoExternos.dataset.estado = estado;
    botaoExternos.querySelector(".externos__rotulo").textContent = rotulo;
    // Cada endereço guarda o seu item: atualizar muda texto e estado no lugar, sem recriar o
    // botão que pode estar com o foco. Indisponível é aria-disabled, para o foco não cair.
    [...externos].forEach(([url, x], i) => {
      const e = estadoExterno(url);
      let item = itensExternos.get(url);
      if (!item) {
        const botao = smEl("button", { type: "button", class: "botao botao--fino" });
        botao.addEventListener("click", () => { if (botao.getAttribute("aria-disabled") !== "true") permitir([url], botao); });
        const tipo = smEl("p", { class: "lista-externos__tipo" }), desc = smEl("p", { class: "lista-externos__desc" });
        item = { li: smEl("li", {}, smEl("div", {}, tipo, desc), botao), botao, tipo, desc };
        itensExternos.set(url, item);
      }
      if (listaExternos.children[i] !== item.li) listaExternos.insertBefore(item.li, listaExternos.children[i] ?? null);
      item.li.dataset.estado = e;
      item.tipo.textContent = `${x.tipo} · ${x.host}`;
      item.desc.textContent = [...x.descricoes].join(" · ") + (e === "falhou" ? `${uiText(" — não carregou")}${x.detalhe ? ` (${x.detalhe})` : ""}` : "");
      item.botao.textContent = SM_ESTADO_ROTULO[e];
      if (e === "carregado" || e === "carregando") item.botao.setAttribute("aria-disabled", "true"); else item.botao.removeAttribute("aria-disabled");
    });
    permitirTodos.disabled = contagem.bloqueado + contagem.falhou === 0;
    permitirTodos.textContent = contagem.bloqueado ? uiText("Carregar todos") : uiText("Tentar de novo");
  }
  // Permitir (ou tentar de novo) redesenha todas as figuras que usam cada endereço, não só a
  // última registrada; os dados de gráfico saem num pedido só, compartilhado (cargas).
  // Cada pedido de carga é uma intenção; só a mais recente pode mover o foco ao concluir.
  // Sem isso, A concluído depois de a pessoa escolher B levava o foco de volta para A.
  let intencaoAtual = 0, figuraDaIntencao = null;
  async function permitir(urls, origem) {
    if (!urls.length) return;
    const intencao = ++intencaoAtual;
    for (const u of urls) {
      permitidos.add(u);
      if (estadoExterno(u) !== "carregado") marcarExterno(u, "carregando");
    }
    atualizarExternos();
    const alvos = new Set(urls.flatMap((u) => [...(externos.get(u)?.consumidores ?? [])]));
    const figura = origem?.closest?.("figure");
    figuraDaIntencao = figura ?? null;
    anunciar(urls.length > 1 ? uiText("Carregando recursos externos.") : uiText("Carregando de $1.", smHost(urls[0])));
    await Promise.all([...alvos].map((r) => Promise.resolve(r({ carregar: true })).catch(() => {})));
    const concluir = () => {
      const falhas = urls.filter((u) => estadoExterno(u) === "falhou");
      anunciar(falhas.length ? uiText("Não foi possível carregar de $1.", smHost(falhas[0])) : urls.length > 1 ? uiText("Recursos externos carregados.") : uiText("Carregado de $1.", smHost(urls[0])));
      // O botão clicado some quando a figura carrega; o foco vai para a figura só se ficou sem
      // lugar. Se a pessoa já o levou a outro ponto, a conclusão não o puxa de volta.
      // Uma conclusão antiga não decide: se o foco ficou sem lugar, ele vai para a figura da
      // intenção mais nova (quando houver), nunca de volta para a anterior.
      const ativo = sombra.activeElement;
      if (ativo && ativo !== origem) return;
      const destino = intencao === intencaoAtual ? figura : figuraDaIntencao;
      if (destino?.isConnected && !destino.contains(ativo)) {
        destino.tabIndex = -1;
        destino.focus({ preventScroll: true });
      }
    };
    if (await externosAssentados(urls, 8000)) return concluir();
    // Passou da espera: diz que ainda carrega (não que carregou) e anuncia quando terminar.
    const pendente = urls.find((u) => estadoExterno(u) === "carregando");
    if (!pendente) return concluir();
    anunciar(uiText("Ainda carregando de $1.", smHost(pendente)));
    externosAssentados(urls).then(concluir);
  }
  // Imagens só terminam no load/error do elemento. Resolve true quando nenhum endereço está
  // carregando, ou false ao fim de `limite` ms, sem travar o leitor.
  function externosAssentados(urls, limite = Infinity) {
    return new Promise((ok) => {
      let relogio;
      const ver = () => {
        if (urls.some((u) => estadoExterno(u) === "carregando")) return;
        esperasExternos.delete(ver); clearTimeout(relogio); ok(true);
      };
      esperasExternos.add(ver);
      if (Number.isFinite(limite)) relogio = setTimeout(() => { esperasExternos.delete(ver); ok(false); }, limite);
      ver();
    });
  }
  // Aviso de recurso externo (bloqueado ou com falha), com o endereço e uma ação só.
  function avisoExterno({ urls, titulo, texto, rotulo, classe = "", extra = null, falha = false, acao }) {
    if (acao === undefined) {
      acao = smEl("button", { type: "button", class: "botao" }, smIcone("externo"), rotulo);
      acao.addEventListener("click", (evento) => permitir(urls, evento.currentTarget));
    }
    return smEl("div", { class: `sm-bloqueado ${falha ? "sm-bloqueado--falha" : ""} ${classe}`.trim(), role: falha ? "alert" : "note" },
      smEl("p", { class: "sm-bloqueado__titulo", text: titulo }),
      extra, texto ? smEl("p", { text: texto }) : null,
      smEl("p", { class: "sm-bloqueado__url", text: urls.length > 1 ? uiText("$1 e mais $2", urls[0], urls.length - 1) : urls[0] }),
      acao);
  }
  atualizarExternos();

  // ---------------- diálogos ----------------
  let gatilho = null;
  function abrirDialogo(d, origem) {
    gatilho = origem ?? sombra.activeElement;
    d.showModal();
  }
  function fecharDialogo(d) {
    if (!d.open || d._fechando) return;
    const volta = d._volta?.();
    if (!volta) { d.close(); return; }
    d._fechando = true;
    const limite = (Number(volta.effect?.getTiming?.().duration) || 0) + 120;
    const fecharJa = () => { if (!d._fechando) return; d._fechando = false; d.close(); };
    volta.finished.catch(() => {}).finally(fecharJa);
    setTimeout(fecharJa, limite);
  }
  for (const d of [dlgDiagrama, dlgExternos]) {
    d.addEventListener("close", () => { d.getAnimations({ subtree: true }).forEach((a) => a.cancel()); gatilho?.focus?.({ preventScroll: true }); gatilho = null; });
    d.addEventListener("cancel", (e) => { if (d._volta && e.cancelable) { e.preventDefault(); fecharDialogo(d); } });
    d.addEventListener("click", (e) => { if (e.target === d) fecharDialogo(d); });
    d.querySelectorAll("[data-fechar]").forEach((b) => b.addEventListener("click", () => fecharDialogo(d)));
  }
  let zoom = 1, natural = { w: 0, h: 0 };
  function aplicarZoom(z) {
    const antes = zoom;
    zoom = Math.min(4, Math.max(0.25, z));
    const s = palco.querySelector("svg");
    const cx = (palco.scrollLeft + palco.clientWidth / 2) / antes, cy = (palco.scrollTop + palco.clientHeight / 2) / antes;
    if (s) { s.style.width = natural.w * zoom + "px"; s.style.height = natural.h * zoom + "px"; }
    palco.scrollLeft = cx * zoom - palco.clientWidth / 2;
    palco.scrollTop = cy * zoom - palco.clientHeight / 2;
    zoomValor.textContent = Math.round(zoom * 100) + "%";
  }
  const escalaQueCabe = () => {
    const r = palco.getBoundingClientRect();
    return Math.min((r.width - 48) / natural.w, (r.height - 48) / natural.h);
  };
  const ajustar = () => aplicarZoom(escalaQueCabe());
  function abrirDiagrama(svgOriginal, origem, quadro) {
    if (!svgOriginal) return;
    const idNovo = svgOriginal.id + "-ampliado";
    const s = svgOriginal.cloneNode(true);
    s.id = idNovo;
    s.querySelectorAll("style").forEach((st) => (st.textContent = st.textContent.split("#" + svgOriginal.id).join("#" + idNovo)));
    const vb = s.viewBox.baseVal;
    natural = { w: vb?.width || 600, h: vb?.height || 400 };
    s.removeAttribute("width");
    s.style.minWidth = "0";
    s.style.maxWidth = "none";
    palco.replaceChildren(s);
    abrirDialogo(dlgDiagrama, origem);
    const cabe = escalaQueCabe();
    aplicarZoom(cabe >= 0.75 ? Math.min(cabe, 1.5) : 1);
    palco.scrollLeft = 0;
    palco.scrollTop = Math.max(0, (palco.scrollHeight - palco.clientHeight) / 2);
    palco.focus({ preventScroll: true });
    const deFigura = () => {
      const f = quadro.getBoundingClientRect(), d = dlgDiagrama.getBoundingClientRect();
      return `translate(${f.left - d.left}px, ${f.top - d.top}px) scale(${f.width / d.width}, ${f.height / d.height})`;
    };
    const reduzido = movimentoReduzido();
    dlgDiagrama.style.transformOrigin = "0 0";
    dlgDiagrama.animate(reduzido ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: deFigura(), opacity: 0.4 }, { transform: "none", opacity: 1 }], { duration: reduzido ? 120 : 240, easing: SM_SAIDA });
    if (!reduzido) palco.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
    dlgDiagrama._volta = () => {
      const red = movimentoReduzido();
      if (!quadro.isConnected) return null;
      return dlgDiagrama.animate(red ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: "none", opacity: 1 }, { transform: deFigura(), opacity: 0 }], { duration: red ? 100 : 180, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" });
    };
  }
  let arrasto = null;
  palco.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    arrasto = { x: e.clientX, y: e.clientY, l: palco.scrollLeft, t: palco.scrollTop };
    palco.setPointerCapture(e.pointerId);
    palco.classList.add("arrastando");
  });
  palco.addEventListener("pointermove", (e) => {
    if (!arrasto) return;
    palco.scrollLeft = arrasto.l - (e.clientX - arrasto.x);
    palco.scrollTop = arrasto.t - (e.clientY - arrasto.y);
  });
  for (const ev of ["pointerup", "pointercancel"]) palco.addEventListener(ev, () => { arrasto = null; palco.classList.remove("arrastando"); });
  dlgDiagrama.querySelectorAll("[data-zoom]").forEach((b) => b.addEventListener("click", () => {
    const d = Number(b.dataset.zoom);
    if (d === 0) ajustar(); else aplicarZoom(zoom * (d > 0 ? 1.25 : 0.8));
  }));
  palco.addEventListener("keydown", (e) => {
    if (e.key === "+" || e.key === "=") { e.preventDefault(); aplicarZoom(zoom * 1.25); }
    if (e.key === "-") { e.preventDefault(); aplicarZoom(zoom * 0.8); }
    if (e.key === "0") { e.preventDefault(); ajustar(); }
  });
  shell.addEventListener("keydown", (e) => { if (e.key === "Escape" && e.target.classList?.contains("sm-icone")) e.target.classList.add("sm-sem-dica"); });
  for (const ev of ["focusout", "pointerleave"]) shell.addEventListener(ev, (e) => { if (e.target.classList?.contains("sm-icone")) e.target.classList.remove("sm-sem-dica"); }, true);
  botaoExternos.addEventListener("click", (e) => abrirDialogo(dlgExternos, e.currentTarget));
  permitirTodos.addEventListener("click", async () => {
    await permitir([...externos.keys()].filter((u) => ["bloqueado", "falhou"].includes(estadoExterno(u))));
    dlgExternos.close();
  });

  // ---------------- estilo, tema, movimento (preservando o ponto de leitura) ----------------
  const salvar = () => aoPreferir?.({ estilo: raiz.dataset.estilo, tema: raiz.dataset.tema, movimento: raiz.dataset.movimento ?? null });
  function pontoDeLeitura() {
    const topo = barra.getBoundingClientRect().bottom + 8;
    for (const b of doc.querySelectorAll(":scope > [data-bloco]")) {
      const r = b.getBoundingClientRect();
      if (r.bottom > topo) return { b, fracao: r.height ? Math.max(0, (topo - r.top) / r.height) : 0, deslocamento: r.top - topo };
    }
    return null;
  }
  function restaurarPonto(p) {
    if (!p || raiz.scrollTop < 4) return;
    const topo = barra.getBoundingClientRect().bottom + 8;
    const r = p.b.getBoundingClientRect();
    const alvo = p.fracao > 0 ? r.top + p.fracao * r.height - topo : r.top - topo - p.deslocamento;
    raiz.scrollTo({ top: raiz.scrollTop + alvo, behavior: "instant" });
  }
  let soltarAncora = null;
  function ancorar(p) {
    soltarAncora?.();
    if (!p) return;
    let vivo = true;
    const passo = () => { if (!vivo) return; restaurarPonto(p); setTimeout(passo, 50); };
    passo();
    const parar = () => { vivo = false; clearTimeout(t); for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) raiz.removeEventListener(e, parar); soltarAncora = null; };
    const t = setTimeout(parar, 1500);
    for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) raiz.addEventListener(e, parar, { passive: true, once: true });
    document.fonts?.ready.then(() => restaurarPonto(p));
    soltarAncora = parar;
  }
  function nomeDoTrecho(b) {
    let n = b;
    while (n && !/^H[1-6]$/.test(n.tagName)) n = n.previousElementSibling;
    return n ? n.textContent.trim() : null;
  }
  let pontoPrevio = null;
  for (const ev of ["keydown", "pointerdown"]) barra.addEventListener(ev, () => { pontoPrevio = { p: pontoDeLeitura(), y: raiz.scrollTop, t: performance.now() }; }, true);
  function pontoParaTroca() {
    const prev = pontoPrevio;
    pontoPrevio = null;
    if (prev && performance.now() - prev.t < 1000) {
      if (Math.abs(raiz.scrollTop - prev.y) > 1) raiz.scrollTo({ top: prev.y, behavior: "instant" });
      return prev.p;
    }
    return pontoDeLeitura();
  }
  const redesenharTudo = async () => { for (const r of renderizadores) await r(); };
  async function trocarEstilo(valor) {
    if (raiz.dataset.estilo === valor) return;
    const ponto = pontoParaTroca();
    const aplicar = () => { raiz.dataset.estilo = valor; restaurarPonto(ponto); };
    if (!movimentoReduzido() && document.startViewTransition) {
      try { await document.startViewTransition(aplicar).updateCallbackDone; } catch { aplicar(); }
    } else aplicar();
    salvar();
    ancorar(ponto);
    const trecho = ponto && raiz.scrollTop > 4 ? nomeDoTrecho(ponto.b) : null;
    anunciar(uiText("Estilo $1.", SM_ESTILOS[valor]) + (trecho ? uiText(" Você continua em “$1”.", trecho) : ""));
  }
  async function trocarTema(valor) {
    if (raiz.dataset.tema === valor) return;
    const ponto = pontoParaTroca();
    raiz.dataset.tema = valor;
    salvar();
    restaurarPonto(ponto);
    ancorar(ponto);
    await redesenharTudo();
    anunciar(valor === "sistema" ? uiText("Tema $1 (agora $2).", SM_TEMAS[valor], SM_TEMAS[temaEfetivo() === "escuro" ? "escuro" : "claro"]) : uiText("Tema $1.", SM_TEMAS[valor]));
  }
  for (const r of ajustes.querySelectorAll('input[name="sm-estilo"]')) r.addEventListener("change", () => r.checked && trocarEstilo(r.value));
  for (const r of ajustes.querySelectorAll('input[name="sm-tema"]')) r.addEventListener("change", () => r.checked && trocarTema(r.value));
  movimento.checked = movimentoReduzido();
  movimento.addEventListener("change", () => {
    raiz.dataset.movimento = movimento.checked ? "reduzido" : "normal";
    salvar();
    anunciar(movimento.checked ? uiText("Movimento reduzido.") : uiText("Movimento ativado."));
  });
  const aoMudarMovimento = () => { if (!raiz.dataset.movimento) movimento.checked = reduzSO.matches; };
  const aoMudarTema = () => { if (raiz.dataset.tema === "sistema") redesenharTudo(); };
  reduzSO.addEventListener("change", aoMudarMovimento);
  escuroSO.addEventListener("change", aoMudarTema);

  if (!nativeControls) {
    const fecharPainel = (devolverFoco) => {
      abrirAjustes.setAttribute("aria-expanded", "false");
      ajustes.classList.remove("aberto");
      if (devolverFoco) abrirAjustes.focus({ preventScroll: true });
    };
    abrirAjustes.addEventListener("click", () => {
      const aberto = abrirAjustes.getAttribute("aria-expanded") === "true";
      abrirAjustes.setAttribute("aria-expanded", String(!aberto));
      ajustes.classList.toggle("aberto", !aberto);
      if (!aberto) ajustes.querySelector("input:checked")?.focus({ preventScroll: true });
    });
    ajustes.addEventListener("keydown", (e) => { if (e.key === "Escape" && ajustes.classList.contains("aberto")) fecharPainel(true); });
    shell.addEventListener("click", (e) => { if (ajustes.classList.contains("aberto") && !barra.contains(e.target)) fecharPainel(false); });

    verFonte.addEventListener("click", () => {
      const mostrar = bruto.hidden;
      bruto.hidden = !mostrar;
      pagina.hidden = mostrar;
      verFonte.textContent = mostrar ? uiText("Ver leitura") : uiText("Ver fonte");
      verFonte.setAttribute("aria-pressed", String(mostrar));
      anunciar(mostrar ? uiText("Mostrando o Markdown recebido.") : uiText("Mostrando a leitura."));
    });
    fechar.addEventListener("click", aoFechar);
    corrigir.addEventListener("click", aoCorrigir);
    restaurar.addEventListener("click", aoRestaurar);
  }

  smRealcarCodigo(doc);
  // As figuras só são desenhadas ao se aproximarem da área visível.
  setTimeout(() => {
    const visiveis = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { visiveis.unobserve(e.target); e.target._desenhar?.(); }
    }, { root: raiz, rootMargin: "600px 0px" });
    for (const [fig, desenhar] of pendentes) { fig._desenhar = desenhar; visiveis.observe(fig); }
  }, 0);

  return {
    fechar: nativeControls ? fechar.querySelector("input") : fechar,
    estado,
    navegarTrecho,
    abrirTrecho,
    destruir() {
      recursosLocais.abort();
      for (const carga of imagensLocais.values()) carga.then((objeto) => URL.revokeObjectURL(objeto), () => {});
      imagensLocais.clear();
      soltarAncora?.();
      reduzSO.removeEventListener("change", aoMudarMovimento);
      escuroSO.removeEventListener("change", aoMudarTema);
      for (const fig of doc.querySelectorAll(".sm-grafico__arte")) fig._view?.finalize();
    },
  };
}
