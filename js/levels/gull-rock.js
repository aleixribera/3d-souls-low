'use strict';
// ============================================================================
// Gull Rock: level 0, the tutorial (PLAN S4c; STORY.md "The player")
// ============================================================================
// Pass 313 (Aleix, 2026-12-04: "Rebuild the tutorial, make it one static small arena, and teach everything with dummies,
// make sure the player performs the key action for each step"; docs/level1-rebuild.md "The tutorial"): the yard by your
// hut on Gull Rock, the day Corvel burns across the water. One small sandy yard under the sky, three straw dummies in it,
// your boat moored at the jetty off its east side. No foes. js/course.js runs the steps of js/data/course.js on the
// dummies, each waiting until the player does its move; the last done, the boat's scene plays, her helm opens the chart:
// Corvel; Set sail. Skippable at any moment (`story.skip`: pause, or the button on screen) straight into Corvel.
// Loaded after js/levels/corvel.js (it adds itself to STORY_LEVELS) and before js/data/levels.js.
// The yard's straw dummies (x east, z north): a sparring dummy's slow, told blow (js/data/enemies.js), swung only when a
// step says (`restTime` keeps it still otherwise), its guard cracked by counters (`crackable`) for the Finishing Blow.
// Its figure (pass 315): MODEL_DEFS.strawDummy (js/data/models-enemies.js), a post, a bound straw body, a sack head and a
// wooden practice arm, the arm what swings; the hit box is the sparring dummy's.
// (pass 422, freeflow's tutorial, docs/combat-freeflow.md) two blows, one of each colour, and the sign over its head
// (`signs`, js/signal-signs.js) as a crowd foe shows it: the blue swing a counter turns, the red sweep along the ground
// that only a dash through it or a jump clears (`ground`: anyone in the air is clear). js/course.js picks which it swings.
const STRAW_DUMMY = { ...SPARRING_DUMMY, id: 'strawDummy', name: 'Straw Dummy', model: 'strawDummy', hp: 400, restTime: 9999, crackable: true, signs: true,
  color: 0x8a6438, visual: { skin: 0xc8a466, roughness: 0.95 },
  attacks: [
    { ...SPARRING_DUMMY.attacks[0], signal: 'blue' },
    { id: 'strawSweep', signal: 'red', name: 'Low Sweep', anim: 'sweep', noParry: true, hits: [{ startup: 1.3, active: 0.18 }], recovery: 0.9,
      damage: 8, poise: 10, knock: 2, lunge: 0, range: 3, box: { w: 2.6, h: 0.8, d: 2.4, fwd: 1.2, y: 0.4, ground: true } },
  ] };
TRAINING_DEFS.push(STRAW_DUMMY); ENEMY_BY_ID[STRAW_DUMMY.id] = STRAW_DUMMY;

