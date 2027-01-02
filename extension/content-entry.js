import { t } from "./i18n.js";
import { readGithubPage } from "./github-bridge.js";

(() => {
  if (window === window.top && location.origin === "https://github.com") {
    globalThis.__safariMarkdownGitHubRead = (url) => readGithubPage(url, location.href);
  }
  if (globalThis.__safariMarkdownInstalled) return;
  globalThis.__safariMarkdownInstalled = true;
  const api = globalThis.browser || globalThis.chrome;
  const readerAttribute = "data-safari-markdown-reader";
  const readerRevision = "4";
  const disposeEvent = "safari-markdown:dispose";
  const closeEvent = "safari-markdown:close";
  let host;
  let automatic = "ineligible";
  let markdownReading;
  let closeCount = 0;
  document.addEventListener(closeEvent, () => { closeCount++; });

  // Declarative and on-demand scripts can have different globals but share the same DOM.
  function mountedReaders() {
    return [...document.querySelectorAll("html > safari-markdown-reader")].filter(
      (element) => element.shadowRoot?.querySelector(".sm-shell"),
    );
  }
  function removeReader(element) {
    if (element === host) {
      leitor?.destruir();
      host = null;
      leitor = null;
    } else {
      element.dispatchEvent(new Event(disposeEvent));
    }
    element.remove();
  }
  function reuseReader() {
    const readers = mountedReaders();
    const current = readers.findLast((element) =>
      element.getAttribute(readerAttribute) === readerRevision && !element.shadowRoot.querySelector(".sm-native-close:checked"),
    );
    if (!current) return false;
    for (const element of readers) {
      if (element !== current) removeReader(element);
    }
    return true;
  }
  const scrollToFragment = () => leitor?.navegarTrecho();
  window.addEventListener("hashchange", scrollToFragment);
  window.addEventListener("pageshow", () => requestAnimationFrame(scrollToFragment));
  let leitor;

  async function read(source, original = source, explanation = "", { reuse = false, replace } = {}) {
    const before = closeCount;
    if (!explanation && source.includes("\ufffd"))
      explanation = uiText(repairText(source).warning);
    const [result, prefs] = await Promise.all([
      api.runtime.sendMessage({ type: "render", source }),
      api.runtime.sendMessage({ type: "preferencias" }).catch(() => null),
    ]);
    if (result.error) throw new Error(result.error);
    if (before !== closeCount || (replace && !replace.isConnected)) return false;
    if (reuse && reuseReader()) return true;
    const { raiz: nextHost, sombra: shadow } = smCriarSuporteLeitor();
    nextHost.setAttribute(readerAttribute, readerRevision);
    const style = document.createElement("style");
    // Safari can inject the reader into a CSP sandbox that suppresses event callbacks.
    const probe = document.createElement("button");
    let nativeControls = true;
    probe.addEventListener("click", () => { nativeControls = false; }, { once: true });
    probe.click();
    nextHost.toggleAttribute("data-sm-native", nativeControls);
    style.textContent = smEstilosLeitor(result.css, nativeControls);
    shadow.append(style);
    const fragment = safeDocument(result.html, location.href);
    const nextReader = smMontarLeitor({
      raiz: nextHost,
      sombra: shadow,
      fragmento: fragment,
      original,
      explicacao: explanation,
      preferencias: prefs?.valor,
      nativeControls,
      aoPreferir: (valor) =>
        api.runtime
          .sendMessage({ type: "preferencias", valor })
          .catch(() => {}),
      aoFechar: () => {
        document.dispatchEvent(new Event(closeEvent));
        for (const element of mountedReaders()) removeReader(element);
      },
      aoCorrigir: () => {
        const fixed = repairText(original);
        read(fixed.text, original, uiText(fixed.warning), { replace: nextHost }).catch((error) => {
          nextReader.estado.textContent = error.message;
        });
      },
      aoRestaurar: () =>
        read(original, original, t("sourceRestored"), { replace: nextHost }).catch((error) => {
          nextReader.estado.textContent = error.message;
        }),
    });
    nextHost.addEventListener(disposeEvent, () => {
      nextReader.destruir();
      if (host === nextHost) {
        host = null;
        leitor = null;
      }
    }, { once: true });
    // Commit only after parsing, sanitization and reader construction succeeded.
    const preceding = mountedReaders();
    document.documentElement.append(nextHost);
    for (const element of preceding) removeReader(element);
    host = nextHost;
    leitor = nextReader;
    try {
      leitor.fechar.focus({ preventScroll: true });
    } catch {}
    requestAnimationFrame(scrollToFragment);
    return true;
  }
  async function readMarkdown() {
    if (document.readyState === "loading") {
      await new Promise((resolve) => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
    }
    if (reuseReader()) {
      automatic = "rendered";
      return { ok: true };
    }
    if (markdownReading) return markdownReading;
    const source = rawMarkdown(document);
    if (source === null) return { ok: false, code: "NOT_MARKDOWN" };
    const decoded = decodeDocument(source, document.characterSet);
    automatic = "pending";
    markdownReading = read(decoded.text, source, uiText(decoded.warning), { reuse: true }).then(
      (rendered) => {
        automatic = rendered ? "rendered" : "ineligible";
        return { ok: rendered };
      },
      () => {
        automatic = "failed";
        return { ok: false, error: t("renderTabFailed") };
      },
    ).finally(() => { markdownReading = null; });
    return markdownReading;
  }
  function remoteVaultCandidate() {
    const url = new URL(location.href);
    if (url.protocol !== "https:" || url.username || url.password ||
        /[?#]/.test(url.href) || /%2f|%5c/i.test(url.pathname)) return null;
    const mime = document.contentType;
    const json = /\.json$/i.test(url.pathname) &&
      (mime === "application/json" || /^application\/[\w.+-]+\+json$/.test(mime));
    if (!json && (mime !== "text/html" || !/(?:\/|\/index\.html?)$/i.test(url.pathname))) return null;
    const root = url.pathname.endsWith("/") ? url : new URL(".", url);
    const noteUnderRoot = (href) => {
      if (typeof href !== "string" || /[\\]|%2f|%5c/i.test(href)) return false;
      try {
        const note = new URL(href, url);
        return note.origin === root.origin && !note.username && !note.password &&
          !/[?#]/.test(note.href) && note.pathname.startsWith(root.pathname) &&
          /\.(?:md|markdown|mdown|mkd)$/i.test(decodeURIComponent(note.pathname));
      } catch {
        return false;
      }
    };
    if (json) {
      const content = document.body?.textContent;
      if (!content || content.length > 1024 * 1024) return null;
      try {
        const index = JSON.parse(content);
        return index?.version === 1 && Array.isArray(index.notes) &&
          index.notes.some((note) => noteUnderRoot(note?.path)) ? url.href : null;
      } catch {
        return null;
      }
    }
    const listing = /^(?:index of|directory listing for)\s+\//i;
    if (!listing.test(document.title?.trim()) &&
        !listing.test(document.querySelector("h1")?.textContent?.trim()) &&
        !document.body?.querySelector("[data-safari-markdown-vault]")) return null;
    return [...document.querySelectorAll("a[href]")].some((link) =>
      noteUnderRoot(link.getAttribute("href"))) ? url.href : null;
  }
  api.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== api.runtime.id) return false;
    if (message?.type === "remote-vault-candidate") {
      reply({ url: remoteVaultCandidate() });
      return false;
    }
    if (message?.type === "reader-state") {
      reply({ executed: true, automatic });
      return false;
    }
    if (message?.type === "read-markdown") {
      readMarkdown().then(reply, () => reply({ error: t("readTabFailed") }));
      return true;
    }
    if (!["read-page", "read-selection"].includes(message?.type)) return false;
    const source =
      message.type === "read-selection"
        ? window.getSelection().toString()
        : document.body.innerText;
    if (!source.trim()) {
      reply({ error: t("selectText") });
      return false;
    }
    read(source).then(
      (rendered) => reply({ ok: rendered }),
      (error) => reply({ error: error.message }),
    );
    return true;
  });
  void readMarkdown();
})();
