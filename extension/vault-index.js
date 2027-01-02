import { normalizeVaultMetadata, readVaultDescription, readVaultMetadata, vaultFacetKey } from "./vault-metadata.js";

export { vaultFacetKey };

// Extração de vínculos e resolução restritas aos arquivos da pasta escolhida.
const NOTE_EXTENSION = /\.(?:md|markdown|mdown|mkd)$/i;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const INVALID_PATH = /[\\\u0000-\u001f\u007f]/;

export function isVaultNote(path) {
  return NOTE_EXTENSION.test(path);
}

function decode(value) {
  try { return decodeURIComponent(value); } catch { return null; }
}

function normalizedPath(path, directory = []) {
  if (!path || INVALID_PATH.test(path) || path.startsWith("//")) return null;
  const clean = path.startsWith("/") ? [] : [...directory];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!clean.length) return null;
      clean.pop();
    } else clean.push(part);
  }
  return clean.join("/") || null;
}

function unescapeMarkdown(value) {
  return value.replace(/\\([!-/:-@\[-`{-~])/g, "$1");
}

function headingHash(heading, wiki) {
  if (!heading) return "";
  const decoded = decode(heading);
  if (!decoded) return "";
  const value = wiki
    ? decoded.toLowerCase().trim().replace(/[^\p{L}\p{N}_\-\s]/gu, "").replace(/\s/g, "-") || "secao"
    : decoded;
  return "#" + encodeURIComponent(value);
}

function frontMatter(text) {
  const opening = /^\uFEFF?---[ \t]*\r?\n/.exec(text);
  if (!opening) return { end: 0, title: "" };
  const rest = text.slice(opening[0].length);
  const closing = /^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m.exec(rest);
  if (!closing) return { end: 0, title: "" };
  const yaml = rest.slice(0, closing.index);
  if (!/^[\p{L}_][\p{L}\p{N}_-]*[ \t]*:(?:[ \t]|\r?$)/mu.test(yaml)) return { end: 0, title: "" };
  const title = /^title:[ \t]+(.+?)\s*$/m.exec(yaml)?.[1] || "";
  return { end: opening[0].length + closing.index + closing[0].length, title: title.replace(/^(["'])(.*)\1$/, "$2"), yaml };
}

function proseOnly(text, start) {
  const blank = (value) => value.replace(/[^\r\n]/g, " ");
  const body = text.slice(start);
  if (!body.includes("~~~") && !body.includes("```") &&
      !/^(?: {0,3}>[ \t]?)*(?: {4}|\t)/m.test(body)) {
    const prose = body.includes("<!--") ? body.replace(/<!--[\s\S]*?(?:-->|$)/g, blank) : body;
    return start ? blank(text.slice(0, start)) + prose : prose;
  }
  let fence;
  const lines = body.replace(/[^\n]*\n|[^\n]+$/g, (line) => {
    const content = line.replace(/^(?: {0,3}>[ \t]?)+/, "");
    const marker = /^(?: {0,3}(?:[-+*]|\d+[.)])[ \t]+)? {0,3}(`{3,}|~{3,})([^\r\n]*)/.exec(content);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
      return blank(line);
    }
    if (marker && !(marker[1][0] === "`" && marker[2].includes("`"))) {
      fence = marker[1];
      return blank(line);
    }
    if (/^(?: {4}|\t)/.test(content)) return blank(line);
    return line;
  });
  return blank(text.slice(0, start)) + lines.replace(/<!--[\s\S]*?(?:-->|$)/g, blank);
}

function briefDescription(text) {
  const plain = text.replace(/\s+/g, " ").trim();
  if (plain.length <= 180) return plain;
  const boundary = plain.lastIndexOf(" ", 179);
  return plain.slice(0, boundary > 130 ? boundary : 179) + "…";
}

export function vaultNoteDescription(text) {
  const opening = text.slice(0, 16_384);
  const header = frontMatter(opening);
  const description = header.yaml && readVaultDescription(header.yaml);
  if (description) return briefDescription(description);
  const body = proseOnly(opening, header.end);
  const lines = (body.includes("]:") ? referenceDefinitions(body) : body).split(/\r?\n/);
  const paragraph = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const skip = !line || /^(?:#{1,6}\s|(?:[-*_]\s*){3,}$|=+$|[|<]|!\[|\[![A-Z]+\])/.test(line) ||
      /^ {0,3}(?:=+|-+)[ \t]*$/.test(lines[i + 1] || "");
    if (skip) {
      if (paragraph.length) break;
      continue;
    }
    const prose = line.replace(/^(?:>\s*|[-+*]\s+|\d+[.)]\s+)+/, "")
      .replace(/\[\[([^|\]#]+)(?:#[^|\]]*)?(?:\|([^\]]+))?\]\]/g, (_, target, label) => label || target)
      .replace(/\[([^\]]+)\](?:\([^)]*\)|\[[^\]]*\])/g, "$1")
      .replace(/([*_~`])\1*/g, "")
      .trim();
    if (prose) paragraph.push(prose);
    if (paragraph.join(" ").length >= 180) break;
  }
  return briefDescription(paragraph.join(" "));
}

function readDestination(source, start) {
  let i = start;
  const angle = source[i] === "<";
  let depth = 0;
  if (angle) start = ++i;
  for (; i < source.length; i++) {
    const ch = source[i];
    if (ch === "\\" && i + 1 < source.length) i++;
    else if (angle) {
      if (ch === ">" || ch === "\r" || ch === "\n" || ch === "<") break;
    } else if (ch === "(") depth++;
    else if (ch === ")") {
      if (!depth) break;
      depth--;
    } else if (/\s/.test(ch)) break;
  }
  if ((angle && source[i] !== ">") || depth) return null;
  return { value: unescapeMarkdown(source.slice(start, i)), end: i + (angle ? 1 : 0) };
}

function referenceKey(label) {
  return unescapeMarkdown(label).trim().replace(/\s+/g, " ").toLowerCase();
}

function referenceDefinitions(source, references) {
  // Referências seguem o mesmo modelo do Markdown inline, mas suas definições
  // só se tornam ligações quando a nota usa o rótulo.
  return source.replace(/^ {0,3}\[([^\[\]\n]+)\]:[ \t]*(.*)$/gm, (all, label, rest) => {
    const destination = readDestination(rest, 0);
    if (!destination?.value) return all;
    const tail = rest.slice(destination.end).trim();
    if (tail && !/^(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\((?:[^)\\]|\\.)*\))$/.test(tail)) return all;
    if (references) {
      const key = referenceKey(label);
      if (!references.has(key)) references.set(key, destination.value);
    }
    return all.replace(/[^\r]/g, " ");
  });
}

