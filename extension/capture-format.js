const MAX_TEXT = 200_000;
const punctuation = /[!-/:-@\[-`{-~]/g;

// Runs in the source tab's isolated world after the user chooses Capture.
export function captureVisibleText(mode) {
  const text = mode === "selection"
    ? String(window.getSelection() ?? "")
    : document.querySelector("html > safari-markdown-reader")?.shadowRoot?.querySelector(".sm-doc")?.innerText ??
      (document.querySelector("main, [role=main], article") || document.body)?.innerText ?? "";
  if (!text.trim()) return { error: "empty" };
  if (text.length > 200_000) return { error: "limit" };
  return { title: document.title.slice(0, 256), url: location.href, text, date: new Date().toISOString() };
}

export function validateCapture(value) {
  if (typeof value?.title !== "string" || typeof value.text !== "string" ||
      !value.text.trim() || value.text.length > MAX_TEXT ||
      typeof value.url !== "string" || value.url.length > 8192 ||
      typeof value.date !== "string") return null;
  let url;
  try { url = new URL(value.url); } catch { return null; }
  if (!["http:", "https:", "file:", "ftp:"].includes(url.protocol)) return null;
  url.username = "";
  url.password = "";
  const date = new Date(value.date);
  if (!Number.isFinite(date.getTime())) return null;
  const title = value.title.replace(/\s+/g, " ").trim().slice(0, 256);
  return { title, url: url.href, date: date.toISOString(), text: value.text };
}

const literal = (text) => text.replace(punctuation, "\\$&").replaceAll("\u0000", "");

export function captureMarkdown(capture, comment, labels) {
  const title = capture.title || labels.untitled;
  const quote = capture.text.trim().split(/\r\n?|\n/).map((line) => line ? `> ${literal(line)}` : ">").join("\n");
  const source = capture.url.replace(/[<>]/g, (char) => encodeURIComponent(char));
  return [
    `# ${literal(title)}`,
    `${labels.source}: <${source}>  \n${labels.date}: ${capture.date}`,
    quote,
    `## ${labels.comment}${comment.trim() ? "\n\n" + comment.trim() : ""}`,
  ].join("\n\n") + "\n";
}

export function captureFilename(capture) {
  const name = capture.title.normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  return `${capture.date.slice(0, 10)}-${Array.from(name).slice(0, 48).join("").replace(/-$/, "") || "capture"}.md`;
}
