# Diário de uma migração de banco

Notas de campo da troca do banco de pedidos, escritas para quem assume o plantão amanhã. Este arquivo não é o da prévia: serve para conferir o pacote com outro conteúdo.

> [!WARNING]
> A janela de manutenção termina às 6h. Depois disso, qualquer escrita volta para o banco antigo.

## Latência por etapa

| Etapa | Antes (ms) | Depois (ms) |
| --- | ---: | ---: |
| Leitura de pedido | 41 | 12 |
| Gravação de pedido | 88 | 35 |
| Relatório diário | 1.240 | 610 |
| Busca por cliente | 230 | 74 |

## Caminho de uma escrita

```mermaid
flowchart LR
  App[Aplicação] --> Fila[Fila de escrita]
  Fila --> Novo[(Banco novo)]
  Fila -. espelho .-> Antigo[(Banco antigo)]
  Novo --> Conferencia{Contagens batem?}
  Conferencia -- sim --> Corte[Corte definitivo]
  Conferencia -- não --> Volta[Volta ao antigo]
```

## Pedidos por hora na noite da troca

```vega-lite
{
  "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
  "description": "Pedidos por hora durante a janela de manutenção",
  "data": { "values": [
    { "hora": "00h", "pedidos": 320 }, { "hora": "01h", "pedidos": 210 },
    { "hora": "02h", "pedidos": 140 }, { "hora": "03h", "pedidos": 95 },
    { "hora": "04h", "pedidos": 120 }, { "hora": "05h", "pedidos": 260 }
  ] },
  "mark": { "type": "line", "point": true },
  "encoding": {
    "x": { "field": "hora", "type": "ordinal", "title": null },
    "y": { "field": "pedidos", "type": "quantitative", "title": "Pedidos" }
  }
}
```

## Dados que ficam fora do documento

```vega-lite
{
  "description": "Erros por minuto vindos do painel externo",
  "data": { "url": "https://painel.example.test/erros.json" },
  "mark": "bar",
  "encoding": {
    "x": { "field": "minuto", "type": "ordinal" },
    "y": { "field": "erros", "type": "quantitative" }
  }
}
```

![Gráfico de conexões abertas exportado do monitor](https://monitor.example.test/conexoes.png)

## Comando de conferência

```bash
psql "$NOVO" -c "select count(*) from pedidos where criado_em > now() - interval '1 day';"
psql "$ANTIGO" -c "select count(*) from pedidos where criado_em > now() - interval '1 day';"
```

```rust
fn bate(novo: u64, antigo: u64) -> bool {
    novo == antigo // nenhuma tolerância na contagem
}
```

```js
// Rótulo usado na tela de conferência.
const mensagem = "<em>Dados conferidos</em>";
```

```diff
- modo = "espelho"
+ modo = "leitura"
```

## Depois do corte

Desligar o espelho, arquivar o banco antigo em modo leitura por 30 dias e registrar o horário do corte no [diário de operação](https://example.test/diario). Voltar ao [início](#diário-de-uma-migração-de-banco).

### Contatos

- Plantão de banco: canal **#banco-plantao**
- Responsável pela aplicação: canal **#pedidos**
- Escalonamento: telefone no runbook

### Checklist final

1. Contagens iguais nas duas bases.
2. Fila de escrita vazia.
3. Espelho desligado.
4. Alarmes de latência de volta ao limite normal.

Linhas de texto extras para a rolagem passar do primeiro quadro em telas menores e o sumário ter o que marcar. A migração foi ensaiada duas vezes em homologação; a segunda vez levou 47 minutos.
