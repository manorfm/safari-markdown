import { t } from "./i18n.js";
import { isVaultNote } from "./vault-index.js";
import { MAX_BYTES } from "./wasm.js";

const origin = "https://github.com";
const accountName = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
const repositoryName = /^[a-z\d_.-]{1,100}$/i;
const nonRepositoryRoutes = new Set([
  "account", "codespaces", "dashboard", "explore", "issues", "login", "logout", "marketplace",
  "new", "notifications", "organizations", "orgs", "pulls", "search", "settings", "sponsors", "topics",
]);
const commitId = /^[a-f\d]{40}$/i;
const unsafe = /[\\\u0000-\u001f\u007f]/;
const nestedEscape = /%[\da-f]{2}/i;
const maxAddress = 2048;
const maxNotes = 20_000;
const encoder = new TextEncoder();

function safeSegment(value) {
  return Boolean(value) && value !== "." && value !== ".." &&
    !value.includes("/") && !unsafe.test(value) && !nestedEscape.test(value);
}

function safePath(value) {
  if (typeof value !== "string") return null;
  const parts = value.split("/");
  return parts.every(safeSegment) ? parts : null;
}

const encodePath = (parts) => parts.map(encodeURIComponent).join("/");

export function githubVaultAddress(input) {
  if (typeof input !== "string") return null;
  const value = input.trim();
  if (value.length > maxAddress || unsafe.test(value)) return null;
  const match = /^https:\/\/github\.com\/([^?#]+)$/i.exec(value);
  if (!match) return null;
  let parts;
  try { parts = match[1].replace(/\/$/, "").split("/").map(decodeURIComponent); }
  catch { return null; }
  const [owner, repo, route, ...segments] = parts;
  if (!owner || !repo || !accountName.test(owner) || nonRepositoryRoutes.has(owner.toLowerCase()) ||
      !repositoryName.test(repo) ||
      !parts.every(safeSegment) || (route && (route !== "tree" || !segments.length))) return null;
  return { owner, repo, kind: route ? "tree" : "repo", segments, url: origin + "/" + encodePath(parts) };
}

function sameRepository(data, { owner, repo }) {
  return typeof data?.owner === "string" && data.owner.toLowerCase() === owner.toLowerCase() &&
    typeof data.repo === "string" && data.repo.toLowerCase() === repo.toLowerCase();
}

function formatError(key, code) {
  const message = new Error(`${t(key)} (${code})`);
  message.code = code;
  return message;
}

function pageFormat(stage, detail) {
  if (stage === "catalog") {
    return formatError("vaultGitHubCatalogFormat", detail === "response-type" ? "GH-CATALOG-TYPE" : "GH-CATALOG-PAYLOAD");
  }
  return stage === "note" ? formatError("vaultGitHubNoteFormat", "GH-NOTE") :
    formatError("vaultGitHubTreeFormat", "GH-TREE");
}

async function readPage(request, url, signal, stage) {
  signal?.throwIfAborted();
  let response;
  try {
    response = await request(url, { signal });
  } catch (error) {
    if (signal?.aborted || error?.name === "AbortError") throw error;
    throw new Error(t("vaultGitHubUnavailable"));
  }
  signal?.throwIfAborted();
  if (!response?.ok) {
    const reason = response?.reason;
    if (reason === "unsupported") throw pageFormat(stage, response.detail);
    const key = reason === "no-tab" || reason === "forbidden" ? "vaultGitHubOpenTab" :
      reason === "too-large" || response?.status === 413 ? "vaultGitHubLimit" :
      "vaultGitHubUnavailable";
    throw new Error(t(key));
  }
  try {
    if (typeof response.text !== "string") throw new Error();
    return JSON.parse(response.text);
  } catch {
    throw pageFormat(stage);
  }
}

function indexedNotes(paths, folder, { direct = false } = {}) {
  const prefix = folder.length ? folder.join("/") + "/" : "";
  const notes = new Map();
  for (const path of paths) {
    if (typeof path !== "string" || !path.startsWith(prefix) || !isVaultNote(path)) continue;
    const relative = path.slice(prefix.length);
    const parts = safePath(relative);
    if (!parts || (direct && parts.length !== 1) || parts.some((part) => part.startsWith("."))) continue;
    if (notes.size >= maxNotes && !notes.has(relative)) throw new Error(t("vaultGitHubLimit"));
    notes.set(relative, {
      path: relative,
      title: parts.at(-1).replace(/\.[^.]+$/, ""),
    });
  }
  return notes;
}

export async function openGitHubVault(input, { signal, request } = {}) {
  const address = githubVaultAddress(input);
  if (!address) throw new Error(t("vaultGitHubBadUrl"));
  if (typeof request !== "function") throw new Error(t("vaultGitHubUnavailable"));
  let catalog = await readPage(request, address.url, signal, "catalog");
  if (!sameRepository(catalog, address)) throw formatError("vaultGitHubScopeFormat", "GH-SCOPE");
  let commit = typeof catalog.commit === "string" && commitId.test(catalog.commit) ? catalog.commit : null;

  const ref = safePath(catalog.ref) || (commit ? [commit] : null);
  const folder = catalog.path === "/" || catalog.path === "" ? [] : safePath(catalog.path);
  if (!ref || !folder) throw pageFormat("catalog");
  const requested = address.segments.join("/");
  if (address.kind === "repo" ? folder.length > 0 :
      requested !== [...ref, ...folder].join("/") && (!commit || requested !== [commit, ...folder].join("/"))) {
    throw formatError("vaultGitHubScopeFormat", "GH-SCOPE");
  }

  const repository = origin + "/" + encodePath([address.owner, address.repo]);
  if (address.kind === "repo" && !commit && !Array.isArray(catalog.items)) {
    const branch = await readPage(request, repository + "/tree/" + encodePath(ref), signal, "tree");
    if (!sameRepository(branch, address) || branch.ref !== ref.join("/") || !["/", ""].includes(branch.path)) {
      throw formatError("vaultGitHubScopeFormat", "GH-SCOPE");
    }
    catalog = branch;
    commit = typeof branch.commit === "string" && commitId.test(branch.commit) ? branch.commit : null;
  }
  let all;
  if (commit) {
    try {
      const result = await readPage(request, repository + "/tree-list/" + commit, signal, "tree");
      if (Array.isArray(result?.paths) && result.partial !== true) all = result.paths;
    } catch (error) {
      if (signal?.aborted || error?.name === "AbortError") throw error;
    }
  }

  if (!all && !Array.isArray(catalog.items)) throw pageFormat("tree");
  const partial = !all && (catalog.partial === true || catalog.items.some((entry) => entry?.directory === true));
  const paths = all ?? catalog.items.filter((entry) => entry?.directory === false).map((entry) => entry.path);
  const byPath = indexedNotes(paths, folder, { direct: !all });
  if (!byPath.size) throw new Error(t(partial ? "vaultGitHubSubfolder" : "vaultRemoteNoMarkdown"));

  return {
    name: folder.at(-1) || address.repo,
    root: repository + "/blob/" + encodePath([...ref, ...folder]) + "/",
    notes: Array.from(byPath.values()),
    partial,
    async read(path, { signal: noteSignal } = {}) {
      const note = byPath.get(path);
      if (!note) throw new Error(t("vaultRemoteNoteNotIndexed"));
      const file = [...folder, ...note.path.split("/")];
      const url = repository + "/blob/" + encodePath([...(commit ? [commit] : ref), ...file]);
      const result = await readPage(request, url, noteSignal, "note");
      const resolved = commit ? typeof result?.commit === "string" &&
        result.commit.toLowerCase() === commit.toLowerCase() : result?.ref === ref.join("/");
      if (!sameRepository(result, address) || !resolved || result.path !== file.join("/"))
        throw formatError("vaultGitHubScopeFormat", "GH-SCOPE");
      if (result.truncated) throw new Error(t("vaultRemoteByteLimit"));
      if (!Array.isArray(result.lines) || result.lines.some((line) => typeof line !== "string"))
        throw pageFormat("note");
      const text = result.lines.join("\n");
      if (encoder.encode(text).byteLength > MAX_BYTES) throw new Error(t("vaultRemoteByteLimit"));
      return text;
    },
  };
}
