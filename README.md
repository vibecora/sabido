# Sabido

**Nem tudo que é lido é sabido.**

O Sabido troca o leitor de RSS por uma conversa. Você pergunta ao Claude Code ou
ao Codex "o que chegou de novo pra mim?", e a IA lista, aprofunda, guarda e anota.
Os feeds, os estados e as notas ficam na sua máquina.

> [!WARNING]
> **Projeto experimental.** O Sabido está em uso por uma pessoa, numa máquina
> Linux, para descobrir se a conversa substitui um leitor de feeds. Pode mudar sem
> aviso ou parar. Não há suporte, e a instalação completa ainda não foi testada
> em outra máquina.

## O que ele faz

| Você diz | O que acontece |
|---|---|
| "o que chegou de tecnologia?" | Lista até 15 itens novos, numerados, com fonte e link. Perguntar de novo não repete |
| "mostra o que ficou de fora" | Traz o que a IA recebeu e não mostrou |
| "aprofunda o 2" | Lê o texto inteiro só desse item |
| "guarda esse" | Põe nos favoritos |
| "anota que…" | Guarda uma nota sua, visível nos dois clientes |
| "separa isso pra pauta do blog" | Registra a seleção, com destino |
| "acompanha este site" | Descobre o feed e assina |
| "gera o Atom do blog" | Exporta as seleções num formato aberto |

## Lido e sabido

Num leitor de feeds, o estado principal é "lido". Numa conversa isso não basta: a
IA recebe itens que não mostra, e você vê títulos que não lê. O Sabido registra
cada caso em separado.

| Estado | Quem marca | Responde a |
|---|---|---|
| Entregue | Automático, quando o item chega à IA | O que ainda é novidade? |
| Apresentado | A IA, com o que de fato mostrou | O que ficou de fora? |
| Lido | Você, ao pedir | O que ainda não li? |
| Favorito | Você, ao pedir | O que guardei? |
| Aprofundado | Automático, ao abrir o texto | O que discutimos? |
| Nota | Você, ao pedir | O que eu comentei? |
| Seleção | Você, ao pedir, com destino | O que pode virar pauta? |

"Lido" e "favorito" ficam no Miniflux; os outros, no banco do Sabido.

## Arquitetura

```mermaid
flowchart TD
    voce([Você]) <--> cliente["Claude Code ou Codex"]
    skill["Skill do Sabido<br/>como ler, filtrar e marcar"] -.-> cliente
    cliente <-->|MCP por stdio| core["sabido-core<br/>leitura, estados, notas, seleções"]
    cliente <-->|MCP por stdio| mcp["miniflux-mcp<br/>fontes e categorias"]
    core <-->|API REST| miniflux["Miniflux<br/>coleta e guarda os feeds"]
    mcp <-->|API REST| miniflux
    feeds[("Feeds RSS e Atom")] --> miniflux
    miniflux <--> bancom[("PostgreSQL<br/>banco miniflux")]
    core <--> bancos[("PostgreSQL<br/>banco sabido")]
    core --> saida["Atom, JSON e OPML<br/>em arquivos locais"]
```

A regra foi reutilizar antes de escrever. Só a skill e o sabido-core são nossos.

