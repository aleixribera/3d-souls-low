'use strict';
// Corvel's foes stand where the place explains them and never hide one another in a shot (pass 364, Aleix's note 7,
// docs/story/aleix-play-2026-12-05.md: "be careful where you spawn your enemies ... some cinematics are a bit weird
// because one might stand in front of the other").
//  - Room: every foe of every fight stands on its zone's floor with at least its body's width plus CLEAR m between it
//    and any wall, house, rail or prop: never jammed into a wall or a stall.
//  - The way in: seen from where the player walks in (the spot's `from`), no foe of a fight stands in front of a special
//    (one figure within the other's width on the line from the player to it); thugs may stand behind thugs (pass 426).
//  - The scene shots: in every shot of every scene that frames a foe (Brann's entrance; pass 455 cut the fights' intros), on the line from the
//    camera to its subject no other foe's figure stands (sampled at the shot's start, middle and end).
const assert = require('node:assert/strict');
const { createSimulation } = require('../server/headless.cjs');
const sim = createSimulation(), g = name => sim.inspect().Game.update.constructor('return ' + name)();
const ALL_LEVELS = g('ALL_LEVELS'), terrainFor = g('terrainFor'), ENEMY_BY_ID = g('ENEMY_BY_ID'), statureHeight = g('statureHeight');
const L = ALL_LEVELS.find(l => l.id === 'corvel'), T = terrainFor(L);
const CLEAR = 0.6, problems = [];
const figure = m => {
  const d = ENEMY_BY_ID[m.enemy];
  return { id: `${m.enemy} ${m.i + 1} of ${m.zone}`, kind: m.enemy, zone: m.zone, x: m.spawn.x, z: m.spawn.z, y: T.floorY(m.spawn.x, m.spawn.z, (m.spawn.y ?? 0) + 0.5),
    r: (d.bodyRadius ?? d.radius) + (d.lean || 0) * 0.5, h: statureHeight(d.model) * d.scale };
};
const foes = L.gated.flatMap(z => z.enemies.map((m, i) => figure({ ...m, zone: z.id, i })));   // i: its place in the fight's list (CORVEL_FOES)

// Room: off every wall and prop
for (const f of foes) {
  for (const s of T.solids) {
    if (s.y1 <= f.y + 0.3 || s.y0 >= f.y + f.h) continue;   // under its feet (a kerb it stands over) or over its head
    const dx = Math.max(s.x0 - f.x, 0, f.x - s.x1), dz = Math.max(s.z0 - f.z, 0, f.z - s.z1), d = Math.hypot(dx, dz);
    if (d < f.r + CLEAR) { problems.push(`${f.id} at (${f.x}, ${f.z}) stands ${(d - f.r).toFixed(2)} m off a ${s.kind || 'solid'} [${[s.x0, s.x1, s.z0, s.z1].map(v => v.toFixed(1))}]`); break; }
  }
}

// A segment from eye `a` to point `b` ([x, y, z]) passing through figure `o` (a standing cylinder), short of `b` by `stop` m.
const hides = (a, b, o, stop) => {
  const L3 = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  for (let i = 0; i <= 60; i++) {
    const t = i / 60 * Math.max(0, 1 - stop / L3), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
    if (Math.hypot(x - o.x, z - o.z) < o.r && y > o.y && y < o.y + o.h) return true;
  }
  return false;
};

// The scene shots
const lerp3 = (p, q, t) => p.map((v, i) => v + ((q || p)[i] - v) * t);
let shots = 0;
for (const S of L.story.cutscenes) {
  if (!S.cast) continue;
  const cast = foes.filter(f => f.zone === S.cast);
  S.shots.forEach((sh, k) => {
    if (!sh.from || !sh.look) return;
    const look0 = sh.look, subject = cast.reduce((b, f) => !b || Math.hypot(f.x - look0[0], f.z - look0[2]) < Math.hypot(b.x - look0[0], b.z - look0[2]) ? f : b, null);
    if (!subject) return;
    for (const t of [0, 0.5, 1]) {
      shots++;
      const eye = lerp3(sh.from, sh.to, t);
      for (const o of foes) {
        if (o === subject || Math.hypot(o.x - subject.x, o.z - subject.z) > 30) continue;
        // its head, its chest and its feet: each seen past every other figure
        for (const hy of [0.9, 0.55, 0.15]) {
          const p = [subject.x, subject.y + subject.h * hy, subject.z];
          if (hides(eye, p, o, subject.r)) { problems.push(`${S.id} shot ${k} at ${t}: ${o.id} hides ${subject.id} (${hy === 0.9 ? 'head' : hy === 0.55 ? 'chest' : 'feet'})`); return; }
        }
      }
    }
  });
}
assert.ok(shots >= 6, `scene shots checked: ${shots}`);   // Brann's entrance, two shots at three times each

// The way in: a fight of several seen from 12 m out toward where the player comes from (the glitch sweep's start)
for (const [i, z] of L.gated.entries()) {
  const mine = foes.filter(f => f.zone === z.id);
  if (mine.length < 2) continue;
  const prev = i ? L.gated[i - 1].way : L.start, a = mine[0], dx = prev.x - a.x, dz = prev.z - a.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, 12) / d;
  const eye = [a.x + dx * k, a.y + 1.7, a.z + dz * k];
  // (pass 426, freeflow crowds) a thug behind a thug is a crowd; a special (no `crowdFoe`) is never hidden
  for (const s of mine) if (!ENEMY_BY_ID[s.kind].crowdFoe) for (const o of mine) if (o !== s && hides(eye, [s.x, s.y + s.h * 0.55, s.z], o, s.r))
    problems.push(`${z.id}: from the way in, ${o.id} stands in front of ${s.id}`);
}
assert.deepEqual(problems, [], `Corvel placement:\n  ${problems.join('\n  ')}`);
console.log(`corvel-placement: ${foes.length} foes, ${shots} shot samples, all clear`);
