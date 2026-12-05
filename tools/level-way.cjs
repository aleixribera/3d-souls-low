'use strict';
// A level's way and fights, read from its own data (pass 366, PLAN S5: every island gets the tools for free), for the
// tools that walk or fight a Story level: tools/camera-walk.cjs, tools/glitch-sweep.cjs, tools/fresh-play.cjs.
// Run in the page (page.evaluate(fights) / page.evaluate(way)), with the level loaded. Nothing here names a level.

// Each fight (a gated zone), in the level's order: where a player walks into it [x, z, floor y, facing], its first foe's
// post, whether it holds the level's boss (`story.boss`), and whether it is his entrance: a boss fight a scene casts
// (`story.cutscenes[].cast`; he holds until it plays, Brann's on his deck). A foe's intro scene casts a fight too: not an entrance.
// The way in: the zone's `approach` if it has one, else 12 m from its first foe toward the way out of the fight before
// (that zone's `way`, else its checkpoint, else its first foe's post; the first fight: the level's start), facing him.
function fights() {
  const L = Game.level, G = L.gated || [], cast = new Set(((L.story && L.story.cutscenes) || []).map(c => c.cast).filter(Boolean));
  const post = g => { const z = Game.zones.find(q => q.id === g.id), a = z && z.actors[0]; return a ? a.home : null; };
  const out = [];
  G.forEach((g, i) => {
    const a = post(g); if (!a) return;
    const y = a.y || 0, boss = !!(L.story && g.enemies.some(m => m.enemy === L.story.boss)), base = { id: g.id, post: [a.x, a.z, y], boss, entrance: boss && cast.has(g.id) };
    if (g.approach) { out.push({ ...base, at: [g.approach[0], g.approach[1], y, g.approach[2]] }); return; }
    const before = i ? G[i - 1] : null, e = before ? (before.way || before.checkpoint || post(before)) : L.start;
    const dx = e.x - a.x, dz = e.z - a.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, 12) / d, x = a.x + dx * k, z = a.z + dz * k;
    out.push({ ...base, at: [x, z, y, Math.atan2(a.x - x, a.z - z)] });
  });
  return out;
}

// The way across: the level's `walk` if it has one ([x, z] or [x, z, floor y]); else its start, then each fight's way in
// and its first foe's post, in order (a fight's ground walked through), then the helm (`story.helm`) if it has one.
function way() {
  const L = Game.level;
  if (L.walk) return L.walk.map(q => [q[0], q[1], q[2] ?? null]);
  const pts = [[L.start.x, L.start.z, L.start.y ?? null]];   // no y: the floor under it (pass 388: 0 put Hushfall's start, on a 2 m headland, under its floor)
  for (const f of window.__levelFights()) pts.push([f.at[0], f.at[1], f.at[2]], f.post);
  const H = L.story && L.story.helm; if (H) pts.push([H.at[0], H.at[1], null]);
  return pts;
}

// Installs both in the page: window.__levelFights() and window.__levelWay().
const install = page => page.evaluate(`window.__levelFights = ${fights}; window.__levelWay = ${way};`);
// The command line with `--name value` joined to `--name=value` for the named flags (both spellings work).
const args = (list, valued) => list.reduce((o, a, i) => {
  if (i && valued.some(n => list[i - 1] === `--${n}`) && !a.startsWith('--')) o[o.length - 1] += '=' + a; else o.push(a);
  return o;
}, []);
module.exports = { install, args };
