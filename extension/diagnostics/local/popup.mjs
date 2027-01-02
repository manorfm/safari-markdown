import { language } from '../../i18n.js';
import { inspectActiveTab } from './probe.mjs';

const copy = {
  en: {
    outcomes: {
      NO_ACTIVE_TAB: 'No valid active tab ID was available. Execution was skipped.',
      TAB_UNAVAILABLE: 'Could not retrieve or verify the tab.',
      NOT_LOCAL_MARKDOWN: 'The tab does not show a local .md or .markdown file at a file:// address.',
      TAB_CHANGED: 'The tab or the address visibility changed. The result was discarded.',
      DOCUMENT_LOADING: 'The document is still loading.',
      NOT_RAW_DOCUMENT: 'The MIME type does not match raw Markdown text.',
      NO_DOCUMENT: 'The document has no accessible body.',
      EMPTY_DOCUMENT: 'The displayed document is empty.',
      SCRIPTING_UNAVAILABLE: 'The scripting API is unavailable. Execution was skipped.',
      INJECTION_REJECTED: 'Safari rejected execution by tab ID. The diagnostic could not determine the cause.',
      FRAME_EXECUTION_ERROR: 'The API reported an error in the main frame. The document read is unconfirmed.',
      NO_MAIN_FRAME_RESULT: 'The API returned no result for the main frame. The document read is unconfirmed.',
      INVALID_RESULT: 'The response format was unexpected. The result was discarded.',
    },
    addresses: {
      AVAILABLE: 'The URL was available for comparison. The path stays private.',
      URL_UNAVAILABLE: 'The API did not provide the URL.',
      NOT_QUERIED: 'The URL was not checked because the tab or its ID was unavailable.',
    },
    attempts: {
      NOT_ATTEMPTED: 'Execution was skipped.',
      API_UNAVAILABLE: 'Execution was skipped because the API was unavailable.',
      REJECTED: 'The API rejected execution by tab ID.',
      RETURNED: 'The API returned after execution was requested by tab ID.',
    },
    checking: 'Checking the tab and requesting execution if the checks pass…',
    read: (units, mime) => `Read the displayed document. ${units} UTF-16 units. MIME type ${mime}.`,
    native: (name, category) => `Native error category: ${name}; ${category}. The category alone cannot determine the cause.`,
    caveat: 'Document identity can be verified only when both URLs are available. This manual check does not test automatic activation.',
    unavailable: 'The diagnostic could not finish.',
  },
  pt: {
    outcomes: {
      NO_ACTIVE_TAB: 'Nenhum ID válido de aba ativa. Execução não solicitada.',
      TAB_UNAVAILABLE: 'Não foi possível consultar ou revalidar a aba.',
      NOT_LOCAL_MARKDOWN: 'A aba não exibe um arquivo .md ou .markdown local em um endereço file://.',
      TAB_CHANGED: 'A aba ou a visibilidade do endereço mudou. Resultado descartado.',
      DOCUMENT_LOADING: 'O documento ainda está carregando.',
      NOT_RAW_DOCUMENT: 'O MIME não corresponde a texto Markdown bruto.',
      NO_DOCUMENT: 'O documento não tem corpo acessível.',
      EMPTY_DOCUMENT: 'O documento exibido está vazio.',
      SCRIPTING_UNAVAILABLE: 'API scripting indisponível. Execução não solicitada.',
      INJECTION_REJECTED: 'O Safari recusou a execução pelo ID da aba. A causa não foi identificada.',
      FRAME_EXECUTION_ERROR: 'A API retornou erro do frame principal. A leitura do documento não foi confirmada.',
      NO_MAIN_FRAME_RESULT: 'A API retornou sem resultado do frame principal. A leitura do documento não foi confirmada.',
      INVALID_RESULT: 'Resposta fora do contrato. Resultado descartado.',
    },
    addresses: {
      AVAILABLE: 'A URL estava disponível para comparação. O caminho fica privado.',
      URL_UNAVAILABLE: 'A API não informou a URL.',
      NOT_QUERIED: 'A URL não foi verificada porque a aba ou seu ID não estava disponível.',
    },
    attempts: {
      NOT_ATTEMPTED: 'Execução não solicitada.',
      API_UNAVAILABLE: 'Execução não solicitada porque a API estava indisponível.',
      REJECTED: 'A API recusou a execução pelo ID da aba.',
      RETURNED: 'A API retornou após a solicitação de execução pelo ID da aba.',
    },
    checking: 'Verificando a aba antes de solicitar a execução…',
    read: (units, mime) => `Documento exibido lido. ${units} unidades UTF-16. Tipo MIME ${mime}.`,
    native: (name, category) => `Erro nativo categorizado: ${name}; ${category}. A categoria por si só não identifica a causa.`,
    caveat: 'A identidade do documento só pode ser verificada quando as duas URLs estão disponíveis. Este diagnóstico manual não testa a ativação automática.',
    unavailable: 'Não foi possível concluir o diagnóstico.',
  },
}[language];

// Bind once in the existing extension popup; importing this module has no effects.
export function bindLocalDiagnostic({ button, status, api }) {
  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = copy.checking;
    try {
      const result = await inspectActiveTab(api);
      const outcome = result.ok
        ? `DOM_READ: ${copy.read(result.units, result.mime)}`
        : `${result.code}: ${copy.outcomes[result.code] || copy.unavailable}`;
      const lines = [`${result.execution}: ${copy.attempts[result.execution]}`, outcome];
      if (result.nativeError) {
        lines.push(copy.native(result.nativeError.name, result.nativeError.messageClass));
      }
      const address = copy.addresses[result.urlStatus];
      lines.push(result.urlStatus === 'URL_UNAVAILABLE' ? `URL_UNAVAILABLE: ${address}` : address, copy.caveat);
      status.textContent = lines.join('\n\n');
    } catch {
      status.textContent = `DIAGNOSTIC_UNAVAILABLE: ${copy.unavailable}`;
    } finally {
      button.disabled = false;
    }
  });
}
