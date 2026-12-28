# Núcleo Markdown — ABI v1

Biblioteca Rust edition 2021, `cdylib` + `rlib`, sem wasm-bindgen. Dependências resolvidas no Cargo.lock: pulldown-cmark 0.13.6 e serde_json 1.0.157. Sem imports Wasm e sem rede em runtime.

## Exports wasm32

- `memory`: memória linear exportada pelo linker Rust.
- `alloc(len: u32) -> *mut u8`: aloca buffer inicializado com zeros; comprimento em bytes. Recusa comprimento maior que 1048576 retornando 0. `alloc(0)` é válido. Falta de memória pode causar trap.
- `dealloc(ptr: *mut u8, len: u32)`: libera exatamente uma alocação de entrada ou saída, com seu comprimento original. Ponteiro 0 é no-op. Não passar ponteiro deslocado, comprimento diferente, ponteiro já liberado ou de outra instância.
- `render(ptr: *const u8, len: u32) -> u64`: lê UTF-8 e retorna JSON UTF-8 em nova alocação. Não consome nem libera a entrada. Low 32 bits = ponteiro da saída; high 32 bits = comprimento da saída. No JS o retorno é BigInt. Não há terminador NUL.

Sucesso: `{ "version": 1, "html": "..." }`.
Erro esperado: `{ "version": 1, "error": "..." }` sem `html`.

Erros: `input exceeds 1048576 bytes`, `input is not valid UTF-8`, `input pointer is outside memory`. O limite é em bytes UTF-8, inclusivo; tamanho excedido é recusado antes de ler o ponteiro. Entrada vazia admite ponteiro 0. Para entrada não vazia dentro do limite, o chamador deve usar uma alocação viva retornada por `alloc`; a verificação de faixa não comprova propriedade da alocação.

O chamador deve liberar entrada e saída mesmo em resposta de erro. A saída pode exceder o limite de entrada e deve ser liberada com o comprimento retornado, não com o limite de `alloc`. Recriar `Uint8Array(memory.buffer, ...)` após qualquer chamada que possa crescer a memória. Copiar/decodificar a saída antes de liberar. Não reter views após `memory.grow`.

Decodificação JS: `outPtr = Number(result & 0xffffffffn)`; `outLen = Number(result >> 32n)`. Normalizar ponteiros i32 de `alloc` com `>>> 0`. Exemplo executável de ownership: `tests/abi.mjs` (harness, não app).

## Política de renderização

CommonMark pelo parser estabelecido, com tabelas habilitadas; headings, parágrafos, listas, código cercado e Unicode preservados. HTML bruto vira texto escapado. Links aceitam apenas http/https/mailto (case-insensitive), fragmentos e caminhos relativos; esquemas restantes, controles, whitespace, backslash e controles ASCII percent-encoded são recusados, preservando o rótulo sem âncora. URLs protocol-relative (`//...`) são recusadas conservadoramente. Não há abertura automática de links.

Imagens viram texto `[imagem bloqueada: URL | alt]`, escapado pelo renderer, sem img/src nem fetch. Formatação dentro do alt vira texto. Nenhum fetch, recurso remoto ou execução de diagrama é implementado.

## Verificação (a partir da raiz do repositório)

```sh
cargo fmt --manifest-path core/Cargo.toml -- --check
cargo check --manifest-path core/Cargo.toml --locked
cargo clippy --manifest-path core/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path core/Cargo.toml --locked
cargo build --manifest-path core/Cargo.toml --locked --target wasm32-unknown-unknown --release
cargo clippy --manifest-path core/Cargo.toml --target wasm32-unknown-unknown -- -D warnings
node core/tests/abi.mjs
```

Artefato: `core/target/wasm32-unknown-unknown/release/safari_markdown_core.wasm`. `target/` é ignorado: copiar explicitamente o `.wasm` para o pacote de ensaio. O teste Node prova a ABI no V8, não compatibilidade Safari; esta depende do ensaio real do integrador.
