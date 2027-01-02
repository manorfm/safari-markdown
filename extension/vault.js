import { decodeBytes } from "./charset.js";
import { language, t } from "./i18n.js";
import { MAX_BYTES } from "./wasm.js";
import { createVaultIndex, createVaultIndexAsync, rewriteWikiLinks, vaultLinks } from "./vault-index.js";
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

function noteButton(note) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.path = note.path;
  const name = document.createElement("strong");
  name.textContent = note.title;
  const path = document.createElement("small");
  path.textContent = note.path;
  button.append(name, path);
  return button;
}

function fillNotes(list, notes) {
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
      const button = noteButton(notes[next]);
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
  const projectionControls = byId("projection");
  const projection2d = byId("projection-2d");
  const projection3d = byId("projection-3d");
  const search = byId("search");
  const list = byId("list");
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
  let projection = "2d";
  let attachments = new Map(), objectURLs = new Map();
  let remote, collectionRequest, localRequest, noteRequest, graphRequest;
  const noteCache = new Map();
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

  async function openNote(path, hash = "", fromHistory = false) {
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
        path, hash, title: note.title, prepare: (markdown) => prepare(path, markdown),
        url: source ? remoteNoteURL(source.catalog.root, path) : null,
        back: () => history.back(),
        open: openNote,
        image: (url) => image(path, url),
      });
      if (!ok || id !== navigationId) return;
      workspace.inert = true;
      if (!fromHistory) {
        const state = { vaultSession: session, path, hash };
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
      await openNote(state.path, state.hash, true);
    } else {
      const id = ++navigationId;
      noteRequest?.abort();
      await reader.close();
      if (id !== navigationId) return;
      workspace.inert = false;
      syncAppearance();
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

  function filter(redrawList = true) {
    const query = search.value.trim().toLocaleLowerCase(language);
    const notes = query ? index.notes.filter((note) => {
      let text = searchText.get(note);
      if (text === undefined) {
        text = (note.title + " " + note.path).toLocaleLowerCase(language);
        searchText.set(note, text);
      }
      return text.includes(query);
    }) : index.notes;
    if (redrawList) fillNotes(list, notes);
    if (selected && !notes.some((note) => note.path === selected)) select(null);
    map?.setVisible(query ? notes.map((note) => note.path) : null);
    status.textContent = query && !notes.length ? t("vaultNoSearchResults") :
      remote?.catalog.partial ? t("vaultGitHubPartial") : "";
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

  function setProjection(next) {
    map?.setProjection(next);
    projection = next;
    projection2d.setAttribute("aria-pressed", String(next === "2d"));
    projection3d.setAttribute("aria-pressed", String(next === "3d"));
  }

  async function setView(next) {
    if (next === "map" && remote && !remote.graphReady) {
      if (consent.hidden) {
        const pending = remote.catalog.notes.filter((note) => !Array.isArray(note.links)).length;
        consentNote.textContent = t(pending === 1 ? "vaultRemoteConsentOne" : "vaultRemoteConsentMany", pending);
        consent.hidden = false;
        buildMap.focus();
      }
      return;
    }
    view = next;
    list.hidden = next !== "list";
    mapView.hidden = next !== "map";
    projectionControls.hidden = next !== "map" || !map;
    byId("list-button").setAttribute("aria-pressed", String(next === "list"));
    byId("map-button").setAttribute("aria-pressed", String(next === "map"));
    try { localStorage.setItem(preference, next); } catch {}
    if (next !== "map" || map || mapLoading) return;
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
      setProjection(projection);
      projectionControls.hidden = false;
      filter(false);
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
    if (noteCache.has(path)) return noteCache.get(path);
    const text = await source.catalog.read(path, { signal });
    if (!signal.aborted && source === remote) {
      if (noteCache.size >= 12) noteCache.delete(noteCache.keys().next().value);
      noteCache.set(path, text);
    }
    return text;
  }

  function cancelGraph() {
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
    const entries = source.catalog.notes.map((note) => ({ ...note }));
    const pending = entries.filter((note) => !Array.isArray(note.links));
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
    index = remoteIndex(source.catalog, entries);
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
    setProjection("2d");
    select(null);
    for (const url of objectURLs.values()) URL.revokeObjectURL(url);
    objectURLs.clear();
    attachments = files;
    remote = source;
    noteCache.clear();
    index = nextIndex;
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
      await loadCollection(catalog.name, remoteIndex(catalog), {
        source: { catalog, graphReady: catalog.notes.every((note) => Array.isArray(note.links)) },
      });
    } catch (error) {
      if (!signal.aborted && ticket === loadId) status.textContent = error.message || t("vaultRemoteError");
    }
  };

  buildMap.onclick = () => { void loadRemoteGraph(); };
  byId("remote-cancel-map").onclick = () => { cancelGraph(); byId("map-button").focus(); };
  byId("list-button").onclick = () => { cancelGraph(); void setView("list"); };
  byId("map-button").onclick = () => { void setView("map"); };
  projection2d.onclick = () => setProjection("2d");
  projection3d.onclick = () => setProjection("3d");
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
    if (note) void openNote(note.dataset.path);
  }
  list.onclick = openListNote;
  byId("connections").onclick = openListNote;
  search.oninput = () => filter();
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
    for (const control of [viewTools, list, mapView]) control.inert = true;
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
        for (const control of [viewTools, list, mapView]) control.inert = false;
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
