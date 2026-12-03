'use strict';
// A Story level's top-down plan, drawn from its data alone: no browser, no WebGL, seconds to run (pass 264, PLAN S4:
// "each island sketched whole first, fights placed in it"). The cheap first form of a level, judged before it is built
// or dressed, and the same drawing for any rooms level so two can be set side by side (Corvel beside the Burning Town:
// "could this be another level reskinned?").
//   node tools/corvel-plan.cjs [levelId ...]      (default: corvel burning-town)
// Writes docs/scorecard/now/<id>-plan.jpg for each, and corvel-plan-pair.jpg (the first two side by side, unlabelled
// A and B, for a judge). Drawn: the sea and the land (harbour.land), every floor shaded by its height (lighter higher),
// stairs hatched, houses as roofs (burning ones red-ringed), props as dots, each fight's ground dashed with its number
// in the order you meet them, every foe a letter with a tick toward its facing (T Torchboy, B Brute, R Roof Rat, C the
// boss), checkpoints as diamonds, the way from the start through the fights, and each fight's `why` in a list.
// Needs ffmpeg with librsvg (it turns the SVG into a JPEG).
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { engineContext } = require('../server/headless.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['corvel', 'burning-town'];
const ctx = engineContext();
const levels = vm.runInContext('ALL_LEVELS', ctx), turned = vm.runInContext('turnedCorners', ctx);
const W = 1400, H = 1000, PAD = 30, LIST = 330;
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;');
const hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
const polyOf = R => R.outline ? R.outline : R.rect ? turned(R.rect, R.turn || 0) : null;
const area = P => P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const centroid = P => { const a = area(P) || 1e-9; let x = 0, z = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], k = p[0] * q[1] - q[0] * p[1]; x += (p[0] + q[0]) * k; z += (p[1] + q[1]) * k; }); return [x / (6 * a), z / (6 * a)]; };
const trigPolys = t => Array.isArray(t[0]) && Array.isArray(t[0][0]) ? t.map(r => polyOf({ outline: r }))   // a list of outlines
  : Array.isArray(t[0]) && typeof t[0][0] === 'number' && t[0].length === 2 ? [t]                              // one outline
  : Array.isArray(t[0]) ? t.map(r => turned(r, 0)) : [turned(t, 0)];                                           // rects

