import './popup.js';
import { bindLocalDiagnostic } from './diagnostics/local/popup.mjs';
const api = globalThis.browser || globalThis.chrome;
document.getElementById('version').textContent = api.runtime.getManifest().version;
bindLocalDiagnostic({
  button: document.getElementById('diagnostic'),
  status: document.getElementById('diagnostic-status'),
  api,
});