function markdownLinks(text, visit, { wikiOnly = false, redact } = {}) {
  if (!redact && !text.includes(wikiOnly ? "[[" : "[")) return;
  const references = new Map();
  const prose = proseOnly(text, frontMatter(text).end);
  const source = prose.includes("]:") ? referenceDefinitions(prose, references) : prose;
  const ticks = new Map(), nextTick = new Map();
  for (const { index, 0: run } of [...source.matchAll(/`+/g)].reverse()) {
    ticks.set(index, { length: run.length, close: nextTick.get(run.length) });
    nextTick.set(run.length, index);
  }
  const brackets = new Map(), stack = [];
  const bracketTokens = /[\\\x60[\]\n]/g;
  const blankLine = /[ \t]*\r?\n/y;
  let token;
  while ((token = bracketTokens.exec(source))) {
    const i = token.index;
    const ch = token[0];
    const code = ticks.get(i);
    if (ch === "\\") bracketTokens.lastIndex = i + 2;
    else if (code) bracketTokens.lastIndex = (code.close ?? i) + code.length;
    else if (ch === "[") stack.push(i);
    else if (ch === "]" && stack.length) brackets.set(stack.pop(), i);
    else if (ch === "\n" && stack.length) {
      blankLine.lastIndex = i + 1;
      if (blankLine.test(source)) stack.length = 0;
    }
  }
  function bracket(start) {
    const end = brackets.get(start);
    return end === undefined ? null : { value: source.slice(start + 1, end), end: end + 1 };
  }
  const linkTokens = /[\\\x60[!]/g;
  const wikiLink = /\[\[([^\[\]\r\n]+)\]\]/y;
  const destinationStart = /[ \t]*(?:\r?\n[ \t]*)?/y;
  const destinationEnd = /(?:\s+(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\((?:[^)\\]|\\.)*\)))?\s*\)/y;
  while ((token = linkTokens.exec(source))) {
    const i = token.index;
    if (token[0] === "\\") { linkTokens.lastIndex = i + 2; continue; }
    const code = ticks.get(i);
    if (code) {
      linkTokens.lastIndex = (code.close ?? i) + code.length;
      if (code.close !== undefined) redact?.(i, linkTokens.lastIndex);
      continue;
    }
    const image = source[i] === "!" && source[i + 1] === "[";
    const start = image ? i + 1 : i;
    if (source[start] !== "[") continue;
    wikiLink.lastIndex = start;
    const wiki = source[start + 1] === "[" ? wikiLink.exec(source) : null;
    if (wiki) {
      const [raw, ...alias] = wiki[1].replace(/\\\|/g, "|").split("|");
      const target = raw.trim();
      const end = start + wiki[0].length;
      if (!image && target) visit(target, (alias.join("|") || target).trim(), true, i, end);
      redact?.(i, end);
      linkTokens.lastIndex = end;
      continue;
    }
    const label = bracket(start);
    if (!label) continue;
    let end = label.end;
    let destination;
    if (source[end] === "(") {
      destinationStart.lastIndex = end + 1;
      destinationStart.test(source);
      const link = readDestination(source, destinationStart.lastIndex);
      if (link) {
        destinationEnd.lastIndex = link.end;
        if (destinationEnd.test(source)) {
          end = destinationEnd.lastIndex;
          destination = link.value;
        }
      }
    } else {
      const ref = source[end] === "[" ? bracket(end) : null;
      destination = references.get(referenceKey(ref?.value || label.value));
      if (ref && destination !== undefined) end = ref.end;
    }
    if (destination !== undefined) {
      if (!image && !wikiOnly) visit(destination, label.value, false, i, end);
      linkTokens.lastIndex = end;
      redact?.(i, end);
    } else if (image) {
      linkTokens.lastIndex = end;
      redact?.(i, end);
    }
  }
  if (redact) return source;
}

export function rewriteWikiLinks(text, replace) {
  let result = "", start = 0;
  markdownLinks(text, (target, label, _wiki, from, to) => {
    const rewritten = replace(target, label);
    if (typeof rewritten === "string") {
      result += text.slice(start, from) + rewritten;
      start = to;
    }
  }, { wikiOnly: true });
  return result + text.slice(start);
}

const h1 = /^ {0,3}#[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*\r?$/m;
const underlinedH1 = /^ {0,3}(\S[^\r\n]*)\r?\n {0,3}=+[ \t]*\r?$/m;
const immediateH1 = / {0,3}#[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*(?:\r?\n|$)/y;
const pathOrder = new Intl.Collator();

function noteTitle(path, text, metadata) {
  if (text) {
    immediateH1.lastIndex = metadata.end;
    const first = immediateH1.exec(text);
    if (first && !first[0].includes("<!--")) return first[1];
    const prose = proseOnly(text, metadata.end);
    const title = h1.exec(prose)?.[1] ||
      underlinedH1.exec(prose.includes("]:") ? referenceDefinitions(prose) : prose)?.[1] || metadata.title;
    if (title) return title;
  }
  return path.slice(path.lastIndexOf("/") + 1).replace(NOTE_EXTENSION, "");
}

function* collectMentions(notes, outgoing) {
  const names = new Map();
  const lengths = new Set();
  const mentions = [];
  for (const { path, title } of notes) {
    const phrase = title.normalize("NFC").trim().replace(/\s+/g, " ");
    const terms = phrase.split(" ");
    // Nomes de uma palavra e títulos com marcação tendem a produzir falsos positivos.
    if (terms.length >= 2 && terms.length <= 8 && /^[\p{L}\p{N}][\p{L}\p{N} -]{4,118}[\p{L}\p{N}]$/u.test(phrase)) {
      const key = vaultFacetKey(phrase);
      names.set(key, names.has(key) ? null : { path, phrase });
      lengths.add(terms.length);
    }
    yield;
  }
  if (!names.size) return mentions;
  for (const note of notes) {
    if (note.text) {
      const spans = [];
      const source = markdownLinks(note.text, () => {}, { redact: (from, to) => spans.push([from, to]) });
      const sections = [];
      let start = 0;
      for (const [from, to] of spans) {
        sections.push(source.slice(start, from));
        start = to;
      }
      sections.push(source.slice(start));
      const seen = new Set(outgoing.get(note.path));
      seen.add(note.path);
      for (const section of sections) {
        const prose = section.normalize("NFC")
          .replace(/<[^>\r\n]*>|(?:https?:\/\/|www\.)\S+/gi, " ");
        const recent = [];
        for (const term of prose.matchAll(/[\p{L}\p{N}][\p{L}\p{N}-]*/gu)) {
          recent.push(term.index);
          if (recent.length > 8) recent.shift();
          const end = term.index + term[0].length;
          if (/^[_/]|^\.[\p{L}\p{N}]/u.test(prose.slice(end, end + 2))) continue;
          for (const length of lengths) {
            const from = recent.at(-length);
            if (from === undefined || /[\p{L}\p{N}_#@/.-]$/u.test(prose.slice(Math.max(0, from - 2), from))) continue;
            const text = prose.slice(from, end).replace(/[ \t]+/g, " ");
            const candidate = names.get(vaultFacetKey(text));
            if (candidate?.phrase !== text || seen.has(candidate.path)) continue;
            seen.add(candidate.path);
            mentions.push({ source: note.path, target: candidate.path, text });
          }
        }
      }
    }
    yield;
  }
  return mentions;
}

export function vaultBacklink(text, matches) {
  let result = null;
  markdownLinks(text, (target, _label, wiki, from, to) => {
    if (result || !matches(target, wiki)) return;
    const start = text.lastIndexOf("\n", from - 1) + 1;
    const end = text.indexOf("\n", to);
    const center = Math.max(start, from - 60);
    const limit = Math.min(end === -1 ? text.length : end, center + 200);
    const excerpt = text.slice(center, limit).trim().replace(/\s+/g, " ");
    result = { offset: from, text: (center > start ? "…" : "") + excerpt + (limit < (end === -1 ? text.length : end) ? "…" : "") };
  });
  return result;
}

function* buildVaultIndex(input, { resolveTarget, deferLinks = false } = {}) {
  const byPath = new Map(), linkHints = new Map(), directories = new Map();
  const byStem = new Map(), byFoldedPath = new Map(), byFoldedStem = new Map();
  const byBasename = new Map(), byFilename = new Map();
  function remember(map, key, path) {
    const current = map.get(key);
    if (Array.isArray(current)) current.push(path);
    else map.set(key, current ? [current, path] : path);
  }
  const folded = (value) => value.normalize("NFC").toLowerCase();
  const extless = (value) => value.replace(NOTE_EXTENSION, "");
  const facetsByKey = { tags: new Map(), type: new Map(), status: new Map() };
  for (const { path, text, title, description, links, metadata: declared } of input) {
    const clean = normalizedPath(path);
    if (path !== clean || !isVaultNote(clean) || byPath.has(clean)) continue;
    const header = frontMatter(text ?? "");
    const metadata = header.yaml === undefined ? normalizeVaultMetadata(declared) : readVaultMetadata(header.yaml);
    for (const field of Object.keys(facetsByKey)) {
      const values = field === "tags" ? metadata.tags : [metadata[field]];
      for (const value of values) {
        if (!value) continue;
        const key = vaultFacetKey(value);
        const facet = facetsByKey[field].get(key);
        if (facet) facet.count++;
        else facetsByKey[field].set(key, { value, count: 1 });
      }
    }
    byPath.set(clean, {
      path: clean, title: title || noteTitle(clean, text, header), text, metadata,
      ...(typeof description === "string" && description && { description: briefDescription(description) }),
    });
    if (links != null) linkHints.set(clean, links);
    const slash = clean.lastIndexOf("/");
    const stem = extless(clean);
    directories.set(clean, slash === -1 ? [] : clean.slice(0, slash).split("/"));
    remember(byBasename, folded(stem.slice(slash + 1)), clean);
    remember(byFilename, folded(clean.slice(slash + 1)), clean);
    remember(byStem, stem, clean);
    remember(byFoldedStem, folded(stem), clean);
    remember(byFoldedPath, folded(clean), clean);
    yield;
  }
  function candidates(path) {
    if (byPath.has(path)) return path;
    if (isVaultNote(path)) return null;
    return byStem.get(path) ?? null;
  }
  function resolveDetail(fromPath, target, wiki) {
    if (!byPath.has(fromPath) || typeof target !== "string") return null;
    target = resolveTarget?.(fromPath, target, wiki) ?? target;
    // Fragmentos são separados antes de decodificar, pois %23 pode fazer parte do nome.
    const [name, ...fragment] = target.trim().split("#");
    const href = decode(name);
    if (href === null || SCHEME.test(href) || href.startsWith("//") || INVALID_PATH.test(href) || name.includes("?")) return null;
    const hash = headingHash(fragment.join("#"), wiki);
    if (!href) return hash ? { path: fromPath, hash } : null;
    const explicitPath = href.startsWith("/") || href.startsWith("./") || href.startsWith("../");
    const directory = directories.get(fromPath);
    const raw = normalizedPath(href, wiki && !explicitPath ? [] : directory);
    if (!raw) return null;
    let path = candidates(raw);
    if (wiki && !explicitPath && !href.includes("/")) {
      path = (isVaultNote(href) ? byFilename : byBasename).get(folded(href));
    } else if (wiki && (path === null || Array.isArray(path))) {
      path = (isVaultNote(raw) ? byFoldedPath : byFoldedStem).get(folded(raw));
    }
    if (Array.isArray(path)) return { kind: "ambiguous", candidates: path };
    if (path) return { path, hash };
    // Sem extensão, um link Markdown pode apontar a uma página HTML ou rota.
    if (isVaultNote(href) || (wiki && !/\.[^/]+$/.test(href) && !href.endsWith("/"))) {
      return { kind: "missing", candidates: [] };
    }
    return null;
  }
  function resolve(fromPath, target, wiki = false) {
    const found = resolveDetail(fromPath, target, wiki);
    return found?.path ? found : null;
  }
  function* collectLinks(onProgress) {
    const outgoing = new Map(), incoming = new Map(), unresolved = [];
    for (const path of byPath.keys()) {
      incoming.set(path, new Set());
      outgoing.set(path, new Set());
    }
    let processed = 0;
    for (const note of byPath.values()) {
      const targets = outgoing.get(note.path);
      const reported = new Set();
      const rememberLink = (target, label, wiki, offset = null) => {
        const found = resolveDetail(note.path, target, wiki);
        if (found?.path && found.path !== note.path) {
          targets.add(found.path);
          incoming.get(found.path).add(note.path);
        } else if (found?.kind && !reported.has(target)) {
          reported.add(target);
          unresolved.push({ source: note.path, target, label: label || target, kind: found.kind, offset,
            candidates: [...found.candidates].sort(pathOrder.compare) });
        }
      };
      markdownLinks(note.text ?? "", rememberLink);
      for (const { target, wiki } of linkHints.get(note.path) ?? []) rememberLink(target, "", wiki);
      processed++;
      if (processed % 64 === 0 || processed === byPath.size) onProgress?.(processed, byPath.size);
      yield;
    }
    return { outgoing, incoming, unresolved };
  }
  const notes = [...byPath.values()].sort((a, b) => pathOrder.compare(a.path, b.path));
  const facets = Object.fromEntries(Object.entries(facetsByKey).map(([key, values]) =>
    [key, [...values.values()].sort((left, right) => pathOrder.compare(left.value, right.value))]));
  const index = { notes, byPath, resolve, facets, review: null, linksReady: !deferLinks };
  index.buildReview = async ({ signal, pause } = {}) => {
    if (signal?.aborted) return null;
    if (index.review) return index.review;
    if (!index.linksReady && !await index.buildLinks({ signal, pause })) return null;
    const mentions = await runIndexAsync(collectMentions(notes, index.outgoing), { signal, pause });
    if (!mentions || signal?.aborted) return null;
    index.review ??= { unresolved: index.unresolved, mentions };
    return index.review;
  };
  if (!deferLinks) return Object.assign(index, yield* collectLinks());
  Object.assign(index, { outgoing: new Map(), incoming: new Map(), unresolved: [] });
  index.buildLinks = async ({ signal, pause, onProgress } = {}) => {
    if (signal?.aborted) return false;
    if (index.linksReady) return true;
    const links = await runIndexAsync(collectLinks(onProgress), { signal, pause });
    if (!links || signal?.aborted) return false;
    Object.assign(index, links, { linksReady: true });
    return true;
  };
  return index;
}

export function createVaultIndex(input, options) {
  const index = buildVaultIndex(input, options);
  for (;;) {
    const step = index.next();
    if (step.done) return step.value;
  }
}

async function runIndexAsync(index, { signal, pause = () => new Promise((resolve) => setTimeout(resolve, 0)) }) {
  let start = performance.now();
  while (!signal?.aborted) {
    const step = index.next();
    if (step.done) return step.value;
    if (performance.now() - start >= 12) {
      await pause();
      start = performance.now();
    }
  }
  index.return();
  return null;
}

export function createVaultIndexAsync(input, { signal, pause, deferLinks, resolveTarget } = {}) {
  return runIndexAsync(buildVaultIndex(input, { deferLinks, resolveTarget }), { signal, pause });
}

export function vaultLinks(text) {
  const links = [];
  markdownLinks(text, (target, _, wiki) => links.push({ target, wiki }));
  return links;
}
