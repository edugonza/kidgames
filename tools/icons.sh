#!/bin/sh
# Render the app icon (tools/icon.svg) to icons/icon-*.png. Needs Docker.
#   sh tools/icons.sh
set -e
cd "$(dirname "$0")/.."
docker run --rm -e OWNER="$(id -u):$(id -g)" -v "$PWD":/app -w /app alpine sh -c '
  set -e
  apk add -q --no-cache rsvg-convert >/dev/null
  for s in 152 180 192 512; do
    rsvg-convert -w $s -h $s tools/icon.svg -o icons/icon-$s.png
    chown "$OWNER" icons/icon-$s.png
    echo "icons/icon-$s.png"
  done'
