#!/bin/bash
# Runs perf-bench headed on the laptop's own display: wakes the screen, keeps it awake for the run.
# (pass 451) Run inside ~/laptop-test/headless-display (a headless Mutter on the Intel GPU, a D-Bus bus of its own), its
# display and bus are kept: then it never touches the desktop's. With no display given, the desktop's own.
if [ -z "${WAYLAND_DISPLAY:-}" ]; then
  export WAYLAND_DISPLAY=wayland-0 XDG_RUNTIME_DIR=/run/user/1000 DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus
fi
# The laptop to itself: every other remote-test slot is held for the run, so no other pass's tests share the CPU and GPU
# while frames are timed (pass 277: a bot test of another pass beside the tour turned 30 s of Gull Rock into 343
# frames over 25 ms). A slot in use is waited for; jobs started meanwhile queue until this one ends.
. "$(dirname "$0")/bench/hold-laptop.sh"
gdbus call --session --dest org.gnome.ScreenSaver --object-path /org/gnome/ScreenSaver --method org.gnome.ScreenSaver.SetActive false >/dev/null 2>&1 || true
cat /proc/loadavg
# Never start a gnome-shell for it: on the desktop's bus it takes org.gnome.Shell and the real login loops (2026-12-06).
if gdbus introspect --session --dest org.gnome.SessionManager --object-path /org/gnome/SessionManager >/dev/null 2>&1; then
  exec gnome-session-inhibit --inhibit idle node tools/perf-bench.cjs --headed "$@"
fi
exec node tools/perf-bench.cjs --headed "$@"
