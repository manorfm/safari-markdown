import { loadMarkdown, MAX_BYTES } from "./wasm.js";
import { safeDocument, decorate } from "./dom.js";
import { decodeBytes, repairText } from "./charset.js";
const source = document.getElementById("source"),
  status = document.getElementById("status"),
  article = document.getElementById("document"),
  raw = document.getElementById("raw");
const api = globalThis.browser || globalThis.chrome;
status.textContent = `Ensaio ${api.runtime.getManifest().version} · recursos externos bloqueados. Nenhum dado sai do leitor.`;
let renderer,
  original = "",
  byteURL;
if (location.hash === "#file" || location.hash === "#unknown") {
  status.textContent =
    location.hash === "#file"
      ? "A abertura direta de arquivo local no Safari ainda não foi homologada. Este seletor é uma importação opcional, não substitui o arquivo já aberto. Nada é enviado."
      : "Não foi possível identificar a página ativa. Escolha o arquivo original no seletor (preserva os bytes) ou cole Markdown. Nada é enviado.";
  document.getElementById("file").focus();
}
async function show(text, note = "") {
  if (!note && text.includes("\ufffd")) note = repairText(text).warning;
  try {
    renderer ||= loadMarkdown().catch((error) => {
      renderer = null;
      throw error;
    });
    const html = (await renderer)(text);
    article.replaceChildren(safeDocument(html, null));
    decorate(article, status);
    raw.textContent = original;
    raw.hidden = true;
    article.hidden = false;
    document.getElementById("entry").hidden = true;
    status.textContent =
      (note ? note + " · " : "") +
      "Rust + Wasm local · recursos externos bloqueados.";
  } catch (error) {
    status.textContent = error.message;
  }
}
function forgetBytes() {
  if (byteURL) URL.revokeObjectURL(byteURL);
  byteURL = null;
  document.getElementById("download").hidden = true;
}
document.getElementById("render").onclick = () => {
  forgetBytes();
  original = source.value;
  show(original);
};
document.getElementById("edit").onclick = () => {
  document.getElementById("entry").hidden = false;
  source.focus();
};
document.getElementById("original").onclick = () => {
  raw.hidden = !raw.hidden;
  article.hidden = !raw.hidden;
};
document.getElementById("repair").onclick = () => {
  const result = repairText(original);
  show(result.text, result.warning);
};
document.getElementById("restore").onclick = () =>
  show(original, "Fonte recebida restaurada");
document.getElementById("theme").onchange = (event) => {
  document.documentElement.dataset.tema = event.target.value;
};
document.getElementById("file").onchange = async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > MAX_BYTES) {
    status.textContent = "Limite do ensaio: 1 MiB de texto UTF-8.";
    return;
  }
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = decodeBytes(bytes);
    forgetBytes();
    byteURL = URL.createObjectURL(file);
    const download = document.getElementById("download");
    download.href = byteURL;
    download.download = file.name;
    download.hidden = false;
    source.value = result.text;
    original = result.text;
    await show(original, result.encoding + " · " + result.warning);
  } catch (error) {
    status.textContent = "Não foi possível ler este arquivo: " + error.message;
  }
};
