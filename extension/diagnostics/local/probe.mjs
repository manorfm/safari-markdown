// Self-contained: executeScript serializes this function into the main frame.
export function inspectLoadedDocument(expectedURL) {
  if (expectedURL !== null && location.href !== expectedURL) return { ok: false, code: 'TAB_CHANGED' };
  try {
    const url = new URL(location.href);
    if (url.protocol !== 'file:' || url.hostname || !/\.(md|markdown)$/i.test(decodeURIComponent(url.pathname))) {
      return { ok: false, code: 'NOT_LOCAL_MARKDOWN' };
    }
  } catch {
    return { ok: false, code: 'NOT_LOCAL_MARKDOWN' };
  }
  if (document.readyState !== 'complete') return { ok: false, code: 'DOCUMENT_LOADING' };
  const mime = document.contentType;
  if (!['text/plain', 'text/markdown', 'text/x-markdown'].includes(mime)) {
    return { ok: false, code: 'NOT_RAW_DOCUMENT' };
  }
  if (!document.body) return { ok: false, code: 'NO_DOCUMENT' };
  const source = (document.querySelector('body > pre') || document.body).textContent;
  if (!source?.trim()) return { ok: false, code: 'EMPTY_DOCUMENT' };
  // Only a diagnostic leaves this frame: never the text or the local URL.
  return { ok: true, code: 'DOM_READ', units: source.length, mime };
}

// Closed vocabulary only: native messages may contain the user's local path.
// A message classification reports wording, never the cause of a refusal.
function sanitizeNativeError(error) {
  let name, message;
  try {
    name = error?.name;
    message = typeof error === 'string' ? error : error?.message;
  } catch {
    return { name: 'OTHER', messageClass: 'UNAVAILABLE' };
  }
  const names = ['Error', 'TypeError', 'SecurityError', 'NotAllowedError', 'AbortError'];
  const messageClass = typeof message !== 'string' ? 'UNAVAILABLE'
    : /permission|access denied|cannot access|not allowed/i.test(message) ? 'ACCESS_RESTRICTION_MENTIONED'
    : /no tab|tab.*(?:closed|not found|invalid)/i.test(message) ? 'TAB_UNAVAILABLE_MENTIONED'
    : 'OTHER';
  return { name: names.includes(name) ? name : 'OTHER', messageClass };
}

export async function inspectActiveTab(api) {
  const diagnostic = { urlStatus: 'NOT_QUERIED', execution: 'NOT_ATTEMPTED' };
  const finish = result => ({ ...result, ...diagnostic });
  let tab;
  try {
    [tab] = await api.tabs.query({ active: true, currentWindow: true });
  } catch {
    return finish({ ok: false, code: 'TAB_UNAVAILABLE' });
  }
  if (!Number.isInteger(tab?.id) || tab.id < 0) return finish({ ok: false, code: 'NO_ACTIVE_TAB' });
  const expectedURL = typeof tab.url === 'string' && tab.url ? tab.url : null;
  diagnostic.urlStatus = expectedURL === null ? 'URL_UNAVAILABLE' : 'AVAILABLE';
  if (expectedURL !== null) {
    try {
      const url = new URL(expectedURL);
      if (url.protocol !== 'file:' || url.hostname || !/\.(md|markdown)$/i.test(decodeURIComponent(url.pathname))) {
        return finish({ ok: false, code: 'NOT_LOCAL_MARKDOWN' });
      }
    } catch {
      return finish({ ok: false, code: 'NOT_LOCAL_MARKDOWN' });
    }
  }
  if (typeof api.scripting?.executeScript !== 'function') {
    diagnostic.execution = 'API_UNAVAILABLE';
    return finish({ ok: false, code: 'SCRIPTING_UNAVAILABLE' });
  }
  let frames;
  try {
    diagnostic.execution = 'ATTEMPTED';
    frames = await api.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [0] },
      func: inspectLoadedDocument,
      args: [expectedURL],
    });
  } catch (error) {
    // A native rejection does not identify permission versus platform policy.
    diagnostic.execution = 'REJECTED';
    return finish({ ok: false, code: 'INJECTION_REJECTED', nativeError: sanitizeNativeError(error) });
  }
  diagnostic.execution = 'RETURNED';
  if (!Array.isArray(frames)) return finish({ ok: false, code: 'INVALID_RESULT' });
  const main = frames.filter(frame => frame?.frameId === 0);
  if (!main.length) return finish({ ok: false, code: 'NO_MAIN_FRAME_RESULT' });
  if (main.length !== 1) return finish({ ok: false, code: 'INVALID_RESULT' });
  if (Object.hasOwn(main[0], 'error')) return finish({ ok: false, code: 'FRAME_EXECUTION_ERROR', nativeError: sanitizeNativeError(main[0].error) });
  const result = main[0].result;
  if (!result) return finish({ ok: false, code: 'NO_MAIN_FRAME_RESULT' });
  try {
    const current = await api.tabs.get(tab.id);
    const currentURL = typeof current.url === 'string' && current.url ? current.url : null;
    // With URL hidden at both ends this is only a tab/activity check, not a
    // document-identity guarantee. Context is still checked inside the frame.
    if (current.id !== tab.id || !current.active || currentURL !== expectedURL) {
      return finish({ ok: false, code: 'TAB_CHANGED' });
    }
  } catch {
    return finish({ ok: false, code: 'TAB_UNAVAILABLE' });
  }
  const refusals = ['TAB_CHANGED', 'NOT_LOCAL_MARKDOWN', 'DOCUMENT_LOADING', 'NOT_RAW_DOCUMENT', 'NO_DOCUMENT', 'EMPTY_DOCUMENT'];
  if (result.ok === false && refusals.includes(result.code)) return finish({ ok: false, code: result.code });
  if (result.ok === true && result.code === 'DOM_READ' && Number.isSafeInteger(result.units) && result.units > 0 && ['text/plain', 'text/markdown', 'text/x-markdown'].includes(result.mime)) {
    return finish({ ok: true, code: 'DOM_READ', units: result.units, mime: result.mime });
  }
  return finish({ ok: false, code: 'INVALID_RESULT' });
}
