import { vaultMessages } from "./locale-vault.js";
import { uiMessages } from "./locale-ui.js";
import { transferMessages } from "./locale-transfer.js";
import { secondBrainMessages } from "./locale-second-brain.js";
import { readerEnglish } from "./locale-reader.js";

const extension = globalThis.browser || globalThis.chrome;
export function interfaceLanguage(preferred) {
  return /^pt(?:-|$)/i.test(preferred ?? "") ? "pt" : "en";
}

export const language = interfaceLanguage(globalThis.navigator?.language || extension?.i18n?.getUILanguage?.());
const messages = { ...uiMessages[language], ...vaultMessages[language], ...transferMessages[language], ...secondBrainMessages[language] };

function format(message, values) {
  return message.replace(/\$(\d+)/g, (token, index) => values[Number(index) - 1] ?? token);
}

export function t(key, ...values) {
  return format(Object.hasOwn(messages, key) ? messages[key] : key, values);
}

export function uiText(portuguese, ...values) {
  const message = language === "en" && Object.hasOwn(readerEnglish, portuguese) ? readerEnglish[portuguese] : portuguese;
  return format(message, values);
}

export function localizeDocument(doc = document) {
  doc.documentElement.lang = language;
  for (const element of doc.querySelectorAll("[data-i18n]")) {
    element.textContent = t(element.dataset.i18n);
  }
  for (const attribute of ["aria-label", "title", "placeholder"]) {
    const source = "data-i18n-" + attribute;
    for (const element of doc.querySelectorAll(`[${source}]`)) {
      element.setAttribute(attribute, t(element.getAttribute(source)));
    }
  }
}
