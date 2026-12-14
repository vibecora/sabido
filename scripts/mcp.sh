#!/usr/bin/env bash
# MCP da comunidade (tssujt/miniflux-mcp v0.8.0) por stdio, versão fixada por
# digest (ADR 0001). --network=host deixa o container alcançar o Miniflux em
# 127.0.0.1 no Linux. A chave em mcp.env é da conta "leitor", sem admin.
set -euo pipefail
exec docker run -i --rm --network=host \
  --env-file "$HOME/.config/sabido/mcp.env" \
  "jwonder/miniflux-mcp@sha256:bfe785ba2918f2f12073e8fde1ef1a72c0e5d61c3655e228a3b041312d24d836"
