import { decodeBytes } from "./charset.js";
import { language, t } from "./i18n.js";
import { MAX_BYTES } from "./wasm.js";
import { createVaultIndex, createVaultIndexAsync, rewriteWikiLinks, vaultBacklink, vaultLinks, vaultNoteDescription } from "./vault-index.js";
import { vaultFacetKey } from "./vault-metadata.js";
import { loadVaultSearchText, searchVaultContents } from "./vault-search.js";
import { folderEntry, folderName, receiveFolderImport } from "./vault-handoff.js";

const byId = (name) => document.getElementById("vault-" + name);
const api = globalThis.browser || globalThis.chrome;
const MAX_GRAPH_BYTES = 24 * MAX_BYTES;
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));
const yieldIfBusy = (start) => performance.now() - start >= 12;
const noteCount = (count) => t(count === 1 ? "vaultOneNote" : "vaultManyNotes", count);

function paintLoading() {
  if (document.hidden) return nextTask();
  return new Promise((resolve) => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        clearTimeout(fallback);
        resolve();
      });
    });
    // A aba pode ir para segundo plano antes da segunda oportunidade de pintar.
    const fallback = setTimeout(() => {
      cancelAnimationFrame(frame);
      resolve();
    }, 100);
  });
}

function waitForForeground(signal) {
  if (!document.hidden || signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    function done() {
      document.removeEventListener("visibilitychange", onVisibility);
      signal.removeEventListener("abort", done);
      resolve();
    }
    function onVisibility() {
      if (!document.hidden) done();
    }
    document.addEventListener("visibilitychange", onVisibility);
    signal.addEventListener("abort", done, { once: true });
  });
}

function syncAppearance() {
  api.runtime.sendMessage({ type: "preferencias" }).then(({ valor } = {}) => {
    if (["sistema", "claro", "escuro"].includes(valor?.tema)) document.documentElement.dataset.tema = valor.tema;
    if (["normal", "reduzido"].includes(valor?.movimento)) document.documentElement.dataset.movimento = valor.movimento;
  }).catch(() => {});
}

function viewKey(name, paths) {
  let hash = 2166136261;
  for (const char of name + "\n" + [...paths].sort().join("\n")) {
    hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  }
  return "safari-markdown-vault-view-" + (hash >>> 0).toString(16);
}

function resolveAttachment(from, link) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(link)) return null;
  const path = link.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const encoded of link.split(/[?#]/, 1)[0].split("/")) {
    let part;
    try { part = decodeURIComponent(encoded); } catch { return null; }
    if (/[\\/\u0000]/.test(part)) return null;
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!path.length) return null;
      path.pop();
    } else path.push(part);
  }
  return path.join("/");
}

const NOTES_PER_BATCH = 80;
const titleOrder = new Intl.Collator(language);

function noteButton(note, match, query) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.path = note.path;
  const name = document.createElement("strong");
  name.textContent = note.title;
  const path = document.createElement("small");
  path.textContent = note.path;
  button.append(name, path);
  if (match) {
    button.dataset.hash = match.hash;
    button.dataset.query = query;
    const snippet = document.createElement("small");
    const highlight = document.createElement("mark");
    highlight.textContent = match.snippet.slice(match.matchStart, match.matchEnd);
    snippet.append(match.snippet.slice(0, match.matchStart), highlight, match.snippet.slice(match.matchEnd));
    button.append(snippet);
  }
  return button;
}

function fillNotes(list, notes, matches, query) {
  list.replaceChildren();
  let next = 0;
  const partial = notes.length > NOTES_PER_BATCH;
  const moreRow = document.createElement("li");
  moreRow.className = "vault-list-more";
  const more = document.createElement("button");
  more.type = "button";
  moreRow.append(more);

  function appendBatch(focusNewRows = false) {
    const chunk = document.createDocumentFragment();
    const end = Math.min(next + NOTES_PER_BATCH, notes.length);
    let first;
    for (; next < end; next++) {
      const item = document.createElement("li");
      const note = notes[next];
      const button = noteButton(note, matches?.get(note.path), query);
      first ??= button;
      if (partial) {
        item.setAttribute("aria-posinset", String(next + 1));
        item.setAttribute("aria-setsize", String(notes.length));
      }
      item.append(button);
      chunk.append(item);
    }
    if (moreRow.parentNode) list.insertBefore(chunk, moreRow);
    else list.append(chunk);
    if (next < notes.length) {
      more.textContent = t("vaultMoreNotes", notes.length - next);
      list.append(moreRow);
    } else moreRow.remove();
    if (focusNewRows) first?.focus({ preventScroll: true });
  }

  more.onclick = () => appendBatch(true);
  appendBatch();
}

