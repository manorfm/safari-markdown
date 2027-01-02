# Safari Markdown 0.3.14 — investigação no Mac

Este código é experimental, não homologado no Safari. Execute primeiro o build e os testes do README da raiz. Não instale duas versões simultaneamente.

## Teste temporário sem projeto Xcode

Nas versões do Safari que oferecem a opção, abra Safari → Ajustes → Desenvolvedor → Adicionar Extensão Temporária e selecione `extension/` ou o ZIP gerado. Siga a autenticação local solicitada para o teste. A extensão temporária é removida ao sair do Safari ou após 24 horas. [Instruções da Apple para executar uma extensão](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension)

## Alternativa: preparar o projeto nativo

Com Xcode completo selecionado (`xcode-select -p`), verifique a ferramenta instalada:

```sh
xcrun --find safari-web-extension-packager
# Xcode anterior pode oferecer o nome antigo:
xcrun --find safari-web-extension-converter
```

Use **somente a ferramenta disponível** no seu Xcode, a partir da raiz do clone após `npm run package`:

```sh
xcrun safari-web-extension-packager "$PWD/extension"
# Alternativa para Xcode que oferece o nome anterior:
# xcrun safari-web-extension-converter "$PWD/extension"
```

O fluxo oficial gera um projeto Xcode. Escolha uma pasta local fora das fontes, revise avisos do manifesto, configure assinatura para desenvolvimento local se solicitada e compile/execute o app macOS no Xcode. Ative a extensão nas configurações do Safari com acesso somente aos destinos do ensaio. Não publique no App Store Connect nem faça upload. Não há projeto nativo pré-gerado ou promessa de instalação direta do ZIP neste repositório.

Referência Apple (consultada em 2026-12-28): https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari . A Apple chama a ferramenta atual de packager; versões anteriores usam converter. Comandos nativos não executados no ambiente Linux desta publicação. Avisos/incompatibilidades no Mac devem ser relatados, não silenciados.

## Teste curto

1. Abra o documento Markdown bruto que apresentou o problema. Antes de clicar no popup, observe se aparece leitura na **mesma aba e endereço**, sem importação nem segunda leitura do documento.
2. Pressione **⌥M**. A extensão tenta ler Markdown bruto na aba ativa. Em caso de recusa, confirme que a aba original ficou intacta e que o popup oferece o seletor de arquivos.
3. Em **Mais opções → Diagnóstico**, use **Verificar ativação automática** e **Diagnosticar acesso local**. `SCRIPT_UNCONFIRMED` se refere à ativação automática, `URL_UNAVAILABLE` à identificação da aba e `INJECTION_REJECTED` à tentativa de execução por gesto.
4. Clique em **Escolher arquivo Markdown** no popup. No seletor, use **⌘⇧G** para colar o caminho. Confirme que a nova aba só abre após escolher o arquivo e apresenta o Markdown renderizado.
5. Abra HTML formatado e texto comum e confirme que ambos são preservados. Em Markdown com imagem externa, confirme que o carregamento só ocorre após consentimento.

Informe macOS, Safari, Xcode, versão 0.3.14, estado automático, leitor antes do clique (sim/não), mesma aba/endereço (sim/não), e resultado manual quando aplicável. Não envie conteúdo, URL ou caminho pessoal. Não amplie permissões globais para forçar o resultado.

O Safari ignora esquemas `file:` nas permissões declaradas no manifesto. Registre os resultados por versão e plataforma. Para controle HTTP de navegação, use `node examples/TESTAR-NAVEGACAO.mjs`. [Compatibilidade de extensões no Safari](https://developer.apple.com/documentation/safariservices/assessing-your-safari-web-extension-s-browser-compatibility)

No Safari 27.3 com macOS 27.3, o `.md` sintético ficou como texto bruto na mesma aba. A sonda temporária abriu pelo botão da extensão e chamou os comandos do popup. A consulta automática retornou `SCRIPT_UNCONFIRMED`, o diagnóstico observou `URL_UNAVAILABLE` e `INJECTION_REJECTED`, e o comando manual indicou a recusa e o seletor de arquivos. Os alvos macOS e iOS compilaram. A execução em iPhone e iPad segue sem validação.

Com o popup compacto, o Safari 27.3 abriu a versão de teste por **⌥M** e ofereceu o seletor na aba local. Após informar o caminho com **⌘⇧G** e confirmar o arquivo, o Safari abriu o Markdown renderizado em uma nova aba e preservou a aba de origem.
