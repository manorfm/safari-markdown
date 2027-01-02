const DEFAULT_REMOTE_BYTES = 24 * 1024 * 1024;
const SYNC_BUDGET_MS = 10;
const defaultPause = () => new Promise((resolve) => setTimeout(resolve, 0));
const encoder = new TextEncoder();

function fold(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function sourceRange(text, start, end) {
  if (/^[\x00-\x7f]*$/.test(text)) return [start, end];
  let first, position = 0, normalized = 0;
  while (position + 128 < text.length) {
    let next = position + 128;
    const code = text.charCodeAt(next);
    if (code >= 0xDC00 && code <= 0xDFFF) next++;
    const width = fold(text.slice(position, next)).length;
    if (normalized + width > start) break;
    normalized += width;
    position = next;
  }
  for (const character of text.slice(position)) {
    const width = fold(character).length;
    if (first === undefined && normalized + width > start) first = position;
    normalized += width;
    position += character.length;
    if (normalized >= end) {
      // Keep combining marks attached to the last highlighted base letter.
      const marks = /^\p{M}+/u.exec(text.slice(position));
      return [first ?? position, position + (marks?.[0].length ?? 0)];
    }
  }
  return [first ?? position, position];
}

function headingHash(source, until) {
  const ids = new Set();
  const lines = source.matchAll(/[^\n]*(?:\n|$)/g);
  let fence = null, previous, current = "";
  const opening = /^\uFEFF?---[ \t]*\r?\n/.exec(source)?.[0].length ?? 0;
  const closing = opening ? /^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m.exec(source.slice(opening)) : null;
  const bodyStart = closing ? opening + closing.index + closing[0].length : 0;
  for (const entry of lines) {
    const { index } = entry;
    if (index < bodyStart) continue;
    const line = entry[0].replace(/\r?\n$/, "");
    const underline = /^ {0,3}(?:=+|-+)[ \t]*$/.test(line);
    if (index > until && (!underline || !previous || previous.index > until)) break;
    const marker = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
    if (marker) {
      if (!fence && !(marker[1][0] === "\x60" && marker[2].includes("\x60"))) fence = marker[1];
      else if (fence && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
      previous = null;
      continue;
    }
    if (fence) continue;
    const heading = /^ {0,3}#{1,6}(?:[ \t]+|$)(.*)$/.exec(line);
    const label = heading ? heading[1].replace(/[ \t]+#+[ \t]*$/, "") :
      (underline ? previous?.label : "");
    if (label) {
      const base = label.replace(/!?\[([^\]]+)\]\([^)]*\)/g, "$1")
        .trim().toLowerCase().replace(/[^\p{L}\p{N}_\-\s]/gu, "").replace(/\s/g, "-") || "secao";
      let id = base, n = 0;
      while (ids.has(id)) id = base + "-" + ++n;
      ids.add(id);
      current = "#" + encodeURIComponent(id);
    }
    previous = heading || underline || /^\s|^[>#]/.test(line) ? null : { index, label: line };
  }
  return current;
}

function snippetFor(text, start, end) {
  const truncated = end > start + 90;
  if (truncated) end = start + 90;
  const from = Math.max(0, start - 55);
  const to = Math.min(text.length, end + 75);
  const before = (from ? "…" : "") + text.slice(from, start).replace(/\s+/g, " ");
  const match = text.slice(start, end).replace(/\s+/g, " ");
  const after = truncated ? "…" : text.slice(end, to).replace(/\s+/g, " ") + (to < text.length ? "…" : "");
  return { snippet: before + match + after, matchStart: before.length, matchEnd: before.length + match.length };
}

export async function searchVaultContents(notes, query, {
  texts, signal, pause = defaultPause, onProgress,
} = {}) {
  const matches = new Map();
  const needle = fold(query.trim());
  if (!needle) return matches;
  signal?.throwIfAborted();
  let checkpoint = performance.now();
  for (let i = 0; i < notes.length; i++) {
    const { path, text: local } = notes[i];
    const text = texts ? texts.get(path) : local;
    if (typeof text === "string") {
      const start = fold(text).indexOf(needle);
      if (start >= 0) {
        const [from, to] = sourceRange(text, start, start + needle.length);
        matches.set(path, { ...snippetFor(text, from, to), hash: headingHash(text, from) });
      }
    }
    if (performance.now() - checkpoint >= SYNC_BUDGET_MS) {
      onProgress?.(i + 1, notes.length);
      await pause();
      signal?.throwIfAborted();
      checkpoint = performance.now();
    }
  }
  onProgress?.(notes.length, notes.length);
  signal?.throwIfAborted();
  return matches;
}

// The caller invokes this only after the user consents to reading remote notes.
export async function loadVaultSearchText(notes, {
  read, signal, onProgress, maxBytes = DEFAULT_REMOTE_BYTES, maxNotes = notes.length,
} = {}) {
  signal?.throwIfAborted();
  const texts = new Map();
  const total = Math.min(notes.length, maxNotes);
  let next = 0, scanned = 0, failed = 0, bytes = 0, reachedBudget = false;
  await Promise.all(Array.from({ length: Math.min(total, 4) }, async () => {
    while (!reachedBudget && next < total) {
      signal?.throwIfAborted();
      const { path } = notes[next++];
      try {
        const text = await read(path, { signal });
        signal?.throwIfAborted();
        if (typeof text !== "string") failed++;
        else if (!reachedBudget) {
          const size = encoder.encode(text).byteLength;
          if (size + bytes > maxBytes) reachedBudget = true;
          else {
            texts.set(path, text);
            bytes += size;
          }
        }
      } catch (error) {
        if (signal?.aborted || error?.name === "AbortError") throw error;
        failed++;
      }
      scanned++;
      onProgress?.(scanned, total);
    }
  }));
  signal?.throwIfAborted();
  return { texts, failed, scanned, limited: reachedBudget || total < notes.length };
}
