import { isVaultNote } from "./vault-index.js";
import { MAX_BYTES } from "./wasm.js";

const relayTimeout = { popup: 1_500, reader: 12_000 };
const image = /\.(?:avif|gif|jpe?g|png|webp|bmp|ico)$/i;

export const folderImportId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function folderName(files) {
  return files[0]?.webkitRelativePath.split("/", 1)[0] || "";
}

export function folderEntry(name, file) {
  const [root, ...segments] = file.webkitRelativePath.split("/");
  if (!name || root !== name || !segments.length ||
      segments.some((segment) => !segment || segment.startsWith("."))) return null;
  const path = segments.join("/");
  if (isVaultNote(path)) return { path, file: file.size <= MAX_BYTES ? file : null, note: true };
  if (image.test(path)) return { path, file, note: false };
  return null;
}

function exchange(id, destination, { signal, fallback, setup }) {
  if (!folderImportId.test(id) || signal?.aborted) return Promise.resolve(fallback);
  let channel;
  try { channel = new BroadcastChannel(`safari-markdown-vault:${destination}:${id}`); }
  catch { return Promise.resolve(fallback); }
  return new Promise((resolve) => {
    const cancel = () => finish(fallback);
    const timer = setTimeout(cancel, relayTimeout[destination]);
    function finish(result) {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      channel.close();
      resolve(result);
    }
    signal?.addEventListener("abort", cancel, { once: true });
    channel.onmessageerror = cancel;
    try { setup(channel, finish); } catch { cancel(); }
  });
}

// Only hand off File references. Reading even a single cloud-backed byte can
// otherwise keep the popup open while Safari waits for its file provider.
export function offerFolderImport(id, destination, getFolder, signal) {
  return exchange(id, destination, {
    signal,
    fallback: false,
    setup(channel, finish) {
      let sent = false;
      channel.onmessage = ({ data }) => {
        if (data?.type === "ready" && !sent) {
          try {
            channel.postMessage({ type: "folder", folder: getFolder() });
            sent = true;
          } catch { finish(false); }
        }
        if (data?.type === "accepted" && sent) finish(true);
      };
    },
  });
}

export function receiveFolderImport(id, source, { signal, prepare } = {}) {
  return exchange(id, source, {
    signal,
    fallback: null,
    setup(channel, finish) {
      channel.onmessage = ({ data }) => {
        const folder = data?.folder;
        if (data?.type !== "folder" || typeof folder?.name !== "string" || !Array.isArray(folder.entries)) return;
        try {
          prepare?.(folder);
          channel.postMessage({ type: "accepted" });
          finish(folder);
        } catch { finish(null); }
      };
      channel.postMessage({ type: "ready" });
    },
  });
}
