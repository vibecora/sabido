# ADR 0004 — Código aberto sob Apache 2.0, como projeto experimental

- **Estado:** a licença, o aviso de projeto experimental e o preparo local foram decididos pelo
  condutor (@rafaspol) em 2026-12-25: "Pode preparar. Explicite que é ainda um projeto
  experimental. Pode adotar a Apache 2.0." Os itens 3 a 5 são proposta do Claude Code na tarefa
  `sabido-009-preparo-publico`. **Criar o repositório no GitHub e enviar o código depende de
  outra autorização.**

## Contexto

O Sabido nasceu local, sem licença e sem cópia no GitHub (ADR 0001). O condutor quer publicá-lo
em `github.com/vibecora/sabido`, explicando o que ele faz e a arquitetura.

## Decisão

1. **Licença Apache 2.0** (`LICENSE`). Fecha a exceção do ADR 0001 que deixava o repositório sem
   licença. O experimento não muda.
2. **O README abre com o slogan** ("Nem tudo que é lido é sabido.") **e com o aviso de projeto
   experimental:** um usuário, uma máquina, sem suporte.
3. **O histórico vai inteiro.** Em 25/12/2026 foram lidas as 9.098 linhas do `git log --all -p`
   por padrões de token, chave, senha e email, sem nenhum achado real; os arquivos já apagados
   eram só registros de processo.
4. **Diário, fontes e filtros ficam,** apresentados como o uso do autor, a trocar por quem instalar.
5. **Nada do que se instala traz caminho de uma máquina.** `config/codex-mcp.toml` usa `__REPO__`,
   e `scripts/ligar-clientes` e `scripts/ligar-core` põem a pasta do clone. Antes, o `ligar-core`
   gravaria no Codex de outra pessoa o caminho da máquina do autor. O `AGENTS.md`, a pasta
   `.agents/` e `scripts/vibecora-ledger` mantêm os caminhos locais: são do fluxo de
   desenvolvimento.

## Consequências

- O fluxo segue local-first: a `main` avança por `scripts/juncao`, e o GitHub é cópia de fora.
- Depois de publicado, tudo que entrar na `main` (diário incluído) será público no envio seguinte.
- O gate reprova caminho de máquina nos arquivos de instalação.
