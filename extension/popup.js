import { t } from "./i18n.js";
import { githubRepositoryPage } from "./github-bridge.js";
const api = globalThis.browser || globalThis.chrome;
const status = document.getElementById("status");
const exploreRemote = document.getElementById("explore-remote-vault");
const topFrame = { frameId: 0 };

function remoteIndexURL(value) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password ||
        /[?#]/.test(url.href) || /%2f|%5c/i.test(url.pathname) ||
        !/(?:\/|\/index\.html?|\.json)$/i.test(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

async function offerRemoteVault(tab) {
  const github = githubRepositoryPage(tab.url);
  if (github?.kind === "catalog" && exploreRemote) {
    exploreRemote.hidden = false;
    exploreRemote.onclick = () => openGithubVault(tab.id, github.href);
    status.textContent = t("remoteDetected");
    return true;
  }
  const url = remoteIndexURL(tab.url);
  if (!url || !exploreRemote) return false;
  let candidate;
  try {
    candidate = await api.tabs.sendMessage(tab.id, { type: "remote-vault-candidate" }, topFrame);
  } catch {
    return false;
  }
  // The response must describe the same tab location, which may have changed.
  if (remoteIndexURL(candidate?.url) !== url) return false;
  exploreRemote.hidden = false;
  exploreRemote.onclick = async () => {
    try {
      const reader = api.runtime.getURL("reader.html");
      await api.tabs.create({ url: reader + "#vault-remote=" + encodeURIComponent(url) });
      window.close();
    } catch {
      status.textContent = t("remoteOpenFailed");
    }
  };
  status.textContent = t("remoteDetected");
  return true;
}

async function openGithubVault(tabId, url) {
  try {
    const source = githubRepositoryPage((await api.tabs.get(tabId)).url);
    if (source?.href !== url) throw new Error();
    const reader = api.runtime.getURL("reader.html");
    await api.tabs.create({ url: reader + "#vault-remote=" + encodeURIComponent(url) + "&githubTab=" + tabId });
    window.close();
  } catch {
    status.textContent = t("remoteOpenFailed");
  }
}

async function command(type) {
  status.textContent = t("checkingTab");
  if (type === "read-markdown" && exploreRemote) {
    exploreRemote.hidden = true;
    exploreRemote.onclick = null;
  }
  let tab;
  try {
    [tab] = await api.tabs.query({ active: true, currentWindow: true });
  } catch {
    status.textContent =
      t("noActiveTab");
    return;
  }
  if (!Number.isInteger(tab?.id) || tab.id < 0) {
    status.textContent =
      t("noActivePage");
    return;
  }
  if (type === "read-markdown" && await offerRemoteVault(tab)) return;
  // Um pacote para qualquer endereço (http, https, file, ftp…): não há filtro por esquema aqui.
  // Se o navegador recusar a página, a mensagem diz o que aconteceu com esta aba.
  let protocol;
  try {
    protocol = new URL(tab.url).protocol;
  } catch {
    protocol = "";
  }
  // Páginas do próprio navegador e de extensões nunca recebem script; todo o resto tenta.
  if (
    /^(?:safari|about|chrome|edge|view-source|[a-z-]*-?extension|favorites|bookmarks):$/.test(
      protocol,
    )
  ) {
    status.textContent =
      t("skipBrowserPage");
    return;
  }
  // executeScript checks current access even if an earlier content script is still present.
  let frames;
  try {
    frames = await api.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [0] },
      files: ["content.js"],
    });
  } catch (error) {
    // Only explicit permission errors justify site-authorization advice.
    const denied =
      /(?:missing host permission|permission denied|not (?:have|granted).*permission|access denied)/i.test(
        error?.message || "",
      );
    status.textContent = !protocol
      ? t("unknownTabAccess")
      : protocol === "file:"
        ? t("localTabAccess")
        : denied
          ? t("siteAccess")
          : t("readerStartFailed");
    return;
  }
  if (
    !Array.isArray(frames) ||
    frames.length !== 1 ||
    frames[0]?.frameId !== 0 ||
    Object.hasOwn(frames[0], "error")
  ) {
    status.textContent =
      t("primaryFrame");
    return;
  }
  let response;
  try {
    response = await api.tabs.sendMessage(tab.id, { type }, topFrame);
  } catch {
    status.textContent =
      t("readerCommunication");
    return;
  }
  if (response?.code === "NOT_MARKDOWN") {
    status.textContent = t("noMarkdown");
    return;
  }
  if (response?.error) {
    status.textContent = response.error;
    return;
  }
  if (response?.ok !== true) {
    status.textContent =
      t("readingUnconfirmed");
    return;
  }
  // A verificação automática pode terminar enquanto o seletor de pastas está aberto.
  if (document.getElementById("popup-folder")?.dataset?.picking !== "true" &&
      document.body?.dataset?.capturing !== "true") window.close();
}
document.getElementById("page").onclick = () => command("read-page");
document.getElementById("selection").onclick = () => command("read-selection");
const tryMarkdown = document.getElementById("try-markdown");
if (tryMarkdown) tryMarkdown.onclick = () => command("read-markdown");

const activation = document.getElementById("activation");
if (activation)
  activation.onclick = async () => {
    const output = document.getElementById("activation-status");
    const messages = {
      failed:
        t("autoFailed"),
      rendered:
        t("autoRendered"),
      ineligible:
        t("autoIneligible"),
      pending:
        t("autoPending"),
    };
    let state;
    try {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      if (Number.isInteger(tab?.id) && tab.id >= 0)
        state = await api.tabs.sendMessage(tab.id, { type: "reader-state" }, topFrame);
    } catch {} // No native error, content or path belongs in this diagnostic.
    output.textContent =
      state?.executed === true && Object.hasOwn(messages, state.automatic)
        ? messages[state.automatic]
        : t("autoUnconfirmed");
  };
