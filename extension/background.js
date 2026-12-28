import { loadMarkdown } from "./wasm.js";
const api = globalThis.browser || globalThis.chrome;
let renderer;
const texto = (arquivo) =>
  fetch(api.runtime.getURL(arquivo)).then((r) => r.text());
// Uma folha: base de leitura (tokens, tipografia) + moldura do leitor (barra, figuras, estilos).
const css = Promise.all([texto("reader-core.css"), texto("leitor.css")]).then(
  (partes) => partes.join("\n"),
);
// Bibliotecas das figuras: só entram na aba quando o documento tem a figura correspondente.
// Rodam no mundo isolado da extensão, nunca no script da página, a partir dos arquivos do pacote.
const BIBLIOTECAS = {
  mermaid: ["vendor/mermaid.min.js"],
  vega: [
    "vendor/vega.min.js",
    "vendor/vega-lite.min.js",
    "vendor/vega-interpreter.js",
  ],
  realce: ["vendor/realce.js"],
};
// Preferências de leitura valem para a sessão do navegador (sem permissão de armazenamento).
let preferencias = null;
function base64(buffer) {
  const bytes = new Uint8Array(buffer);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
// Fontes do pacote (OFL) descritas em fonts.css; vão à aba como bytes e entram por FontFace,
// sem depender do CSP da página nem expor endereços da extensão a ela.
const FONTE = /^fonts\/[a-z0-9-]+\.woff2$/;
let faces;
async function carregarFaces() {
  const folha = await texto("fonts.css");
  const lista = [];
  for (const [, corpo] of folha.matchAll(/@font-face\s*{([^}]*)}/g)) {
    const campo = (nome) => corpo.match(new RegExp(nome + ":\\s*([^;]+);"))?.[1].trim();
    const arquivo = corpo.match(/url\("([^"]+)"\)/)?.[1];
    if (!arquivo || !FONTE.test(arquivo)) continue;
    const bytes = await (await fetch(api.runtime.getURL(arquivo))).arrayBuffer();
    lista.push({
      familia: campo("font-family").replace(/^"|"$/g, ""),
      estilo: campo("font-style") ?? "normal",
      peso: campo("font-weight") ?? "400",
      faixa: campo("unicode-range") ?? "U+0-10FFFF",
      dados: base64(bytes),
    });
  }
  return lista;
}
const tarefas = {
  async render(message) {
    if (typeof message.source !== "string") throw new Error("Fonte inválida.");
    renderer ||= loadMarkdown().catch((error) => {
      renderer = null;
      throw error;
    });
    return { html: (await renderer)(message.source), css: await css };
  },
  async biblioteca(message, sender) {
    const files = BIBLIOTECAS[message.nome];
    if (!files || !sender.tab) throw new Error("Biblioteca indisponível.");
    await api.scripting.executeScript({
      target: { tabId: sender.tab.id, frameIds: [sender.frameId ?? 0] },
      files,
    });
    return { ok: true };
  },
  async fontes() {
    faces ||= carregarFaces().catch((error) => {
      faces = null;
      throw error;
    });
    return { faces: await faces };
  },
  async preferencias(message) {
    const v = message.valor;
    if (v && typeof v === "object")
      preferencias = {
        estilo: String(v.estilo ?? ""),
        tema: String(v.tema ?? ""),
        movimento: v.movimento ? String(v.movimento) : null,
      };
    return { valor: preferencias };
  },
};
api.runtime.onMessage.addListener((message, sender, reply) => {
  const tarefa = Object.hasOwn(tarefas, message?.type) && tarefas[message.type];
  if (!tarefa || sender.id !== api.runtime.id) return false;
  tarefa(message, sender).then(reply, (error) =>
    reply({ error: error.message }),
  );
  return true;
});
