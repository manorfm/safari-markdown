import { captureFilename, captureMarkdown } from "./capture-format.js";
import { language } from "./i18n.js";
import { captureLabels as labels, localizeCapture } from "./locale-capture.js";

document.documentElement.lang = language;
localizeCapture();
const api = globalThis.browser || globalThis.chrome;
const status = document.getElementById("capture-status");
const preview = document.getElementById("capture-preview");
const comment = document.getElementById("capture-comment");
const share = document.getElementById("capture-share");
const DOWNLOAD_CLEANUP_DELAY = 60_000;

let capture;
const id = location.hash.slice(1);
if (/^[a-f\d-]{36}$/i.test(id)) {
  try { capture = await api.runtime.sendMessage({ type: "take-capture", id }); } catch {}
}
history.replaceState(null, "", location.pathname);
if (!capture) {
  status.textContent = labels.expired;
} else {
  const name = captureFilename(capture);
  const markdownFile = (type) => new File([preview.value], name, { type });
  function shareable() {
    if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return null;
    for (const type of ["text/markdown", "text/plain"]) {
      const data = { files: [markdownFile(type)] };
      try { if (navigator.canShare(data)) return data; } catch {}
    }
    return null;
  }
  function updatePreview() {
    preview.value = captureMarkdown(capture, comment.value, labels);
  }
  comment.addEventListener("input", updatePreview);
  updatePreview();
  share.hidden = !shareable();
  document.getElementById("capture-review").hidden = false;

  document.getElementById("capture-download").onclick = () => {
    const url = URL.createObjectURL(markdownFile("text/markdown"));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_CLEANUP_DELAY);
  };
  share.onclick = async () => {
    status.textContent = "";
    try {
      const data = shareable();
      if (!data) throw new Error();
      await navigator.share(data);
    } catch (error) {
      if (error.name !== "AbortError") status.textContent = labels.shareFailed;
    }
  };
}
