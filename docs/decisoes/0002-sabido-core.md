# ADR 0002 — sabido-core: MCP próprio em TypeScript no Bun

- **Estado:** a linguagem foi decidida pelo condutor (@rafaspol) em 2026-12-14, ao escolher
  "TypeScript no Bun" entre as opções da decisão em aberto da proposta. As ferramentas, os
  estados e as três tabelas seguem a proposta v0.1 aceita no ADR 0001. Os desvios abaixo foram
  propostos por Claude Code na tarefa `sabido-005-sabido-core` e aguardam a revisão do condutor.
- **Pedido declarado:** "Sim, siga", em 14/12/2026, depois do fechamento da SAB-004.

## Contexto

O MCP da comunidade devolve o texto inteiro dos artigos em toda listagem: 15 itens custam
cerca de 14,4 mil tokens (diário, 14/12/2026). Ele também não sabe o que já foi entregue,
mostrado, anotado ou separado para pauta, e o `toggle_starred` inverte o estado às cegas.

## Decisão

1. **Linguagem e runtime:** TypeScript no Bun 1.3.14, o mesmo do gate. O Bun traz cliente de
   PostgreSQL (`Bun.SQL`), então as únicas dependências são o SDK oficial de MCP
   (`@modelcontextprotocol/sdk` 1.32.2) e o `zod` 4.6.7, que ele exige. As duas ficam com
   versão exata e `bun.lock` versionado.
2. **Código em `core/`**, servidor por stdio registrado como `sabido` nos dois clientes. A
   configuração vem de `~/.config/sabido/mcp.env` (chave do leitor no Miniflux) e
   `~/.config/sabido/core.env` (endereço do banco). Os clientes não recebem segredo nenhum.
3. **Banco sabido** no mesmo PostgreSQL, com usuário `sabido` próprio, sem superusuário, dono
   só do banco `sabido`. O PostgreSQL passa a publicar `127.0.0.1:15432`; a porta fora do
   padrão evita colidir com outro PostgreSQL da máquina. O `CONNECT` público ao banco
   `miniflux` é revogado, e assim o usuário `sabido` não lê o Miniflux.
4. **Esquema criado pelo próprio servidor** ao iniciar (`create table if not exists`), em SQL
   que roda igual no PostgreSQL e no SQLite. Os testes usam SQLite em memória pelo mesmo
   `Bun.SQL`; o caminho real é conferido por `scripts/conferir-sab-005`, contra o PostgreSQL e
   o Miniflux de verdade. Datas ficam em texto ISO 8601 UTC. O item usa como id o número
   do próprio Miniflux; eventos e contribuições têm id em texto (UUID).
5. **Cliente de cada evento** vem do `clientInfo.name` que o cliente manda ao iniciar o MCP. É
   assim que uma nota feita no Claude Code aparece no Codex com a origem certa.
6. **Texto limpo** por uma função curta, sem dependência: ela tira tags, scripts e estilos e
   decodifica entidades. O `ler` só busca o original (`fetch-content` do Miniflux, sem gravar
   por cima) quando o texto do feed tem menos de 600 caracteres.
7. **Bloqueio no MCP da comunidade:** `get_entries`, `get_category_entries`,
   `get_feed_entries`, `update_entry_status` e `toggle_starred` passam para as bloqueadas. O
   `get_entry` e o `fetch_original_content` continuam liberados, porque a proposta só manda
   bloquear as listagens e as de estado.

## Desvios da proposta (para revisão)

| Proposta | Aqui | Motivo |
|---|---|---|
| `selecionar(id, destino, nota?)` com destino rafa, amodiscos ou outro | Destino em texto livre, normalizado em minúsculas | "outro" não diz qual; o Atom do 0.1.2 sai por destino |
| "Mostra o que ficou de fora" sem ferramenta própria | `radar(ficou_de_fora=true)`: itens entregues e não apresentados, ainda não lidos | O estado apresentado só tem uso se alguém consultar |
| `radar` não diz quanto sobrou | Resposta traz `nao_lidos_no_filtro`, `entregues_agora` e `ha_mais` | A skill manda dizer quantos recebeu, mostrou e deixou de fora |

## Consequências

- O radar lê páginas de 100 itens do Miniflux até achar o suficiente que ainda não foi
  entregue. O texto inteiro fica no servidor; só o resumo de 280 caracteres chega à conversa.
- Para ligar, o condutor roda três scripts: o do banco, o de registro nos clientes e o de
  conferência. Os dois primeiros sobem uma porta nova e editam a configuração dos clientes, e
  por isso não são rodados pelo agente.

## Adendo — enums no padrão Quave (SAB-005b, 14/12/2026)

Pedido do condutor, depois de comparar o sabido-core com
[quavedev/enum](https://github.com/quavedev/enum) e a skill
[quave-enums](https://github.com/quavedev/skills/blob/main/quave-enums/SKILL.md); tarefa
`sabido-005b-enums`, aprovada no ledger.

1. **`@quave/enum` 1.0.0** entra com versão exata. Ele não traz tipos: `core/tipos/` declara o
   módulo e `core/enums/criar.ts` embrulha o `createEnum` para o TypeScript conhecer as chaves
   e os valores literais de cada entrada.
2. **Vocabulários em `core/enums/`, um por arquivo:** `TipoEvento` (com a marcação
   `ehContribuicao` no `APROFUNDADO`), `TipoContribuicao` e `EstadoLeitura`. Só o
   `EstadoLeitura` tem `value` (`read`, `unread`), porque o formato é do Miniflux.
3. **O banco guarda a chave** (`ENTREGUE`, `NOTA`...). Os `check` do SQL e os `z.enum` das
   ferramentas saem do enum. Os parâmetros das ferramentas passam a ser as chaves
   (`estado: LIDO`, `tipo: NOTA`).
4. **Versão do esquema** numa tabela `esquema`. O banco criado no SAB-005 é a versão 1, e o
   servidor o migra para a 2 ao iniciar, numa transação: as restrições trocam e os valores
   viram as chaves. Banco novo já nasce na versão atual. A migração foi provada contra
   PostgreSQL pelo PGlite, fora do repositório.
5. **Gate:** passa a rodar `tsc -p .` (TypeScript 7.0.2, `@types/bun` 1.3.14, só para
   desenvolvimento) antes dos testes, e um teste reprova qualquer string solta de vocabulário
   em `core/` fora de `core/enums/`.
