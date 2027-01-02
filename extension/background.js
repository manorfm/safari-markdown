import { loadMarkdown, MAX_BYTES } from "./wasm.js";
import { realcar } from "./vendor/realce.js";
import { folderImportId, offerFolderImport, receiveFolderImport } from "./vault-handoff.js";
import { validateCapture } from "./capture-format.js";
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
};
// Preferências de leitura valem para a sessão do navegador (sem permissão de armazenamento).
let preferencias = null;
const localFiles = new Map();
const readerURL = api.runtime.getURL("reader.html");
const captures = new Map();
const captureURL = api.runtime.getURL("capture.html");
function takeCapture(id) {
  const entry = captures.get(id);
  if (!entry) return null;
  clearTimeout(entry.expiry);
  captures.delete(id);
  return entry.value;
}
function takeLocalFile(id) {
  const file = localFiles.get(id);
  if (!file) return null;
  localFiles.delete(id);
  clearTimeout(file.expiry);
  return { name: file.name, data: file.data };
}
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
  async "open-capture"(message, sender) {
    if (sender.url?.split("#")[0] !== api.runtime.getURL("popup.html")) return { ok: false };
    const value = validateCapture(message.capture);
    if (!value) return { ok: false };
    if (captures.size >= 8) takeCapture(captures.keys().next().value);
    const id = crypto.randomUUID();
    captures.set(id, { value, expiry: setTimeout(() => captures.delete(id), 60_000) });
    try {
      await api.tabs.create({ url: captureURL + "#" + id });
      return { ok: true };
    } catch {
      takeCapture(id);
      return { ok: false };
    }
  },
  async "take-capture"(message, sender) {
    if (sender.url?.split("#")[0] !== captureURL || typeof message.id !== "string") return null;
    return takeCapture(message.id);
  },
  async "stage-vault-selection"(message, sender) {
    if (sender.url?.split("#")[0] !== api.runtime.getURL("popup.html") ||
        typeof message.id !== "string" || !folderImportId.test(message.id)) return { ok: false };
    let forwarding;
    const selection = await receiveFolderImport(message.id, "popup", {
      prepare(folder) { forwarding = offerFolderImport(message.id, "reader", () => folder); },
    });
    return { ok: Boolean(selection && await forwarding) };
  },
  async "open-local-file"(message, sender) {
    if (sender.url !== api.runtime.getURL("popup.html")) throw new Error("Origem inválida.");
    const { name, data } = message;
    if (typeof name !== "string" || typeof data !== "string" || data.length > Math.ceil(MAX_BYTES / 3) * 4) {
      throw new Error("Arquivo inválido.");
    }
    const id = crypto.randomUUID();
    const expiry = setTimeout(() => localFiles.delete(id), 30_000);
    localFiles.set(id, { name, data, expiry });
    try {
      await api.tabs.create({ url: `${readerURL}#import-${id}` });
    } catch (error) {
      takeLocalFile(id);
      throw error;
    }
    return { ok: true };
  },
  async "take-local-file"(message, sender) {
    if (sender.url?.split("#")[0] !== readerURL) throw new Error("Origem inválida.");
    return takeLocalFile(message.id);
  },
  async render(message) {
    if (typeof message.source !== "string") throw new Error("Fonte inválida.");
    renderer ||= loadMarkdown().catch((error) => {
      renderer = null;
      throw error;
    });
    return { html: (await renderer)(message.source), css: await css };
  },
  async realce(message) {
    if (!Array.isArray(message.blocos)) throw new Error("Blocos inválidos.");
    // O realce é decorativo. Limita o trabalho com documentos ou blocos muito extensos.
    let restante = 65_536;
    const tokens = await Promise.all(message.blocos.map((bloco) => {
      const { codigo, linguagem } = bloco ?? {};
      if (typeof codigo !== "string" || typeof linguagem !== "string" ||
          codigo.length > 16_384 || codigo.length > restante) return null;
      restante -= codigo.length;
      return realcar(codigo, linguagem).catch(() => null);
    }));
    return { tokens };
  },
  async biblioteca(message, sender) {
    const files = Object.hasOwn(BIBLIOTECAS, message.nome) && BIBLIOTECAS[message.nome];
    // Páginas da própria extensão carregam scripts do pacote; executeScript é para abas web.
    if (files && sender.url?.split("#")[0] === readerURL) return { arquivos: files };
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
