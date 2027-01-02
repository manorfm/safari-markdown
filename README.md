# Safari Markdown 0.3.14

Fontes experimentais para investigar a leitura Markdown no Safari. **Não homologado no Safari.** Núcleo Rust/WebAssembly, leitor e diagnóstico em uma extensão. Repositório público de fontes, sem release, instalador ou deploy.

A ativação automática examina a estrutura do documento bruto que o navegador já disponibilizou ao script autorizado. Mantém a mesma aba e endereço, sem reler o documento por rede ou disco. HTML formatado, texto comum e casos ambíguos ficam intactos. Recursos externos dependem de consentimento.

Um link HTTP(S) aberto no Safari inicia a leitura na própria aba quando o site já está autorizado e o documento bruto é reconhecido. Um título isolado basta quando o navegador identifica o tipo do documento como `text/markdown` ou `text/x-markdown`. Se a resposta iniciar um download, não há documento na aba para renderizar.

Abas web e arquivos escolhidos usam o mesmo leitor, com menu **Leitura**, fonte, estilos, tema, sumário, diagramas e gráficos. O menu abre junto ao botão. Ao voltar de um arquivo escolhido, é possível continuar a leitura ou selecionar outro arquivo. O seletor concede acesso apenas ao arquivo escolhido, portanto imagens e arquivos vizinhos referenciados por caminhos relativos não estão disponíveis nessa leitura.

**Carregar vault** abre o seletor direto no popup. Assim que a pasta é escolhida, a extensão cria a aba do vault e apresenta o progresso da importação e da indexação. A pasta concedida pelo seletor fica disponível até sair ou recarregar a aba. A interface segue o idioma do navegador e usa inglês como padrão. A lista mostra as primeiras 80 notas por vez. A busca percorre o vault inteiro, e **Mostrar mais notas** carrega o próximo bloco. As conexões do vault local são calculadas sob demanda.

Na leitura, **Conexões desta nota** reúne, à direita, referências recebidas, trechos das notas que apontam para ela e links de saída. Em telas estreitas, o painel recolhível fica após o texto. Passe o mouse sobre um link interno ou use o teclado para ver o título e uma descrição, quando disponível. **Mapa ao redor desta nota** mostra a nota e suas conexões diretas.

Em **Busca e organização**, ative **Buscar no conteúdo das notas** para ver trechos realçados e saltar à seção correspondente. Use as coleções por `tags`, `type` e `status` do YAML e **Revisar links** para encontrar destinos quebrados, destinos ambíguos e possíveis menções sem link. Em vaults remotos, **Ler notas remotas** autoriza a busca em lote com limite de 24 MiB. O conteúdo fica na memória da aba, e o resultado informa a cobertura parcial.

No menu **Mais opções** do popup, capture o texto da página ou a seleção. A prévia permite acrescentar um comentário antes de baixar um `.md` ou compartilhá-lo, quando o sistema aceita compartilhar arquivos desse formato.

O mapa abre em um globo **3D** com o renderizador do Astra Graph. A cor do ponto passa da cor do grupo pelo laranja até o vermelho-escuro conforme a quantidade de notas distintas ligadas a ele. A escala é calculada para a pasta e mantém as notas isoladas com círculos vazados. Passe o mouse sobre um ponto para ver o nome da nota e das notas ligadas. O primeiro clique fixa a seleção e exibe as conexões no painel. Clique de novo no ponto ou use **Abrir nota** para ler. Use a roda, a pinça ou os botões para aproximar. As notas mais conectadas ficam perto do núcleo do globo e as isoladas ficam na superfície. Arraste para girar o globo. Em vaults com muitas notas, o globo mantém interativos todos os pontos e prioriza os rótulos em foco. O painel mantém a lista completa de conexões. Clique ou toque no fundo, ou pressione Escape no mapa, para limpar a seleção. Voltar da leitura recupera a seleção, o zoom e a posição da câmera.

**Carregar vault remoto** aceita uma listagem pública em HTTPS ou o endereço de um índice JSON. Se a aba atual já apresenta uma listagem reconhecível, **Carregar este vault** oferece seu endereço. A **Lista** carrega apenas o índice. Cada nota é buscada ao abrir. O **Mapa** usa os vínculos publicados no índice ou pede confirmação antes de ler os arquivos necessários. Listagens HTML só incluem os arquivos Markdown que elas exibem. Um índice JSON pode incluir notas em subpastas.

**GitHub.** Abra o repositório ou uma pasta dele no Safari, com o Safari Markdown autorizado para `github.com`. Use **Carregar este vault** no popup ou informe a mesma URL em **Carregar vault remoto**. Mantenha a aba do GitHub aberta durante a leitura. A extensão usa o acesso que essa aba já tem à conta e busca as notas sob demanda.

