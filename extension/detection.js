export function isMarkdown(source, contentType) {
  if (typeof source !== "string" || !source.trim()) return false;
  let hasMetadata = false;
  const opening = /^\ufeff?---[ \t]*\r?\n/.exec(source);
  if (opening) {
    const afterOpening = source.slice(opening[0].length);
    const closing = /^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m.exec(afterOpening);
    if (closing && /^[\p{L}_][\p{L}\p{N}_-]*[ \t]*:(?:[ \t]|\r?$)/mu.test(afterOpening.slice(0, closing.index))) {
      source = afterOpening.slice(closing.index + closing[0].length);
      hasMetadata = true;
    }
  }
  const prose = [];
  let fence = null,
    closedFence = false;
  for (const line of source.split("\n")) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (
        marker &&
        marker[1][0] === fence[0] &&
        marker[1].length >= fence.length &&
        !marker[2].trim()
      ) {
        fence = null;
        closedFence = true;
      }
    } else if (marker) {
      fence = marker[1];
      // Keep a line break between the prose blocks on either side of a fence.
      prose.push("");
    } else prose.push(line);
  }
  const text = prose.join("\n");
  const table = prose.some((line, index) => {
    if (!index || !prose[index - 1].includes("|")) return false;
    const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
    return (
      cells.length >= 2 &&
      cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()))
    );
  });
  const heading =
    /^ {0,3}#{1,6}[\t ]+\S/m.test(text) ||
    /^ {0,3}[\p{L}\p{N}][^\r\n]*\r?\n {0,3}(?:=+|-+)[\t ]*\r?$/mu.test(text);
  const inlineFormatting =
    /(?:^|[^\\`])`[^`\r\n]+`(?!`)/.test(text) ||
    /(?:^|[^\\*])\*\*[^*\s](?:[^*\r\n]*[^*\s])?\*\*(?!\*)/.test(text);
  const signs = [
    heading,
    (text.match(/^ {0,3}(?:[-+*]|\d+[.)])[\t ]+\S/gm) || []).length >= 2,
    /\[[^\[\]\n]+\]\([^\s)]+\)/.test(text),
    (text.match(/^ {0,3}>[\t ]?\S/gm) || []).length >= 2,
    inlineFormatting,
  ];
  const mime = contentType?.split(";", 1)[0].trim().toLowerCase();
  const explicitlyMarkdown = mime === "text/markdown" || mime === "text/x-markdown";
  // A heading alone needs corroboration from metadata or the browser's media type.
  return (
    closedFence || table ||
    (heading && (hasMetadata || explicitlyMarkdown)) ||
    signs.filter(Boolean).length >= 2
  );
}

export function rawMarkdown(owner) {
  // Only a whole raw-text tree qualifies, even with a Markdown media type.
  if (
    !owner.body ||
    owner.head?.querySelector("title,script,style,link,base") ||
    owner.body.hasAttributes?.()
  )
    return null;
  const nodes = [...owner.body.childNodes].filter(
    (node) => node.nodeType !== 3 || node.textContent.trim(),
  );
  let source;
  if (
    nodes.length === 1 &&
    nodes[0].nodeName === "PRE" &&
    nodes[0].childElementCount === 0
  )
    source = nodes[0].textContent;
  else if (nodes.every((node) => node.nodeType === 3))
    source = owner.body.textContent;
  else return null;
  return isMarkdown(source, owner.contentType) ? source : null;
}
