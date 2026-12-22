#!/usr/bin/env bash
# Bir sürümün sayfa metnini üretir: surum-notlari/<etiket>.md + ortak indirme bölümü.
# Kullanım: bash scripts/surum-notu.sh v0.6.5
set -euo pipefail
cd "$(dirname "$0")/.."
not="surum-notlari/${1:?Sürüm etiketi gerekli (ör. v0.6.5)}.md"
if [ ! -s "$not" ]; then echo "Sürüm notu yok: $not. Etiketi göndermeden önce bu dosyayı yaz." >&2; exit 1; fi
printf '## Bu sürümde neler var\n\n'
cat "$not"
printf '\n'
cat surum-notlari/indirme.md