Exemplo de índice JSON. Publique `indice.json` na raiz da pasta de notas. `path` é relativo a essa raiz, `links` é opcional e pode conter destinos Markdown ou objetos com `target` e `wiki: true`. Uma lista `links: []` indica que a nota não aponta para outra. Use o objeto opcional `metadata` para publicar `tags`, `type` e `status` no catálogo. O campo opcional `description` fornece a prévia da nota, mesmo antes de abrir a nota remota.

```json
{
  "version": 1,
  "title": "Notas do projeto",
  "notes": [
    {"path": "README.md", "links": ["guias/instalacao.md"], "metadata": {"tags": ["projeto"], "type": "guia", "status": "ativo"}},
    {"path": "guias/instalacao.md", "links": ["../README.md"]},
    {"path": "anotacao.md", "links": []}
  ]
}
```

Para listagens HTTPS e índices JSON genéricos, a leitura fica restrita ao endereço e ao caminho escolhidos. As consultas são anônimas e rejeitam redirecionamentos. O índice aceita até 500 notas e cada resposta, até 1 MiB. No GitHub, a extensão consulta o mesmo repositório a partir da aba autorizada e usa a sessão dessa aba.

## Build e testes (Mac ou Linux)

Pré-requisitos: Git, Node.js 22 ou superior com npm, Python 3, Rust estável com Cargo/rustup. No Mac, Xcode completo é necessário apenas para gerar o projeto nativo Safari, não para o teste temporário quando disponível.

```sh
git clone https://github.com/manorfm/safari-markdown.git
cd safari-markdown
npm ci
npm ci --prefix preview
rustup target add wasm32-unknown-unknown
cargo test --manifest-path core/Cargo.toml --locked
cargo build --manifest-path core/Cargo.toml --locked --target wasm32-unknown-unknown --release
npm run package
npm test
node core/tests/abi.mjs
```

O build gera `extension/` e `dist/safari-markdown-0.3.14.zip` com manifesto na raiz. Bibliotecas JS, fontes e ícones são copiados de dependências fixadas nos lockfiles. Não é necessário npm global nem wasm-pack. Não execute `npm audit fix` para reproduzir esta candidata.

Teste automatizado opcional em Chromium (não comprova Safari):

```sh
npx playwright install chromium
node tests/automatic.mjs
node tests/browser.mjs
node tests/same-tab.mjs
npm run test:figuras
```

Esses testes geram logs/capturas locais em `evidence/`, ignorados pelo Git. Nunca publique documentos pessoais nos testes ou em relatos.

## Safari no Mac

Veja [instruções de build nativo e investigação](extension/LEIA-ME-MAC.md). O ZIP é uma WebExtension de teste, não um app Safari assinado. A compilação nativa e a execução real no Safari ainda precisam ser verificadas no Mac.

## Arquivos locais no Safari

A [Apple documenta](https://developer.apple.com/documentation/safariservices/assessing-your-safari-web-extension-s-browser-compatibility) que o Safari ignora permissões `file:` no manifesto. O Safari pode abrir um `.md` como texto e manter o documento inacessível à extensão. Nessa configuração a leitura automática fica indisponível.

No Mac, **⌥M** e o botão da extensão iniciam a verificação da aba atual. Se o Safari autorizar o acesso e o leitor reconhecer Markdown bruto, a leitura abre na mesma aba. O popup oferece **Escolher arquivo Markdown** para arquivos locais sem acesso pela aba. No seletor do Mac, **⌘⇧G** permite colar o caminho. A nova aba abre depois da seleção do arquivo.

O diagnóstico distingue três observações:

- `SCRIPT_UNCONFIRMED`: a consulta de ativação ficou sem resposta do script.
- `URL_UNAVAILABLE`: o navegador retornou a aba sem URL.
- `INJECTION_REJECTED`: o navegador recusou a tentativa de execução por gesto.

## Conteúdo e direitos

Exportação independente de fontes 0.2.4: sem histórico de desenvolvimento, notas privadas, relatórios ou evidências anteriores. Assets necessários ao build e testes sintéticos acompanham as fontes. Caminhos fictícios em testes verificam a remoção de dados sensíveis, não representam arquivos reais.

Avisos de terceiros: `extension/THIRD-PARTY.md`, `extension/THIRD-PARTY-FONTS.md` e avisos JS gerados pelo build. Não foi escolhida uma nova licença para o código próprio nesta publicação; visibilidade pública não concede uma licença geral de redistribuição. Licenças de terceiros permanecem aplicáveis.
