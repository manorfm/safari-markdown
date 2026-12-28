import { inspectActiveTab } from './probe.mjs';
const descriptions = {
  NO_ACTIVE_TAB: 'Nenhum ID válido de aba ativa. Execução não solicitada.',
  TAB_UNAVAILABLE: 'Não foi possível consultar ou revalidar a aba.',
  NOT_LOCAL_MARKDOWN: 'O contexto não é um .md ou .markdown file:// local. Nada foi lido.',
  TAB_CHANGED: 'A aba ou a visibilidade do endereço mudou. Resultado descartado.',
  DOCUMENT_LOADING: 'O documento ainda não terminou de carregar. Nada foi lido.',
  NOT_RAW_DOCUMENT: 'O MIME não corresponde a texto Markdown bruto. Nada foi lido.',
  NO_DOCUMENT: 'O documento não tem corpo acessível.',
  EMPTY_DOCUMENT: 'O DOM está vazio. Nenhuma fonte alternativa foi buscada.',
  SCRIPTING_UNAVAILABLE: 'API scripting indisponível. Execução não solicitada.',
  INJECTION_REJECTED: 'A chamada de execução por tabId foi recusada. Restrição da plataforma ou permissão são possibilidades, não causas identificadas. Não se tentou ler o disco.',
  FRAME_EXECUTION_ERROR: 'A API retornou erro do frame principal. Isso não prova leitura; detalhes nativos não são expostos.',
  NO_MAIN_FRAME_RESULT: 'A API retornou sem resultado do frame principal. Isso não prova leitura.',
  INVALID_RESULT: 'Resposta fora do contrato; resultado descartado.',
};
const urlDescriptions = {
  AVAILABLE: 'URL disponível para comparar, sem exibir o caminho.',
  URL_UNAVAILABLE: 'URL_UNAVAILABLE: endereço não informado pela API. Isso não significa recusa de execução nem identifica o esquema.',
  NOT_QUERIED: 'URL não avaliada: consulta ou ID da aba indisponível.',
};
const executionDescriptions = {
  NOT_ATTEMPTED: 'NOT_ATTEMPTED: execução não solicitada.',
  API_UNAVAILABLE: 'API_UNAVAILABLE: execução não solicitada; API ausente.',
  REJECTED: 'REJECTED: tentativa por tabId recusada pela API.',
  RETURNED: 'RETURNED: tentativa por tabId realizada; API retornou. Veja o resultado abaixo.',
};
// Bind once in the existing extension popup; importing this module has no effects.
export function bindLocalDiagnostic({ button, status, api }) {
  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = 'Consultando a aba e solicitando execução por tabId somente se os controles permitirem…';
    try {
      const result = await inspectActiveTab(api);
      const outcome = result.ok
        ? `DOM_READ: DOM já exibido lido. ${result.units} unidades UTF-16; MIME ${result.mime}. Não houve renderização nem navegação.`
        : `${result.code}: ${descriptions[result.code] || 'Diagnóstico indisponível.'}`;
      const native = result.nativeError
        ? `\n\nErro nativo categorizado: ${result.nativeError.name}; ${result.nativeError.messageClass}. Mensagem original omitida; categoria não identifica a causa.`
        : '';
      status.textContent = `${executionDescriptions[result.execution]}\n\n${outcome}${native}\n\n${urlDescriptions[result.urlStatus]}\n\nSem URL nos dois extremos, a identidade do documento não pode ser garantida. Diagnóstico por gesto não comprova ativação automática.`;
    } catch {
      status.textContent = 'DIAGNOSTIC_UNAVAILABLE: não foi possível concluir. Nenhuma alternativa de leitura foi acionada.';
    } finally {
      button.disabled = false;
    }
  });
}
