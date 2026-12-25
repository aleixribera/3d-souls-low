#!/usr/bin/env bash
# Builds models on the laptop and brings them back: tools/blender/build.sh player sexton   (no names: everything)
# --look also renders a turnaround of each into out/look/.
set -euo pipefail
cd "$(dirname "$0")/../.."
exec remote-test --pull public/models --pull out/look -- \
  "node tools/blender/levels.ts && uv run --no-project --python 3.13 --with bpy==5.3.1 --with shapely==2.1.2 python tools/blender/build.py $* && node tools/blender/pack.ts \$(node tools/blender/levels.ts --names)"
