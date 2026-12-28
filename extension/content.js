(() => {
function isMarkdown(source) {
  if (typeof source !== "string" || !source.trim()) return false;
  const prose = [];
  let fence = null,
    closedFence = false;
  for (const line of source.split("\n")) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (
        marker &&
        marker[1][0] === fence[0] &&
        marker[1].length >= fence.length &&
        !marker[2].trim()
      ) {
        fence = null;
        closedFence = true;
      }
    } else if (marker) fence = marker[1];
    else prose.push(line);
  }
  const text = prose.join("\n");
  const table = prose.some((line, index) => {
    if (!index || !prose[index - 1].includes("|")) return false;
    const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
    return (
      cells.length >= 2 &&
      cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()))
    );
  });
  const signs = [
    /^ {0,3}#{1,6}[\t ]+\S/m.test(text),
    (text.match(/^ {0,3}(?:[-+*]|\d+[.)])[\t ]+\S/gm) || []).length >= 2,
    /\[[^\[\]\n]+\]\([^\s)]+\)/.test(text),
    (text.match(/^ {0,3}>[\t ]?\S/gm) || []).length >= 2,
  ];
  // A lone heading/list/link can be ordinary text. Prefer a false negative to taking over a page.
  return closedFence || table || signs.filter(Boolean).length >= 2;
}

function rawMarkdown(owner) {
  // MIME and address may be missing or generic. Only a whole raw-text tree
  // qualifies; authored page furniture makes a lone example ambiguous.
  if (
    !owner.body ||
    owner.head?.querySelector("title,script,style,link,base") ||
    owner.body.hasAttributes?.()
  )
    return null;
  const nodes = [...owner.body.childNodes].filter(
    (node) => node.nodeType !== 3 || node.textContent.trim(),
  );
  let source;
  if (
    nodes.length === 1 &&
    nodes[0].nodeName === "PRE" &&
    nodes[0].childElementCount === 0
  )
    source = nodes[0].textContent;
  else if (nodes.every((node) => node.nodeType === 3))
    source = owner.body.textContent;
  else return null;
  return isMarkdown(source) ? source : null;
}

const legacy = new TextDecoder("windows-1252");
const reverseLegacy = new Map(
  Array.from({ length: 256 }, (_, byte) => [
    legacy.decode(Uint8Array.of(byte)),
    byte,
  ]),
);
function decodeBytes(bytes, declared = "") {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return {
      text,
      encoding: "UTF-8",
      warning:
        declared && !/utf-?8/i.test(declared)
          ? "Bytes UTF-8 válidos prevaleceram sobre o cabeçalho declarado."
          : "",
    };
  } catch {
    return {
      text: legacy.decode(bytes),
      encoding: "Windows-1252 / Latin-1 compatível",
      warning:
        "UTF-8 inválido: interpretação Windows-1252. Latin-1 coincide nos acentos; confira a leitura. Bytes originais preservados.",
    };
  }
}
function decodeDocument(text, charset) {
  // Invert only the browser's known single-byte decoder, never Markdown tokens.
  // These are reconstructed DOM bytes, not custody of the HTTP response bytes.
  if (charset?.toLowerCase() !== "windows-1252" || text.length > 1048576)
    return { text, warning: "" };
  const bytes = new Uint8Array(text.length);
  let offset = 0;
  for (const character of text) {
    const byte = reverseLegacy.get(character);
    if (byte === undefined) return { text, warning: "" };
    bytes[offset++] = byte;
  }
  if (legacy.decode(bytes) !== text) return { text, warning: "" };
  try {
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return {
      text: decoded,
      warning:
        decoded === text
          ? ""
          : "Interpretação UTF-8 automática por inversão Windows-1252 do documento inteiro. Fonte recebida preservada; bytes HTTP não capturados. Use Restaurar fonte para ver a interpretação do navegador.",
    };
  } catch {
    return { text, warning: "" };
  }
}
function repairText(text) {
  if (text.includes("\ufffd"))
    return {
      text,
      warning:
        "Há U+FFFD (�), possível perda irreversível. Sem bytes não é possível recuperar com segurança. Escolha o arquivo original.",
    };
  let fence = null;
  let inlineRun = null;
  const repaired = text
    .split("\n")
    .map((line) => {
      const nested = line.replace(/^\s*(?:>\s*)*(?:[-+*]\s+|\d+[.)]\s+)?/, "");
      const marker = /^(`{3,}|~{3,})/.exec(nested);
      if (marker) {
        const run = marker[1];
        if (!fence) fence = run;
        else if (
          run[0] === fence[0] &&
          run.length >= fence.length &&
          /^[`~]+\s*$/.test(nested)
        )
          fence = null;
        return line;
      }
      if (fence) return line;
      // Ambiguous inline code is kept verbatim, even at the cost of not repairing prose on that line.
      const runs = [...line.matchAll(/`+/g)].map((match) => match[0]);
      if (runs.length || inlineRun) {
        for (const run of runs) {
          if (inlineRun === null) inlineRun = run;
          else if (run === inlineRun) inlineRun = null;
        }
        return line;
      }
      if (/^(\s|>)/.test(line)) return line;
      return line
        .split(/(`+[^`]*`+)/g)
        .map((part) =>
          part.startsWith("`")
            ? part
            : part.replace(
                /(?:Ã[\u0080-\u00bf]|Â[\u0080-\u00bf]|â[\u0080-\u00bf\u2000-\u2122]{2})+/g,
                (token) => {
                  const bytes = Array.from(token, (character) =>
                    reverseLegacy.get(character),
                  );
                  if (bytes.some((byte) => byte === undefined)) return token;
                  try {
                    const decoded = new TextDecoder("utf-8", {
                      fatal: true,
                    }).decode(Uint8Array.from(bytes));
                    return legacy.decode(new TextEncoder().encode(decoded)) ===
                      token
                      ? decoded
                      : token;
                  } catch {
                    return token;
                  }
                },
              ),
        )
        .join("");
    })
    .join("\n");
  return {
    text: repaired,
    warning:
      repaired === text
        ? "Nenhum reparo reversível confiável encontrado."
        : "Interpretação corrigida por sua ação; fonte recebida preservada. Código não foi alterado.",
  };
}

