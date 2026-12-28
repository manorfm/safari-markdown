export function isMarkdown(source) {
  if (typeof source !== "string" || !source.trim()) return false;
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
    } else if (marker) fence = marker[1];
    else prose.push(line);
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
  const signs = [
    /^ {0,3}#{1,6}[\t ]+\S/m.test(text),
    (text.match(/^ {0,3}(?:[-+*]|\d+[.)])[\t ]+\S/gm) || []).length >= 2,
    /\[[^\[\]\n]+\]\([^\s)]+\)/.test(text),
    (text.match(/^ {0,3}>[\t ]?\S/gm) || []).length >= 2,
  ];
  // A lone heading/list/link can be ordinary text. Prefer a false negative to taking over a page.
  return closedFence || table || signs.filter(Boolean).length >= 2;
}

export function rawMarkdown(owner) {
  // MIME and address may be missing or generic. Only a whole raw-text tree
  // qualifies; authored page furniture makes a lone example ambiguous.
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
  return isMarkdown(source) ? source : null;
}
