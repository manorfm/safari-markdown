const allowedTags = new Set(
  "H1 H2 H3 H4 H5 H6 P UL OL LI DL DT DD BLOCKQUOTE HR A CODE PRE TABLE THEAD TBODY TR TH TD EM STRONG DEL BR ASIDE".split(
    " ",
  ),
);
export function safeDocument(html, baseURL, owner = document, resolveNote) {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  function copy(node) {
    if (node.nodeType === 3) return owner.createTextNode(node.textContent);
    if (node.nodeType !== 1) return owner.createTextNode("");
    const metadata = node.tagName === "DETAILS" && node.className === "sm-metadados" &&
      node.parentElement === parsed.body;
    const summary = node.tagName === "SUMMARY" && node.parentElement?.tagName === "DETAILS" &&
      node.parentElement.className === "sm-metadados" && node.parentElement.parentElement === parsed.body &&
      node.parentElement.firstElementChild === node;
    if (!metadata && !summary && !allowedTags.has(node.tagName))
      return owner.createTextNode(node.textContent);
    const target = owner.createElement(node.tagName.toLowerCase());
    if (metadata || (node.tagName === "P" && node.className === "sm-metadados__fonte"))
      target.className = node.className;
    if (node.tagName === "A") {
      try {
        const href = node.getAttribute("href") || "";
        const note = resolveNote?.(href);
        if (note) {
          target.dataset.notePath = note.path;
          target.dataset.noteHash = note.hash;
        }
        const url = new URL(href, baseURL || "https://invalid.local/");
        // file: e ftp: só dentro do mesmo esquema do documento (um .md local aponta para o vizinho);
        // uma página da web nunca ganha link para arquivo local.
        const mesmoEsquema =
          baseURL &&
          ["file:", "ftp:"].includes(url.protocol) &&
          url.protocol === new URL(baseURL).protocol;
        if (note) {
          target.setAttribute("href", note.hash || "#vault");
        } else if (!baseURL && href.startsWith("#") && href.length > 1) {
          target.setAttribute("href", href);
        } else if (
          (["https:", "http:", "mailto:"].includes(url.protocol) || mesmoEsquema) &&
          (baseURL || /^[a-z]+:/i.test(href))
        ) {
          target.href = url.href;
          // Imported text has no document URL; page overlays use native same-tab navigation.
          if (!baseURL || resolveNote) target.target = "_blank";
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
