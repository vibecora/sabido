#!/usr/bin/env bash
# sabido-core por stdio (ADR 0002), usado pelo Claude Code e pelo Codex.
# Os apps podem iniciar sem o PATH do terminal: procura o Bun no lugar padrão.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
bun=$(command -v bun || echo "$HOME/.bun/bin/bun")
exec "$bun" "$repo/core/servidor.ts"
