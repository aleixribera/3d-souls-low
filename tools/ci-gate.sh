#!/usr/bin/env bash
# Exit 0 only when the CI workflow (ci.yaml) passed on a commit: the container publishes nothing red (PLAN.md item 1).
# tools/ci-gate.sh <sha> [minutes to wait for a run still going, default 0]   (needs `gh`, and GH_TOKEN on Actions)
#
# CI runs only on the head of each push, so a release commit pushed together with its STATE note has no run of its
# own. Then the gate takes the run on the nearest later commit of main that contains it, when everything between is
# notes CI ignores anyway, so the tested code is the published code (needs full history: checkout with fetch-depth 0).
# Why: v7.191.0 and v7.196.0 waited 70 minutes for a run that never existed, holding the publish queue while every
# newer tag was cancelled; players sat 9 versions back (pass 150).
#
# A release commit that only bumps the version (tools/version-only.cjs) also passes on its parent's green run: that run
# tested the same code, and waiting for the release's own run made tag-to-players 25 min (pass 302). Its own run still
# counts: if it finishes red first, the gate fails.
set -euo pipefail
shopt -s inherit_errexit   # a gh error inside $( ) stops the gate too
sha="${1:?usage: tools/ci-gate.sh <sha> [wait-minutes]}"
sha="$(git rev-parse --verify -q "$sha^{commit}" 2>/dev/null || echo "$sha")"   # the API wants the full sha
wait="${2:-0}"
repo="${GITHUB_REPOSITORY:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}"
deadline=$(( $(date +%s) + wait * 60 ))

# The sha whose CI run stands for commit $1: its own run, else the nearest notes-only descendant on main with one.
target_sha() {
  local sha="$1" own best="" head heads other
  own="$(gh run list --repo "$repo" --workflow ci.yaml --commit "$sha" --limit 1 --json headSha -q '.[0].headSha')"
  if [[ -n "$own" ]]; then echo "$sha"; return; fi
  heads="$(gh run list --repo "$repo" --workflow ci.yaml --branch main --event push --limit 40 --json headSha \
    -q '.[].headSha')"
  # Newest first; the last match seen is the nearest one.
  while read -r head; do
    [[ -z "$head" || "$head" == "$sha" ]] && continue
    git merge-base --is-ancestor "$sha" "$head" 2>/dev/null || continue
    # Only notes lie between when no other path is left (read whole first: grep -q under pipefail can SIGPIPE git).
    other="$(git diff --name-only "$sha" "$head" | grep -vE '(\.md$|^\.claude/)' || true)"
    if [[ -z "$other" ]]; then best="$head"; fi
  done <<<"$heads"
  echo "$best"
}

# The newest CI run on a commit (a re-run replaces the old result): "status conclusion url".
run_of() {
  [[ -n "$1" ]] || { echo "none none none"; return; }
  gh run list --repo "$repo" --workflow ci.yaml --commit "$1" --limit 1 --json status,conclusion,url \
    -q '.[0] | "\(.status) \(.conclusion) \(.url)"'
}

# The nearest ancestor whose own CI run was not cancelled, with only the bump and notes between it and the release
# (a feedback or state note on top of the code has no run of its own; a superseded run in CI's shared group is
# cancelled, ci.yaml).
parent=""
while read -r c; do
  [[ -n "$c" ]] && node tools/version-only.cjs "$c" "$sha" >/dev/null || break
  ran="$(gh run list --repo "$repo" --workflow ci.yaml --commit "$c" --limit 1 --json conclusion -q '.[0].conclusion // "none"')"
  if [[ -n "$ran" && "$ran" != none && "$ran" != cancelled ]]; then parent="$c"; break; fi
done < <(git rev-list --first-parent --max-count=20 "$sha^" 2>/dev/null || true)
[[ -z "$parent" ]] || echo "Version-only on top of $parent: its CI run counts too."

run_sha="" parent_run=""
while :; do
  [[ -n "$run_sha" ]] || run_sha="$(target_sha "$sha")"
  parent_run="$parent"
  read -r status conclusion url <<<"$(run_of "$run_sha")"
  if [[ "$status" == completed ]]; then
    via=""; [[ "$run_sha" != "$sha" ]] && via=" (run on $run_sha, which contains it)"
    if [[ "$conclusion" == success ]]; then echo "CI passed on $sha$via: $url"; exit 0; fi
    echo "CI did not pass on $sha$via ($conclusion): $url" >&2
    echo "Not lost: the next green CI run on main publishes this version (container.yaml, catch-up). A flake? gh run rerun ${url##*/} --failed" >&2
    exit 1
  fi
  if [[ -n "$parent_run" ]]; then
    read -r pstatus pconclusion purl <<<"$(run_of "$parent_run")"
    if [[ "$pstatus" == completed && "$pconclusion" == success ]]; then
      echo "CI passed on $parent_run, and $sha only bumps the version on top of $parent: $purl"; exit 0
    fi
  fi
  if (( $(date +%s) >= deadline )); then
    echo "No finished CI run on $sha (status: ${status}); nothing is published from an untested commit." >&2; exit 1
  fi
  # Every 15 s once a run is known; slower while none exists, to stay inside the token's API limit.
  if [[ -n "$run_sha" ]]; then sleep 15; else sleep 45; fi
done
