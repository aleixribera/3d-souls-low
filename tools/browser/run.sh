#!/usr/bin/env bash
# A bot plays the built game on the laptop; pictures and what happened come back in out/run.
set -euo pipefail
cd "$(dirname "$0")/../.."
remote-test --pull out/run -- "rm -rf out/run; npx tsc && npx vite build --logLevel error && ~/laptop-test/headless-display --size 1920x1080 -- env PHONE=${PHONE:-} GAME=${GAME:-} node tools/browser/run.ts $*" 2>&1 | grep -vE "BEWARE|dbus-daemon|xdg-desktop|Gdk-Message|atspi|^$|connection to the bus"
