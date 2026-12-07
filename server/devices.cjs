'use strict';
// The phone's device reports (PLAN.md item 9d, "Real-device numbers"): a phone playing the game sends its frame rate,
// graphics preset, errors, OS version and safe-area insets (js/device-report.js). Live debugging an iPhone needs a Mac,
// so these are how the loop sees a real device: `node tools/devices.cjs` reads them like the replays.
// - In: POST /api/device on the public port, from the game's own page (same origin), a small JSON body. Every field is
//   checked and cut to size here; anything else is dropped. No name, no address and nothing stored on the phone: a
//   report's `session` is a random id for one page load.
// - Kept: the newest `keep` reports, in memory and one JSON line each in `file` (DEVICE_FILE; beside BOARD_FILE on the
//   home server), so an update keeps them. Without a file they live until the next restart.
// - Out: GET /api/devices?since=<ms> on the replay door only (tailnet), never on the public port.
const fs = require('node:fs');
const { ArenaNet: { config: C } } = require('../src/game/net-protocol.js');
const D = C.device;

const text = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : null;
const num = (v, lo, hi, digits = 1) => typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 10 ** digits) / 10 ** digits : null;
const bool = v => typeof v === 'boolean' ? v : null;
const box = (v, keys, hi) => v && typeof v === 'object' ? Object.fromEntries(keys.map(k => [k, num(v[k], 0, hi)])) : null;
const MODES = new Set(['rush', 'practice', 'story', 'level', 'menu']);

// One report as the server keeps it, or null when it is not one.
function clean(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const session = text(r.session, 24);
  if (!session || !/^[a-z0-9]{8,24}$/i.test(session)) return null;
  const fps = r.fps && typeof r.fps === 'object' ? r.fps : {};
  const errors = Array.isArray(r.errors) ? r.errors.slice(0, D.errors).map(e => text(e, 200)).filter(Boolean) : [];
  return {
    session, seq: num(r.seq, 0, 999, 0), version: text(r.version, 24), build: text(r.build, 24),
    os: text(r.os, 32), ua: text(r.ua, 240), standalone: bool(r.standalone), touch: bool(r.touch),
    preset: text(r.preset, 16), graphics: text(r.graphics, 16), gpu: text(r.gpu, 80),
    cores: num(r.cores, 0, 256, 0), memory: num(r.memory, 0, 1024),
    screen: box(r.screen, ['w', 'h', 'dpr'], 10000), viewport: box(r.viewport, ['w', 'h'], 10000),
    insets: box(r.insets, ['t', 'r', 'b', 'l'], 1000),
    mode: MODES.has(r.mode) ? r.mode : null, play: num(r.play, 0, 86400),
    fps: { avg: num(fps.avg, 0, 1000), low: num(fps.low, 0, 1000), worst: num(fps.worst, 0, 60000), frames: num(fps.frames, 0, 1e8, 0) },
    errorCount: num(r.errorCount, 0, 1e6, 0), errors,
  };
}

function createDevices({ file = null, now = Date.now } = {}) {
  let reports = [];   // oldest first, each { at, ...clean }
  const recent = new Map();   // address|session -> last report's time (ms): phones sharing a home's address don't clash
  const perAddress = new Map();   // address -> reports this hour
  let hour = { start: 0, count: 0 }, lines = 0;
  if (file) {
    try {
      for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        try { const r = JSON.parse(line); if (r && typeof r.at === 'number') reports.push(r); } catch { /* a torn last line */ }
      }
      lines = reports.length; reports = reports.slice(-D.keep);
    } catch (e) { if (e.code !== 'ENOENT') console.error('Device reports could not be read: ' + e.message); }
  }
  // The file grows a line a report and is rewritten to the newest `keep` once it holds twice that.
  function persist(r) {
    if (!file) return;
    try {
      if (++lines > 2 * D.keep) { fs.writeFileSync(file + '.tmp', reports.map(x => JSON.stringify(x)).join('\n') + '\n'); fs.renameSync(file + '.tmp', file); lines = reports.length; }
      else fs.appendFileSync(file, JSON.stringify(r) + '\n');
    } catch (e) { console.error('Device report not saved: ' + e.message); }
  }
  // 'ok', or why it was refused: 'bad' (not a report), 'soon' (this page sent one under `gap` s ago), 'full' (the hour's
  // `perHour` in all or `perAddress` from one address).
  function add(body, address = null) {
    const r = clean(body);
    if (!r) return 'bad';
    const t = now();
    const key = address && address + '|' + r.session;
    if (key && t - (recent.get(key) || -Infinity) < D.gap * 1000) return 'soon';
    if (t - hour.start >= 3600e3) { hour = { start: t, count: 0 }; perAddress.clear(); }
    if (hour.count >= D.perHour || address && (perAddress.get(address) || 0) >= D.perAddress) return 'full';
    hour.count++;
    if (address) {
      perAddress.set(address, (perAddress.get(address) || 0) + 1);
      recent.set(key, t); if (recent.size > 4096) for (const [k, at] of recent) if (t - at >= D.gap * 1000) recent.delete(k);
    }
    const entry = { at: t, ...r };
    reports.push(entry); if (reports.length > D.keep) reports.shift();
    persist(entry);
    return 'ok';
  }
  return { add, list: (since = 0) => reports.filter(r => r.at >= since), clean, get size() { return reports.length; } };
}

// POST /api/device on the public port: the game's own page only, JSON, under `maxBody` bytes. 204 when kept.
function deviceDoor(devices, address) {
  return (req, res) => {
    let origin; try { origin = new URL(req.headers.origin).host; } catch { origin = null; }
    if (origin !== req.headers.host || !/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) { res.writeHead(403).end(); return; }
    let size = 0; const chunks = [];
    req.on('error', () => {});   // a phone gone mid-upload
    req.on('data', c => {
      size += c.length;
      if (size <= D.maxBody) { chunks.push(c); return; }
      if (!res.headersSent) res.writeHead(413, { Connection: 'close' }).end();
      req.destroy();
    });
    req.on('end', () => {
      if (size > D.maxBody) return;
      let body; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { res.writeHead(400).end(); return; }
      const result = devices.add(body, address);
      res.writeHead({ ok: 204, bad: 400, soon: 429, full: 429 }[result], { 'Cache-Control': 'no-store' }).end();
    });
  };
}

module.exports = { createDevices, deviceDoor, clean };
