#!/bin/bash
# What each part of a tour screen's frame costs on the laptop (pass 418, PLAN P1): the tour's 30 s walk of SCREEN
# (default corvel; gull-rock for its card), headed full screen with no vsync (--unlocked; UNLOCKED=0 keeps vsync), once plain and once per part cut or cheapened (tools/perf-bench.cjs --tweak, its
# `js` / `each` page code for what no preset key reaches: the ink pass, the sea, the foes). Read the median frame (ms)
# per variant against the plain runs of the same batch (printed at the end; a gap inside the plain runs' spread is
# noise). The laptop is held for the whole batch, as tools/perf-headed.sh does for one run.
#   remote-test --pull .scratch/perf -- bash tools/bench/part-cost.sh [variant ...]
#   remote-test --pull .scratch/perf -- env SCREEN=gull-rock UNLOCKED=0 bash tools/bench/part-cost.sh base nocard ...
cd "$(dirname "$0")/../.."
SCREEN=${SCREEN:-corvel}; UNLOCKED=${UNLOCKED:-1}; TAG=${TAG:-pc}
CSS='const st = document.createElement(\"style\"); st.textContent = '
FOES='for (const e of Game.enemies) { const far = e.rig && Math.hypot(e.x - camera.position.x, e.z - camera.position.z) > R; e.rig && e.rig.root.traverse(o => o.layers.mask = far ? 0 : 1); }'
declare -A V=(
  [base]='{}'
  [noao]='{"quality":{"ao":false}}'
  [novol]='{"quality":{"volumetrics":false}}'
  [nolight]='{"quality":{"ao":false,"volumetrics":false,"refraction":false}}'
  [nobloom]='{"quality":{"bloom":false}}'
  [nopost]='{"quality":{"post":false}}'
  [noreflect]='{"quality":{"reflections":false}}'
  [noglows]='{"quality":{"glows":false,"shafts":false}}'
  [lights4]='{"quality":{"lights":4}}'
  [trees50]='{"density":0.5}'
  [clouds1]='{"cinematic":{"cloudLayers":1}}'
  [noink]='{"js":"styleLab.pass.enabled = false"}'
  [nosea]='{"js":"scene.traverse(o => { if (o.material && o.material.fragmentShader && o.material.fragmentShader.includes(\"uHulls\")) o.visible = false; })"}'
  [nofoes]="{\"each\":\"const R = -1; $FOES\"}"
  [foes60]="{\"each\":\"const R = 60; $FOES\"}"
  [foes35]="{\"each\":\"const R = 35; $FOES\"}"
  [old]='{"js":"ultraPost.prepassAlways = true; CONFIG.VISUALS.farFoes.plain = 1e9"}'
  [prepass]='{"js":"ultraPost.prepassAlways = true"}'
  [nofar]='{"js":"CONFIG.VISUALS.farFoes.plain = 1e9"}'
  [far20]='{"js":"CONFIG.VISUALS.farFoes.plain = 20"}'
  [hide120]='{"js":"CONFIG.VISUALS.farFoes.hide = 120"}'
  [hide80]='{"js":"CONFIG.VISUALS.farFoes.hide = 80"}'
  [aoultra]='{"cinematic":{"aoScale":0.5,"aoSamples":16}}'
  [stone]='{"cinematic":{"weatheredEnv":true}}'
  [nocard]="{\"js\":\"$CSS '#lesson { display: none !important }'; document.head.appendChild(st)\"}"
  [noanim]="{\"js\":\"$CSS '#lesson, #lesson * { animation: none !important; transition: none !important }'; document.head.appendChild(st)\"}"
  [hudop]="{\"js\":\"$CSS '#hud.hidden { visibility: visible !important; opacity: 0 !important }'; document.head.appendChild(st)\"}"
  [hudwill]="{\"js\":\"$CSS '#hud { will-change: opacity } #hud.hidden { visibility: visible !important; opacity: 0 !important }'; document.head.appendChild(st)\"}"
  [hudshown]="{\"js\":\"$CSS '#hud.hidden { visibility: visible !important }'; document.head.appendChild(st)\"}"
  [noglow]='{"each":"if (!window.__g) { window.__g = []; scene.traverse(o => { if (o.isSprite && o.renderOrder === 5) __g.push(o); }); } for (const o of __g) o.visible = false;"}'
  [noshade]="{\"js\":\"$CSS '#lesson, #lesson * { box-shadow: none !important; text-shadow: none !important }'; document.head.appendChild(st)\"}"
)
export WAYLAND_DISPLAY=wayland-0 XDG_RUNTIME_DIR=/run/user/1000 DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus
. tools/bench/hold-laptop.sh
gdbus call --session --dest org.gnome.ScreenSaver --object-path /org/gnome/ScreenSaver --method org.gnome.ScreenSaver.SetActive false >/dev/null
rm -f .scratch/perf/$TAG-*.json
i=0
for n in ${*:-base noao novol nolight nobloom nopost base noreflect noglows lights4 trees50 clouds1 base noink nosea nofoes foes60 foes35 base}; do
  i=$((i + 1))
  echo "== $n $(cut -d' ' -f1 /proc/loadavg)"
  gnome-session-inhibit --inhibit idle node tools/perf-bench.cjs --headed --label "$TAG-$i-$n" --only tour --quality normal     $([ "$UNLOCKED" = 1 ] && echo --unlocked) --spikes --screens "$SCREEN" --tweak "${V[$n]}" 2>&1 | grep -E "^tour $SCREEN|stopped|Error"
done
echo "variant: median frame ms / avg fps / 1% low / worst ms / frames over 25 ms / draw calls"
TAG=$TAG SCREEN=$SCREEN node -e '
const fs = require("fs"), d = ".scratch/perf", { TAG, SCREEN } = process.env, n = f => parseInt(f.slice(TAG.length + 1));
for (const f of fs.readdirSync(d).filter(f => f.startsWith(TAG + "-") && f.endsWith(".json")).sort((a, b) => n(a) - n(b))) {
  const s = (JSON.parse(fs.readFileSync(d + "/" + f, "utf8")).tour || {}).screens?.[SCREEN];
  console.log(f.replace(/\.json$/, "") + ": " + (s ? [s.p50, s.avgFps, s.low1, s.max, s.over25, s.drawCalls].join(" / ") + "  " + JSON.stringify(s.stutters.filter(x => x[1] > 60)) : "no result"));
}'
