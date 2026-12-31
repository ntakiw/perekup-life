#!/bin/bash
# Собирает папку www с игрой без внешних ссылок: ios/web.sh <куда>
set -euo pipefail
cd "$(dirname "$0")/.."; out=$1; mkdir -p "$out"
cp -R css js ios/vendor ios/app.css "$out/"
perl -0pe 's|<link rel="preconnect"[^>]*>\s*||; s|<link rel="stylesheet" href="https://fonts[^>]*>\s*||; s|https://cdn[^"]*three\.min\.js|vendor/three.min.js|; s|initial-scale=1"|initial-scale=1, maximum-scale=1, viewport-fit=cover"|; s|(<link rel="stylesheet" href="css/style.css">)|$1\n<link rel="stylesheet" href="app.css">|' index.html > "$out/index.html"
if grep -Eq '(src|href)="https?:' "$out/index.html"; then echo "остались внешние ссылки"; exit 1; fi
