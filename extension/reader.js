import { localizeDocument, t, uiText } from "./i18n.js";
import { MAX_BYTES } from "./wasm.js";
import { safeDocument } from "./dom.js";
import { decodeBytes, repairText } from "./charset.js";
import { smCriarSuporteLeitor, smMontarLeitor } from "./leitor.js";

import { bindVaultLinkPreview } from "./vault-link-preview.js";

localizeDocument();
const api = globalThis.browser || globalThis.chrome;
const source = document.getElementById("source");
const entry = document.getElementById("entry");
const status = document.getElementById("status");
const chooser = document.getElementById("file");
const resume = document.getElementById("resume");
let current;
let operation = 0;

function openEntry(message = "") {
  status.textContent = message;
  entry.hidden = false;
  if (current) current.raiz.hidden = true;
  resume.hidden = !current;
  chooser.focus();
}

function showReading() {
  status.textContent = "";
  entry.hidden = true;
  current.raiz.hidden = false;
  current.reader.fechar.focus({ preventScroll: true });
}

function animateReading(raiz, leaving = false) {
  if (raiz.dataset.movimento === "reduzido" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const frames = [{ opacity: 0, transform: "translateX(16px)" }, { opacity: 1, transform: "none" }];
  return raiz.animate(leaving ? frames.reverse() : frames, {
    duration: leaving ? 160 : 240,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  }).finished.catch(() => {});
}

async function show({ text, original = text, note = "", file, vaultNote, id = ++operation }) {
  if (!note && text.includes("\ufffd")) note = uiText(repairText(text).warning);
  const prepared = vaultNote?.prepare(text);
  const [result, prefs] = await Promise.all([
    api.runtime.sendMessage({ type: "render", source: prepared?.text ?? text }),
    api.runtime.sendMessage({ type: "preferencias" }).catch(() => null),
  ]);
  if (id !== operation) return false;
  if (!result || result.error) throw new Error(result?.error || t("renderFailed"));

  const { raiz, sombra } = smCriarSuporteLeitor();
  raiz.hidden = true;
  const styles = ["leitor-sombra.css"];
  if (vaultNote) styles.push("vault-link-preview.css");
  const ready = Promise.all(styles.map((name) => new Promise((resolve, reject) => {
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = api.runtime.getURL(name);
    style.onload = resolve;
    style.onerror = () => reject(new Error(t("readerStyleFailed")));
    sombra.append(style);
  })));
  document.body.append(raiz);
  try {
    await ready;
    if (id !== operation) {
      raiz.remove();
      return false;
    }
    function rerender(nextText, nextNote) {
      show({ text: nextText, original, note: nextNote, file, vaultNote }).catch((error) => {
        reader.estado.textContent = error.message;
      });
    }
    const reader = smMontarLeitor({
      raiz, sombra, fragmento: safeDocument(result.html, vaultNote?.url ?? null, document, prepared?.resolve),
      original, explicacao: note, preferencias: prefs?.valor, baseURL: vaultNote?.url ?? null,
      tituloDocumento: vaultNote?.title, painelVault: vaultNote?.panel,
      arquivo: file, imagemLocal: vaultNote?.image,
      aoFechar: () => {
        if (vaultNote) vaultNote.back();
        else { operation++; openEntry(); }
      },
      aoCorrigir: () => {
        const repaired = repairText(original);
        rerender(repaired.text, uiText(repaired.warning));
      },
      aoRestaurar: () => rerender(original, t("sourceRestored")),
      aoPreferir: (valor) => api.runtime.sendMessage({ type: "preferencias", valor }).catch(() => {}),
    });
    if (vaultNote) sombra.addEventListener("click", (event) => {
      const link = event.target.closest("a[data-note-path]");
      if (!link) return;
      event.preventDefault();
      if (link.dataset.notePath === vaultNote.path) reader.abrirTrecho(link.dataset.noteHash);
      else vaultNote.open(link.dataset.notePath, link.dataset.noteHash);
    }, true);
    const stopPreview = vaultNote && bindVaultLinkPreview({
      root: sombra, article: sombra.querySelector(".sm-doc"), getNote: vaultNote.previewNote,
    });
    if (current) {
      current.stopPreview?.();
      current.reader.destruir();
      current.raiz.remove();
      if (current.file && current.file !== file) URL.revokeObjectURL(current.file.url);
    }
    current = { raiz, reader, file, stopPreview };
    source.value = original;
    showReading();
    if (vaultNote) {
      void animateReading(raiz);
      requestAnimationFrame(() => reader.abrirTrecho(vaultNote.hash, vaultNote.query));
    } else requestAnimationFrame(reader.navegarTrecho);
    return true;
  } catch (error) {
    raiz.remove();
    throw error;
  }
}

async function openFile(file) {
  const id = ++operation;
  if (file.size > MAX_BYTES) {
    openEntry(t("chooseFileSize"));
    return;
  }
  let imported;
  try {
    const result = decodeBytes(new Uint8Array(await file.arrayBuffer()));
    if (id !== operation) return;
    imported = { nome: file.name, url: URL.createObjectURL(file) };
    await show({
      text: result.text,
      note: uiText(result.warning),
      file: imported,
      id,
    });
  } catch (error) {
    if (id === operation) openEntry(t("fileReadFailed", error.message));
  } finally {
    if (imported && current?.file !== imported) URL.revokeObjectURL(imported.url);
  }
}

document.getElementById("render").onclick = () => {
  show({ text: source.value }).catch((error) => { status.textContent = error.message; });
};
resume.onclick = () => { operation++; showReading(); };
chooser.onchange = (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (file) void openFile(file);
};
window.addEventListener("hashchange", () => current?.reader.navegarTrecho());

const received = location.hash.match(/^#import-([0-9a-f-]{36})$/);
const folderImport = location.hash.match(/^#vault-import-([0-9a-f-]+)$/)?.[1];
if (received) {
  status.textContent = t("openingFile");
  history.replaceState(null, "", location.pathname);
  try {
    const file = await api.runtime.sendMessage({ type: "take-local-file", id: received[1] });
    if (!file || typeof file.data !== "string") throw new Error(t("importUnavailable"));
    const bytes = Uint8Array.from(atob(file.data), (char) => char.charCodeAt(0));
    await openFile(new File([bytes], file.name, { type: "text/markdown" }));
  } catch {
    openEntry(t("fileUnavailable"));
  }
} else if (folderImport || /^#vault(?:-remote(?:=|$)|$)/.test(location.hash)) {
  if (folderImport) {
    document.body.classList.add("vault-page");
    document.getElementById("vault").hidden = false;
    document.getElementById("vault-local-picker").hidden = true;
    document.getElementById("vault-loading-message").textContent = t("vaultPreparing");
    document.getElementById("vault-loading").hidden = false;
  }
  const { bindVault } = await import("./vault.js").catch((error) => {
    document.getElementById("vault").hidden = true;
    document.body.classList.remove("vault-page");
    openEntry(t("vaultLoadError"));
    throw error;
  });
  const folderTransfer = folderImport ? new URLSearchParams(location.search).get("vault-transfer") : null;
  const remoteMode = location.hash.startsWith("#vault-remote");
  const remoteParams = new URLSearchParams(remoteMode ? location.hash.slice(1) : "");
  const remoteAddress = remoteParams.get("vault-remote") || "";
  const sourceTab = remoteParams.get("githubTab");
  const githubTab = sourceTab && /^\d+$/.test(sourceTab) && Number.isSafeInteger(Number(sourceTab))
    ? Number(sourceTab) : undefined;
  bindVault({
    error: (message) => { if (current) current.reader.estado.textContent = message; },
    show: (text, vaultNote) => show({ text, vaultNote }).catch((error) => {
      if (current) current.reader.estado.textContent = error.message;
      throw error;
    }),
    async close() {
      const id = ++operation;
      if (!current) return;
      await animateReading(current.raiz, true);
      if (id !== operation) return;
      current.stopPreview?.();
      current.reader.destruir();
      current.raiz.remove();
      current = null;
    },
  }, { remoteMode, remoteAddress, folderImport, folderTransfer, githubTab });
} else if (location.hash === "#file") {
  openEntry(t("directUnavailable"));
} else if (location.hash === "#unknown") {
  openEntry(t("pageUnavailable"));
} else {
  entry.hidden = false;
}
