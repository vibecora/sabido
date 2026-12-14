# ADR 0003 — Saída em formatos abertos, backup e restauração isolada

- **Estado:** aceito pelo condutor (@rafaspol) em 2026-12-14 ("Aprovo o 0003"); proposto por
  Claude Code na tarefa `sabido-006-saida-e-recuperacao`.
- **Pedido declarado:** "Começa", em 14/12/2026, para a SAB-006 da proposta v0.1.

## Contexto

A proposta pede, no 0.1.2: Atom das seleções por destino, gerado "com biblioteca pronta",
JSON das contribuições e OPML das fontes em `~/.local/share/sabido/exports/`; `backup.sh` com
`pg_dump` dos dois bancos e `restore.sh` num projeto Compose isolado. Para estar pronto, uma
seleção feita na conversa tem de virar um Atom que passe num validador, e a restauração
isolada tem de mostrar as mesmas fontes, estados e notas.

## Decisão

1. **Ferramenta `exportar(formato, destino?)`** no sabido-core, com o enum
   `FormatoExportacao` (ATOM, JSON, OPML). Os arquivos ficam em
   `~/.local/share/sabido/exports/` (pasta 700, arquivos 600), gravados por troca atômica:
   `selecoes-<destino>.atom`, `contribuicoes.json` e `fontes.opml`. Nada é publicado.
2. **Atom pela biblioteca `feed` 6.0.0** (MIT; uma dependência, `xml-js`), com versão exata.
   O id do feed é um UUID estável derivado do destino, e o de cada entrada é o UUID da
   seleção; reexportar não muda ids. Título e nota são texto puro e vão escapados, porque a
   biblioteca os marca como HTML.
3. **OPML vem do próprio Miniflux** (`GET /v1/export`), sem gerador nosso.
4. **Validador local:** o esquema RELAX NG do Apêndice B da RFC 4287, convertido para RNG e
   guardado em `config/atom-rfc4287.rng`, com `xmllint`. O validador on-line do W3C receberia
   o conteúdo das seleções, e mandar algo para fora da máquina é decisão do condutor
   (AGENTS.md). O esquema não cobre regras como a de ids únicos; o gate e
   `scripts/conferir-sab-006` checam essas à parte.
5. **Backup:** `scripts/backup.sh` grava os dois dumps (`pg_dump -Fc`) em
   `~/.local/share/sabido/backups/<data-hora>/`, com `SHA256SUMS` e um arquivo de contagens:
   números e hashes de fontes, lidos, favoritos, eventos e notas, sem o texto. As contagens
   são tiradas antes e depois do dump; se a coleta mudar algo no meio, ele tenta de novo.
6. **Restauração isolada:** `compose.restauracao.yaml` (projeto `sabido-restauracao`, só o
   PostgreSQL com a mesma imagem, sem porta, volume próprio). `scripts/restore.sh` confere o
   `SHA256SUMS`, restaura, compara as contagens e, no fim, derruba o projeto isolado e apaga o
   volume dele. Nunca toca o projeto `sabido` nem o volume `sabido-pg`; o gate confere isso.

## Consequências

- O gate passa a precisar do `xmllint` (pacote `libxml2-utils`, já instalado na máquina).
- O Codex precisa de `scripts/ligar-core` de novo, para liberar a ferramenta `exportar`.
- Backups ficam só na própria máquina. Uma cópia fora dela é outra decisão.