function linkText(label) {
  return label.replace(/[\\[\]]/g, (char) => "\\" + char);
}

function remoteNoteURL(root, path) {
  return new URL(path.split("/").map(encodeURIComponent).join("/"), root).href;
}

function remoteTarget(root, target, wiki) {
  if (wiki || !/^(?:https:\/\/|\/)/i.test(target) || target.startsWith("//")) return target;
  try {
    const url = new URL(target, root);
    const base = new URL(root);
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname) || url.search || url.username || url.password)
      return target;
    return "/" + url.pathname.slice(base.pathname.length) + url.hash;
  } catch { return target; }
}

export function bindVault(reader, { remoteMode = false, remoteAddress = "", folderImport, folderTransfer, githubTab } = {}) {
  document.body.classList.add("vault-page");
  syncAppearance();
  const workspace = document.getElementById("vault");
  workspace.hidden = false;
  const chooser = byId("folder");
  const localPicker = byId("local-picker");
  const panel = byId("panel");
  const graph = byId("graph");
  const mapView = byId("map-view");
  const search = byId("search");
  const list = byId("list");
  const organize = byId("organize");
  const contentSearch = byId("content-search");
  const facets = Object.fromEntries(["tags", "type", "status"].map((key) => [key, byId("facet-" + key)]));
  const remoteContent = byId("remote-content");
  const readContent = byId("read-content");
  const cancelContent = byId("cancel-content");
  const contentProgress = byId("content-progress");
  const reviewPanel = byId("review-panel");
  const reviewStatus = byId("review-status");
  const reviewResults = byId("review-results");
  const clearNeighborhood = byId("clear-neighborhood");
  const viewTools = byId("tools");
  const status = byId("status");
  const loading = byId("loading");
  const loadingMessage = byId("loading-message");
  const loadingProgress = byId("loading-progress");
  const remoteForm = byId("remote-form");
  const remoteInput = byId("remote-url");
  const consent = byId("remote-consent");
  const consentNote = byId("remote-consent-note");
  const buildMap = byId("remote-load-map");
  const session = crypto.randomUUID();
  const route = remoteMode ? "#vault-remote" : "#vault";
  let index, map, mapLoading, selected, view, preference;
  let attachments = new Map(), objectURLs = new Map();
  let remote, collectionRequest, localRequest, noteRequest, graphRequest;
  let searchRequest, contentRequest, reviewRequest, indexedContent, neighborhood, pendingNeighborhood;
  const noteCache = new Map();
  const descriptions = new WeakMap();
  const searchText = new WeakMap();
  let loadId = 0, navigationId = 0;
  history.replaceState(null, "", location.pathname + route);
  remoteForm.hidden = !remoteMode;
  localPicker.hidden = remoteMode || Boolean(folderImport);
  if (remoteMode) {
    byId("title").textContent = t("vaultRemoteTitle");
    remoteInput.value = remoteAddress;
  }

  function prepare(path, markdown) {
    const references = new Map();
    const text = rewriteWikiLinks(markdown, (target, label) => {
      const resolved = index.resolve(path, target, true);
      if (!resolved) return null;
      const key = "#vault-wiki-" + references.size;
      references.set(key, resolved);
      return "[" + linkText(label) + "](" + key + ")";
    });
    return {
      text,
      resolve: (target) => references.get(target) || index.resolve(path, target),
    };
  }

  function image(notePath, url) {
    const target = resolveAttachment(notePath, url);
    if (!attachments.has(target)) return null;
    if (!objectURLs.has(target)) objectURLs.set(target, URL.createObjectURL(attachments.get(target)));
    return objectURLs.get(target);
  }

  function previewNote(path) {
    const note = (indexedContent?.index || index)?.byPath.get(path);
    if (!note) return null;
    let description = note.description;
    if (!description && note.text !== undefined) {
      if (!descriptions.has(note)) descriptions.set(note, vaultNoteDescription(note.text));
      description = descriptions.get(note);
    }
    if (!description && noteCache.has(path)) description = vaultNoteDescription(noteCache.get(path));
    return { title: note.title, description };
  }

  function connectionPanel(path, text, signal) {
    const details = document.createElement("details");
    details.className = "sm-vault-links";
    const summary = document.createElement("summary");
    summary.textContent = t("vaultReadingConnections");
    const mapButton = document.createElement("button");
    mapButton.type = "button";
    mapButton.className = "botao sm-vault-links__map";
    mapButton.textContent = t("vaultNoteNeighborhood");
    mapButton.onclick = () => {
      pendingNeighborhood = path;
      history.back();
    };
    const report = document.createElement("div");
    report.className = "sm-vault-links__body";
    const activity = document.createElement("p");
    activity.className = "sm-vault-links__notice";
    activity.setAttribute("role", "status");
    report.append(activity);
    const inside = document.createElement("div");
    inside.append(report, mapButton);
    details.append(summary, inside);
    const active = indexedContent?.index || index;
    let started = false;
    details.addEventListener("toggle", async () => {
      if (!details.open || started || signal.aborted) return;
      started = true;
      activity.textContent = t("vaultConnectionsBusy");
      try {
        if (!active.linksReady && !await active.buildLinks({ signal, pause: nextTask })) return;
        if (signal.aborted) return;
        const outgoing = new Set(active.outgoing.get(path));
        const incoming = new Set(active.incoming.get(path));
        if (remote) {
          for (const linked of index.incoming.get(path) || []) incoming.add(linked);
          for (const { target, wiki } of vaultLinks(text)) {
            const linked = active.resolve(path, target, wiki);
            if (linked && linked.path !== path) outgoing.add(linked.path);
          }
        }
        const groups = [];
        if (incoming.size) groups.push(connectionGroup("vaultIncoming", incoming, true));
        if (outgoing.size) groups.push(connectionGroup("vaultOutgoing", outgoing));
        const partial = remote && !remote.graphComplete && indexedContent?.texts.size !== index.notes.length;
        activity.textContent = partial ? t("vaultConnectionsPartial") :
          groups.length ? "" : t("vaultConnectionsEmpty");
        report.replaceChildren(activity, ...groups);
      } catch {
        if (!signal.aborted) activity.textContent = t("vaultConnectionsError");
      }
    });
    details.open = matchMedia("(min-width: 58rem)").matches;

    function connectionGroup(label, paths, incoming = false) {
      const group = document.createElement("section");
      const heading = document.createElement("h3");
      const count = document.createElement("span");
      count.textContent = paths.size;
      heading.append(t(label), " ", count);
      group.append(heading);
      const items = document.createElement("ul");
      const neighbors = Array.from(paths, (key) => active.byPath.get(key))
        .sort((a, b) => titleOrder.compare(a.title, b.title));
      let next = 0;
      function appendConnections() {
        const end = Math.min(next + NOTES_PER_BATCH, neighbors.length);
        for (; next < end; next++) {
          const { path: linkedPath, title, text } = neighbors[next];
          const row = document.createElement("li");
          const anchor = document.createElement("a");
          anchor.href = "#vault";
          anchor.dataset.notePath = linkedPath;
          const heading = document.createElement("strong");
          heading.textContent = title;
          anchor.append(heading);
          row.append(anchor);
          const raw = text ?? noteCache.get(linkedPath);
          const reference = incoming && raw && vaultBacklink(raw,
            (target, wiki) => active.resolve(linkedPath, target, wiki)?.path === path);
          if (reference) {
            const snippet = document.createElement("small");
            snippet.textContent = reference.text;
            anchor.append(snippet);
          }
          items.append(row);
        }
      }
      appendConnections();
      group.append(items);
      if (next < neighbors.length) {
        const more = document.createElement("button");
        more.type = "button";
        more.className = "botao sm-vault-links__more";
        const update = () => {
          more.textContent = t("vaultMoreNotes", neighbors.length - next);
          more.hidden = next === neighbors.length;
        };
        more.onclick = () => { appendConnections(); update(); };
        update();
        group.append(more);
      }
      return group;
    }
    return details;
  }

  async function openNote(path, hash = "", fromHistory = false, query = "") {
    const note = index?.byPath.get(path);
    if (!note) return;
    const id = ++navigationId;
    noteRequest?.abort();
    noteRequest = new AbortController();
    const { signal } = noteRequest;
    try {
      const source = remote;
      const text = source ? await readRemote(source, path, signal) : note.text;
      if (id !== navigationId || signal.aborted) return;
      const ok = await reader.show(text, {
        path, hash, query, title: note.title, panel: connectionPanel(path, text, signal), previewNote, prepare: (markdown) => prepare(path, markdown),
        url: source ? remoteNoteURL(source.catalog.root, path) : null,
        back: () => history.back(),
        open: openNote,
        image: (url) => image(path, url),
      });
      if (!ok || id !== navigationId) return;
      workspace.inert = true;
      if (!fromHistory) {
        const state = { vaultSession: session, path, hash, query };
        if (history.state?.vaultSession === session) history.replaceState(state, "", route);
        else history.pushState(state, "", route);
      }
    } catch (error) {
      if (id === navigationId && !signal.aborted) {
        const message = remote && error.message ? error.message : t("vaultNoteError");
        status.textContent = message;
        if (workspace.inert) reader.error(message);
      }
    }
  }

  window.addEventListener("popstate", async ({ state }) => {
    if (state?.vaultSession === session && index?.byPath.has(state.path)) {
      await openNote(state.path, state.hash, true, state.query);
    } else {
      const id = ++navigationId;
      noteRequest?.abort();
      await reader.close();
      if (id !== navigationId) return;
      workspace.inert = false;
      syncAppearance();
      if (pendingNeighborhood) await setView("map");
      if (id !== navigationId) return;
      if (view === "map" && map) map.focus?.();
      else (list.querySelector("button") || search).focus({ preventScroll: true });
    }
  });

  function renderConnections(title, paths) {
    const heading = document.createElement("h3");
    heading.textContent = title + " (" + paths.size + ")";
    const group = document.createElement("section");
    group.append(heading);
    if (!paths.size) {
      const empty = document.createElement("p");
      empty.textContent = t("vaultNoNotes");
      group.append(empty);
      return group;
    }
    const links = document.createElement("ul");
    const notes = Array.from(paths, (path) => index.byPath.get(path));
    notes.sort((a, b) => titleOrder.compare(a.title, b.title));
    fillNotes(links, notes);
    group.append(links);
    return group;
  }

  function select(path) {
    selected = path;
    map?.select(path);
    panel.inert = !path;
    mapView.classList.toggle("vault-map-view--selected", Boolean(path));
    if (!path) return;
    const note = index.byPath.get(path);
    byId("selected").textContent = note.title;
    byId("selected-path").textContent = note.path;
    byId("connections").replaceChildren(
      renderConnections(t("vaultOutgoing"), index.outgoing.get(path) || new Set()),
      renderConnections(t("vaultIncoming"), index.incoming.get(path) || new Set()),
    );
  }

  function filter(matches) {
    const query = search.value.trim().toLocaleLowerCase(language);
    const active = indexedContent?.index || index;
    const chosen = Object.entries(facets).filter(([, field]) => field.value);
    const notes = query || chosen.length ? active.notes.filter((note) => {
      if (chosen.some(([key, field]) => {
        const value = note.metadata[key];
        return key === "tags" ? !value.some((tag) => vaultFacetKey(tag) === field.value) :
          vaultFacetKey(value) !== field.value;
      })) return false;
      if (!query || matches?.has(note.path)) return true;
      let text = searchText.get(note);
      if (text === undefined) {
        text = (note.title + " " + note.path).toLocaleLowerCase(language);
        searchText.set(note, text);
      }
      return text.includes(query);
    }) : active.notes;
    fillNotes(list, notes, matches, search.value.trim());
    const scoped = neighborhood && new Set([
      neighborhood, ...(index.incoming.get(neighborhood) || []), ...(index.outgoing.get(neighborhood) || []),
    ]);
    const visible = scoped ? notes.filter((note) => scoped.has(note.path)) : notes;
    if (selected && !visible.some((note) => note.path === selected)) select(null);
    map?.setVisible(query || chosen.length || scoped ? visible.map((note) => note.path) : null);
    status.textContent = (query || chosen.length) && !notes.length ? t("vaultNoSearchResults") :
      remote?.catalog.partial ? t("vaultGitHubPartial") : "";
  }

  async function applyFilter() {
    searchRequest?.abort();
    const query = search.value.trim();
    if (!index || !query || !contentSearch.checked || (remote && !indexedContent)) {
      if (index) filter();
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    searchRequest = controller;
    status.textContent = t("vaultSearchingContent");
    try {
      const matches = await searchVaultContents(index.notes, query, { signal, texts: indexedContent?.texts });
      if (!signal.aborted) filter(matches);
    } catch {
      if (!signal.aborted) status.textContent = t("vaultContentError");
    } finally {
      if (searchRequest === controller) searchRequest = null;
    }
  }

  function refreshFacets() {
    const available = (indexedContent?.index || index).facets;
    for (const [key, field] of Object.entries(facets)) {
      const prior = field.value;
      const options = available[key].map(({ value, count }) =>
        new Option(value + " (" + count + ")", vaultFacetKey(value)));
      field.replaceChildren(new Option(t("vaultAllValues"), ""), ...options);
      if (options.some((option) => option.value === prior)) field.value = prior;
      field.disabled = !options.length;
    }
  }

  async function showNeighborhood() {
    if (pendingNeighborhood && map && view === "map") {
      neighborhood = pendingNeighborhood;
      pendingNeighborhood = null;
      clearNeighborhood.hidden = false;
      search.value = "";
      for (const field of Object.values(facets)) field.value = "";
      await applyFilter();
    }
    if (!neighborhood || !map || view !== "map") return;
    select(neighborhood);
    map.fit();
  }

  async function prepareRemoteContent() {
    if (!remote || contentRequest) return;
    const source = remote;
    const controller = new AbortController();
    contentRequest = controller;
    const { signal } = controller;
    readContent.disabled = true;
    cancelContent.hidden = false;
    try {
      const result = await loadVaultSearchText(source.catalog.notes, {
        signal,
        read: (path) => readRemote(source, path, signal),
        onProgress(done, total) { contentProgress.textContent = t("vaultFetchingNotes", done, total); },
      });
      const entries = source.catalog.notes.map((entry) => ({ ...entry, text: result.texts.get(entry.path) }));
      const enriched = await createVaultIndexAsync(entries, {
        signal, pause: nextTask, deferLinks: true,
        resolveTarget: (_, target, wiki) => remoteTarget(source.catalog.root, target, wiki),
      });
      if (signal.aborted || remote !== source || !enriched) return;
      indexedContent = { ...result, index: enriched };
      refreshFacets();
      contentProgress.textContent = t("vaultContentPartial", result.texts.size, entries.length);
      readContent.hidden = !result.failed;
      readContent.textContent = t("vaultRetryContent");
      await applyFilter();
      if (reviewPanel.hidden === false) await reviewLinks();
    } catch {
      if (!signal.aborted) contentProgress.textContent = t("vaultContentError");
    } finally {
      if (contentRequest === controller) {
        contentRequest = null;
        readContent.disabled = false;
        cancelContent.hidden = true;
        if (signal.aborted) contentProgress.textContent = "";
      }
    }
  }

  async function reviewLinks() {
    reviewPanel.hidden = false;
    reviewResults.replaceChildren();
    if (remote && !indexedContent) {
      remoteContent.hidden = false;
      readContent.focus();
      return;
    }
    reviewRequest?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    reviewRequest = controller;
    const active = indexedContent?.index || index;
    reviewStatus.textContent = t("vaultReviewBusy");
    try {
      const report = await active.buildReview({ signal, pause: nextTask });
      if (!report || signal.aborted) return;
      const groups = [
        ["vaultMissingLinks", report.unresolved.filter(({ kind }) => kind === "missing")],
        ["vaultAmbiguousLinks", report.unresolved.filter(({ kind }) => kind === "ambiguous")],
        ["vaultUnlinkedMentions", report.mentions],
      ];
      reviewStatus.textContent = indexedContent && indexedContent.texts.size < index.notes.length ?
        t("vaultContentPartial", indexedContent.texts.size, index.notes.length) : "";
      for (const [label, issues] of groups) if (issues.length) {
        const section = document.createElement("details");
        const title = document.createElement("summary");
        title.textContent = t(label) + " (" + issues.length + ")";
        section.append(title);
        section.addEventListener("toggle", () => {
          if (section.open && section.childElementCount === 1) renderIssues(section, issues, active);
        });
        reviewResults.append(section);
      }
      if (!reviewResults.childElementCount && !reviewStatus.textContent) reviewStatus.textContent = t("vaultReviewEmpty");
    } catch {
      if (!signal.aborted) reviewStatus.textContent = t("vaultReviewError");
    } finally {
      if (reviewRequest === controller) reviewRequest = null;
    }
  }

  function renderIssues(section, issues, active) {
    const rows = document.createElement("ul");
    const more = document.createElement("button");
    more.type = "button";
    let next = 0;
    function appendRows() {
      for (const end = Math.min(next + NOTES_PER_BATCH, issues.length); next < end; next++) {
        const { source, target, label, text, candidates } = issues[next];
        const row = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = active.byPath.get(source)?.title || source;
        button.title = source;
        button.onclick = () => { void openNote(source); };
        row.append(button, " · " + (label || active.byPath.get(target)?.title || target));
        if (text) row.append(" · " + text);
        if (candidates?.length) row.append(" · " + candidates.join(", "));
        rows.append(row);
      }
      more.hidden = next === issues.length;
      more.textContent = t("vaultMoreNotes", issues.length - next);
    }
    more.onclick = appendRows;
    appendRows();
    section.append(rows, more);
  }

  function showLocalProgress(message, done, total) {
    loading.hidden = false;
    if (loadingMessage.textContent !== message) loadingMessage.textContent = message;
    if (total) {
      loadingProgress.max = total;
      loadingProgress.value = done;
    } else {
      loadingProgress.removeAttribute("value");
    }
  }

  async function setView(next) {
    if (next === "map" && remote && !remote.graphReady) {
      const pending = remote.catalog.notes.filter((note) =>
        !Array.isArray(note.links) && !indexedContent?.texts.has(note.path)).length;
      if (!pending) return loadRemoteGraph();
      if (consent.hidden) {
        consentNote.textContent = t(pending === 1 ? "vaultRemoteConsentOne" : "vaultRemoteConsentMany", pending);
        consent.hidden = false;
        buildMap.focus();
      }
      return;
    }
    view = next;
    list.hidden = next !== "list";
    mapView.hidden = next !== "map";
    byId("list-button").setAttribute("aria-pressed", String(next === "list"));
    byId("map-button").setAttribute("aria-pressed", String(next === "map"));
    try { localStorage.setItem(preference, next); } catch {}
    if (next !== "map" || mapLoading) return;
    if (map) return showNeighborhood();
    const initial = index;
    const controller = new AbortController();
    const { signal } = controller;
    mapLoading = controller;
    try {
      if (!loading.hidden || !initial.linksReady || initial.notes.length >= 1800) {
        showLocalProgress(t("vaultBuildingMap"));
        await paintLoading();
      }
      if (signal.aborted) return;
      if (!initial.linksReady && !await initial.buildLinks({
        signal, pause: nextTask,
        onProgress(done, total) { showLocalProgress(t("vaultIndexingLinks", done, total), done, total); },
      })) return;
      if (signal.aborted) return;
      if (!loading.hidden) showLocalProgress(t("vaultBuildingMap"));
      const { montarMapa } = await import("./vault-map.js");
      if (signal.aborted || initial !== index || view !== "map") return;
      map = montarMapa(graph, {
        notes: index.notes, outgoing: index.outgoing, incoming: index.incoming,
        onSelect: select, onOpen: openNote,
      });
      if (pendingNeighborhood) await showNeighborhood();
      else await applyFilter();
    } catch {
      if (!signal.aborted) status.textContent = t("vaultMapError");
    } finally {
      if (mapLoading === controller) {
        mapLoading = null;
        if (!localRequest) loading.hidden = true;
      }
    }
  }

  async function readRemote(source, path, signal) {
    if (source === remote && indexedContent?.texts.has(path)) return indexedContent.texts.get(path);
    if (noteCache.has(path)) return noteCache.get(path);
    const text = await source.catalog.read(path, { signal });
    if (!signal.aborted && source === remote) {
      if (noteCache.size >= 12) noteCache.delete(noteCache.keys().next().value);
      noteCache.set(path, text);
    }
    return text;
  }

  function cancelGraph() {
    pendingNeighborhood = null;
    if (mapLoading) {
      mapLoading.abort();
      mapLoading = null;
      if (!localRequest) loading.hidden = true;
    }
    graphRequest?.abort();
    graphRequest = null;
    consent.hidden = true;
    buildMap.disabled = false;
  }

  async function loadRemoteGraph() {
    if (!remote || graphRequest) return;
    const source = remote;
    graphRequest = new AbortController();
    const { signal } = graphRequest;
    const entries = source.catalog.notes.map((note) => {
      const text = indexedContent?.texts.get(note.path);
      return typeof text === "string" ? { ...note, text } : { ...note };
    });
    const pending = entries.filter((note) => typeof note.text !== "string" && !Array.isArray(note.links));
    const encoder = new TextEncoder();
    let next = 0, done = 0, failed = 0, bytes = 0;
    function progress() {
      if (!signal.aborted) consentNote.textContent = t("vaultFetchingNotes", done, pending.length);
    }
    buildMap.disabled = true;
    progress();
    await Promise.all(Array.from({ length: Math.min(4, pending.length) }, async () => {
      while (!signal.aborted && bytes < MAX_GRAPH_BYTES && next < pending.length) {
        const note = pending[next++];
        try {
          const raw = await readRemote(source, note.path, signal);
          if (signal.aborted) return;
          bytes += encoder.encode(raw).byteLength;
          note.links = vaultLinks(raw);
        } catch { failed++; }
        done++;
        progress();
      }
    }));
    if (signal.aborted || remote !== source) return;
    graphRequest = null;
    buildMap.disabled = false;
    consent.hidden = true;
    source.graphReady = true;
    source.graphComplete = failed === 0 && next === pending.length;
    index = remoteIndex(source.catalog, entries);
    refreshFacets();
    const unavailable = failed + pending.length - next;
    if (unavailable) byId("count").textContent = noteCount(index.notes.length) + " · " + t("vaultUnverified", unavailable);
    await setView("map");
  }

  function remoteIndex(catalog, notes = catalog.notes) {
    return createVaultIndex(notes, {
      resolveTarget: (_, target, wiki) => remoteTarget(catalog.root, target, wiki),
    });
  }

  async function loadCollection(name, nextIndex, { source, files = new Map(), skipped = 0 } = {}) {
    noteRequest?.abort();
    navigationId++;
    map?.destroy();
    map = null;
    mapLoading = null;
    select(null);
    for (const url of objectURLs.values()) URL.revokeObjectURL(url);
    objectURLs.clear();
    attachments = files;
    remote = source;
    noteCache.clear();
    for (const request of [searchRequest, contentRequest, reviewRequest]) request?.abort();
    searchRequest = contentRequest = reviewRequest = null;
    indexedContent = neighborhood = pendingNeighborhood = null;
    clearNeighborhood.hidden = remoteContent.hidden = cancelContent.hidden = reviewPanel.hidden = true;
    readContent.disabled = readContent.hidden = contentSearch.checked = false;
    contentProgress.textContent = reviewStatus.textContent = "";
    readContent.textContent = t("vaultReadContent");
    reviewResults.replaceChildren();
    index = nextIndex;
    for (const field of Object.values(facets)) field.value = "";
    refreshFacets();
    organize.hidden = false;
    preference = viewKey(remote?.catalog.root || name, index.notes.map(({ path }) => path));
    let saved = "list";
    try {
      if ((!remote || remote.graphReady) && localStorage.getItem(preference) === "map") saved = "map";
    } catch {}
    byId("title").textContent = name;
    byId("count").textContent = noteCount(index.notes.length) + (skipped ? " · " + t("vaultUnread", skipped) : "");
    byId("count").hidden = false;
    viewTools.hidden = false;
    search.value = "";
    filter();
    await setView(saved);
  }

  async function remoteCatalog(address, signal) {
    let hostname;
    try { hostname = new URL(address.trim()).hostname; } catch {}
    if (hostname === "github.com") {
      const [{ openGitHubVault }, { requestGithubVault }] = await Promise.all([
        import("./github-vault.js"),
        import("./github-bridge.js"),
      ]);
      return openGitHubVault(address, {
        signal,
        request: (url, options) => requestGithubVault(api, url, { ...options, tabId: githubTab }),
      });
    }
    const { openRemoteVault } = await import("./vault-remote.js");
    return openRemoteVault(address, { signal });
  }

  remoteForm.onsubmit = async (event) => {
    event.preventDefault();
    const ticket = ++loadId;
    collectionRequest?.abort();
    cancelGraph();
    collectionRequest = new AbortController();
    const { signal } = collectionRequest;
    status.textContent = t("vaultFetchingIndex");
    try {
      const catalog = await remoteCatalog(remoteInput.value, signal);
      if (signal.aborted || ticket !== loadId) return;
      const graphComplete = catalog.notes.every((note) => Array.isArray(note.links));
      await loadCollection(catalog.name, remoteIndex(catalog), {
        source: { catalog, graphReady: graphComplete, graphComplete },
      });
    } catch (error) {
      if (!signal.aborted && ticket === loadId) status.textContent = error.message || t("vaultRemoteError");
    }
  };

  buildMap.onclick = () => { void loadRemoteGraph(); };
  byId("remote-cancel-map").onclick = () => { cancelGraph(); byId("map-button").focus(); };
  byId("list-button").onclick = () => { cancelGraph(); void setView("list"); };
  byId("map-button").onclick = () => { void setView("map"); };
  byId("panel-close").onclick = () => map?.clearSelection();
  mapView.onkeydown = (event) => {
    if (event.key === "Escape" && !event.defaultPrevented && selected) {
      event.preventDefault();
      map?.clearSelection();
    }
  };
  byId("open-note").onclick = () => { if (selected) void openNote(selected); };
  function openListNote(event) {
    const note = event.target.closest("button[data-path]");
    if (note) void openNote(note.dataset.path, note.dataset.hash, false, note.dataset.query);
  }
  list.onclick = openListNote;
  byId("connections").onclick = openListNote;
  search.oninput = () => { void applyFilter(); };
  contentSearch.onchange = () => {
    if (remote && contentSearch.checked && !indexedContent) remoteContent.hidden = false;
    void applyFilter();
  };
  organize.ontoggle = () => {
    if (remote && organize.open && !indexedContent) remoteContent.hidden = false;
  };
  for (const field of Object.values(facets)) field.onchange = () => { void applyFilter(); };
  readContent.onclick = () => { void prepareRemoteContent(); };
  cancelContent.onclick = () => contentRequest?.abort();
  byId("review").onclick = () => { void reviewLinks(); };
  byId("close-review").onclick = () => {
    reviewRequest?.abort();
    reviewPanel.hidden = true;
    byId("review").focus();
  };
  clearNeighborhood.onclick = async () => {
    neighborhood = pendingNeighborhood = null;
    clearNeighborhood.hidden = true;
    await applyFilter();
    map?.fit();
  };
  if (!remoteMode && !("webkitdirectory" in chooser)) {
    chooser.disabled = true;
    status.textContent = t("vaultLocalUnsupported");
  }

  async function loadLocalFolder(files, importId) {
    const ticket = ++loadId;
    localRequest?.abort();
    localRequest = new AbortController();
    const { signal } = localRequest;
    collectionRequest?.abort();
    cancelGraph();
    status.textContent = "";
    showLocalProgress(t("vaultPreparing"));
    for (const control of [viewTools, organize, remoteContent, reviewPanel, list, mapView]) control.inert = true;
    try {
      const imported = importId && folderTransfer !== "unavailable" ?
        await receiveFolderImport(importId, "reader", { signal }) : null;
      if (imported) await waitForForeground(signal);
      if (signal.aborted) return;
      await paintLoading();
      if (signal.aborted) return;
      if (importId && !imported) {
        status.textContent = t(folderTransfer === "unavailable" ? "transferReselect" : "vaultSelectionExpired");
        return;
      }
      const folder = imported?.name ?? folderName(files);
      const candidates = [];
      const images = new Map();
      let start = performance.now();
      for (const item of imported?.entries ?? files) {
        const entry = imported ? item : folderEntry(folder, item);
        if (entry) {
          if (entry.note) candidates.push(entry);
          else images.set(entry.path, entry.file);
        }
        if (yieldIfBusy(start)) {
          await nextTask();
          if (signal.aborted) return;
          start = performance.now();
        }
      }
      const total = candidates.length;
      if (!total) {
        status.textContent = t("vaultNoMarkdown");
        return;
      }

      let next = 0, done = 0, skipped = 0, nextProgress = 0;
      const notes = [];
      showLocalProgress(t("vaultReadingNotes", 0, total), 0, total);
      await Promise.all(Array.from({ length: Math.min(total, 8) }, async () => {
        let start = performance.now();
        while (next < total && !signal.aborted) {
          const { path, file } = candidates[next++];
          try {
            if (!file) skipped++;
            else {
              const buffer = await file.arrayBuffer();
              if (signal.aborted) return;
              const { text } = decodeBytes(new Uint8Array(buffer));
              notes.push({ path, text });
            }
          } catch { skipped++; }
          if (signal.aborted) return;
          done++;
          const now = performance.now();
          if (now >= nextProgress || done === total) {
            showLocalProgress(t("vaultReadingNotes", done, total), done, total);
            nextProgress = now + 33;
          }
          if (yieldIfBusy(start)) {
            await nextTask();
            start = performance.now();
          }
        }
      }));
      if (signal.aborted) return;
      if (!notes.length) {
        status.textContent = t("vaultUnreadable");
        return;
      }
      showLocalProgress(t("vaultIndexing"));
      await nextTask();
      const nextIndex = await createVaultIndexAsync(notes, { signal, pause: nextTask, deferLinks: true });
      if (!nextIndex || signal.aborted) return;
      await loadCollection(folder, nextIndex, { files: images, skipped });
      if (!signal.aborted) {
        localPicker.querySelector("span").textContent = t("vaultLoadAnother");
        chooser.setAttribute("aria-label", t("vaultLoadAnother"));
      }
    } catch {
      if (!signal.aborted) status.textContent = t("vaultLoadError");
    } finally {
      if (ticket === loadId) {
        loading.hidden = true;
        localPicker.hidden = false;
        for (const control of [viewTools, organize, remoteContent, reviewPanel, list, mapView]) control.inert = false;
        localRequest = null;
      }
    }
  }
  chooser.onchange = () => {
    const files = [...chooser.files];
    chooser.value = "";
    if (files.length) void loadLocalFolder(files);
  };
  if (folderImport) void loadLocalFolder([], folderImport);
  if (remoteMode && remoteAddress && githubTab !== undefined) remoteForm.requestSubmit();
}
