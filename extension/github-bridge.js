import { projectGitHubVaultDocument, projectGitHubVaultPage } from "./github-vault-payload.js";

const ORIGIN = "https://github.com";
const RESOURCES = new Set(["tree", "blob", "tree-list"]);
const NON_REPOSITORY_ROUTES = new Set([
  "account", "codespaces", "dashboard", "explore", "issues", "login", "logout", "marketplace",
  "new", "notifications", "organizations", "orgs", "pulls", "search", "settings", "sponsors", "topics",
]);
const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT = 15_000;

export function githubRepositoryPage(value) {
  if (typeof value !== "string" || value.length > 4096 || /[\\\u0000-\u001f]/.test(value)) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.origin !== ORIGIN || url.username || url.password) return null;
  const segments = url.pathname.replace(/\/$/, "").slice(1).split("/");
  const [owner, repository, resource] = segments;
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(owner ?? "") ||
      NON_REPOSITORY_ROUTES.has(owner.toLowerCase()) ||
      !/^[a-z\d_.-]{1,100}$/i.test(repository ?? "") ||
      repository === "." || repository === ".." ||
      (resource !== undefined && (!RESOURCES.has(resource) || segments.length < 4))) return null;
  if (resource === "tree-list" && (segments.length !== 4 || !/^[a-f\d]{40}$/i.test(segments[3]))) return null;
  try {
    for (const segment of segments.slice(3)) {
      const decoded = decodeURIComponent(segment);
      if (!decoded || decoded === "." || decoded === ".." || /[\\/\u0000-\u001f\u007f]|%[\da-f]{2}/i.test(decoded)) return null;
    }
  } catch { return null; }
  url.hash = "";
  url.search = "";
  const kind = resource === "blob" ? "note" : resource === "tree-list" ? "paths" : "catalog";
  return { href: url.href, repository: `${owner.toLowerCase()}/${repository.toLowerCase()}`, kind };
}

export function githubReadTarget(value) {
  const page = githubRepositoryPage(value);
  if (!page || /[?#]/.test(value)) return null;
  return page;
}

export async function readGithubPageFromTab(api, tab, target, privateTab) {
  const matches = (current) => Number.isSafeInteger(current?.id) && current.id >= 0 &&
    githubRepositoryPage(current.url)?.repository === target.repository &&
    Boolean(current.incognito) === privateTab;
  if (!matches(tab)) return null;
  const frame = { tabId: tab.id, frameIds: [0] };
  const mainFrame = (frames) => Array.isArray(frames) && frames.length === 1 &&
    frames[0]?.frameId === 0 && !Object.hasOwn(frames[0], "error") ? frames[0] : null;
  async function read() {
    const frames = await api.scripting.executeScript({
      target: frame,
      func: (url) => globalThis.__safariMarkdownGitHubRead?.(url),
      args: [target.href],
    });
    return mainFrame(frames)?.result;
  }
  let reply;
  try { reply = await read(); } catch { /* A aba pode anteceder a instalação deste script. */ }
  if (typeof reply?.ok !== "boolean") {
    try {
      // O navegador decide se a extensão ainda pode executar no GitHub.
      const current = await api.tabs.get(tab.id);
      if (current?.id !== tab.id || !matches(current)) return null;
      if (!mainFrame(await api.scripting.executeScript({ target: frame, files: ["content.js"] }))) return null;
      reply = await read();
    } catch { return null; }
  }
  return typeof reply?.ok === "boolean" && reply.reason !== "forbidden" ? reply : null;
}

export async function requestGithubVault(api, url, { tabId, signal } = {}) {
  const target = githubReadTarget(url);
  if (!target) return { ok: false, reason: "forbidden" };
  signal?.throwIfAborted();
  let origin;
  try { origin = await api.tabs.getCurrent?.(); } catch {}
  const privateTab = origin?.incognito === true;
  const preferred = tabId === undefined ? null : await api.tabs.get(tabId).catch(() => null);
  if (preferred) {
    const reply = await readGithubPageFromTab(api, preferred, target, privateTab);
    signal?.throwIfAborted();
    if (reply) return reply;
  }
  const tabs = await api.tabs.query({ url: "https://github.com/*" }).catch(() => []);
  for (const tab of tabs) {
    signal?.throwIfAborted();
    if (tab.id === preferred?.id) continue;
    const reply = await readGithubPageFromTab(api, tab, target, privateTab);
    signal?.throwIfAborted();
    if (reply) return reply;
  }
  return { ok: false, reason: "no-tab" };
}

function projectedResponse(projected) {
  return { ok: true, text: JSON.stringify(projected), contentType: "application/json" };
}

export async function readGithubPage(value, location, fetcher = fetch, owner = globalThis.document) {
  const source = githubRepositoryPage(location);
  const target = githubReadTarget(value);
  if (!source || !target || source.repository !== target.repository) return { ok: false, reason: "forbidden" };

  if (target.kind === "catalog" && owner &&
      source.href.replace(/\/$/, "") === target.href.replace(/\/$/, "")) {
    try {
      const visible = projectGitHubVaultDocument("catalog", owner, target.href);
      if (visible) return projectedResponse(visible);
    } catch { /* The active GitHub tab may still be navigating or populating its file list. */ }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT);
  const media = target.kind === "paths" ? "application/json" : "text/html";
  try {
    const response = await fetcher(target.href, {
      method: "GET",
      mode: "same-origin",
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      headers: { Accept: media },
      signal: controller.signal,
    });
    if (response.redirected || (response.url && response.url !== target.href)) return { ok: false, reason: "forbidden" };
    if (!response.ok) return { ok: false, reason: "http", status: response.status };
    const contentType = response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() || "";
    const json = contentType === "application/json" || contentType.endsWith("+json");
    const html = contentType === "text/html" || contentType === "application/xhtml+xml";
    if ((!json && !(target.kind !== "paths" && html)) || !response.body) {
      controller.abort();
      return { ok: false, reason: "unsupported", detail: "response-type" };
    }
    if (Number(response.headers.get("content-length")) > MAX_BYTES) {
      controller.abort();
      return { ok: false, reason: "too-large", status: 413 };
    }
    const stream = response.body.getReader();
    const decoder = new TextDecoder();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { value: chunk, done } = await stream.read();
      if (done) break;
      size += chunk.byteLength;
      if (size > MAX_BYTES) {
        controller.abort();
        return { ok: false, reason: "too-large", status: 413 };
      }
      chunks.push(decoder.decode(chunk, { stream: true }));
    }
    chunks.push(decoder.decode());
    let projected;
    try { projected = projectGitHubVaultPage(target.kind, chunks.join(""), owner, target.href); }
    catch { return { ok: false, reason: "unsupported", detail: "payload" }; }
    if (!projected) return { ok: false, reason: "unsupported", detail: "payload" };
    return projectedResponse(projected);
  } catch {
    return { ok: false, reason: "network" };
  } finally {
    clearTimeout(timeout);
  }
}
