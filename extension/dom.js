const allowedTags = new Set(
  "H1 H2 H3 H4 H5 H6 P UL OL LI BLOCKQUOTE HR A CODE PRE TABLE THEAD TBODY TR TH TD EM STRONG DEL BR".split(
    " ",
  ),
);
export function safeDocument(html, baseURL, owner = document) {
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
export function decorate(article, status) {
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