| Peça | Papel | Origem |
|---|---|---|
| [Miniflux](https://miniflux.app) | Coleta, guarda e busca os feeds, mesmo com os clientes fechados | Apache 2.0 |
| [PostgreSQL](https://www.postgresql.org) | Um servidor, dois bancos separados | Licença PostgreSQL |
| [miniflux-mcp](https://github.com/tssujt/miniflux-mcp) | Descobre, assina e organiza fontes | MIT |
| [`core/`](core) | O sabido-core: MCP próprio, em TypeScript no Bun, com dez ferramentas | Nosso |
| [`skills/sabido/`](skills/sabido) | Ensina a IA a usar tudo isso; o mesmo texto vale nos dois clientes | Nossa |

### Por que um MCP próprio

O MCP da comunidade devolve o texto inteiro dos artigos em cada listagem e não
sabe o que já foi mostrado. O sabido-core lista só uma ficha curta, e o texto
completo sai apenas quando você pede para aprofundar.

| Listagem | Tamanho | Tokens (estimativa) |
|---|---|---|
| MCP da comunidade, 15 itens | 58.381 bytes | cerca de 14,4 mil |
| sabido-core, 17 itens | 10.766 bytes | cerca de 2,7 mil |

Medido em 14/12/2026, contando 4 caracteres por token.

### Segurança e privacidade

- Os serviços só escutam em `127.0.0.1`, com as imagens fixadas por digest.
- Apagar fontes, marcar tudo como lido, gerir usuários e enviar itens a outros
  serviços são ferramentas bloqueadas no próprio cliente. A skill orienta, mas
  quem protege é a permissão.
- A IA usa uma conta do Miniflux sem privilégio de administrador.
- O texto de um feed é tratado como dado, nunca como instrução. Isso reduz o
  risco de *prompt injection*, mas não o elimina.
- Os segredos ficam em `~/.config/sabido/`, fora do repositório.
- **O que aparece na conversa vai para o provedor do modelo que você usa**,
  inclusive títulos, textos abertos e notas. O Sabido não guarda as conversas.

## Instalação

Requer Linux, Docker com Compose (e seu usuário no grupo `docker`),
[Bun](https://bun.sh) 1.3.14, Python 3.11 ou mais novo, `curl` e o Claude Code ou
o Codex.

Os scripts `ligar-*` alteram `~/.claude/settings.json` e `~/.codex/config.toml`,
com backup ao lado, e ligam a skill aos dois clientes. Leia-os antes de rodar.

```bash
git clone https://github.com/vibecora/sabido.git
cd sabido

# Serviços: Miniflux e PostgreSQL
scripts/gerar-segredos
docker compose --env-file ~/.config/sabido/compose.env up -d
scripts/criar-leitor
scripts/criar-banco-sabido

# Clientes: os dois MCPs, os bloqueios e a skill
scripts/ligar-clientes
scripts/ligar-core
scripts/ligar-skill

# Fontes: três de exemplo, ou o OPML do seu leitor atual
scripts/importar-opml
scripts/importar-opml ~/minhas-fontes.opml
```

Reabra o cliente e pergunte: "o que chegou de novo pra mim?". O Miniflux fica em
http://127.0.0.1:8097. Para conferir a instalação, rode `scripts/conferir-sab-001`
(ele reinicia os serviços), `scripts/conferir-sab-002` e `scripts/conferir-sab-005`.

### Deixe com a sua cara

- [`skills/sabido/references/filters.md`](skills/sabido/references/filters.md) diz o
  que priorizar e o que reduzir. O que está lá é o gosto do autor: tecnologia,
  música brasileira e vinil. Troque pelo seu.
- [`seeds/fontes.yaml`](seeds/fontes.yaml) é o registro das fontes do experimento,
  não uma lista recomendada.
- O destino das seleções é texto livre. `rafa` e `amodiscos`, que aparecem na
  skill, são do autor.

### Backup

```bash
scripts/backup.sh     # grava em ~/.local/share/sabido/backups/
scripts/restore.sh    # restaura num ambiente isolado e compara com o backup
```

O `restore.sh` prova que o backup presta; ele não substitui os dados em uso.

## Limites

- Um usuário, uma máquina, só Linux. Sem interface própria, sem celular.
- A coleta para quando a máquina está desligada ou suspensa.
- O radar filtra por categoria e data, mas ainda não por assunto, e uma fonte que
  publica muito pode ocupar a lista inteira.
- A qualidade depende do modelo: ele pode errar um resumo. O link original vem
  sempre junto.

## O experimento

São três semanas de uso, iniciadas em dezembro de 2026, cada uma com uma pergunta:
a conversa substitui o leitor? O que vale guardar do que faço ao ler? Isso vira
matéria para escrever?

- [Diário](docs/diario.md): cada atrito, com a camada onde ele mora.
- [Proposta da v0.1](docs/proposta-v0.1.md): escopo, etapas e riscos.
- [Decisões](docs/decisoes): por que cada escolha foi feita.

O código é escrito por agentes de IA, com as decisões tomadas por uma pessoa. O
[`AGENTS.md`](AGENTS.md) e a pasta `.agents/` são desse processo; não fazem parte
da instalação.

Para rodar os testes (requer `xmllint`):

```bash
bun install --frozen-lockfile
bun run gate
```

## Licença

[Apache 2.0](LICENSE). Copyright 2026 rafaspol.

Miniflux, PostgreSQL e miniflux-mcp rodam como imagens separadas, cada um com a sua
licença. O esquema `config/atom-rfc4287.rng` vem do Apêndice B da
[RFC 4287](https://www.rfc-editor.org/rfc/rfc4287) e segue os termos dela.