function draw(L) {
  const rooms = L.rooms || [], ramps = L.ramps || [], houses = L.houses || [];
  const pts = [...rooms, ...ramps, ...houses].flatMap(R => polyOf(R) || []);
  const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
  const x0 = Math.min(...xs) - 12, x1 = Math.max(...xs) + 12, z0 = Math.min(...zs) - 12, z1 = Math.max(...zs) + 12;
  const k = Math.min((W - LIST - PAD * 2) / (x1 - x0), (H - PAD * 2) / (z1 - z0));
  const X = x => PAD + (x - x0) * k, Y = z => H - PAD - (z - z0) * k;   // north up
  const P = poly => poly.map(([x, z]) => `${X(x).toFixed(1)},${Y(z).toFixed(1)}`).join(' ');
  const ys = [...rooms.map(R => R.y || 0), ...ramps.flatMap(R => [R.from, R.to])], ylo = Math.min(...ys), yhi = Math.max(...ys, ylo + 1);
  const shade = y => { const t = (y - ylo) / (yhi - ylo); const c = [Math.round(120 + 110 * t), Math.round(108 + 104 * t), Math.round(92 + 92 * t)]; return `rgb(${c.join(',')})`; };
  const s = [];
  s.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Georgia, serif">`);
  s.push(`<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#d8cfbe"/><line x1="0" y1="0" x2="0" y2="6" stroke="#6a5a48" stroke-width="2"/></pattern></defs>`);
  const H_ = L.harbour;
  s.push(`<rect width="${W}" height="${H}" fill="${H_ ? '#3a8fd0' : '#2a2420'}"/>`);
  if (H_) for (const l of H_.land) { const p = polyOf(l); if (p) s.push(`<polygon points="${P(p)}" fill="${l.top < 1 ? '#b8ac98' : l.top < 5 ? '#b89a72' : l.top < 9 ? '#c4a67c' : '#d2b688'}" stroke="#7a6248" stroke-width="1"/>`); }
  if (H_) for (const d of H_.decks || []) { const R = rooms.find(r => r.id === d.room); if (R) s.push(`<polygon points="${P(polyOf(R))}" fill="#a8764a" stroke="#5a3a24" stroke-width="1.5"/>`); }
  for (const R of rooms.filter(R => !(H_ && (H_.decks || []).some(d => d.room === R.id)))) {
    const p = polyOf(R); if (!p) continue;
    s.push(`<polygon points="${P(p)}" fill="${R.dim ? '#5a4c40' : shade(R.y || 0)}" stroke="#3a3028" stroke-width="1.6"/>`);
  }
  for (const R of ramps) s.push(`<polygon points="${P(polyOf(R))}" fill="url(#hatch)" stroke="#3a3028" stroke-width="1.2"/>`);
  if (H_) for (const sh of H_.ships || []) {   // a ship as a hull outline along her yaw
    const a = Math.PI / 2 - sh.yaw, c = Math.cos(a), sn = Math.sin(a), hl = sh.len / 2, hb = sh.beam / 2;
    const hullPts = [[-hl, -hb], [hl * 0.7, -hb], [hl, 0], [hl * 0.7, hb], [-hl, hb]].map(([u, v]) => [sh.at[0] + u * c - v * sn, sh.at[1] + u * sn + v * c]);
    s.push(`<polygon points="${P(hullPts)}" fill="${sh.burning ? '#3a2418' : '#7a4426'}" stroke="${sh.burning ? '#ff8a3c' : '#f2c45a'}" stroke-width="2.5"/>`);
  }
  const roofs = (L.townLook && L.townLook.roof) || [0x8a4a3a];
  houses.forEach((Hs, i) => {
    const p = turned(Hs.rect, Hs.turn || 0);
    s.push(`<polygon points="${P(p)}" fill="${Hs.kind === 'tower' ? '#6a6a7a' : hex(roofs[i % roofs.length])}" stroke="${Hs.burning ? '#ff5a1a' : '#2a201a'}" stroke-width="${Hs.burning ? 2.4 : 1}"/>`);
  });
  const kicks = ((L.kit && L.kit.kickables) || L.kickables || []).map(k => ({ x: k.at[0], z: k.at[1] }));   // barrels are props too
  for (const Pr of [...(L.props || []), ...kicks]) s.push(`<rect x="${(X(Pr.x) - 3).toFixed(1)}" y="${(Y(Pr.z) - 3).toFixed(1)}" width="6" height="6" fill="#f4ecd8" stroke="#2a201a" stroke-width="1"/>`);
  // The fights, in order: their ground, number, foes, checkpoint; the way through them.
  const gated = L.gated || [], letter = id => ({ torchboy: 'T', pillagerBrute: 'B', roofRat: 'R' }[id] || (L.story && id === L.story.boss ? 'C' : id[0].toUpperCase()));
  const way = [[L.start.x, L.start.z]];
  gated.forEach((g, i) => {
    const polys = trigPolys(g.trigger), c = centroid(polys[0]);
    way.push(c);
    if (g.gate && typeof g.gate.x === 'number') way.push([g.gate.x, g.gate.z]);   // out through its gate: the way as walked
    for (const p of polys) s.push(`<polygon points="${P(p)}" fill="rgba(200,40,30,0.13)" stroke="#c8281e" stroke-width="2.2" stroke-dasharray="7 5"/>`);
  });
  s.push(`<polyline points="${P(way)}" fill="none" stroke="#14110d" stroke-width="7" stroke-linejoin="round" opacity="0.8"/>`);
  s.push(`<polyline points="${P(way)}" fill="none" stroke="#f2c45a" stroke-width="3" stroke-dasharray="8 6" stroke-linejoin="round"/>`);
  s.push(`<circle cx="${X(L.start.x)}" cy="${Y(L.start.z)}" r="7" fill="#2a5aa8" stroke="#fff" stroke-width="2"/>`);
  gated.forEach((g, i) => {
    const c = centroid(trigPolys(g.trigger)[0]);
    for (const m of g.enemies || []) {
      const sp = m.spawn, x = X(sp.x), y = Y(sp.z), tx = x + Math.sin(sp.yaw) * 13, ty = y - Math.cos(sp.yaw) * 13;
      s.push(`<line x1="${x}" y1="${y}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="#14110d" stroke-width="3"/>`);
      s.push(`<circle cx="${x}" cy="${y}" r="8" fill="${letter(m.enemy) === 'C' ? '#f2c45a' : '#f08a3a'}" stroke="#14110d" stroke-width="1.5"/>`);
      s.push(`<text x="${x}" y="${y + 4}" font-size="11" font-weight="700" text-anchor="middle" fill="#14110d">${letter(m.enemy)}</text>`);
    }
    if (g.checkpoint) { const x = X(g.checkpoint.x), y = Y(g.checkpoint.z); s.push(`<polygon points="${x},${y - 9} ${x + 9},${y} ${x},${y + 9} ${x - 9},${y}" fill="#5ad0f0" stroke="#14110d" stroke-width="1.5"/>`); }
    s.push(`<circle cx="${X(c[0])}" cy="${Y(c[1])}" r="13" fill="#c8281e" stroke="#fff" stroke-width="2"/><text x="${X(c[0])}" y="${Y(c[1]) + 5}" font-size="15" font-weight="700" text-anchor="middle" fill="#fff">${i + 1}</text>`);
  });
  for (const d of L.dispersed || []) {
    const x = X(d.x), y = Y(d.z);
    s.push(`<circle cx="${x}" cy="${y}" r="7" fill="#d84a8a" stroke="#14110d" stroke-width="1.5"/><text x="${x}" y="${y + 4}" font-size="10" font-weight="700" text-anchor="middle" fill="#14110d">${letter(d.enemy)}</text>`);
  }
  // The list: what each fight is.
  const lx = W - LIST + 10;
  s.push(`<rect x="${W - LIST}" y="0" width="${LIST}" height="${H}" fill="#1c1814"/>`);
  s.push(`<text x="${lx}" y="34" font-size="20" font-weight="700" fill="#f2e6c8">${esc(L.name)}</text>`);
  s.push(`<text x="${lx}" y="56" font-size="12" fill="#c8bca4">Top down, north up. Lighter floors stand higher.</text>`);
  let y = 84;
  const wrap = (t, n) => { const w = t.split(' '), lines = ['']; for (const x of w) { if ((lines[lines.length - 1] + ' ' + x).length > n) lines.push(x); else lines[lines.length - 1] += (lines[lines.length - 1] ? ' ' : '') + x; } return lines; };
  gated.forEach((g, i) => {
    const foes = (g.enemies || []).map(m => letter(m.enemy)).join(' ');
    for (const [j, line] of wrap(`${i + 1}. ${g.why || g.id} [${foes}]${g.checkpoint ? ' (checkpoint)' : ''}`, 44).entries()) { s.push(`<text x="${lx + (j ? 16 : 0)}" y="${y}" font-size="13" fill="#f2e6c8">${esc(line)}</text>`); y += 17; }
    y += 6;
  });
  y += 8;
  for (const t of ['T Torchboy, B Brute, R Roof Rat, C the boss;', 'a tick shows facing. Pink: a lookout.', 'Dashed red: a fight\'s ground. Blue diamond:', 'a checkpoint. Blue dot: the start.', 'Hatched: stairs. Dots: props.', 'Red-ringed roofs: burning.'])
    { s.push(`<text x="${lx}" y="${y}" font-size="12" fill="#c8bca4">${esc(t)}</text>`); y += 16; }
  s.push('</svg>');
  return s.join('\n');
}

fs.mkdirSync(out, { recursive: true });
const made = [];
for (const id of ids) {
  const L = levels.find(l => l.id === id);
  if (!L) throw new Error(`no level "${id}"`);
  const svg = path.join(out, `${id}-plan.svg`), jpg = path.join(out, `${id}-plan.jpg`);
  fs.writeFileSync(svg, draw(L));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', svg, '-q:v', '3', jpg]);
  fs.rmSync(svg);
  made.push(jpg); console.log(jpg);
}
if (made.length >= 2) {   // the first two side by side, for a judge
  const pair = path.join(out, 'corvel-plan-pair.jpg');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', made[0], '-i', made[1], '-filter_complex', 'hstack=inputs=2', '-q:v', '3', pair]);
  console.log(pair);
}
