# ADR 0001 — Núcleo comum Vibecora, stack e versões do Sabido v0.1

- **Estado:** aceito pelo condutor (@rafaspol) em 2026-12-13 ("Aceito, laboratório."), com o
  regime de laboratório; proposto por Claude Code na tarefa `sabido-000-preparacao`. Este
  registro transcreve o aceite; não é autoaprovação do agente.
- **Pedido declarado:** @rafaspol, na conversa de 13/12/2026, com a proposta revisada anexa:
  "Vamos implementar o Sabido conforme as boas práticas e ferramentas Vibecora." A proposta
  está transcrita em `docs/proposta-v0.1.md`.

## Contexto

O Sabido é um experimento pessoal: ler RSS e Atom só pelo cliente de IA (Codex e Claude Code),
com o menor sistema possível montado sobre software livre. A v0.1 é local, de um usuário, numa
máquina Linux, e sai em três incrementos (0.1.0 sem código próprio; 0.1.1 com o sabido-core;
0.1.2 com Atom, JSON, OPML, backup e restauração).

## Decisão

1. **O Sabido adota o núcleo comum** (`/home/rafa/Documents/Vibecora/compendio/nucleo.md`)
   desde o dia 0. O `AGENTS.md` aponta pra ele e guarda só o específico do produto.
2. **Lugar e fonte.** Repositório bare `/home/rafa/Documents/Vibecora/repos/sabido.git`, clone
   do Claude em `claude/sabido`, registrado em `fontes.json` e no manifesto da raiz. Sem
   repositório no GitHub: fica sem cópia de fora até o condutor criá-lo ou autorizar.
3. **Fila no ledger local** (`repos/vibecora-agent-state.git`, projeto `sabido`), com a
   delegação de tarefas derivadas dos outros projetos
   (`rafaspol:conversa-2026-09-22:entrada-delegada-ordem-livre`) e `task revise` habilitado.
   As etapas SAB-000 a SAB-007 da proposta são as tarefas.
4. **CLI de handoff 0.6.0**, a mesma dos outros projetos, por `scripts/vibecora-handoff`.
5. **Gate somente leitura:** `bun run gate` roda `tests/invariantes.test.ts`, que prova as
   garantias da proposta nos arquivos (portas, retenção, digests, listas de ferramentas,
   skill, fontes, segredos). Junção local por `scripts/juncao` (K6).
6. **Stack e versões (0.1.0)**, conferidas em 13/12/2026:

   | Peça | Versão fixada | Onde |
   |---|---|---|
   | Miniflux | `2.3.6@sha256:80e9be0525e4aa9f73af94eeead7aa95bbbde719539ca0622ff9c344c6c7e4bf` (release de 29/11/2026) | `compose.yaml` |
   | PostgreSQL | `17.12-alpine@sha256:69bacad2d537e24ac7f3e54cf875c3f0c2e8a985a40db3f63d27ab777748cd67` | `compose.yaml` |
   | tssujt/miniflux-mcp | v0.8.0 (commit `e99b7e9`), imagem `jwonder/miniflux-mcp@sha256:bfe785ba2918f2f12073e8fde1ef1a72c0e5d61c3655e228a3b041312d24d836`, a publicada pelo README do projeto | `scripts/mcp.sh` |
   | Bun | 1.3.14, só pro gate | `package.json` |

## Adaptações da proposta ao núcleo

A proposta foi escrita antes da adoção; onde ela e o núcleo se tocam, vale isto:

