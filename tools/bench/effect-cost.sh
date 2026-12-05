#!/bin/bash
# What each of the old Ultra preset's effects costs on Normal (pass 411, VISION "Smooth on integrated graphics"): the
# tour's Corvel and Rush fight, headed on the laptop with no vsync (--unlocked), once plain and once per effect merged
# into Normal (tools/perf-bench.cjs --tweak). Read avg fps and the median frame per screen against the plain run of the
# same batch. The laptop is held for the whole batch (as tools/perf-headed.sh does for one run). The variants are the
# old Ultra's values; since pass 411 Normal already has those of models, fx, lights, trees and most of air (docs/speed.md).
#   remote-test --pull .scratch/perf -- bash tools/bench/effect-cost.sh [variant ...]
cd "$(dirname "$0")/../.."
declare -A V=(
  [base]='{}'
  [shadows]='{"quality":{"shadows":true},"cinematic":{"shadowMap":2048}}'
  [msaa]='{"quality":{"msaa":4,"fxaa":false}}'
  [lights]='{"quality":{"lights":8}}'
  [models]='{"quality":{"modelDetail":{"geo":{"enemy":1.25,"player":1.6,"boss":1.6},"tex":1,"anatomy":true}}}'
  [fx]='{"fxBudget":{"density":1,"capacity":1,"ribbons":8,"ribbonSub":4,"light":1}}'
  [ao]='{"cinematic":{"aoScale":0.5,"aoSamples":16}}'
  [air]='{"cinematic":{"cloudLayers":5,"mist":0.011,"scatterLights":4,"moonSteps":12}}'
  [stone]='{"cinematic":{"weatheredEnv":true}}'
  [trees]='{"density":1}'
)
export WAYLAND_DISPLAY=wayland-0 XDG_RUNTIME_DIR=/run/user/1000 DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus
own=$(readlink -f /proc/$$/fd/9 2>/dev/null)
for s in "$HOME"/remote-tests/.slot*; do
  [ -e "$s" ] && [ "$(readlink -f "$s")" != "$own" ] || continue
  exec {fd}>>"$s"
  flock -n "$fd" || { echo "cost: waiting for $(cat "$s")"; flock "$fd"; }
  echo "perf-bench (the laptop to itself) since $(date +%R)" > "$s"
done
gdbus call --session --dest org.gnome.ScreenSaver --object-path /org/gnome/ScreenSaver --method org.gnome.ScreenSaver.SetActive false >/dev/null
for n in ${*:-base shadows msaa models fx ao air lights stone trees base}; do
  shots=corvel,rush; [ "$n" = base ] && shots=blank-webgl,corvel,rush
  echo "== $n $(cut -d' ' -f1 /proc/loadavg)"
  gnome-session-inhibit --inhibit idle node tools/perf-bench.cjs --headed --label "cost-$n" --only tour --quality normal --unlocked \
    --screens "$shots" --tweak "${V[$n]}" 2>&1 | grep -E '^tour (corvel|rush|blank)|stopped|Error'
done
