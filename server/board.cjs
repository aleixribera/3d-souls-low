'use strict';
// The weekly run's board (PLAN.md track B item 8): this week's furthest runs and fastest kills, by the names the party
// played under. No accounts and nothing else: names, the fight reached and seconds (one count, the fight: pass 96). Kept in one JSON file (BOARD_FILE, a
// mounted volume on the home server) so a restart or a container update keeps it; without a file it lives in memory.
// A new week starts an empty board. Every file access is wrapped: a board that cannot be read or written never stops
// the lobby. PLAN R3: it also keeps every party's best run of the week (`parties`, at most PARTIES, never sent), so an
// end screen can say where a run placed, and the week's pool (`pool`: the bosses, modifiers and abilities there were
// when its first run began), so a release mid-week doesn't change that week's run.
const fs = require('node:fs');
const path = require('node:path');

const VERSION = 1, NAMES = 8, NAME = 24, PARTIES = 2000, IDS = 1000;
const whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const cleanNames = list => Array.isArray(list) ? list.filter(n => typeof n === 'string' && n.trim()).slice(0, NAMES).map(n => n.slice(0, NAME)) : [];
const party = names => [...names].sort().join('\n');
const ids = list => Array.isArray(list) && list.length <= IDS && list.every(id => typeof id === 'string' && id.length <= 64) ? [...list] : null;
const cleanPool = p => {
  const out = p && typeof p === 'object' ? { bosses: ids(p.bosses), modifiers: ids(p.modifiers), abilities: ids(p.abilities) } : null;
  return out && out.bosses?.length && out.modifiers && out.abilities?.length ? out : null;
};

// `size`: rows kept per list (C.weekly.board); `bosses`: the ids a kill may name; `weekOf()`: this week's key.
function createBoard({ file = null, size = 3, bosses = [], weekOf }) {
  const known = new Set(bosses);
  const empty = week => ({ week, runs: [], kills: [], parties: [], pool: null });
  let board = empty(weekOf()), warned = false;
  const run = r => r && typeof r === 'object' && whole(r.reached, 1e4) && whole(r.time, 1e7)
    ? { names: cleanNames(r.names), reached: r.reached, time: r.time } : null;   // an older file's `beaten` is dropped
  const kill = k => k && typeof k === 'object' && known.has(k.boss) && whole(k.time, 1e6) ? { boss: k.boss, time: k.time, names: cleanNames(k.names) } : null;
  const better = (a, b) => (a.reached - b.reached || b.time - a.time) > 0;   // run a placed above run b
  const sortRuns = list => list.sort((a, b) => b.reached - a.reached || a.time - b.time);
  const sortKills = list => list.sort((a, b) => a.time - b.time);
  if (file) try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (saved?.version === VERSION && saved.week === board.week) {
      const runs = list => sortRuns((Array.isArray(list) ? list : []).map(run).filter(r => r && r.names.length));
      board.runs = runs(saved.runs).slice(0, size);
      board.kills = sortKills((Array.isArray(saved.kills) ? saved.kills : []).map(kill).filter(k => k && k.names.length)).slice(0, size);
      board.parties = runs(Array.isArray(saved.parties) ? saved.parties : saved.runs).slice(0, PARTIES);   // an older file: its shown runs
      board.pool = cleanPool(saved.pool);
    }
  } catch (e) { if (e.code !== 'ENOENT') console.error('The weekly board could not be read; starting this week empty:', e.message); }
  function save() {
    if (!file) return;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const temp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(temp, JSON.stringify({ version: VERSION, ...board }));
      fs.renameSync(temp, file);   // whole or not at all
      warned = false;
    } catch (e) { if (!warned) console.error('The weekly board could not be saved; it is kept in memory:', e.message); warned = true; }
  }
  // This week's state; a new week clears it.
  function now() {
    const week = weekOf();
    if (board.week !== week) { board = empty(week); save(); }
    return board;
  }
  // This week's board, as everyone sees it.
  const current = () => { const b = now(); return { week: b.week, runs: b.runs, kills: b.kills }; };
  // The pool of `week`'s run: the one kept when that week's first run began, else `offered` (this release's), kept now.
  // Null for another week, or an offer that is no pool.
  function pin(week, offered) {
    const b = now();
    if (week !== b.week) return null;
    if (!b.pool) { b.pool = cleanPool(offered); if (b.pool) save(); }
    return b.pool;
  }
  // Where a run of `week` ({ names, reached, time }) placed among the week's parties, its own party's other runs aside:
  // { place, of } (`of`: the parties this week, its own counted once). Null for another week or a run with no names.
  function placeOf(week, { names, reached, time }) {
    const b = now(), entry = run({ names, reached, time });
    if (week !== b.week || !entry || !entry.names.length) return null;
    const key = party(entry.names), others = b.parties.filter(r => party(r.names) !== key);
    return { place: 1 + others.filter(r => better(r, entry)).length, of: others.length + 1 };
  }
  // A finished weekly run of `week`: the party's names, the fight it reached, its time (s), and its won
  // fights ({ bosses, time }). A run of another week is not counted. A party keeps only its best run, and a boss only
  // its fastest kill (one boss alone; a pair is no fair time). Returns whether the board everyone sees changed.
  function record(week, { names, reached, time, fights = [] }) {
    const b = now(), entry = run({ names, reached, time });
    if (week !== b.week || !entry || !entry.names.length) return false;
    const shown = JSON.stringify(current()), before = JSON.stringify(b), key = party(entry.names);
    for (const list of ['runs', 'parties']) {
      const mine = b[list].find(r => party(r.names) === key);
      if (!mine) b[list].push({ ...entry, names: [...entry.names] });
      else if (better(entry, mine)) Object.assign(mine, entry);
    }
    b.runs = sortRuns(b.runs).slice(0, size); b.parties = sortRuns(b.parties).slice(0, PARTIES);
    for (const f of fights) {
      if (!Array.isArray(f.bosses) || f.bosses.length !== 1) continue;
      const k = kill({ boss: f.bosses[0], time: f.time, names: entry.names });
      if (!k) continue;
      const held = b.kills.find(x => x.boss === k.boss);
      if (!held) b.kills.push(k); else if (k.time < held.time) Object.assign(held, k);
    }
    b.kills = sortKills(b.kills).slice(0, size);
    if (JSON.stringify(b) !== before) save();
    return JSON.stringify(current()) !== shown;
  }
  return { current, record, pin, placeOf };
}
module.exports = { createBoard };
