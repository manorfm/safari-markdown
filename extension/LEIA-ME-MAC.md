# Safari Markdown 0.2.4 — investigação no Mac

Este código é experimental, não homologado no Safari. Execute primeiro o build e os testes do README da raiz. Não instale duas versões simultaneamente.

## Teste temporário sem projeto Xcode

Nas versões do Safari que oferecem a opção, abra Safari → Ajustes → Desenvolvedor → Adicionar Extensão Temporária e selecione `extension/` ou o ZIP gerado. Siga a autenticação local solicitada para o teste não assinado, sem ampliar o acesso a sites. A extensão temporária é removida ao sair do Safari ou após 24 horas. Referência Apple: https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension . Esse caminho também precisa ser exercitado no Mac; não foi executado no Linux.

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
2. No popup, confira 0.2.4 e clique **Verificar ativação automática**. É consulta ao receptor existente, não injeção. Registre somente o estado: `AUTO_RENDERED`, `AUTO_FAILED`, `AUTO_INELIGIBLE`, `AUTO_PENDING` ou `SCRIPT_UNCONFIRMED`.
3. `SCRIPT_UNCONFIRMED` significa execução não confirmada. URL ausente e `URL_UNAVAILABLE` são sintomas separados; a causa permanece em aberto. Não atribua automaticamente a file, permissão ou Wasm.
4. Se `AUTO_FAILED`, confira que a página original ficou intacta e tente **Ler texto da página**. O comando manual ainda pode parar quando a URL está ausente. Registre essa limitação sem confundi-la com a ativação automática.
5. Abra HTML formatado e texto comum: não devem virar leitor automaticamente. Em Markdown com imagem externa, nada externo deve carregar antes do consentimento.

Informe macOS, Safari, Xcode, versão 0.2.4, estado automático, leitor antes do clique (sim/não), mesma aba/endereço (sim/não), e resultado manual quando aplicável. Não envie conteúdo, URL ou caminho pessoal. Não amplie permissões globais para forçar o resultado.

`node examples/TESTAR-NAVEGACAO.mjs` é uma fixture HTTP opcional de navegação, não substitui a investigação do documento file original. Testes Chromium e falhas sintéticas não são homologação Safari.
