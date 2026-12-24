#!/usr/bin/env bash
# Builds the game on the laptop, takes the named pictures and brings them back to out/shots.
set -euo pipefail
cd "$(dirname "$0")/../.."
remote-test --pull out/shots -- "rm -rf out/shots; npx tsc && npx vite build --logLevel error && ~/laptop-test/headless-display --size 1920x1080 -- env PHONE=${PHONE:-} GAME=${GAME:-} node tools/browser/look.ts $*" 2>&1 | grep -vE "BEWARE|dbus-daemon|xdg-desktop|Gdk-Message|atspi|^$|connection to the bus"