const allowedTags = new Set(
  "H1 H2 H3 H4 H5 H6 P UL OL LI BLOCKQUOTE HR A CODE PRE TABLE THEAD TBODY TR TH TD EM STRONG DEL BR".split(
    " ",
  ),
);
function safeDocument(html, baseURL, owner = document) {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  function copy(node) {
    if (node.nodeType === 3) return owner.createTextNode(node.textContent);
    if (node.nodeType !== 1) return owner.createTextNode("");
    if (!allowedTags.has(node.tagName))
      return owner.createTextNode(node.textContent);
    const target = owner.createElement(node.tagName.toLowerCase());
    if (node.tagName === "A") {
      try {
        const href = node.getAttribute("href") || "";
        const url = new URL(href, baseURL || "https://invalid.local/");
        // file: e ftp: só dentro do mesmo esquema do documento (um .md local aponta para o vizinho);
        // uma página da web nunca ganha link para arquivo local.
        const mesmoEsquema =
          baseURL &&
          ["file:", "ftp:"].includes(url.protocol) &&
          url.protocol === new URL(baseURL).protocol;
        if (
          (["https:", "http:", "mailto:"].includes(url.protocol) || mesmoEsquema) &&
          (baseURL || /^[a-z]+:/i.test(href))
        ) {
          target.href = url.href;
          // Imported text has no document URL; page overlays use native same-tab navigation.
          if (!baseURL) target.target = "_blank";
          target.rel = "noopener noreferrer";
        }
      } catch {}
    }
    if (node.tagName === "CODE" && /^language-[\w+-]+$/.test(node.className))
      target.className = node.className;
    if (["TD", "TH"].includes(node.tagName)) {
      const match = /text-align:\s*(left|center|right)/.exec(
        node.getAttribute("style") || "",
      );
      if (match) target.dataset.alinha = match[1];
    }
    if (
      node.tagName === "OL" &&
      /^\d{1,9}$/.test(node.getAttribute("start") || "")
    )
      target.setAttribute("start", node.getAttribute("start"));
    for (const child of node.childNodes) target.append(copy(child));
    return target;
  }
  const fragment = owner.createDocumentFragment();
  for (const child of parsed.body.childNodes) fragment.append(copy(child));
  return fragment;
}
function decorate(article, status) {
  for (const pre of article.querySelectorAll("pre")) {
    const source = pre.textContent;
    const frame = document.createElement("figure");
    frame.className = "sm-codigo";
    const bar = document.createElement("figcaption");
    bar.className = "sm-codigo__barra";
    const title = document.createElement("span");
    title.className = "sm-codigo__titulo";
    title.textContent =
      pre.querySelector("code")?.className.replace("language-", "") || "Código";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "sm-copiar";
    button.textContent = "Copiar";
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(source);
        button.dataset.estado = "copiado";
        button.textContent = "Copiado";
        status.textContent = "Código copiado.";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const selection =
          pre.getRootNode().getSelection?.() || window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.dataset.estado = "falhou";
        button.textContent = "Selecionado";
        status.textContent =
          "Cópia não autorizada. Código selecionado: use ⌘C ou Ctrl+C.";
      }
    });
    pre.tabIndex = 0;
    pre.replaceWith(frame);
    bar.append(title, button);
    frame.append(bar, pre);
  }
  for (const table of article.querySelectorAll("table")) {
    const wrap = document.createElement("div");
    wrap.className = "sm-tabela";
    wrap.tabIndex = 0;
    wrap.setAttribute("role", "region");
    wrap.setAttribute("aria-label", "Tabela com rolagem horizontal");
    table.replaceWith(wrap);
    wrap.append(table);
  }
}

// Leitor de figuras dentro da própria aba (ShadowRoot do content script).
// Porta da prévia aprovada (preview/app.js): código com cópia e realce,
// Mermaid e Vega-Lite com vista de código no mesmo quadro, tabela↔gráfico, imagens e dados
// externos só com permissão, sumário, três estilos, tema e movimento.
// Esta camada NÃO interpreta Markdown: recebe o DOM já filtrado por safeDocument().
// As bibliotecas das figuras vêm do pacote e só entram quando o documento tem a figura.

