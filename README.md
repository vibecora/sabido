# Sabido

Ler RSS e Atom só pelo cliente de IA. Você pergunta ao Codex ou ao Claude Code
"o que chegou de interessante pra mim?" e a conversa faz o papel do leitor de
feeds: radar, aprofundamento, favoritos, novas fontes.

O nome vem da troca que guia o projeto: num leitor, o estado é "lido"; num
agente, o que importa é o que já é "sabido".

## v0.1, local

Tudo roda nesta máquina, só em 127.0.0.1: Miniflux coleta e guarda os feeds no
PostgreSQL; o MCP da comunidade entrega as ferramentas aos clientes; a skill
ensina a IA a ler em camadas. Escopo, etapas e experimento em
[docs/proposta-v0.1.md](docs/proposta-v0.1.md).

| Incremento | Entrega |
|---|---|
| 0.1.0 | Miniflux, MCP com ferramentas restritas, skill e 22 fontes |
| 0.1.1 | sabido-core: radar compacto, entregue e apresentado, notas e seleções |
| 0.1.2 | Atom das seleções, JSON, OPML, backup e restauração |

## Primeira subida (SAB-001)

Requer Docker com Compose e o usuário no grupo `docker`.

    scripts/gerar-segredos
    docker compose --env-file ~/.config/sabido/compose.env up -d
    scripts/criar-leitor
    scripts/conferir-sab-001

O Miniflux fica em http://127.0.0.1:8097. Os segredos ficam em
`~/.config/sabido/`; nenhum script os imprime. Os passos seguintes (MCP nos
clientes, skill) estão nas etapas SAB-002 e SAB-003.

## sabido-core (SAB-005)

Requer o Bun. Recria os serviços para o banco publicar 127.0.0.1:15432, cria o
usuário e o banco `sabido`, liga o servidor aos dois clientes e confere:

    docker compose --env-file ~/.config/sabido/compose.env up -d
    scripts/criar-banco-sabido
    scripts/ligar-core
    scripts/conferir-sab-005

## Saída e recuperação (SAB-006)

Na conversa: "gera o Atom do amodiscos", "exporta o JSON das contribuições",
"exporta o OPML das fontes". Os arquivos ficam em `~/.local/share/sabido/exports/`.

    scripts/backup.sh
    scripts/restore.sh
    scripts/conferir-sab-006
