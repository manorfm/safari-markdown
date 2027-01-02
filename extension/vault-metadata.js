// Facetas leem propriedades simples de notas Obsidian/OKF no nível superior.
// Campos YAML compostos fora desse conjunto não participam da classificação.
const FIELD = /^([\p{L}_][\p{L}\p{N}_-]*)[ \t]*:(?:[ \t]+|$)(.*)$/u;
const SINGLE = "'(?:[^']|'')*'";
const DOUBLE = '"(?:[^"\\\\]|\\\\.)*"';
const SCALAR = new RegExp(`^(?:${SINGLE}|${DOUBLE}|[^'"\\[\\]{}&*!>|@\x60][\\s\\S]*?)$`);
const FLOW_ITEM = new RegExp(`${SINGLE}|${DOUBLE}|[^,'"[\\]{}][^,[\\]{}]*`, "gy");
const YAML_COMMENT = new RegExp(`${SINGLE}|${DOUBLE}|(?:^|[ \\t]+)#.*$`, "g");

export function vaultFacetKey(value) {
  return (value ?? "").normalize("NFC").trim().toLowerCase();
}

function stripComment(value) {
  return value.replace(YAML_COMMENT,
    (match) => /^[ \t]*#/.test(match) ? "" : match).trim();
}

function scalar(value) {
  const clean = stripComment(value);
  if (!clean || !SCALAR.test(clean) || /^(?:null|~)$/i.test(clean)) return "";
  if (clean.startsWith("'")) return clean.slice(1, -1).replace(/''/g, "'").trim();
  if (clean.startsWith('"')) {
    try { return JSON.parse(clean).trim(); } catch { return ""; }
  }
  return clean;
}

function flow(value) {
  const body = value.slice(1, -1).trim();
  const values = [];
  let start = 0;
  while (start < body.length) {
    FLOW_ITEM.lastIndex = start;
    const item = FLOW_ITEM.exec(body);
    if (!item) return [];
    start = FLOW_ITEM.lastIndex;
    while (body[start] === " " || body[start] === "\t") start++;
    if (start < body.length && body[start++] !== ",") return [];
    while (body[start] === " " || body[start] === "\t") start++;
    values.push(scalar(item[0]));
  }
  return values;
}

function uniqueTags(rawTags) {
  const tags = new Map();
  for (const item of rawTags) {
    const value = item.replace(/^#/, "").trim();
    const id = vaultFacetKey(value);
    if (id && !tags.has(id)) tags.set(id, value);
  }
  return [...tags.values()];
}

export function normalizeVaultMetadata(value) {
  const label = (input) => typeof input === "string" && input.length <= 160 &&
    !/[\u0000-\u001f\u007f]/.test(input) ? input.trim() : "";
  const tags = Array.isArray(value?.tags) ? value.tags.slice(0, 100).map(label) : [label(value?.tags)];
  return { tags: uniqueTags(tags), type: label(value?.type), status: label(value?.status) };
}

export function readVaultMetadata(yaml) {
  const fields = new Map();
  let key;
  let tagIndent;
  for (const line of yaml.split(/\r?\n/)) {
    const field = FIELD.exec(line);
    if (field) {
      key = field[1].toLowerCase();
      tagIndent = undefined;
      if (!fields.has(key)) fields.set(key, [stripComment(field[2]), []]);
      else key = undefined;
      continue;
    }
    if (key !== "tags" || /^[ \t]*(?:#|$)/.test(line)) continue;
    const item = /^( *)-[ \t]+(.+)$/.exec(line);
    if (!item || (tagIndent !== undefined && tagIndent !== item[1].length)) {
      key = undefined;
      continue;
    }
    tagIndent = item[1].length;
    fields.get(key)[1].push(scalar(item[2]));
  }
  const [tagValue = "", items = []] = fields.get("tags") ?? [];
  const rawTags = !tagValue ? items : /^\[.*\]$/.test(tagValue) ? flow(tagValue) : [scalar(tagValue)];
  return {
    tags: uniqueTags(rawTags),
    type: scalar(fields.get("type")?.[0] ?? ""),
    status: scalar(fields.get("status")?.[0] ?? ""),
  };
}

export function readVaultDescription(yaml) {
  for (const name of ["description", "summary"]) {
    const raw = yaml.split(/\r?\n/).map((line) => FIELD.exec(line))
      .find((field) => field?.[1].toLowerCase() === name)?.[2];
    const description = raw && scalar(raw);
    if (description) return description;
  }
  return "";
}