const SM_API = globalThis.browser || globalThis.chrome;
const SM_ESTILOS = { editorial: "Editorial técnico", documentacao: "Documentação", livro: "Livro" };
const SM_TEMAS = { sistema: "Sistema", claro: "Claro", escuro: "Escuro" };
const SM_LINGUAGENS = { ts: "TypeScript", typescript: "TypeScript", js: "JavaScript", javascript: "JavaScript", bash: "Terminal", sh: "Terminal", shell: "Terminal", rust: "Rust", rs: "Rust", json: "JSON" };
const SM_SAIDA = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const SM_RE_IMAGEM = /^\[imagem bloqueada: (\S+) \| ([\s\S]*)\]$/;
const SM_ALERTAS = { NOTE: "Nota", TIP: "Dica", IMPORTANT: "Importante", WARNING: "Atenção", CAUTION: "Cuidado" };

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
  return m ? `o servidor respondeu ${m[1]}` : "a rede não respondeu";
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
function smResolver(u) {
  try { return new URL(u.trim(), location.href).href; } catch { return u.trim(); }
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
function smLimparSvg(svg, permitido) {
  const retiradas = [], mantidas = [];
  const NS = "http://www.w3.org/2000/svg";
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
        const url = smResolver(a.value);
        if (nome === "image" && permitido(url)) { mantidas.push([url, el]); continue; }
        el.removeAttribute(a.name);
        retiradas.push(url);
        if (nome === "image") {
          // Lugar da imagem marcado, do mesmo tamanho: o diagrama não muda de forma.
          const r = el.ownerDocument.createElementNS(NS, "rect");
          for (const k of ["x", "y", "width", "height", "transform"]) if (el.hasAttribute(k)) r.setAttribute(k, el.getAttribute(k));
          r.setAttribute("rx", "4");
          r.setAttribute("class", "sm-imagem-ausente");
          el.replaceWith(r);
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
    smBibliotecas.set(nome, SM_API.runtime.sendMessage({ type: "biblioteca", nome }).then((r) => {
      if (!r || r.error) throw new Error(r?.error || "biblioteca indisponível");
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

// Monta a leitura completa dentro de `raiz` (o elemento hospedeiro) e `sombra` (seu ShadowRoot).
// Devolve o que o content script precisa para navegação e foco.
function smMontarLeitor({ raiz, sombra, fragmento, original, explicacao, preferencias, aoFechar, aoCorrigir, aoRestaurar, aoPreferir }) {
  const reduzSO = matchMedia("(prefers-reduced-motion: reduce)");
  const escuroSO = matchMedia("(prefers-color-scheme: dark)");
  const renderizadores = new Set();
  // Consentimento: cada endereço guarda todos os que dependem dele (várias figuras podem usar o
  // mesmo) e o estado real: bloqueado → carregando → carregado | falhou. Permissão não é carga.
  const externos = new Map();
  const permitidos = new Set();
  const cargas = new Map(); // dados de gráfico já pedidos: um pedido por endereço, por leitura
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

  raiz.dataset.estilo = SM_ESTILOS[preferencias?.estilo] ? preferencias.estilo : "editorial";
  raiz.dataset.tema = SM_TEMAS[preferencias?.tema] ? preferencias.tema : "sistema";
  if (preferencias?.movimento === "reduzido" || preferencias?.movimento === "normal") raiz.dataset.movimento = preferencias.movimento;

  // ---------------- moldura ----------------
  const anuncioEl = smEl("div", { class: "sr-only", "aria-live": "polite" });
  const titulo = smEl("span", { class: "barra__titulo", text: "" });
  const fechar = smEl("button", { type: "button", class: "botao barra__voltar", "aria-label": "Voltar à página" }, smIcone("voltar"), smEl("span", { class: "barra__rotulo", text: "Voltar à página" }));
  const verFonte = smEl("button", { type: "button", class: "botao", "aria-pressed": "false", text: "Ver fonte" });
  const abrirAjustes = smEl("button", { type: "button", class: "barra__ajustes", "aria-expanded": "false", "aria-controls": "sm-ajustes" }, smIcone("ajustes"), "Leitura");
  const grupo = (nome, rotulo, opcoes, atual) => smEl("fieldset", { class: "seg", "data-grupo": nome }, smEl("legend", { text: rotulo }),
    ...Object.entries(opcoes).map(([valor, texto]) => smEl("label", {}, smEl("input", { type: "radio", name: "sm-" + nome, value: valor, checked: valor === atual }), smEl("span", { text: texto }))));
  const movimento = smEl("input", { type: "checkbox", role: "switch" });
  const botaoExternos = smEl("button", { type: "button", class: "externos", "aria-haspopup": "dialog", hidden: true }, smEl("span", { class: "externos__ponto", "aria-hidden": "true" }), smEl("span", { class: "externos__rotulo", text: "Recursos externos" }));
  const ajustes = smEl("div", { class: "ajustes", id: "sm-ajustes" },
    grupo("estilo", "Estilo", SM_ESTILOS, raiz.dataset.estilo),
    grupo("tema", "Tema", SM_TEMAS, raiz.dataset.tema),
    smEl("label", { class: "interruptor" }, movimento, smEl("span", { text: "Reduzir movimento" })),
    botaoExternos);
  const barra = smEl("header", { class: "barra" }, smEl("div", { class: "barra__linha" },
    fechar,
    smEl("p", { class: "barra__doc" }, smEl("span", { class: "barra__marca", text: "Safari Markdown" }), titulo),
    smEl("nav", { class: "barra__acoes", "aria-label": "Leitor Markdown" }, verFonte, abrirAjustes),
    ajustes));
  const estado = smEl("span", { role: "status", class: "sm-aviso__estado", text: explicacao || "" });
  const corrigir = smEl("button", { type: "button", class: "botao botao--fino", text: "Corrigir interpretação" });
  const restaurar = smEl("button", { type: "button", class: "botao botao--fino", text: "Restaurar fonte" });
  const aviso = smEl("p", { class: "sm-aviso" },
    smEl("span", { class: "sm-aviso__texto", text: "Convertido nesta aba pelo núcleo local (Rust/WebAssembly). Nada é enviado; imagens e dados de fora só carregam com sua permissão." }),
    estado, smEl("span", { class: "sm-aviso__acoes" }, corrigir, restaurar));
  const doc = smEl("article", { class: "sm-doc" });
  const sumario = smEl("nav", { class: "sumario", "aria-label": "Neste documento", hidden: true });
  const main = smEl("main", { tabindex: "-1" }, doc);
  const pagina = smEl("div", { class: "pagina" }, sumario, main);
  const bruto = smEl("pre", { class: "sm-fonte sm-fonte--doc", tabindex: "0", "aria-label": "Markdown recebido", hidden: true });
  bruto.textContent = original;

  // Diálogos
  const fecharBotao = (texto, forte) => smEl("button", { type: "button", class: forte ? "botao botao--forte" : "botao", "data-fechar": true, text: texto });
  const zoomValor = smEl("output", { class: "dialogo__zoom", text: "100%" });
  const palco = smEl("div", { class: "dialogo__palco", tabindex: "0", "aria-label": "Diagrama; use as setas para rolar" });
  const dlgDiagrama = smEl("dialog", { class: "dialogo dialogo--diagrama", "aria-labelledby": "sm-dlg-diagrama" },
    smEl("div", { class: "dialogo__cabeca" }, smEl("h2", { id: "sm-dlg-diagrama", text: "Diagrama ampliado" }),
      smEl("div", { class: "dialogo__acoes" },
        smEl("button", { type: "button", class: "botao", "data-zoom": "-1", "aria-label": "Diminuir", text: "−" }), zoomValor,
        smEl("button", { type: "button", class: "botao", "data-zoom": "1", "aria-label": "Aumentar", text: "+" }),
        smEl("button", { type: "button", class: "botao", "data-zoom": "0", text: "Ajustar" }), fecharBotao("Fechar", true))),
    palco);
  const listaExternos = smEl("ul", { class: "lista-externos" });
  const permitirTodos = smEl("button", { type: "button", class: "botao botao--forte", text: "Carregar todos" });
  const dlgExternos = smEl("dialog", { class: "dialogo dialogo--externos", "aria-labelledby": "sm-dlg-externos" },
    smEl("div", { class: "dialogo__corpo" },
      smEl("h2", { id: "sm-dlg-externos", text: "Recursos de fora do documento" }),
      smEl("p", { text: "Este documento aponta para endereços externos. Carregar revela a esses sites que você abriu o documento (endereço IP e horário). Sem permissão, o texto alternativo e a fonte continuam na página." }),
      listaExternos,
      smEl("p", { class: "dica", text: "A permissão vale só para esta leitura. Ao recarregar ou navegar, volta a ser pedida." }),
      smEl("div", { class: "dialogo__rodape" }, fecharBotao("Manter bloqueados"), permitirTodos)));

  const shell = smEl("section", { class: "sm-shell" }, barra, aviso, pagina, bruto, anuncioEl, dlgDiagrama, dlgExternos);
  sombra.append(shell);

  // ---------------- utilidades ----------------
  function anunciar(texto) {
    anuncioEl.textContent = "";
    setTimeout(() => (anuncioEl.textContent = texto), 30);
  }
  const movimentoReduzido = () => raiz.dataset.movimento === "reduzido" || (raiz.dataset.movimento !== "normal" && reduzSO.matches);
  const temaEfetivo = () => (raiz.dataset.tema === "sistema" ? (escuroSO.matches ? "escuro" : "claro") : raiz.dataset.tema);
  const sonda = smEl("span", { "aria-hidden": "true", style: "position:absolute;visibility:hidden" });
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
    const ling = pre.querySelector("code")?.className.match(/^language-([\w+-]+)$/)?.[1] ?? null;
    const fonte = pre.textContent;
    const nome = SM_LINGUAGENS[ling] ?? (ling ? ling.toUpperCase() : "Código");
    const rotulo = smEl("span", { class: "sm-codigo__copiar-rotulo", text: "Copiar" });
    const botao = smEl("button", { type: "button", class: "sm-copiar", "aria-label": `Copiar código ${nome}` }, smIcone("copiar"), rotulo);
    const novoPre = smEl("pre", { tabindex: "0", "aria-label": `Código ${nome}` }, smEl("code", { text: fonte }));
    const fig = smEl("figure", { class: "sm-codigo" },
      smEl("figcaption", { class: "sm-codigo__barra" }, smEl("span", { class: "sm-codigo__titulo", text: nome }), botao), novoPre);
    fig.dataset.ling = ling ?? "";
    fig._fonte = fonte;
    botao.addEventListener("click", async () => {
      const ok = await copiarTexto(fonte, novoPre);
      botao.dataset.estado = ok ? "copiado" : "falhou";
      botao.replaceChild(smIcone(ok ? "ok" : "copiar"), botao.firstChild);
      rotulo.textContent = ok ? "Copiado" : "Selecionado: use ⌘C";
      anunciar(ok ? "Código copiado." : "Não foi possível copiar. O código está selecionado; use Command C.");
      clearTimeout(temporizadores.get(botao));
      temporizadores.set(botao, setTimeout(() => {
        delete botao.dataset.estado;
        botao.replaceChild(smIcone("copiar"), botao.firstChild);
        rotulo.textContent = "Copiar";
      }, 2200));
    });
    return fig;
  }
  async function aplicarRealce() {
    const blocos = [...doc.querySelectorAll("figure.sm-codigo")].filter((f) => f.dataset.ling && SM_LINGUAGENS[f.dataset.ling]);
    if (!blocos.length) return;
    try { await smBiblioteca("realce"); } catch { return; }
    const realcar = globalThis.__smRealce;
    if (typeof realcar !== "function") return;
    for (const fig of blocos) {
      let linhas;
      try { linhas = await realcar(fig._fonte.replace(/\n$/, ""), fig.dataset.ling); } catch { linhas = null; }
      if (!linhas || !fig.isConnected) continue;
      const code = smEl("code");
      linhas.forEach((linha, i) => {
        for (const [texto, c, cd] of linha) {
          if (!c && !cd) { code.append(texto); continue; }
          const s = smEl("span", { class: "sm-tk", text: texto });
          if (c) s.style.setProperty("--c", c);
          if (cd) s.style.setProperty("--cd", cd);
          code.append(s);
        }
        if (i < linhas.length - 1) code.append("\n");
      });
      if (fig._fonte.endsWith("\n")) code.append("\n"); // o texto na tela é o mesmo do arquivo
      fig.querySelector("pre code").replaceWith(code);
    }
  }

  // ---------------- figuras: uma figura, duas vistas, uma ativa ----------------
  function botaoIcone(desenho, dica, attrs = {}) {
    return smEl("button", { type: "button", class: "sm-icone", "data-dica": dica, "aria-label": dica, ...attrs }, desenho);
  }
  function botaoCopiarIcone(fonte, pre, nome) {
    const dica = `Copiar código ${nome}`;
    const b = botaoIcone(smIcone("copiar"), dica);
    b.addEventListener("click", async () => {
      const ok = await copiarTexto(fonte, pre);
      b.dataset.estado = ok ? "copiado" : "falhou";
      b.replaceChildren(smIcone(ok ? "ok" : "copiar"));
      b.dataset.dica = ok ? "Copiado" : "Selecionado: use ⌘C";
      anunciar(ok ? "Código copiado." : "Não foi possível copiar. O código está selecionado; use Command C.");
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
        smEl("p", { class: "sm-falha__texto", text: "A fonte do bloco segue abaixo, sem alteração." })),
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
    const arte = smEl("div", { class: "sm-diagrama__arte", role: "img", "aria-label": "Diagrama em preparo" }, smEl("p", { class: "sm-espera", text: "Desenhando diagrama…" }));
    const codigo = vistaCodigo(fonte, "Código do diagrama Mermaid");
    const vistas = smEl("div", { class: "sm-vistas" }, arte, codigo);
    const ferramentas = smEl("div", { class: "sm-ferramentas", role: "group", "aria-label": "Diagrama" });
    const ampliar = botaoIcone(smIcone("ampliar"), "Ampliar diagrama", { disabled: true, "aria-haspopup": "dialog" });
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
        ? avisoExterno({ urls, classe: "sm-externo-aviso", titulo: `A imagem de ${h} não carregou`, texto: "O diagrama aparece com o lugar da imagem marcado.", rotulo: "Tentar de novo" })
        : avisoExterno({ urls, classe: "sm-externo-aviso", titulo: urls.length > 1 ? "Imagens externas não carregadas" : "Imagem externa não carregada", texto: `O diagrama aparece com o lugar da imagem marcado. Sem permissão, nada é pedido a ${h}.`, rotulo: urls.length > 1 ? `Carregar imagens (${urls.length})` : `Carregar imagem de ${h}` }));
    };
    const alternador = alternadorDeVistas({
      vistas, principal: arte, alternativa: codigo, ferramentas,
      rotulos: {
        principal: { icone: "fonte", dica: "Ver código", anuncio: "Mostrando o diagrama." },
        alternativa: { icone: "diagrama", dica: "Ver diagrama", anuncio: "Mostrando o código do diagrama, pronto para copiar." },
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
      if (transborda) quadro.after(smEl("p", { class: "sm-dica-rolar", text: "Diagrama largo: role para o lado ou amplie." }));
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
        if (!valido) throw new Error("sintaxe Mermaid inválida");
        const { svg: marcacao } = await m.render("sm-mermaid-" + Date.now().toString(36) + "-" + ++seqDiagrama, fonte);
        // Documento inerte: nada daqui é buscado até o SVG limpo entrar na página.
        const s = new DOMParser().parseFromString(marcacao, "image/svg+xml").documentElement;
        if (s.localName !== "svg") throw new Error("saída inesperada");
        const { retiradas, mantidas } = smLimparSvg(s, (u) => permitidos.has(u));
        urlsDiagrama.clear();
        for (const u of retiradas) { urlsDiagrama.add(u); registrarExterno(u, "Imagem de diagrama", "Diagrama Mermaid", desenhar); }
        for (const [u, el] of mantidas) { urlsDiagrama.add(u); registrarExterno(u, "Imagem de diagrama", "Diagrama Mermaid", desenhar); el.setAttribute("data-sm-externo", u); }
        s.querySelectorAll(".sm-imagem-ausente").forEach((r) => { r.setAttribute("fill", cor("--sm-papel-2")); r.setAttribute("stroke", cor("--sm-regra-forte")); r.setAttribute("stroke-dasharray", "4 3"); });
        s.removeAttribute("height");
        s.setAttribute("aria-hidden", "true");
        s.setAttribute("focusable", "false");
        const novo = document.importNode(s, true);
        for (const img of novo.querySelectorAll("image[data-sm-externo]")) {
          const u = img.getAttribute("data-sm-externo");
          if (estadoExterno(u) !== "carregado") marcarExterno(u, "carregando");
          img.addEventListener("load", () => { marcarExterno(u, "carregado"); avisoImagens(); }, { once: true });
          img.addEventListener("error", () => { marcarExterno(u, "falhou", "a imagem não chegou"); avisoImagens(); }, { once: true });
        }
        arte.replaceChildren(novo);
        avisoImagens();
        // Rótulos nunca abaixo de ~80% do tamanho de origem: se não couber, rola na horizontal.
        if (alternador.emAlternativa()) medirNaVolta = true; else medir();
        const primeira = fonte.trim().split("\n")[0];
        arte.setAttribute("aria-label", (/flowchart|graph/.test(primeira) ? "Diagrama de fluxo." : "Diagrama.") + " O código em texto abre em “Ver código”.");
        ampliar.disabled = false;
      } catch (e) {
        renderizadores.delete(desenhar);
        falha(fig, `Não foi possível desenhar este diagrama (${String(e?.message ?? e).split("\n")[0].slice(0, 90)}).`, fonte, "Fonte do diagrama Mermaid");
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
  function urlsExternas(spec) {
    const achadas = [];
    (function andar(o) {
      if (!o || typeof o !== "object") return;
      for (const [k, v] of Object.entries(o)) {
        if (k === "url" && typeof v === "string") achadas.push(v);
        else andar(v);
      }
    })(spec);
    return achadas;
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
      if (!permitidos.has(smResolver(uri))) throw new Error("recurso externo sem permissão: " + smHost(uri));
      return sanitizarOriginal(uri, opt);
    };
    // Um pedido por endereço, compartilhado pelas figuras que o usam; o resultado (e não a
    // permissão) decide o estado. O Vega engole a falha de carga e desenha vazio: o estado guarda.
    loader.load = (uri, opt) => {
      const url = smResolver(uri);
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
      falha(fig, "Este gráfico tem um erro na especificação Vega-Lite (JSON inválido).", fonte, "Fonte do gráfico Vega-Lite");
      return { fig, desenhar: async () => {} };
    }
    const descricao = typeof spec?.description === "string" ? spec.description : "Gráfico";
    const arte = smEl("div", { class: "sm-grafico__arte" }, smEl("p", { class: "sm-espera", text: "Desenhando gráfico…" }));
    const codigo = vistaCodigo(fonte, "Código do gráfico Vega-Lite");
    const vistas = smEl("div", { class: "sm-vistas" }, arte, codigo);
    const ferramentas = smEl("div", { class: "sm-ferramentas", role: "group", "aria-label": "Gráfico" });
    const copiarCodigo = botaoCopiarIcone(fonte, codigo, "Vega-Lite");
    const quadro = smEl("div", { class: "sm-quadro sm-quadro--faixa sm-grafico__quadro" }, ferramentas, vistas);
    fig.append(quadro, smEl("figcaption", { class: "sm-legenda" }, smEl("span", { text: descricao })));
    // Endereços relativos são resolvidos contra o documento e também pedem permissão.
    const urls = urlsExternas(spec).map((u) => { try { return new URL(u, location.href).href; } catch { return u; } });
    const especificacao = structuredClone(spec);
    (function trocar(o) {
      if (!o || typeof o !== "object") return;
      for (const [k, v] of Object.entries(o)) {
        if (k === "url" && typeof v === "string") { try { o[k] = new URL(v, location.href).href; } catch {} }
        else trocar(v);
      }
    })(especificacao);
    let redesenharNaVolta = false;
    const alternador = alternadorDeVistas({
      vistas, principal: arte, alternativa: codigo, ferramentas,
      rotulos: {
        principal: { icone: "fonte", dica: "Ver código", anuncio: "Mostrando o gráfico." },
        alternativa: { icone: "grafico", dica: "Ver gráfico", anuncio: "Mostrando o código do gráfico, pronto para copiar." },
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
      const bloqueadas = urls.filter((u) => !permitidos.has(u));
      if (bloqueadas.length) {
        const h = smHost(bloqueadas[0]);
        arte._view?.finalize();
        arte.replaceChildren(avisoExterno({ urls: bloqueadas, titulo: "Dados externos não carregados", texto: `Este gráfico busca dados em ${h}. Sem permissão, nada é pedido a esse endereço.`, rotulo: `Carregar dados de ${h}` }));
        return;
      }
      try {
        if (!arte.querySelector("svg")) arte.replaceChildren(smEl("p", { class: "sm-espera", role: "status", text: urls.length ? `Carregando dados de ${smHost(urls[0])}…` : "Desenhando gráfico…" }));
        await desenharVega(arte, especificacao, descricao);
        const falhas = urls.filter((u) => estadoExterno(u) === "falhou");
        // Falha não se repete sozinha na volta: tentar de novo é decisão da pessoa.
        if (oculto) redesenharNaVolta = !falhas.length;
        if (falhas.length) {
          const x = externos.get(falhas[0]);
          arte._view?.finalize();
          arte.replaceChildren(avisoExterno({ urls: falhas, falha: true, titulo: `Os dados de ${x.host} não carregaram`, texto: `${x.detalhe ? x.detalhe[0].toUpperCase() + x.detalhe.slice(1) + ". " : ""}O gráfico precisa desses dados; o código continua em Ver código.`, rotulo: "Tentar de novo" }));
        }
      } catch (e) {
        const msg = String(e?.message ?? e);
        renderizadores.delete(desenhar);
        falha(fig, /fetch|load|network|Failed/i.test(msg) ? "Os dados do gráfico não chegaram. A fonte segue abaixo." : `Não foi possível desenhar este gráfico (${msg.slice(0, 90)}).`, fonte, "Fonte do gráfico Vega-Lite");
      }
    };
    for (const u of urls) registrarExterno(u, "Dados de gráfico", descricao, desenhar);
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
    const descricao = `Gráfico de barras da tabela: ${series.join(", ")} por ${(cab[0] || "linha").toLowerCase()}.`;
    arte.setAttribute("aria-label", descricao);
    const desenhar = async () => {
      if (!mostrandoGrafico) return;
      try {
        const s = structuredClone(spec);
        s.layer[1].encoding.color = { value: cor("--sm-tinta") };
        s.padding = { right: 110 };
        await desenharVega(arte, s, descricao);
      } catch {
        arte.replaceChildren(smEl("p", { class: "sm-falha__titulo", text: "Não foi possível desenhar o gráfico. A tabela continua disponível." }));
      }
    };
    renderizadores.add(desenhar);
    alternadorDeVistas({
      vistas, principal: regiao, alternativa: arte, ferramentas,
      rotulos: {
        principal: { icone: "grafico", dica: "Ver como gráfico", anuncio: "Mostrando a tabela." },
        alternativa: { icone: "tabela", dica: "Ver como tabela", anuncio: "Mostrando o gráfico da tabela." },
      },
      aoTrocar: (alt) => {
        mostrandoGrafico = alt;
        if (alt && !arte.querySelector("svg")) arte.replaceChildren(smEl("p", { class: "sm-espera", text: "Desenhando gráfico…" }));
        if (alt) desenhar();
      },
    });
    return { fig };
  }

  // ---- Imagem que o núcleo bloqueou ----
  function blocoImagem(endereco, alt) {
    let url;
    try { url = new URL(endereco, location.href).href; } catch { url = endereco; }
    const h = smHost(url);
    const fig = smEl("figure", { class: "sm-figura sm-larga" });
    const descricaoAlt = smEl("p", { class: "sm-bloqueado__alt" }, smEl("span", { class: "sr-only", text: "Descrição: " }), alt || "Sem descrição");
    fig.append(avisoExterno({ urls: [url], classe: "sm-bloqueado--imagem", titulo: "Imagem externa não carregada", extra: descricaoAlt, rotulo: `Carregar imagem de ${h}` }));
    const desenhar = () => {
      if (!permitidos.has(url)) return;
      const img = smEl("img", { src: url, alt: alt || "", decoding: "async", referrerpolicy: "no-referrer" });
      img.addEventListener("load", () => marcarExterno(url, "carregado"), { once: true });
      img.addEventListener("error", () => {
        marcarExterno(url, "falhou", "a imagem não chegou");
        fig.replaceChildren(avisoExterno({ urls: [url], falha: true, titulo: `A imagem de ${h} não carregou`, extra: descricaoAlt.cloneNode(true), rotulo: "Tentar de novo" }));
      }, { once: true });
      fig.replaceChildren(img, smEl("figcaption", { class: "sm-legenda", text: alt }));
    };
    registrarExterno(url, "Imagem", alt, desenhar);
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
  titulo.textContent = h1 ? h1.textContent : decodeURIComponent(location.pathname.split("/").pop() || location.host || "Documento");

  // Sumário (aparece no estilo Documentação, em telas largas)
  const titulos = [...doc.querySelectorAll("h2")];
  if (titulos.length > 1) {
    const lista = smEl("ol");
    for (const h of titulos) lista.append(smEl("li", {}, smEl("a", { href: "#" + encodeURIComponent(h.id), text: h.textContent.trim() })));
    sumario.replaceChildren(smEl("p", { class: "sumario__titulo", text: "Neste documento" }), lista);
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
  const SM_ESTADO_ROTULO = { bloqueado: "Carregar", carregando: "Carregando…", carregado: "Carregado", falhou: "Tentar de novo" };
  const itensExternos = new Map();
  function atualizarExternos() {
    const contagem = { bloqueado: 0, carregando: 0, carregado: 0, falhou: 0 };
    for (const u of externos.keys()) contagem[estadoExterno(u)]++;
    const total = externos.size;
    botaoExternos.hidden = total === 0;
    const [estado, rotulo] = contagem.bloqueado ? ["bloqueado", `Externos bloqueados (${contagem.bloqueado})`]
      : contagem.falhou ? ["falhou", `Externos com falha (${contagem.falhou})`]
      : contagem.carregando ? ["carregando", "Carregando externos…"]
      : ["liberado", `Externos carregados (${total})`];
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
      item.desc.textContent = [...x.descricoes].join(" · ") + (e === "falhou" ? ` — não carregou${x.detalhe ? ` (${x.detalhe})` : ""}` : "");
      item.botao.textContent = SM_ESTADO_ROTULO[e];
      if (e === "carregado" || e === "carregando") item.botao.setAttribute("aria-disabled", "true"); else item.botao.removeAttribute("aria-disabled");
    });
    permitirTodos.disabled = contagem.bloqueado + contagem.falhou === 0;
    permitirTodos.textContent = contagem.bloqueado ? "Carregar todos" : "Tentar de novo";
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
    anunciar(urls.length > 1 ? "Carregando recursos externos." : `Carregando de ${smHost(urls[0])}.`);
    await Promise.all([...alvos].map((r) => Promise.resolve(r({ carregar: true })).catch(() => {})));
    const concluir = () => {
      const falhas = urls.filter((u) => estadoExterno(u) === "falhou");
      anunciar(falhas.length ? `Não foi possível carregar de ${smHost(falhas[0])}.` : urls.length > 1 ? "Recursos externos carregados." : `Carregado de ${smHost(urls[0])}.`);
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
    anunciar(`Ainda carregando de ${smHost(pendente)}.`);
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
  function avisoExterno({ urls, titulo, texto, rotulo, classe = "", extra = null, falha = false }) {
    const botao = smEl("button", { type: "button", class: "botao" }, smIcone("externo"), rotulo);
    botao.addEventListener("click", () => permitir(urls, botao));
    return smEl("div", { class: `sm-bloqueado ${falha ? "sm-bloqueado--falha" : ""} ${classe}`.trim(), role: falha ? "alert" : "note" },
      smEl("p", { class: "sm-bloqueado__titulo", text: titulo }),
      extra, texto ? smEl("p", { text: texto }) : null,
      smEl("p", { class: "sm-bloqueado__url", text: urls.length > 1 ? `${urls[0]} e mais ${urls.length - 1}` : urls[0] }),
      botao);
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
    anunciar(`Estilo ${SM_ESTILOS[valor]}.` + (trecho ? ` Você continua em “${trecho}”.` : ""));
  }
  async function trocarTema(valor) {
    if (raiz.dataset.tema === valor) return;
    const ponto = pontoParaTroca();
    raiz.dataset.tema = valor;
    salvar();
    restaurarPonto(ponto);
    ancorar(ponto);
    await redesenharTudo();
    anunciar(`Tema ${SM_TEMAS[valor]}${valor === "sistema" ? ` (agora ${temaEfetivo()})` : ""}.`);
  }
  for (const r of ajustes.querySelectorAll('input[name="sm-estilo"]')) r.addEventListener("change", () => r.checked && trocarEstilo(r.value));
  for (const r of ajustes.querySelectorAll('input[name="sm-tema"]')) r.addEventListener("change", () => r.checked && trocarTema(r.value));
  movimento.checked = movimentoReduzido();
  movimento.addEventListener("change", () => {
    raiz.dataset.movimento = movimento.checked ? "reduzido" : "normal";
    salvar();
    anunciar(movimento.checked ? "Movimento reduzido." : "Movimento ativado.");
  });
  const aoMudarMovimento = () => { if (!raiz.dataset.movimento) movimento.checked = reduzSO.matches; };
  const aoMudarTema = () => { if (raiz.dataset.tema === "sistema") redesenharTudo(); };
  reduzSO.addEventListener("change", aoMudarMovimento);
  escuroSO.addEventListener("change", aoMudarTema);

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

  // ---------------- fonte recebida ----------------
  verFonte.addEventListener("click", () => {
    const mostrar = bruto.hidden;
    bruto.hidden = !mostrar;
    pagina.hidden = mostrar;
    verFonte.textContent = mostrar ? "Ver leitura" : "Ver fonte";
    verFonte.setAttribute("aria-pressed", String(mostrar));
    anunciar(mostrar ? "Mostrando o Markdown recebido." : "Mostrando a leitura.");
  });
  fechar.addEventListener("click", aoFechar);
  corrigir.addEventListener("click", aoCorrigir);
  restaurar.addEventListener("click", aoRestaurar);

  // Texto primeiro; realce e figuras quando chegam perto da vista.
  setTimeout(() => {
    aplicarRealce();
    const visiveis = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { visiveis.unobserve(e.target); e.target._desenhar?.(); }
    }, { root: raiz, rootMargin: "600px 0px" });
    for (const [fig, desenhar] of pendentes) { fig._desenhar = desenhar; visiveis.observe(fig); }
  }, 0);

  return {
    fechar,
    estado,
    soltarAncora: () => soltarAncora?.(),
    destruir() {
      soltarAncora?.();
      reduzSO.removeEventListener("change", aoMudarMovimento);
      escuroSO.removeEventListener("change", aoMudarTema);
      for (const fig of doc.querySelectorAll(".sm-grafico__arte")) fig._view?.finalize();
    },
  };
}

(() => {
  if (globalThis.__safariMarkdownInstalled) return;
  globalThis.__safariMarkdownInstalled = true;
  const api = globalThis.browser || globalThis.chrome;
  let host;
  let automatic = "ineligible";
  function scrollToFragment() {
    if (!host) return;
    leitor?.soltarAncora();
    if (!location.hash) {
      host.scrollTop = 0;
      return;
    }
    try {
      // Native fragment navigation cannot locate headings inside a ShadowRoot.
      const id = decodeURIComponent(location.hash.slice(1));
      host.shadowRoot.getElementById(id)?.scrollIntoView({ block: "start" });
    } catch {} // A malformed percent escape must not break reading or navigation.
  }
  window.addEventListener("hashchange", scrollToFragment);
  window.addEventListener("pageshow", () =>
    requestAnimationFrame(scrollToFragment),
  );
  let leitor;
  async function read(source, original = source, explanation = "") {
    if (!explanation && source.includes("\ufffd"))
      explanation = repairText(source).warning;
    const [result, prefs] = await Promise.all([
      api.runtime.sendMessage({ type: "render", source }),
      api.runtime.sendMessage({ type: "preferencias" }).catch(() => null),
    ]);
    if (result.error) throw new Error(result.error);
    const nextHost = document.createElement("safari-markdown-reader");
    nextHost.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;display:block;overflow:auto";
    const shadow = nextHost.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = result.css
      .replace(
        /:root((?:\[[^\]]+\])*)((?::not\([^)]*\))*)/g,
        (_, attrs, nots) =>
          ":host" + (attrs || nots ? "(" + attrs + nots + ")" : ""),
      )
      .replace(/\bhtml\s*\{/g, ":host {");
    shadow.append(style);
    const fragment = safeDocument(result.html, location.href);
    const nextReader = smMontarLeitor({
      raiz: nextHost,
      sombra: shadow,
      fragmento: fragment,
      original,
      explicacao: explanation,
      preferencias: prefs?.valor,
      aoPreferir: (valor) =>
        api.runtime
          .sendMessage({ type: "preferencias", valor })
          .catch(() => {}),
      aoFechar: () => {
        leitor?.destruir();
        leitor = null;
        host.remove();
        host = null;
      },
      aoCorrigir: () => {
        const fixed = repairText(original);
        read(fixed.text, original, fixed.warning).catch((error) => {
          leitor.estado.textContent = error.message;
        });
      },
      aoRestaurar: () =>
        read(original, original, "Fonte recebida restaurada").catch((error) => {
          leitor.estado.textContent = error.message;
        }),
    });
    // Links do texto e do sumário: a navegação nativa não acha títulos dentro do ShadowRoot.
    shadow.addEventListener("click", (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor = event.target.closest("a[href]");
      if (!anchor) return;
      const destination = new URL(anchor.href);
      if (
        destination.origin === location.origin &&
        destination.pathname === location.pathname &&
        destination.search === location.search &&
        destination.hash
      ) {
        // Keep the default action/history, including repeated clicks on the same hash.
        requestAnimationFrame(scrollToFragment);
      }
    });
    // Commit only after parsing, sanitization and reader construction succeeded.
    document.documentElement.append(nextHost);
    leitor?.destruir();
    host?.remove();
    host = nextHost;
    leitor = nextReader;
    smFontes();
    try {
      leitor.fechar.focus({ preventScroll: true });
    } catch {}
    requestAnimationFrame(scrollToFragment);
  }
  api.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== api.runtime.id) return false;
    if (message?.type === "reader-state") {
      reply({ executed: true, automatic });
      return false;
    }
    if (!["read-page", "read-selection"].includes(message?.type)) return false;
    const source =
      message.type === "read-selection"
        ? window.getSelection().toString()
        : document.body.innerText;
    if (!source.trim()) {
      reply({ error: "Selecione texto na página antes de usar esta opção." });
      return false;
    }
    read(source).then(
      () => reply({ ok: true }),
      (error) => reply({ error: error.message }),
    );
    return true;
  });
  const source = rawMarkdown(document);
  if (source !== null) {
    const decoded = decodeDocument(source, document.characterSet);
    automatic = "pending";
    read(decoded.text, source, decoded.warning).then(
      () => {
        automatic = "rendered";
      },
      () => {
        automatic = "failed";
      },
    );
  }
})();


})();
