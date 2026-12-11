#!/bin/sh
# Generates the PWA PNG icons from the SVG sources.
# Needs rsvg-convert (macOS: `brew install librsvg`). Run from the project root:
#   sh scripts/generer-icones.sh
# - public/favicon.svg: rounded icon (browser tab, "any" purpose)
# - scripts/icones/icone-pleine.svg: full-bleed icon with margins, used for iPhone
#   home screen and Android "maskable" icons (the OS applies its own rounded mask)
set -e
rsvg-convert -w 192 -h 192 public/favicon.svg -o public/pwa-192x192.png
rsvg-convert -w 512 -h 512 public/favicon.svg -o public/pwa-512x512.png
rsvg-convert -w 512 -h 512 scripts/icones/icone-pleine.svg -o public/maskable-512x512.png
rsvg-convert -w 180 -h 180 scripts/icones/icone-pleine.svg -o public/apple-touch-icon.png
echo "Icons generated in public/"
