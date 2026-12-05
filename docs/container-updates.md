# How the server updates

The game runs on the home server as the published image `ghcr.io/aleixribera/3d-souls-low:latest`, in the stack
`/opt/homelab/stacks/combat-arena` (host port 3080, public at https://aleix.tailfef0f7.ts.net:8443/).

- **Publishing:** pushing a `v*` tag runs `.github/workflows/container.yaml`. While its gate (`tools/ci-gate.sh`)
  waits for green CI, a second job builds the image, smoke-tests it and stages it as `:sha-<commit>`; once green,
  `publish` points `latest` and the version tag at it.
- **Catch-up:** a tag whose own CI run went red (someone else's break, a flake) is not lost. Every green CI run on main
  also starts `container.yaml` (`workflow_run`); when that commit's `VERSION` is newer than `latest` and the version's
  tag run failed, it builds and publishes that commit. So the fix of a red main carries the waiting release out; to
  hurry a flake, `gh run rerun <ci run> --failed`. Why: v7.286.0-v7.300.0 lost 11 of 14 releases to red runs on their
  commits, and players waited for the next release each time (pass 318).
- **Updating:** the homelab's own tool, `hl` (`hl-games.timer`), pulls `latest` every minute while the lobby is
  empty and holds it while anyone is in. Its settings live in the homelab project (`homelab.toml`,
  `[stacks.combat-arena]`, `update = "when-empty"`, which reads `/api/lobby`). The game ships no updater of its own.
- **The weekly board:** the server keeps it in `BOARD_FILE` (`/data/weekly-board.json`); the stack mounts
  `/opt/homelab/data/combat-arena` there, so updates keep it.
- **Players:** a page left open on an older build shows "New version — Reload" on the title and in pause.
- **By hand**, on the server: `cd /opt/homelab/stacks/combat-arena && docker compose pull && docker compose up -d`.
- **Pin or roll back:** set `GAME_IMAGE=ghcr.io/aleixribera/3d-souls-low:v<version>` in the stack's `.env`, then pull
  and up; remove the line to follow `latest` again.
- **Build from source** (a full checkout): `docker compose -f compose.yaml -f compose.source.yaml up -d --build`.

## Tag to players: the timeline

Measured from `gh run view --json jobs` (pass 302, 2026-12-04).

| Step | Before | After |
|---|---|---|
| CI on the release commit (13 jobs; queued behind up to 6 other main runs, 20 runners) | 8-13 min, 20+ queued | skipped when the release only bumps the version on a commit CI passed (`tools/version-only.cjs`) |
| Gate notices green (polled every 60 s / 15 s) | 0-1 min | 0-15 s |
| Build, smoke-test, push the multi-arch image (after the gate / during it) | 1.5 min | 0 (staged already); retag ~20 s |
| Homelab pulls `latest` (`hl-games.timer`, 3 min / 1 min, lobby empty) | 0-3 min | 0-1 min |
| **Tag to players** | 25+ min (v7.296.0), 15 min (v7.290.0) | see the release below |

Other main pushes now share one CI group (one run going, the newest waiting), and a push holding a release keeps
its own run, so a release no longer queues behind every pass's push.

**The fast route:** push the code first and let its CI run; cut the release (`node tools/release.cjs`) as its own push
on top. The gate then publishes as soon as the code's run is green, without the release's own run. A release pushed
in the same push as its code still waits for that full CI run (~8-13 min): that run is the floor for untested code.
