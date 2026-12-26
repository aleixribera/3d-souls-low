#!/usr/bin/env bash
# Frame times of a whole floor, on the way down and at its boss, in the laptop's Firefox, at 1080p, with the laptop to itself: tools/browser/measure.sh [floor]
set -euo pipefail
cd "$(dirname "$0")/../.."
one="~/laptop-test/lt run three-tolls ~/laptop-test/headless-display --size 1920x1080 -- env EACH=${EACH:-} node tools/browser/measure.ts"
play="$one $*"
[ "${1:-}" = all ] && play="for f in \$(seq ${2:-0} ${3:-19}); do ${one/EACH=${EACH:-}/EACH=${EACH:-8}} \$f; done"
remote-test -- "npx vite build --logLevel error && $play" 2>&1 | grep --line-buffered -vE "BEWARE|dbus-daemon|xdg-desktop|Gdk-Message|atspi|^$|connection to the bus"
