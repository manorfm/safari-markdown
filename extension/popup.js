const api = globalThis.browser || globalThis.chrome;
const status = document.getElementById("status");
async function openReader(fragment = "") {
  try {
    await api.tabs.create({
      url: api.runtime.getURL("reader.html" + fragment),
    });
  } catch {
    status.textContent =
      "Não foi possível abrir o leitor. Reabra a extensão e tente Escolher arquivo ou colar.";
  }
}
async function command(type) {
  let tab;
  try {
    [tab] = await api.tabs.query({ active: true, currentWindow: true });
  } catch {
    status.textContent =
      "Não foi possível identificar a página ativa. Use Escolher arquivo ou colar.";
    return;
  }
  if (!tab?.url) {
    status.textContent =
      "Não foi possível identificar a URL da página ativa. Nada foi aberto ou alterado; não é possível concluir se é arquivo local ou site bloqueado.";
    return;
  }
  // Um pacote para qualquer endereço (http, https, file, ftp…): não há filtro por esquema aqui.
  // Se o navegador recusar a página, a mensagem diz o que aconteceu com esta aba.
  let protocol;
  try {
    protocol = new URL(tab.url).protocol;
  } catch {
    protocol = "";
  }
  // Páginas do próprio navegador e de extensões nunca recebem script; todo o resto tenta.
  if (
    /^(?:safari|about|chrome|edge|view-source|[a-z-]*-?extension|favorites|bookmarks):$/.test(
      protocol,
    )
  ) {
    status.textContent =
      "Esta página é do próprio navegador e não pode ser lida pela extensão. Use Escolher arquivo ou colar.";
    return;
  }
  try {
    await api.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    });
  } catch (error) {
    // Only explicit permission errors justify site-authorization advice.
    const denied =
      /(?:missing host permission|permission denied|not (?:have|granted).*permission|access denied)/i.test(
        error?.message || "",
      );
    status.textContent =
      protocol === "file:"
        ? "A execução do leitor nesta aba local foi recusada. Esta aba foi preservada. Use Diagnosticar acesso local para separar URL ausente, execução e acesso; a causa nativa não foi identificada."
        : denied
          ? "Acesso recusado nesta página. Confira a autorização deste site no Safari, ou use Escolher arquivo ou colar."
          : "Não foi possível iniciar o leitor nesta página. Recarregue e tente novamente, ou use Escolher arquivo ou colar.";
    return;
  }
  let response;
  try {
    response = await api.tabs.sendMessage(tab.id, { type });
  } catch {
    status.textContent =
      "Falha de comunicação com o leitor. Recarregue a página e tente novamente, ou use Escolher arquivo ou colar.";
    return;
  }
  if (response?.error) {
    status.textContent = response.error;
    return;
  }
  if (response?.ok !== true) {
    status.textContent =
      "Falha de comunicação: o leitor não confirmou a leitura. Use Escolher arquivo ou colar.";
    return;
  }
  window.close();
}
document.getElementById("page").onclick = () => command("read-page");
document.getElementById("selection").onclick = () => command("read-selection");
document.getElementById("reader").onclick = () => openReader();

const activation = document.getElementById("activation");
if (activation)
  activation.onclick = async () => {
    const output = document.getElementById("activation-status");
    const messages = {
      failed:
        "AUTO_FAILED: o script executou, mas o leitor automático falhou. O DOM original foi preservado; tente o comando manual.",
      rendered:
        "AUTO_RENDERED: o script executou e apresentou a leitura automática.",
      ineligible:
        "AUTO_INELIGIBLE: o script executou; a estrutura não foi reconhecida como Markdown bruto inequívoco. A página ficou intacta.",
      pending:
        "AUTO_PENDING: o script executou e a leitura ainda está em andamento.",
    };
    let state;
    try {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      if (Number.isInteger(tab?.id))
        state = await api.tabs.sendMessage(tab.id, { type: "reader-state" });
    } catch {} // No native error, content or path belongs in this diagnostic.
    output.textContent =
      state?.executed === true && Object.hasOwn(messages, state.automatic)
        ? messages[state.automatic]
        : "SCRIPT_UNCONFIRMED: sem resposta do script nesta aba. Não há confirmação de execução; isso não é uma falha de renderização comprovada nem identifica a causa nativa. Esta consulta não injeta código nem lê o texto.";
  };
