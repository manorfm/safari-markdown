const HOVER_DELAY = 340;
const LEAVE_DELAY = 130;
const MARGIN = 12;
const GAP = 7;
let nextId = 0;

function linkWithin(article, target) {
  const link = target?.closest?.("a[data-note-path]");
  return link && article.contains(link) ? link : null;
}

function previewText(value, limit) {
  if (typeof value !== "string") return "";
  const text = value.trim().replace(/\s+/g, " ");
  return text.length > limit ? text.slice(0, limit).replace(/[\uD800-\uDBFF]$/, "") + "…" : text;
}

export function bindVaultLinkPreview({ root, article, getNote, signal }) {
  if (signal?.aborted) return () => {};
  const doc = article.ownerDocument;
  const win = doc.defaultView;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const tooltip = doc.createElement("div");
  const title = doc.createElement("strong");
  const description = doc.createElement("p");
  tooltip.className = "sm-vault-link-preview";
  tooltip.id = "sm-vault-link-preview-" + ++nextId;
  tooltip.setAttribute("role", "tooltip");
  tooltip.hidden = true;
  tooltip.append(title, description);
  root.append(tooltip);
  let pointerLink = null, focusLink = null, active = null, overPreview = false, timer;

  function clear() {
    if (active) {
      const ids = (active.getAttribute("aria-describedby") || "").split(/\s+/)
        .filter((id) => id && id !== tooltip.id);
      if (ids.length) active.setAttribute("aria-describedby", ids.join(" "));
      else active.removeAttribute("aria-describedby");
    }
    active = null;
    tooltip.hidden = true;
  }

  function dismiss() {
    win.clearTimeout(timer);
    pointerLink = focusLink = null;
    overPreview = false;
    clear();
  }

  function show(link) {
    if (!article.contains(link)) return;
    const note = getNote(link.dataset.notePath);
    if (!note) return;
    title.textContent = previewText(note.title, 140);
    description.textContent = previewText(note.description, 220);
    if (!title.textContent && !description.textContent) return;
    description.hidden = !description.textContent;

    const viewport = win.visualViewport;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    const width = viewport?.width ?? win.innerWidth;
    const bottom = top + (viewport?.height ?? win.innerHeight);
    const rect = link.getBoundingClientRect();
    if (width < MARGIN * 2 || rect.bottom <= top || rect.top >= bottom ||
        rect.right <= left || rect.left >= left + width) return;
    tooltip.style.maxWidth = Math.min(336, width - MARGIN * 2) + "px";
    tooltip.style.maxHeight = "";
    tooltip.style.visibility = "hidden";
    tooltip.hidden = false;
    const size = tooltip.getBoundingClientRect();
    const below = bottom - rect.bottom - GAP - MARGIN;
    const above = rect.top - top - GAP - MARGIN;
    const placeBelow = size.height <= below || below >= above;
    const available = placeBelow ? below : above;
    if (available < 32) {
      tooltip.hidden = true;
      return;
    }
    const height = Math.min(size.height, available);
    tooltip.style.maxHeight = height + "px";
    const x = Math.max(left + MARGIN, Math.min(rect.left, left + width - MARGIN - size.width));
    tooltip.style.left = x + "px";
    tooltip.style.top = (placeBelow ? rect.bottom + GAP : rect.top - GAP - height) + "px";
    tooltip.style.visibility = "";
    active = link;

    if (description.textContent || title.textContent !== link.textContent.trim()) {
      const describedBy = link.getAttribute("aria-describedby");
      link.setAttribute("aria-describedby", [describedBy, tooltip.id].filter(Boolean).join(" "));
    }
  }

  function update(delay = 0) {
    win.clearTimeout(timer);
    const link = focusLink || pointerLink;
    if (link && link === active) return;
    if (!link && overPreview) return;
    if (link) {
      clear();
      if (delay) timer = win.setTimeout(() => show(link), delay);
      else show(link);
    } else if (active) {
      timer = win.setTimeout(clear, LEAVE_DELAY);
    }
  }

  article.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const link = linkWithin(article, event.target);
    if (!link || link === pointerLink) return;
    pointerLink = link;
    update(HOVER_DELAY);
  }, options);
  article.addEventListener("pointerout", (event) => {
    if (event.pointerType !== "mouse" || !pointerLink || linkWithin(article, event.target) !== pointerLink ||
        linkWithin(article, event.relatedTarget) === pointerLink) return;
    pointerLink = null;
    update();
  }, options);
  tooltip.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    overPreview = true;
    win.clearTimeout(timer);
  }, options);
  tooltip.addEventListener("pointerleave", () => {
    overPreview = false;
    update();
  }, options);
  article.addEventListener("focusin", (event) => {
    const link = linkWithin(article, event.target);
    if (!link?.matches(":focus-visible")) return;
    focusLink = link;
    update();
  }, options);
  article.addEventListener("focusout", (event) => {
    if (focusLink !== linkWithin(article, event.target)) return;
    focusLink = null;
    update();
  }, options);

  win.addEventListener("keydown", (event) => {
    if (event.key === "Escape") dismiss();
  }, { ...options, capture: true });
  function closeOutside(event) {
    if (!event.composedPath().includes(tooltip)) dismiss();
  }
  win.addEventListener("pointerdown", closeOutside, { ...options, capture: true });
  win.addEventListener("scroll", closeOutside, { ...options, capture: true });
  win.addEventListener("resize", dismiss, options);
  root.addEventListener("scroll", closeOutside, { ...options, capture: true });
  root.host.addEventListener("scroll", dismiss, options);
  win.visualViewport?.addEventListener("resize", dismiss, options);
  win.visualViewport?.addEventListener("scroll", dismiss, options);

  function destroy() {
    listeners.abort();
    signal?.removeEventListener("abort", destroy);
    dismiss();
    tooltip.remove();
  }
  signal?.addEventListener("abort", destroy, { once: true });
  return destroy;
}
