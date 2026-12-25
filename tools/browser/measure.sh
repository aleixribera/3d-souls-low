#!/usr/bin/env bash
# Frame times of a whole floor, on the way down and at its boss, in the laptop's Firefox, at 1080p, with the laptop to itself: tools/browser/measure.sh [floor]
set -euo pipefail
cd "$(dirname "$0")/../.."
remote-test -- "npx vite build --logLevel error && ~/laptop-test/lt run three-tolls ~/laptop-test/headless-display --size 1920x1080 -- node tools/browser/measure.ts $*" 2>&1 | grep -vE "BEWARE|dbus-daemon|xdg-desktop|Gdk-Message|atspi|^$|connection to the bus"
