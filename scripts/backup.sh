#!/usr/bin/env bash
# SAB-006: pg_dump dos bancos miniflux e sabido, com as contagens do momento,
# em ~/.local/share/sabido/backups/<data-hora>/ (permissão 700). Roda pelo
# condutor, com os serviços no ar. Só lê os bancos; não para nada.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
dir="$HOME/.config/sabido"
destino="$HOME/.local/share/sabido/backups/$(date +%Y%m%d-%H%M%S)"
umask 077
[ -r "$dir/compose.env" ] || { echo "backup: falta $dir/compose.env" >&2; exit 1; }
compose=(docker compose -f "$repo/compose.yaml" --env-file "$dir/compose.env")
psql=("${compose[@]}" exec -T db psql -U miniflux -d postgres)
mkdir -p "$destino"

# Contagens antes e depois do dump: se a coleta do Miniflux mudou algo no meio,
# o retrato não serve para comparar; tenta de novo uma vez.
for tentativa in 1 2; do
  "$repo/scripts/contagens" "${psql[@]}" > "$destino/contagens.antes"
  for banco in miniflux sabido; do
    "${compose[@]}" exec -T db pg_dump -U miniflux -Fc "$banco" > "$destino/$banco.dump"
  done
  "$repo/scripts/contagens" "${psql[@]}" > "$destino/contagens.depois"
  if cmp -s "$destino/contagens.antes" "$destino/contagens.depois"; then break; fi
  [ "$tentativa" = 2 ] && { echo "backup: os bancos mudaram durante o dump duas vezes; rode de novo" >&2; exit 1; }
done
mv "$destino/contagens.antes" "$destino/contagens"
rm -f "$destino/contagens.depois"
(cd "$destino" && sha256sum miniflux.dump sabido.dump contagens > SHA256SUMS)
echo "backup: $destino"
sed 's/^/    /' "$destino/contagens" | grep -v hash_
