#!/bin/sh
# Record the spoken sentences (audio/ + js/voice-index.js). Needs Docker.
#   sh tools/voices.sh
# Then run python3 tools/build.py and commit audio/ and js/voice-index.js.
set -e
cd "$(dirname "$0")/.."
ROOT="$PWD"

# 1. list every sentence the games can say
docker run --rm -v "$ROOT":/app -w /app node:alpine node tools/phrases.js > .piper-phrases.json

# 2. record them with Piper (the image is built once and reused)
if ! docker image inspect kidgames-piper >/dev/null 2>&1; then
  printf 'FROM python:3.12-slim\nRUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*\nRUN pip install --no-cache-dir piper-tts\n' |
    docker build -t kidgames-piper -
fi
run() { docker run --rm -u "$(id -u):$(id -g)" -v "$ROOT":/app -w /app kidgames-piper python tools/voices.py .piper-phrases.json "$@"; }
# one language per container, in parallel, then once more to write the index
for lang in en es nl it; do run "$lang" & done
wait
run
rm -f .piper-phrases.json
