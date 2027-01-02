import { language } from "./i18n.js";

const messages = {
  en: {
    page: "Capture page", selection: "Capture selection",
    review: "Review capture", comment: "Comment", preview: "Markdown preview",
    download: "Download .md", share: "Share .md", source: "Source", date: "Captured", untitled: "Untitled capture",
    failed: "Safari could not capture this tab.", empty: "There is no text to capture. Select text and try again.",
    limit: "This page is too long to capture at once. Capture a selection instead.",
    expired: "This capture is unavailable. Open the popup and capture again.",
    shareFailed: "Could not share the capture. You can download the .md file.",
  },
  pt: {
    page: "Capturar página", selection: "Capturar seleção",
    review: "Revisar captura", comment: "Comentário", preview: "Prévia do Markdown",
    download: "Baixar .md", share: "Compartilhar .md", source: "Fonte", date: "Capturado em", untitled: "Captura sem título",
    failed: "O Safari não conseguiu capturar esta aba.", empty: "Não há texto para capturar. Selecione um trecho e tente novamente.",
    limit: "Esta página é longa demais para uma única captura. Capture um trecho.",
    expired: "Esta captura não está disponível. Abra a extensão e capture novamente.",
    shareFailed: "Não foi possível compartilhar. Você pode baixar o arquivo .md.",
  },
};

export const captureLabels = messages[language];
export function localizeCapture() {
  for (const element of document.querySelectorAll("[data-capture]")) element.textContent = captureLabels[element.dataset.capture];
}