const GULL_ROCK = (() => {
  const E = Math.PI / 2;
  const SAND = { floor: 0xbc9450, wall: 0xa8804c }, PLANK = { floor: 0x9a6a40, wall: 0x6a4428 };   // (pass 284) sand deeper and warmer
  const r3 = v => Math.round(v * 1000) / 1000;
  const yawOf = a => E - a;                    // a facing along angle a (radians from +x toward +z)
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  // The yard: one uneven outline (counter-clockwise), a crag at its back to the south, boulders along the water, the hut on
  // its north side, the jetty off its east.
  const YARD = [[-4.5, -1], [1, -7], [11, -8], [16.5, -4.5], [16, 3.5], [10.5, 8], [2, 8.5], [-2.5, 5.5]];
  // The jetty, laid out square (west end 4 m into the yard) and turned about its root.
  // JF takes a point of the square layout (the jetty along +x from x 148, your boat on its north side) to the island.
  const JA = -0.2, J0 = [16.3, -0.5], jc = Math.cos(JA), js = Math.sin(JA);
  const JF = (x, z) => { const dx = x - 148; return [r3(J0[0] + dx * jc - z * js), r3(J0[1] + dx * js + z * jc)]; };
  const JF3 = ([x, y, z]) => { const [a, b] = JF(x, z); return [a, y, b]; };
  const JFr = r => { const [cx, cz] = JF((r[0] + r[1]) / 2, (r[2] + r[3]) / 2), hx = (r[1] - r[0]) / 2, hz = (r[3] - r[2]) / 2; return [cx - hx, cx + hx, cz - hz, cz + hz].map(r3); };
  const JFpoly = r => [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]].map(([x, z]) => JF(x, z));
  const JFshot = ({ from, to, look, lookTo, ...o }) => ({ ...o, from: JF3(from), to: JF3(to), look: JF3(look), ...(lookTo ? { lookTo: JF3(lookTo) } : {}) });
  // Each side of the yard: `R` a rail (a low wall), `[h]` the island's rock h m over the floor. The jetty's join opens it.
  const sides = (...k) => ({ edges: k.map(v => Array.isArray(v) ? 'rock' : 'rail'), rockHeight: k.map(v => Array.isArray(v) ? v[0] : null) });
  const R = 'R';
  // The three dummies in the yard's open middle, a few metres apart (two in lock range for switching target), each facing
  // where the player starts.
  const START = [2.5, 0.5], DUMMIES = [[9.5, -1.2], [11.4, 3.0], [7.2, -4.4]];
  const grow = (P, g) => P.map((p, i) => {   // a polygon grown outward by g (each corner along its bisector), the land under it
    const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length];
    const d1 = Math.hypot(p[0] - a[0], p[1] - a[1]), d2 = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const n1 = [(p[1] - a[1]) / d1, -(p[0] - a[0]) / d1], n2 = [(b[1] - p[1]) / d2, -(b[0] - p[0]) / d2];
    const m = [n1[0] + n2[0], n1[1] + n2[1]], l = Math.hypot(...m) || 1, k = g / Math.max(0.5, (m[0] * n1[0] + m[1] * n1[1]) / l);
    return [r3(p[0] + m[0] / l * k), r3(p[1] + m[1] / l * k)];
  });
  const helmAt = JF(153.4, 4.8);   // (pass 362) before her stern house, not inside it (it hid the wheel)
  return {
    id: 'gull-rock', layout: 'rooms', course: true,
    name: 'Gull Rock',
    description: 'Home. Corvel burns across the water. One last drill in the yard, then take your boat.',
    help: 'Skip to Corvel from the pause menu at any time.',
    wallHeight: 6, gateHeight: 3.4, gateThickness: 0.5,
    // Bright and Bold (look C, as Corvel): noon, full colour.
    atmosphere: { background: 0x8ec4f0, fog: 0x8ec4f0, fogDensity: 0.0018,   // (pass 263) fog and mist the sky's blue, not a milky white
      moon: { color: 0xfff0d8, intensity: 3.4, position: [40, 62, -26] }, ambient: { color: 0xa8b4d0, intensity: 1.35 },
      hemi: { sky: 0x9ccaf8, ground: 0x6a4c30, intensity: 0.7 }, exposure: 0.72, rim: 0xfff0c0,   // (pass 276) exposure 0.72: tools/brightness-check.cjs
      grade: { shadowTint: [0.84, 0.9, 1.16], highlightTint: [1.05, 1.0, 0.92], saturation: 1.2 },
      sky: { zenith: 0x2a74d8, sun: 0xfff2c8, sunDir: [0.6, 0.55, -0.2] }, embers: 0, dust: 0.05,
      surface: { moss: 0.1, grime: 0.3 }, banners: [0xc83a2a, 0x2a5ab0] },
    townLook: { plaster: [0xa69a80, 0xf2c45a, 0xec9478, 0x7ab8e0], roof: [0xd0402a, 0x2a5aa8, 0x2a9090],
                timber: [0x4a2a18, 0x5a3420], patterns: ['ends', 'rail'], oriels: 0, dormers: 0.2 },
    start: { x: START[0], z: START[1], yaw: face(START[0], START[1], DUMMIES[0]) },
    walk: [[2.5, 0.5, 0], [6, -2, 0], [13, -2, 0], [6, 5, 0], [14, 0, 0], [22, -2.8, 0]],   // the tools' way (pass 366): round the yard, then the jetty
    // (pass 392, Game.nearSight) walking up to them, the camera turns to her gangway, then her wheel, and holds softly
    sights: [{ id: 'gangway', ...(([x, z]) => ({ x, z }))(JF(156.5, 1.4)), r: 7 }, { id: 'helm', x: helmAt[0], z: helmAt[1], r: 6 }],
    rooms: [
      { id: 'yard', outline: YARD, open: true, ...SAND, railHeight: 0.6, ...sides([0.9], [2.6], [2.4], R, [1.1], R, [0.9], [1.0]) },
      { id: 'jetty', rect: JFr([144, 168, -2, 2]), turn: JA, open: true, unseen: true, ...PLANK, railHeight: 0.6, edges: { n: 'rail', s: 'rail', e: 'rail', w: 'rail' } },
      { id: 'gangway', rect: JFr([155, 158, 1.6, 3.4]), turn: JA, open: true, unseen: true, ...PLANK, railHeight: 0.6, edges: { e: 'rail', w: 'rail' } },
      // Your boat's deck (js/sea-dress.js draws her): her gunwale the rail, her mast a pillar where it stands.
      { id: 'deck', rect: JFr([150, 164, 3, 6.6]), turn: JA, open: true, unseen: true, height: 6, ...PLANK, railHeight: 0.6, edges: { n: 'rail', e: 'rail', s: 'rail', w: 'rail' },
        pillars: [[...JF(158.08, 4.8), 0.8]] },
    ],
    ramps: [],
    houses: houseLine([10.5, 8], [2, 8.5], 6, [8.5], [3.4]).map(H => ({ ...H, y: 0 })),   // your hut
    // Round the yard's edges, its middle kept open for the dummies: your nets and well, crates by the hut, the fish rack
    // and the handcart under the crag, a palm by the jetty.
    props: [
      { kind: 'well', x: -0.6, z: 3.4 }, { kind: 'crates', x: 7.6, z: 6.2, yaw: 0.15 }, { kind: 'rack', x: 2.6, z: -4.6, yaw: 0.6 },
      { kind: 'cart', x: -1.8, z: -1.6, yaw: 1.1 }, { kind: 'palm', x: 14.2, z: 4.4 }, { kind: 'crates', x: 13.8, z: -5.2, yaw: 0.4 },
    ],
    bonfires: [],
    gated: [],
    dispersed: DUMMIES.map(([x, z]) => ({ behavior: 'sparring', enemy: STRAW_DUMMY.id, x, z, yaw: face(x, z, START) })),
    // (pass 422) the course's last step: a dock thug off Corvel's looters, ashore at the jetty's foot, the first real foe
    // (js/data/corvel-kinds.js, the crowd foe Corvel meets the player with), for the combo's takedown
    courseFoe: { enemy: 'cvThug', x: 14.6, z: -2.2, yaw: face(14.6, -2.2, DUMMIES[0]) },
    // The sea round the rock (js/sea-dress.js); Corvel burning on the eastern horizon, the Captain's ship off it.
    harbour: {
      sea: { y: -1.6, shallow: 0x52c8dc, mid: 0x2a92d4, deep: 0x1a5cae, foam: 0xffffff, mark: 0xd8f2ff, marks: 0.35, centre: [20, 0], size: 1400, fade: [120, 520] },
      far: 900,
      land: [{ outline: grow(YARD, 2.5), top: -0.03, kind: 'rock' }],
      decks: [{ room: 'jetty', piles: true, bollards: [[149, -1.6], [167, -1.6], [167, 1.6]].map(([x, z]) => JF(x, z)) }, { room: 'gangway', piles: false }],
      ships: [
        // Your boat at the jetty, her bow out to sea.
        { id: 'sloop', room: 'deck', at: JF(157, 4.8), yaw: yawOf(JA), len: 18, beam: 6, deck: 0.01, mast: 12, hull: 0x7a4426, wale: 0x2a5aa8, trim: 0xf2c45a, castle: 0x9a5430,
          sail: 0xf4ecd8, stripe: 0xd0402a, flag: 0xd0402a, window: 0xf2c45a, spar: 0x6a4428, rope: 0x3a2a1c },
        // The Captain's, burning off Corvel.
        { id: 'captains', at: [390, -40], yaw: -E, len: 34, beam: 9, deck: 1.4, mast: 21, list: 0.12, burning: true,
          hull: 0x3a2418, wale: 0x7a2a1a, trim: 0x3a2418, castle: 0x3a2418, sail: 0x2a2420, flag: 0x2a2420, window: 0xff8a3c, spar: 0x2a1e16, rope: 0x2a1e16 },
      ],
      islands: [[470, 10, 200, 34, 90, 0.18], [-160, -260, 90, 22, 40, 0.4], [60, 300, 70, 18, 30, 0.45], [320, 280, 60, 16, 30, 0.5]],
      // Corvel burning: glows and plumes along its shore.
      fires: [[420, -6, 14, 46], [452, 22, 22, 60], [488, -10, 18, 40], [438, 36, 12, 34]],
      clouds: [[-60, 80, -270, 150, 0], [130, 92, -290, 170, 1], [250, 86, 220, 150, 3], [-120, 80, 160, 130, 2]],
      colors: { wall: 0x9c907a, weed: 0x3e6a4a, coping: 0xb0a48c, rock: 0xc29a6a, rock2: 0xb08458, rock3: 0xd4ae7a, grass: 0x6aa86a,
        plank: 0x9a6a40, plank2: 0x8a5c36, plank3: 0xa8764a, dark: 0x3a2416, pile: 0x5a3a24, beam: 0x6a4428, bollard: 0x3a3430, post: 0x6a4428, rope: 0xc8a870,
        port: 0x2a1c14, boat: 0x7a5434, boatSeat: 0xa8764a, wheel: 0x8a5430, island: 0x3e7a52, islandTop: 0x6aa86a,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    story: {
      par: { time: 300, damage: 200 },
      result: false,     // a tutorial: no rank, the helm opens as the course ends
      skip: 'corvel',    // pause (or the button on screen) goes straight there
      doors: [{ id: 'gr-to-corvel', to: 'corvel', island: 'Corvel', at: [0.58, 0.42] }],
      chart: { here: { name: 'Gull Rock', at: [0.2, 0.56] }, dark: [[0.86, 0.18], [0.9, 0.78], [0.5, 0.86], [0.36, 0.14]] },
      // (pass 362, Aleix: "do that for the tutorial and even more clear") a big halo, a ring pulsing round the wheel and a column of light over it, seen from the yard
      helm: { ship: 'sloop', at: helmAt, trigger: JFpoly([152.4, 154.8, 3.2, 6.4]), glow: 5, ring: 1.3, beam: 10 },
      // Set sail: she pulls away from the jetty and out to sea.
      sail: { id: 'gr-sail', ship: 'sloop', distance: 70, shots: [
        { time: 2.6, from: [152, 3, -4.5], to: [156, 3, -5], look: [157, 2.6, 4.8], lookTo: [166, 2.6, 4.8] },
        { time: 3.2, from: [136, 11, -10], to: [137, 11.5, -9], look: [200, 3, 5], lookTo: [240, 4, 4] },
      ].map(JFshot) },
      cutscenes: [
        // 01: home, and smoke on the horizon; then the yard's dummies, the drill's goal glowing on the first.
        { id: 'gr-opening', at: 'start', then: { goal: [DUMMIES[0][0], 1.2, DUMMIES[0][1]] }, shots: [
          { time: 3.0, from: [5, 3.2, -2], to: [7, 3.6, -1], look: [470, 30, 10], lookTo: [470, 34, 10], line: 'Corvel is burning.' },
          { time: 2.6, from: [1, 3, 5.5], to: [2.5, 2.7, 4.6], look: [DUMMIES[0][0], 1.2, DUMMIES[0][1]], lookTo: [DUMMIES[1][0], 1.2, DUMMIES[1][1]], line: 'One last drill, then the boat.' },
        ] },
        // 02 (the course done): your boat at the jetty, the way aboard (jetty, gangway, deck), then close on her lit helm
        // and its line, then gliding back behind you. (pass 362, Aleix: the level end's glowing wheel, "do that for the
        // tutorial and even more clear": the old shot from the sea side hid the wheel behind her sail.)
        { id: 'gr-boat', at: 'end', then: { goal: JF3([153.4, 2.8, 4.8]) }, shots: [
          { time: 2.6, from: [145, 8.5, -7.5], to: [147, 8, -7], look: [155.5, 0.8, 3], lookTo: [154.5, 1, 4.2] },
          { time: 3.2, glideIn: 1.2, from: [157.4, 2.9, 0.9], to: [156.6, 2.6, 1.5], look: [153.4, 1.4, 4.8], line: 'Take the helm.' },
        ].map(JFshot) },
      ],
    },
  };
})();
STORY_LEVELS.push(GULL_ROCK);
