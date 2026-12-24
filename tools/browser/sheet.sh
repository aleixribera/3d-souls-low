#!/usr/bin/env bash
# Lays pictures out on one sheet: tools/browser/sheet.sh out/sheet.jpg 3x3 picture…
set -euo pipefail
to=$1 grid=$2; shift 2
list=$(mktemp)
for f in "$@"; do echo "file '$(realpath "$f")'" >> "$list"; done
ffmpeg -v error -y -f concat -safe 0 -i "$list" -vf "scale=640:-1,tile=$grid" -frames:v 1 "$to"
rm "$list"
