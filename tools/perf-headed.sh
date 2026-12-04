#!/bin/bash
# Runs perf-bench headed on the laptop's own display: wakes the screen, keeps it awake for the run.
export WAYLAND_DISPLAY=wayland-0 XDG_RUNTIME_DIR=/run/user/1000 DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus
# The laptop to itself: every other remote-test slot is held for the run, so no other pass's tests share the CPU and GPU
# while frames are timed (pass 277: a bot test of another pass beside the tour turned 30 s of Gull Rock into 343
# frames over 25 ms). A slot in use is waited for; jobs started meanwhile queue until this one ends.
own=$(readlink -f /proc/$$/fd/9 2>/dev/null)
for s in "$HOME"/remote-tests/.slot*; do
  [ -e "$s" ] && [ "$(readlink -f "$s")" != "$own" ] || continue
  exec {fd}>>"$s"
  flock -n "$fd" || { echo "perf: waiting for $(cat "$s") to finish"; flock "$fd"; }
  echo "perf-bench (the laptop to itself) since $(date +%R)" > "$s"
done
gdbus call --session --dest org.gnome.ScreenSaver --object-path /org/gnome/ScreenSaver --method org.gnome.ScreenSaver.SetActive false >/dev/null
cat /proc/loadavg
exec gnome-session-inhibit --inhibit idle node tools/perf-bench.cjs --headed "$@"
