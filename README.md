# Safari Markdown 0.2.4

Fontes experimentais para investigar a leitura Markdown no Safari. **Não homologado no Safari.** Núcleo Rust/WebAssembly, leitor e diagnóstico em uma extensão. Repositório público de fontes, sem release, instalador ou deploy.

A ativação automática examina a estrutura do documento bruto que o navegador já disponibilizou ao script autorizado. Mantém a mesma aba e endereço, sem reler o documento por rede ou disco. HTML formatado, texto comum e casos ambíguos ficam intactos. Recursos externos dependem de consentimento.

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

O build gera `extension/` e `dist/safari-markdown-0.2.4.zip` com manifesto na raiz. Bibliotecas JS, fontes e ícones são copiados de dependências fixadas nos lockfiles. Não é necessário npm global nem wasm-pack. Não execute `npm audit fix` para reproduzir esta candidata.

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

## Sintomas conhecidos, causa em aberto

- `SCRIPT_UNCONFIRMED`: a consulta não recebeu resposta do script; não comprova que houve recusa nativa nem erro do leitor.
- `URL_UNAVAILABLE` / URL ausente no popup: sintoma da informação retornada pela API. Não determina sozinho o acesso ao DOM nem o estado automático.
- `REJECTED` / `INJECTION_REJECTED`: a tentativa diagnóstica de injeção não concluiu; não é prova de que o script automático nunca executou. O comando manual conserva uma limitação quando a URL não é disponibilizada.

Não contornar acesso, não reler o documento e não trocar a aba por um leitor/importador para esconder esses sintomas. A causa no Safari permanece em investigação.

## Conteúdo e direitos

Exportação independente de fontes 0.2.4: sem histórico de desenvolvimento, notas privadas, relatórios ou evidências anteriores. Assets necessários ao build e testes sintéticos acompanham as fontes. Caminhos fictícios em testes verificam a remoção de dados sensíveis, não representam arquivos reais.

Avisos de terceiros: `extension/THIRD-PARTY.md`, `extension/THIRD-PARTY-FONTS.md` e avisos JS gerados pelo build. Não foi escolhida uma nova licença para o código próprio nesta publicação; visibilidade pública não concede uma licença geral de redistribuição. Licenças de terceiros permanecem aplicáveis.
