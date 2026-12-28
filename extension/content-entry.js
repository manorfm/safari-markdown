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
