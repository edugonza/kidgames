#!/bin/sh
# Render the app icon (tools/icon.svg) to icons/icon-*.png. Needs Docker.
#   sh tools/icons.sh
#
# icon-*.png           the picture as drawn (iPad/iPhone, desktop)
# icon-maskable-*.png  for Android, which crops icons to a circle or other
#                      shape: the face is shrunk to fit the "safe zone" (the
#                      middle circle, 80% of the width) and the sky fills the rest
set -e
cd "$(dirname "$0")/.."
docker run --rm -e OWNER="$(id -u):$(id -g)" -v "$PWD":/app -w /app alpine sh -c '
  set -e
  apk add -q --no-cache rsvg-convert >/dev/null
  sed -e "s|<!-- FACE START.*-->|<g transform=\"translate(256 256) scale(0.9) translate(-256 -240)\">|" \
      -e "s|<!-- FACE END -->|</g>|" tools/icon.svg > /tmp/maskable.svg
  for s in 152 180 192 512; do
    rsvg-convert -w $s -h $s tools/icon.svg -o icons/icon-$s.png
    echo "icons/icon-$s.png"
  done
  for s in 192 512; do
    rsvg-convert -w $s -h $s /tmp/maskable.svg -o icons/icon-maskable-$s.png
    echo "icons/icon-maskable-$s.png"
  done
  chown "$OWNER" icons/*.png'
