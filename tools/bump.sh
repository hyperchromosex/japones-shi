#!/bin/sh
# Marca una versión nueva: actualiza version.json y los ?v= de index.html para evitar la caché del navegador.
cd "$(dirname "$0")/.." || exit 1
V=$(date -u +%Y%m%d%H%M%S)
printf '{"v":"%s"}\n' "$V" > version.json
sed -i -E "s/\.(js|css)(\?v=[0-9]+)?\"/.\1?v=$V\"/g" index.html
sed -i -E "s/window.APP_VERSION='[0-9]*'/window.APP_VERSION='$V'/" index.html
echo "$V"
