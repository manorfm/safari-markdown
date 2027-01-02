// Send a projection of GitHub's page data across the extension boundary. Its
// embedded payload also contains account details and CSRF/session fields.
const github = "https://github.com";
const oid = /^[a-f\d]{40}$/i;
const unsafe = /[\\\u0000-\u001f\u007f]|%[\da-f]{2}/i;

function pathParts(value) {
  if (typeof value !== "string") return null;
  const parts = value.split("/");
  return parts.every((part) => part && part !== "." && part !== ".." && !unsafe.test(part)) ? parts : null;
}

function githubURL(value) {
  if (!value) return null;
  let url, segments;
  try {
    url = new URL(value, github);
    segments = url.pathname.replace(/^\/|\/$/g, "").split("/").map(decodeURIComponent);
  } catch { return null; }
  if (url.origin !== github || url.username || url.password || url.search || url.hash ||
      segments.length < 2 || !segments.every((value) => !value.includes("/") && pathParts(value))) return null;
  const [owner, repo, kind, ...path] = segments;
  return { owner, repo, kind, path };
}

const sameRepo = (a, b) => a.owner.toLowerCase() === b.owner.toLowerCase() && a.repo.toLowerCase() === b.repo.toLowerCase();
const text = (...values) => values.find((value) => typeof value === "string" && value) ?? null;
const hash = (...values) => values.find((value) => typeof value === "string" && oid.test(value)) ?? null;

function repositoryInfo(entity) {
  if (!entity || typeof entity !== "object") return null;
  const slug = text(entity.nameWithOwner, entity.fullName)?.split("/");
  const owner = text(entity.ownerLogin, entity.owner?.login, entity.owner?.name, entity.owner, slug?.[0]);
  const repo = text(entity.name, slug?.[1]);
  return owner && repo ? { owner, repo } : null;
}

function documentPayloads(root) {
  const selector = 'script[type="application/json"][data-target$=".embeddedData"]';
  const candidates = root.querySelectorAll?.(selector) ?? [root.querySelector?.(selector)];
  const result = [];
  for (const candidate of candidates) {
    if (!candidate?.textContent) continue;
    try { result.push(JSON.parse(candidate.textContent)); } catch { /* Try another GitHub route. */ }
  }
  return result;
}

function folderNames(root, target, prefix) {
  if (!root || !target || !prefix) return [];
  const links = root.querySelectorAll?.(".react-directory-filename-column a[href], .js-navigation-item a.js-navigation-open[href]") ?? [];
  const files = new Map();
  for (const link of links) {
    const item = githubURL(link.getAttribute("href"));
    if (!item || !sameRepo(item, target) || !["blob", "tree"].includes(item.kind)) continue;
    if (!prefix.every((part, i) => part === item.path[i])) continue;
    const tail = item.path.slice(prefix.length);
    // File rows represent a file in the current directory. GitHub can
    // abbreviate a chain of single directories in a directory row.
    if (!tail.length || (item.kind === "blob" && tail.length !== 1)) continue;
    files.set(item.path.join("/"), { tail, directory: item.kind === "tree" });
  }
  return Array.from(files.values());
}

function visibleRootRef(root, target) {
  const defaultRef = root?.querySelector?.('meta[name="octolytics-dimension-repository_default_branch"]')?.getAttribute?.("content");
  const defaultParts = pathParts(defaultRef);
  if (defaultParts && (!target.kind || defaultParts.every((part, i) => target.path[i] === part))) return defaultRef;
  if (target.kind) return null;
  const links = root?.querySelectorAll?.(".react-directory-filename-column a[href], .js-navigation-item a.js-navigation-open[href]") ?? [];
  const candidates = new Set();
  for (const link of links) {
    const href = githubURL(link.getAttribute("href"));
    if (href && sameRepo(href, target) && href.kind === "blob" && href.path.length >= 2) {
      candidates.add(href.path.slice(0, -1).join("/"));
    }
  }
  return candidates.size === 1 ? [...candidates][0] : null;
}

function fromCatalog(data, root, target) {
  const layout = data.codeViewLayoutRoute || data.layout || {};
  const route = data.codeViewTreeRoute || data.codeViewRepoRoute || data.treeRoute || data;
  const repo = layout.repo || route.repo || data.repo || data.repository;
  const found = repositoryInfo(repo);
  if (found && target && !sameRepo(found, target)) return null;
  const repository = found || target;
  if (!repository) return null;

  const fileLayout = data.codeViewFileTreeLayoutRoute;
  const information = [route.refInfo, data.refInfo, layout.refInfo, fileLayout?.refInfo].filter(Boolean);
  const refName = text(...information.flatMap(({ name, refName }) => [name, refName]), route.ref, data.ref,
    !target?.kind && (repo?.defaultBranch?.name || repo?.defaultBranch));
  const commit = hash(...information.flatMap(({ currentOid, oid, commitOid }) => [currentOid, oid, commitOid]),
    route.commitOid, layout.commitOid, data.commitOid, fileLayout?.commitOid, refName,
    target?.kind === "tree" ? target.path[0] : null);
  const ref = refName || commit || (target ? visibleRootRef(root, target) : null);
  const refParts = pathParts(ref);
  if (!refParts) return null;

  let path = text(route.path, layout.path, data.path);
  if (path?.startsWith("/") && !path.startsWith("//")) path = path.slice(1) || null;
  if (!path && target?.kind === "tree") {
    if (!refParts.every((part, i) => target.path[i] === part)) return null;
    path = target.path.slice(refParts.length).join("/") || null;
  }
  const pathSegments = path ? pathParts(path) : [];
  if (!pathSegments) return null;

  const tree = route.tree || route.fileTree || data.tree || data.fileTree;
  const files = tree && Object.hasOwn(tree, ref) ? tree[ref] : tree;
  const entries = files?.items || files?.entries || (Array.isArray(files) ? files : null) || route.items;
  let items = Array.isArray(entries) ? entries.flatMap((entry) => {
    const kind = entry?.contentType || entry?.type;
    const directory = kind === "directory" || kind === "dir" || kind === "tree";
    if (!directory && !["file", "blob"].includes(kind)) return [];
    const location = text(entry.path, typeof entry.name === "string" && [...pathSegments, entry.name].join("/"));
    return pathParts(location) ? [{ path: location, directory }] : [];
  }) : null;
  if (!items?.length && root && target) {
    const visible = folderNames(root, target, [...refParts, ...pathSegments]);
    if (visible.length) items = visible.map(({ tail, directory }) => ({ path: [...pathSegments, ...tail].join("/"), directory }));
  }

  // A valid SHA can still provide the full tree when GitHub defers the
  // directory UI to a separate request.
  if (!items && !commit && (target?.kind || !refName ||
      (!found && !data.codeViewLayoutRoute && !data.codeViewRepoRoute))) return null;
  return {
    owner: repository.owner, repo: repository.repo, ref, commit, path: path || "/",
    partial: files?.truncated === true || files?.totalCount > (Array.isArray(entries) ? entries.length : 0),
    items,
  };
}

