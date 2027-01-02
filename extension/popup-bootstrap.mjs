import './popup.js';
import { localizeDocument, t } from './i18n.js';
import { bindLocalDiagnostic } from './diagnostics/local/popup.mjs';
import { MAX_BYTES } from './wasm.js';
import { folderEntry, folderName, offerFolderImport } from './vault-handoff.js';
import { bindCapture } from './capture-popup.js';
import { localizeCapture } from './locale-capture.js';
localizeDocument();
localizeCapture();
const api = globalThis.browser || globalThis.chrome;
document.getElementById('version').textContent = api.runtime.getManifest().version;
bindLocalDiagnostic({
  button: document.getElementById('diagnostic'),
  status: document.getElementById('diagnostic-status'),
  api,
});

const picker = document.getElementById('popup-file');
const fileStatus = document.getElementById('file-status');
async function openVault(fragment, error) {
  try {
    await api.tabs.create({ url: api.runtime.getURL('reader.html') + fragment });
    window.close();
  } catch {
    fileStatus.textContent = error;
  }
}
const folderPicker = document.getElementById('popup-folder');
const folderStatus = document.getElementById('folder-status');
if (!('webkitdirectory' in folderPicker)) {
  folderPicker.disabled = true;
  folderStatus.textContent = t('transferPickerUnavailable');
}
folderPicker.addEventListener('click', () => {
  folderPicker.dataset.picking = 'true';
  folderStatus.textContent = t('transferSelecting');
});
folderPicker.addEventListener('cancel', () => {
  delete folderPicker.dataset.picking;
  folderStatus.textContent = '';
});
folderPicker.onchange = async () => {
  const files = [...folderPicker.files];
  folderPicker.value = '';
  if (!files.length) {
    delete folderPicker.dataset.picking;
    folderStatus.textContent = '';
    return;
  }
  folderPicker.dataset.picking = 'true';
  folderPicker.disabled = true;
  folderStatus.textContent = t('transferOpening');
  const id = crypto.randomUUID();
  const controller = new AbortController();
  const reader = api.runtime.getURL('reader.html');
  const fragment = '#vault-import-' + id;
  function getFolder() {
    const name = folderName(files);
    const entries = files.map((file) => folderEntry(name, file)).filter(Boolean);
    return { name, entries };
  }
  try {
    const offer = offerFolderImport(id, 'popup', getFolder, controller.signal);
    // The background keeps the file references alive when Safari closes the
    // popup. Only its acknowledgement is needed before coming to the front.
    const relay = api.runtime.sendMessage({ type: 'stage-vault-selection', id });
    const transferred = await Promise.race([offer, relay.then(() => false, () => false)]);
    const path = transferred ? reader + fragment : reader + '?vault-transfer=unavailable' + fragment;
    await api.tabs.create({ url: path, active: true });
    window.close();
  } catch {
    folderStatus.textContent = t('transferOpenFailed');
  } finally {
    controller.abort();
    folderPicker.disabled = false;
    delete folderPicker.dataset.picking;
  }
};
document.getElementById('open-remote-vault').onclick = () =>
  openVault('#vault-remote', t('remoteOpenFailed'));

bindCapture(api);

picker.onchange = async () => {
  const file = picker.files[0];
  if (!file) return;
  picker.value = '';
  if (file.size > MAX_BYTES) {
    fileStatus.textContent = t('chooseFileSize');
    return;
  }
  picker.disabled = true;
  fileStatus.textContent = t('openingFile');
  try {
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const result = await api.runtime.sendMessage({ type: 'open-local-file', name: file.name, data });
    if (result?.ok !== true) throw new Error(t('readingUnconfirmed'));
    window.close();
  } catch {
    fileStatus.textContent = t('fileOpenFailed');
  } finally {
    picker.disabled = false;
  }
};

void document.getElementById('try-markdown').onclick();
