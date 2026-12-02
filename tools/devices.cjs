#!/usr/bin/env node
'use strict';
// The phones' device reports (PLAN.md item 9d; server/devices.cjs, js/device-report.js), read from the home server's
// replay door (127.0.0.1:3082 there, over ssh) like tools/replays.cjs. One block per page load: the device, how it
// ran (frame rate over the play, its worst minute's 1% low), errors, and whether it meets PLAN item 9's speed line
// (60 fps on Normal on the iPhone; read 55+ as 60, a display's vsync wobbles).
//   node tools/devices.cjs [--days 7] [--json]
//   node tools/devices.cjs --url http://127.0.0.1:<door port>   (a local server, e.g. tools/device-report-check.cjs)
const { execFileSync } = require('node:child_process');

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const days = Number(opt('--days')) || 7, since = Date.now() - days * 86400000, url = opt('--url');

async function load() {
  if (url) return (await fetch(`${url}/api/devices?since=${since}`)).json();
  try {
    return JSON.parse(execFileSync('ssh', ['homelab', `curl -s --max-time 10 'http://127.0.0.1:3082/api/devices?since=${since}'`], { encoding: 'utf8', timeout: 30000 }));
  } catch (e) { console.error('The home server did not answer: ' + e.message.split('\n')[0]); process.exit(1); }
}

(async () => {
  const { reports = [] } = await load();
  if (args.includes('--json')) { console.log(JSON.stringify(reports, null, 1)); return; }
  const pages = new Map();
  for (const r of reports) { if (!pages.has(r.session)) pages.set(r.session, []); pages.get(r.session).push(r); }
  console.log(`${reports.length} report${reports.length === 1 ? '' : 's'} from ${pages.size} page load${pages.size === 1 ? '' : 's'} in the last ${days} days.`);
  for (const list of pages.values()) {
    const a = list[0], z = list[list.length - 1];
    const play = list.reduce((s, r) => s + (r.play || 0), 0), frames = list.reduce((s, r) => s + (r.fps.frames || 0), 0);
    const avg = play ? list.reduce((s, r) => s + (r.fps.avg || 0) * (r.play || 0), 0) / play : 0;
    const low = Math.min(...list.map(r => r.fps.low ?? Infinity)), worst = Math.max(...list.map(r => r.fps.worst || 0));
    const errs = list.reduce((s, r) => s + (r.errorCount || 0), 0), msgs = [...new Set(list.flatMap(r => r.errors || []))];
    const modes = [...new Set(list.map(r => r.mode).filter(Boolean))].join(', ');
    const ins = z.insets ? `${z.insets.t}/${z.insets.r}/${z.insets.b}/${z.insets.l}` : '?';
    const meets = z.preset === 'normal' && avg >= 55 ? 'meets the 60 fps line' : `below the line (${z.preset}, ${avg.toFixed(0)} fps)`;
    console.log(`\n${new Date(a.at).toISOString().slice(0, 16).replace('T', ' ')} ${z.version || '?'} ${z.os || 'unknown OS'}${z.standalone ? ', home screen' : ', browser'}${z.touch ? ', touch' : ''}`);
    console.log(`  ${z.gpu || 'GPU ?'}, ${z.preset} (${z.graphics}), screen ${z.screen?.w}x${z.screen?.h} @${z.screen?.dpr}x, viewport ${z.viewport?.w}x${z.viewport?.h}, insets t/r/b/l ${ins}`);
    console.log(`  ${Math.round(play)} s of ${modes || 'play'} in ${list.length} report${list.length === 1 ? '' : 's'}: ${avg.toFixed(1)} fps average, 1% low ${Number.isFinite(low) ? low.toFixed(0) : '?'}, worst frame ${worst.toFixed(0)} ms, ${frames} frames; ${meets}`);
    if (errs) console.log(`  ${errs} error${errs === 1 ? '' : 's'}: ${msgs.join(' | ')}`);
  }
})();