| Proposta | Aqui | Motivo |
|---|---|---|
| `docs/handoff.md` com o critério de pronto de cada etapa | Tarefas no ledger e retrato em `.agents/handoff.yaml` | Uma fila só, estado medido (C2, C3) |
| `docs/decisoes.md` | `docs/decisoes/` com ADRs | Registro aprovado não se reescreve (K10) |
| `docs/fontes.md` | Só `seeds/fontes.yaml` | Cada vocabulário tem uma fonte (K4) |
| `.env.example` | `config/compose-env.exemplo` e `config/mcp-env.exemplo` | O padrão `.env.*` é recusado pelo `.gitignore` e pelo sandbox dos agentes |
| `MINIFLUX_VERSION` no arquivo de segredos | Versão e digest escritos no `compose.yaml` | Versão é decisão versionada e testável, não segredo |
| "Um commit por etapa" | Ramo `<agente>/<tarefa>` e junção local | A `main` só avança provada (K6) |
| Lista de bloqueadas no Codex | `enabled_tools` (permitidas) e `disabled_tools` (bloqueadas) em `mcp_servers.miniflux` | Opção conferida na referência do Codex; ferramenta nova fica de fora por padrão |
| Bloqueio no Claude Code em `~/.claude/settings.json` | Trecho gerado em `config/claude-permissions.json`, aplicado no SAB-002 | O agente não edita a configuração global; o gate garante que o trecho bate com a config |

Ferramentas que a proposta não classificou (`get_category_entry`, `get_feed_entry`,
`refresh_category`) ficam bloqueadas: a lista de permitidas é fechada, e liberar uma exige
mudar `config/miniflux-mcp-tools.json` com motivo.

## Exceções ao núcleo e ao checklist do dia 0

- **Sem Produção.** A v0.1 não sai da máquina: portão de release, smoke e revert (K6),
  verificação por outro modelo antes de publicar (K12), camada legal, nota fiscal, rodapé e
  padrão de descoberta não se aplicam. Voltam quando houver servidor ou domínio.
- **A3 (suíte antes de trocar prompt).** A skill é prompt, mas não está em produção. Durante
  o experimento, o diário (`docs/diario.md`) e a revisão de sexta fazem esse papel. Antes de
  ir pra servidor, a skill ganha suíte.
- **Regime: laboratório**, declarado pelo condutor no aceite. O checklist próprio do regime vem
  da tarefa `vibecora-regimes-de-produto-e-licenca`; enquanto ela não fechar, o repositório
  segue sem licença.

## Consequências

- `python3 scripts/retomar.py sabido`, na raiz, resolve a fonte e o ledger.
- Nada aqui sobe serviço, cria conta, grava segredo ou mexe na configuração dos clientes:
  isso acontece no SAB-001 e no SAB-002, com o condutor.

## Verificação

- `bun run gate` passa; sete mutações deliberadas (porta em 0.0.0.0, arquivar lidos em 60 dias,
  Miniflux em `latest`, `delete_feed` liberada, `flush_history` esquecida, skill sem a proibição
  de `removed`, senha escrita no compose) reprovam o gate, cada uma em pelo menos um teste.
- `scripts/vibecora-handoff task list` lê o projeto `sabido` no ledger local.

## Emenda de 19/12/2026 — CLI 0.7.0

O item 4 da Decisão passa a valer com a **CLI 0.7.0**. O condutor pediu em 19/12/2026 pra
começar a adoção pelo Sabido; os outros projetos seguem na 0.6.0 até o piloto fechar, e as
duas versões leem o mesmo ledger. Pra voltar, troque a tag em `scripts/vibecora-handoff`.
Tarefa `sabido-cli-0.7.0`.

## Emenda de 25/12/2026 — CLI 0.7.1

O item 4 da Decisão passa a valer com a **CLI 0.7.1**, que corrige três defeitos da 0.7.0. O
condutor pediu em 25/12/2026, com piloto no Sabido. As duas versões leem o mesmo ledger; pra
voltar, troque a tag em `scripts/vibecora-handoff`. Tarefa `sabido-cli-0.7.1`.

## Emenda de 25/12/2026 — vibecora-ledger 0.8.2, sem retrato

A ferramenta passou a se chamar **vibecora-ledger**; o item 4 da Decisão passa a valer com a
**0.8.2**, por `scripts/vibecora-ledger`. A passagem entre agentes mora na tarefa, no ledger:
`.agents/handoff.yaml` e `.agents/performance.jsonl` saem, e o passado deles fica no Git. O
condutor aprovou o plano em 25/12/2026, com piloto aqui. A 0.7.1 lê o mesmo ledger; pra voltar,
reverta o commit. Tarefa `sabido-cli-0.8.0`.
