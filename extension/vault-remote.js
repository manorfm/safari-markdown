import { decodeBytes } from "./charset.js";
import { t } from "./i18n.js";
import { isVaultNote } from "./vault-index.js";
import { normalizeVaultMetadata } from "./vault-metadata.js";

const MAX_INDEX_BYTES = 1024 * 1024;
const MAX_NOTE_BYTES = 1024 * 1024;
const MAX_NOTES = 500;
const MAX_LINKS = 100;
const MAX_ADDRESS = 2048;
const CONTROL = /[\\\u0000-\u001f\u007f]/;
const SCHEME = /^[a-z][a-z\d+.-]*:/i;
const INDEX_FILE = /\.(?:json|html?)$/i;
const DIRECTORY_HEADING = /^(?:Index of|Directory listing for)(?:\s|$)/i;

function decodeSegment(segment) {
  try {
    const decoded = decodeURIComponent(segment);
    // Keep separators, traversal, and a second layer of URL escapes out of the path.
    if (CONTROL.test(decoded) || /[%/?#]/.test(decoded)) return null;
    return decoded;
  } catch {
    return null;
  }
}

function absoluteAddress(value) {
  if (!/^https:\/\/[^/\s?#]+(?:\/|$)/i.test(value) || CONTROL.test(value) ||
      value.includes("?") || value.includes("#") || value.length > MAX_ADDRESS)
    return null;
  try {
    const url = new URL(value);
    if (url.username || url.password || !url.hostname || url.protocol !== "https:") return null;
    return url;
  } catch {
    return null;
  }
}

function hasSafeSegments(path, allowCurrent = false) {
  const segments = path.split("/");
  return segments.every((segment, i) => {
    if (!segment) return i === 0 || i === segments.length - 1;
    const decoded = decodeSegment(segment);
    return decoded !== null && decoded !== ".." && (allowCurrent || decoded !== ".");
  });
}

function rawAbsolutePath(value) {
  const pathStart = value.indexOf("/", "https://".length);
  return pathStart < 0 ? "" : value.slice(pathStart);
}

function vaultAddress(input) {
  const value = typeof input === "string" ? input.trim() : "";
  const address = absoluteAddress(value);
  if (!address || !hasSafeSegments(rawAbsolutePath(value))) {
    throw new Error(t("vaultRemoteBadUrl"));
  }
  if (INDEX_FILE.test(address.pathname)) return { address, root: new URL(".", address) };
  if (isVaultNote(address.pathname)) throw new Error(t("vaultRemoteNoteUrl"));
  if (!address.pathname.endsWith("/")) address.pathname += "/";
  return { address, root: new URL(address) };
}

function pathSegments(path) {
  return path.split("/").filter(Boolean).map(decodeSegment);
}

function noteLocation(value, root, fromListing) {
  if (typeof value !== "string") return null;
  const address = value.trim();
  if (!address || address.length > MAX_ADDRESS || CONTROL.test(address) ||
      address.includes("?") || address.includes("#") || address.startsWith("//") ||
      (!fromListing && (address.startsWith("/") || SCHEME.test(address)))) return null;
  const absolute = SCHEME.test(address);
  if (absolute && !absoluteAddress(address)) return null;
  if (!hasSafeSegments(absolute ? rawAbsolutePath(address) : address, true)) return null;
  const url = new URL(address, root);
  if (url.origin !== root.origin || url.username || url.password ||
      url.pathname.endsWith("/") || !url.pathname.startsWith(root.pathname)) return null;
  const scope = pathSegments(root.pathname);
  const segments = pathSegments(url.pathname);
  if (segments.length <= scope.length || !scope.every((part, i) => part === segments[i])) return null;
  const path = segments.slice(scope.length).join("/");
  if (!isVaultNote(path)) return null;
  return { path, url: url.href };
}

const titleText = (value) => typeof value === "string" ? value.trim().slice(0, 140) : "";
const fileTitle = (path) => path.split("/").at(-1).replace(/\.[^.]+$/, "");

function declaredLinks(input) {
  if (!Array.isArray(input) || input.length > MAX_LINKS) {
    throw new Error(t("vaultRemoteBadLinks"));
  }
  return input.map((link) => {
    const target = typeof link === "string" ? link : link?.target;
    if (typeof target !== "string" || !target.trim() || target.length > MAX_ADDRESS || CONTROL.test(target) ||
        (typeof link !== "string" && link.wiki !== undefined && typeof link.wiki !== "boolean")) {
      throw new Error(t("vaultRemoteBadLink"));
    }
    return { target: target.trim(), wiki: typeof link === "object" && link.wiki === true };
  });
}

function remoteManifest(text) {
  let index;
  try {
    index = JSON.parse(text);
  } catch {
    throw new Error(t("vaultRemoteBadJson"));
  }
  if (index?.version !== 1 || !Array.isArray(index.notes)) {
    throw new Error(t("vaultRemoteIndexFormat"));
  }
  if (index.notes.length > MAX_NOTES) throw new Error(t("vaultRemoteNoteLimit"));
  return {
    title: titleText(index.title),
    rows: index.notes.map((item) => {
      if (typeof item?.path !== "string") throw new Error(t("vaultRemoteMissingPath"));
      return {
        location: item.path,
        title: titleText(item.title),
        ...(typeof item.description === "string" && { description: item.description.slice(0, 600) }),
        ...(Object.hasOwn(item, "links") && { links: declaredLinks(item.links) }),
        ...(item.metadata && typeof item.metadata === "object" && !Array.isArray(item.metadata) &&
          { metadata: normalizeVaultMetadata(item.metadata) }),
      };
    }),
  };
}

export function parseRemoteDirectory(text, owner = globalThis.document) {
  // A template keeps all nodes inert, including images and iframes from the remote response.
  const template = owner.createElement("template");
  template.innerHTML = text;
  const listing = template.content;
  const marker = listing.querySelector("[data-safari-markdown-vault]");
  const isListing = marker || Array.from(listing.querySelectorAll("title, h1"))
    .some((heading) => DIRECTORY_HEADING.test(heading.textContent.trim()));
  if (!isListing) throw new Error(t("vaultRemoteUnknownListing"));
  return {
    title: titleText(marker?.getAttribute("data-safari-markdown-vault-title")),
    rows: Array.from(listing.querySelectorAll("a[href]"), (link) => ({
      location: link.getAttribute("href"),
      title: titleText(link.textContent),
    })),
  };
}

async function limitedText(address, byteLimit, { fetcher, signal }) {
  signal?.throwIfAborted();
  let response;
  try {
    response = await fetcher(address, {
      method: "GET",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (signal?.aborted || error?.name === "AbortError") throw error;
    throw new Error(t("vaultRemoteFetchError"));
  }
  if (!response.ok || response.redirected || (response.url && response.url !== address)) {
    await response.body?.cancel().catch(() => {});
    throw new Error(t("vaultRemoteUnavailable"));
  }
  const contentSize = Number(response.headers.get("content-length"));
  if (contentSize > byteLimit) {
    await response.body?.cancel().catch(() => {});
    throw new Error(t("vaultRemoteByteLimit"));
  }
  const chunks = [];
  let size = 0;
  if (response.body) {
    const stream = response.body.getReader();
    try {
      for (;;) {
        signal?.throwIfAborted();
        const { value, done } = await stream.read();
        if (done) break;
        size += value.byteLength;
        if (size > byteLimit) throw new Error(t("vaultRemoteByteLimit"));
        chunks.push(value);
      }
    } catch (error) {
      await stream.cancel().catch(() => {});
      throw error;
    } finally {
      stream.releaseLock();
    }
  }
  signal?.throwIfAborted();
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const contentType = response.headers.get("content-type") || "";
  const declared = /(?:^|;)\s*charset\s*=\s*"?([^\s;"]+)/i.exec(contentType)?.[1];
  return { text: decodeBytes(bytes, declared).text, mime: contentType.split(";", 1)[0].trim().toLowerCase() };
}

export async function openRemoteVault(input, { signal, fetcher = globalThis.fetch, owner } = {}) {
  const { address, root } = vaultAddress(input);
  const result = await limitedText(address.href, MAX_INDEX_BYTES, { fetcher, signal });
  const json = result.mime === "application/json" || result.mime.endsWith("+json") ||
    (/\.json$/i.test(address.pathname) && (!result.mime || result.mime === "text/plain"));
  if (!json && result.mime !== "text/html" && result.mime !== "application/xhtml+xml") {
    throw new Error(t("vaultRemoteUseListingOrIndex"));
  }
  const { rows, title } = json ? remoteManifest(result.text) : parseRemoteDirectory(result.text, owner);
  const byPath = new Map();
  const notes = [];
  for (const row of rows) {
    const location = noteLocation(row.location, root, !json);
    if (!location) {
      if (json) throw new Error(t("vaultRemoteUnsafeNote"));
      continue;
    }
    if (byPath.has(location.path)) {
      if (json) throw new Error(t("vaultRemoteDuplicateNote"));
      continue;
    }
    const { path, url } = location;
    notes.push({
      path, title: row.title || fileTitle(path),
      ...(row.links !== undefined && { links: row.links }),
      ...(row.metadata && { metadata: row.metadata }),
      ...(row.description && { description: row.description }),
    });
    byPath.set(path, url);
    if (notes.length > MAX_NOTES) throw new Error(t("vaultRemoteNoteLimit"));
  }
  if (!notes.length) throw new Error(t("vaultRemoteNoMarkdown"));
  return {
    name: title || pathSegments(root.pathname).at(-1) || root.hostname,
    root: root.href,
    notes,
    async read(path, { signal: noteSignal } = {}) {
      const url = byPath.get(path);
      if (!url) throw new Error(t("vaultRemoteNoteNotIndexed"));
      const { text, mime } = await limitedText(url, MAX_NOTE_BYTES, { fetcher, signal: noteSignal });
      if (
        !["", "text/markdown", "text/x-markdown", "text/plain", "application/octet-stream"].includes(mime) ||
        /[\u0000-\u0008\u000b-\u000c\u000e-\u001f]/.test(text) ||
        /^\s*(?:<!doctype\s+html|<html\b|<head\b)/i.test(text)
      ) throw new Error(t("vaultRemoteNotMarkdown"));
      return text;
    },
  };
}
