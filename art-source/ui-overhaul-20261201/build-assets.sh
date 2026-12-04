#!/usr/bin/env bash
# Converts the Codex-generated originals in raw/ into runtime WebP files under web/assets/ui/annals/.
cd "$(dirname "$0")"; out=../../web/assets/ui/annals; mkdir -p "$out"
conv(){ # name size quality alpha
  local src="raw/$1.png" dst="$out/$1.webp"; [ -s "$src" ] || return 0
  [ -s "$dst" ] && [ "$dst" -nt "$src" ] && return 0
  local pf=yuv420p; [ "$4" = a ] && pf=yuva420p
  ffmpeg -hide_banner -loglevel error -y -i "$src" -vf "$5scale=$2:flags=lanczos" -c:v libwebp -q:v "$3" -pix_fmt $pf "$dst" && echo "built $1 $(stat -c %s "$dst")"
}
for f in raw/orb-*.png; do n=$(basename "$f" .png); conv "$n" 256:256 90 a; done
for f in raw/ic-*.png; do n=$(basename "$f" .png); conv "$n" 96:96 92 a; done
for f in raw/era-*.png; do n=$(basename "$f" .png); conv "$n" 128:128 90 a; done
for f in raw/menu-*.png; do n=$(basename "$f" .png); conv "$n" 1536:-2 80 o; done
for f in raw/mural-*.png; do n=$(basename "$f" .png); conv "$n" 1280:-2 72 o; done
conv orn-corner 256:256 90 a
conv orn-divider "768:-2" 90 a crop=1536:180:0:422,
conv tex-parchment 512:512 82 o
# Mirror the single gilt corner into the four dialog corners.
for v in "tr:hflip" "bl:vflip" "br:hflip,vflip"; do n=${v%%:*}; f=${v#*:}; d="$out/orn-corner-$n.webp"; [ -s "$d" ] && [ "$d" -nt raw/orn-corner.png ] && continue
  ffmpeg -hide_banner -loglevel error -y -i raw/orn-corner.png -vf "$f,scale=256:256:flags=lanczos" -c:v libwebp -q:v 90 -pix_fmt yuva420p "$d" && echo "built orn-corner-$n"; done
# Pen-and-wash codex sketches become line masks: ink density -> alpha on white, so CSS can tint them per tree.
for f in raw/sketch-*.png; do [ -s "$f" ] || continue; n=$(basename "$f" .png); d="$out/$n.webp"; [ -s "$d" ] && [ "$d" -nt "$f" ] && continue
  ffmpeg -hide_banner -loglevel error -y -i "$f" -filter_complex "[0]scale=1152:768:flags=lanczos,format=gray,negate,curves=all='0/0 0.24/0 0.62/0.72 1/1'[a];color=c=white:s=1152x768,format=rgba[c];[c][a]alphamerge,format=yuva420p" -frames:v 1 -c:v libwebp -q:v 70 "$d" && echo "built $n $(stat -c %s "$d")"; done
