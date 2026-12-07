#!/bin/bash
# The title's first key on the laptop's own screen (pass 451), the laptop held: the start as it was (--sync), the graph
# deferred alone (--noprep), then as it is. remote-test -- bash tools/bench/first-key.sh [--runs N]
export WAYLAND_DISPLAY=wayland-0 XDG_RUNTIME_DIR=/run/user/1000 DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus
. "$(dirname "$0")/hold-laptop.sh"
gdbus call --session --dest org.gnome.ScreenSaver --object-path /org/gnome/ScreenSaver --method org.gnome.ScreenSaver.SetActive false >/dev/null
echo "== before (all in the key's handler)"; node tools/bench/first-key.cjs --headed --sync "$@"
echo "== the graph after a frame, no track ahead (--noprep)"; node tools/bench/first-key.cjs --headed --noprep "$@"
echo "== now"; node tools/bench/first-key.cjs --headed "$@"
