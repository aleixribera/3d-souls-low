# Sourced by the laptop's frame-timing scripts (tools/perf-headed.sh, tools/bench/*-cost.sh): every other remote-test
# slot held for the run, so no other pass's tests share the CPU and GPU while frames are timed (pass 277).
# (pass 424) Every busy slot is waited on at once, each by a background flock on a descriptor this shell keeps open (the
# lock belongs to the open file, so it stays held when that flock exits): waiting on one slot at a time let other passes'
# jobs take the slots behind it as they freed, and a 1-minute run waited 30 min (2026-12-05, eight passes on the laptop).
own=$(readlink -f /proc/$$/fd/9 2>/dev/null)
waits=()
for s in "$HOME"/remote-tests/.slot*; do
  [ -e "$s" ] && [ "$(readlink -f "$s")" != "$own" ] || continue
  exec {fd}>>"$s"
  if flock -n "$fd"; then echo "perf-bench (the laptop to itself) since $(date +%R)" > "$s"
  else echo "perf: waiting for $(cat "$s")"; ( flock "$fd" && echo "perf-bench (the laptop to itself) since $(date +%R)" > "$s" ) & waits+=($!); fi
done
[ ${#waits[@]} -gt 0 ] && wait "${waits[@]}"
unset waits
