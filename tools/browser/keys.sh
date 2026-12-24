#!/usr/bin/env bash
# Presses real keys in the menus and at the start of a run, on the laptop.
set -euo pipefail
cd "$(dirname "$0")/../.."
remote-test -- "npx tsc && npx vite build --logLevel error && ~/laptop-test/headless-display --size 1920x1080 -- env PHONE=${PHONE:-} GAME=${GAME:-} node tools/browser/keys.ts" 2>&1 | grep -vE "BEWARE|dbus-daemon|xdg-desktop|Gdk-Message|atspi|^$|connection to the bus"
