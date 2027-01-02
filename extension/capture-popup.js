import { captureVisibleText } from "./capture-format.js";
import { captureLabels } from "./locale-capture.js";

export function bindCapture(api) {
  const captureStatus = document.getElementById('capture-status');
  const captureButtons = [document.getElementById('capture-page'), document.getElementById('capture-selection')];
  async function captureTab(mode) {
    captureStatus.textContent = '';
    document.body.dataset.capturing = 'true';
    for (const button of captureButtons) button.disabled = true;
    try {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      if (!Number.isSafeInteger(tab?.id) || tab.id < 0) throw new Error();
      const [frame] = await api.scripting.executeScript({
        target: { tabId: tab.id, frameIds: [0] }, func: captureVisibleText, args: [mode],
      });
      if (frame?.frameId !== 0 || !frame.result) throw new Error();
      if (frame.result.error === 'empty' || frame.result.error === 'limit') {
        captureStatus.textContent = captureLabels[frame.result.error];
        return;
      }
      const result = await api.runtime.sendMessage({ type: 'open-capture', capture: frame.result });
      if (result?.ok !== true) throw new Error();
      window.close();
    } catch {
      captureStatus.textContent = captureLabels.failed;
    } finally {
      delete document.body.dataset.capturing;
      for (const button of captureButtons) button.disabled = false;
    }
  }
  captureButtons[0].onclick = () => captureTab('page');
  captureButtons[1].onclick = () => captureTab('selection');
}
