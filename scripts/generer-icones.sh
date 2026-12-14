#!/bin/sh
# Draws the icon, then generates the PWA PNG icons from it.
# Needs Node and rsvg-convert (macOS: `brew install librsvg`). Run from the project root:
#   sh scripts/generer-icones.sh
# - public/favicon.svg: rounded square with margins (Mac, browser tab, "any" purpose)
# - scripts/icones/icone-pleine.svg: full square, used for the iPhone home screen and
#   Android "maskable" icons (the system rounds the corners itself)
# Both are drawn by scripts/icones/dessiner-icone.mjs.
set -e
node scripts/icones/dessiner-icone.mjs
rsvg-convert -w 192 -h 192 public/favicon.svg -o public/pwa-192x192.png
rsvg-convert -w 512 -h 512 public/favicon.svg -o public/pwa-512x512.png
rsvg-convert -w 512 -h 512 scripts/icones/icone-pleine.svg -o public/maskable-512x512.png
rsvg-convert -w 180 -h 180 scripts/icones/icone-pleine.svg -o public/apple-touch-icon.png
echo "Icons generated in public/"
