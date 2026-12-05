#!/usr/bin/env bash
# Pass 377: a check cold (its own browser) and then on the warm browser, timed, on whatever machine runs it.
# Usage: bash tools/bench/warm-compare.sh <pass> <command ...>   e.g. remote-test "bash tools/bench/warm-compare.sh 377 node tools/fresh-play.cjs"
pass=$1; shift
t() { local s=$(date +%s%N); "$@" > /tmp/warm-compare-$$.log 2>&1; local c=$?; echo "$(( ($(date +%s%N) - s) / 1000000 )) ms exit $c"; grep -E "^(FAIL|frames:|[0-9]+/[0-9]+ passed)|Error" /tmp/warm-compare-$$.log | head -3; }
echo "cold: $(ARENA_WARM=0 t "$@")"
node tools/warm-browser.cjs start "$pass" --idle 3 | tail -1
echo "warm: $(t "$@")"
node tools/warm-browser.cjs stop
