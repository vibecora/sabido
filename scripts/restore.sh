#!/usr/bin/env bash
# SAB-006: restaura um backup no projeto Compose isolado sabido-restauracao e
# compara as contagens com as do momento do backup. Nunca toca o projeto
# sabido nem o volume sabido-pg. No fim derruba o projeto isolado e apaga o
# volume dele (descartável), a menos que receba --manter.
# Uso: scripts/restore.sh [pasta-do-backup] [--manter]
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
manter=0; pasta=""
for a in "$@"; do
  case "$a" in --manter) manter=1 ;; *) pasta="$a" ;; esac
done
base="$HOME/.local/share/sabido/backups"
[ -n "$pasta" ] || pasta=$(ls -1d "$base"/*/ 2>/dev/null | sort | tail -1)
pasta="${pasta%/}"
[ -n "$pasta" ] && [ -r "$pasta/SHA256SUMS" ] || { echo "restore: nenhum backup em $base" >&2; exit 1; }
(cd "$pasta" && sha256sum -c --quiet SHA256SUMS) || { echo "restore: backup corrompido em $pasta" >&2; exit 1; }

export RESTAURACAO_PASSWORD
RESTAURACAO_PASSWORD=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')
compose=(docker compose -f "$repo/compose.restauracao.yaml")
[ "$("${compose[@]}" config --format json | python3 -I -c 'import json,sys;print(json.load(sys.stdin)["name"])')" = sabido-restauracao ] \
  || { echo "restore: projeto isolado com nome inesperado" >&2; exit 1; }
derrubar() { [ "$manter" = 1 ] || "${compose[@]}" down -v --remove-orphans >/dev/null 2>&1 || true; }
trap derrubar EXIT

echo "1/3 subindo o projeto isolado sabido-restauracao"
"${compose[@]}" up -d --wait >/dev/null
exec_db=("${compose[@]}" exec -T db)

echo "2/3 restaurando $pasta"
for banco in miniflux sabido; do
  "${exec_db[@]}" createdb -U miniflux "$banco"
  "${exec_db[@]}" pg_restore -U miniflux -d "$banco" --no-owner --no-acl --exit-on-error < "$pasta/$banco.dump"
done

echo "3/3 comparando com as contagens do backup"
"$repo/scripts/contagens" "${exec_db[@]}" psql -U miniflux -d postgres > "$pasta/contagens.restaurado"
if diff -u "$pasta/contagens" "$pasta/contagens.restaurado" > "$pasta/diferencas"; then
  rm -f "$pasta/diferencas"
  echo "OK    fontes, estados (lidos, favoritos, eventos) e notas iguais aos do backup"
  grep -v hash_ "$pasta/contagens" | sed 's/^/    /'
else
  echo "FALHA a restauração difere do backup:"; sed 's/^/    /' "$pasta/diferencas"; exit 1
fi
[ "$manter" = 1 ] && echo "Projeto isolado mantido; derrube com: docker compose -f $repo/compose.restauracao.yaml down -v"
exit 0
