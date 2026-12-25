#!/usr/bin/env bash
# Several browsers finish a floor together on the laptop; pictures come back in out/team.
set -euo pipefail
cd "$(dirname "$0")/../.."
remote-test --timeout $((6 + 6 * ${FLOORS:-1})) --pull out/team -- "rm -rf out/team; npx tsc && npx vite build --logLevel error && ~/laptop-test/headless-display --size 1920x1080 -- env PHONE=${PHONE:-} FLOORS=${FLOORS:-1} GAME=${GAME:-} 'STYLE=${STYLE:-}' timeout $((300 + 360 * ${FLOORS:-1})) node tools/browser/team.ts $*" 2>&1 | grep -vE "BEWARE|dbus-daemon|xdg-desktop|Gdk-Message|atspi|^$|connection to the bus"