function fromNote(data, target) {
  const layout = data.codeViewLayoutRoute || data.layout || {};
  const route = data.codeViewBlobLayoutRoute || data.codeViewBlobRoute || data.blobRoute || data;
  const blob = route.blob || data.blob || route;
  const found = repositoryInfo(layout.repo || route.repo || data.repo || data.repository);
  if (found && target && !sameRepo(found, target)) return null;
  const repository = found || target;
  const lines = data["codeViewBlobLayoutRoute.StyledBlob"]?.rawLines ||
    data["codeViewBlobRoute.StyledBlob"]?.rawLines || route.styledBlob?.rawLines || route.rawLines ||
    blob.rawLines || data.rawLines;
  const rawPath = text(route.path, layout.path, data.path);
  const path = rawPath?.replace(/^\/(?!\/)/, "");
  const file = pathParts(path);
  if (!repository || !file) return null;
  const exactFile = target?.kind === "blob" && target.path.length > file.length &&
    target.path.slice(-file.length).every((part, i) => part === file[i]);
  const requestedRef = exactFile ? target.path.slice(0, -file.length).join("/") : null;
  const information = [route.refInfo, data.refInfo, layout.refInfo].filter(Boolean);
  const commit = hash(...information.flatMap(({ currentOid, oid, commitOid }) => [currentOid, oid, commitOid]),
    route.commitOid, data.commitOid, requestedRef);
  const ref = text(...information.map(({ name }) => name), route.ref, data.ref, requestedRef);
  if (!commit && !ref) return null;
  return {
    owner: repository.owner, repo: repository.repo, commit, path,
    ...(ref && { ref }),
    truncated: blob.truncated === true || route.truncated === true,
    lines: Array.isArray(lines) && lines.every((line) => typeof line === "string") &&
      blob.headerInfo?.isGitLfs !== true && (!blob.headerInfo?.mode || blob.headerInfo.mode === "file") ? lines : null,
  };
}

function project(kind, value, root, target) {
  const data = value?.payload ?? value?.data ?? value;
  if (!data || typeof data !== "object") return null;
  if (kind === "paths") {
    const paths = data.paths || data.files;
    if (!Array.isArray(paths) || paths.some((item) => typeof item !== "string")) return null;
    return { paths, partial: data.truncated === true };
  }
  if (kind === "catalog") return fromCatalog(data, root, target);
  if (kind === "note") return fromNote(data, target);
  return null;
}

export function projectGitHubVaultDocument(kind, root, target) {
  const scope = githubURL(target);
  const candidates = documentPayloads(root);
  let best = null;
  let score = -1;
  for (const candidate of candidates) {
    const result = project(kind, candidate, null, scope);
    if (!result) continue;
    if (kind === "note" && (result.lines || result.truncated)) return result;
    const strength = (result.commit ? 2 : 0) + (result.items ? 1 : 0);
    if (strength > score) {
      best = { result, candidate };
      score = strength;
    }
  }
  if (kind !== "catalog") return best?.result ?? null;
  // Enhance the chosen repository payload with visible rows only after
  // inspecting all structured candidates. Other React app data cannot
  // supersede a code-view payload that already identifies the commit.
  if (best) return project(kind, best.candidate, root, scope) || best.result;
  for (const candidate of candidates) {
    const value = candidate?.payload ?? candidate?.data ?? candidate;
    if (!value?.codeViewLayoutRoute && !value?.codeViewTreeRoute && !value?.codeViewRepoRoute) continue;
    const result = project(kind, candidate, root, scope);
    if (result) return result;
  }
  return scope ? fromCatalog({}, root, scope) : null;
}

export function projectGitHubVaultPage(kind, source, owner = globalThis.document, target) {
  if (typeof source !== "string" || !source.trim()) return null;
  if (kind === "paths" || source.trimStart().startsWith("{")) {
    return project(kind, JSON.parse(source), null, githubURL(target));
  }
  const template = owner.createElement("template");
  template.innerHTML = source;
  return projectGitHubVaultDocument(kind, template.content, target);
}
