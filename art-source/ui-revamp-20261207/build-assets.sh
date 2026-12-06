#!/usr/bin/env bash
# Converts the chosen Codex originals in raw/ into runtime WebP plates (same settings as ui-revamp-20261206).
cd "$(dirname "$0")"; OUT=../../web/assets/ui/annals
ffmpeg -loglevel error -y -i raw/menu-photo-future-a.png -vf "scale=1600:-2:flags=lanczos" -c:v libwebp -quality 74 "$OUT/menu-photo-future-v2.webp"
ffmpeg -loglevel error -y -i raw/menu-photo-information-b.png -vf "scale=1600:-2:flags=lanczos" -c:v libwebp -quality 74 "$OUT/menu-photo-information-v2.webp"
