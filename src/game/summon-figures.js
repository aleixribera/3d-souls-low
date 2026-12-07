// Moved from js/summon-figures.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { angDiff, ease } from './helpers.js';
import { CONFIG } from './config.js';
import { IDLE_STYLES, lookup } from './registries.js';
import { events } from './events.js';
import { world } from './world.js';
import { scene } from './scene.js';
import { Rig } from './rig.js';
import { applyKeyPose, phaseSpan, poseAttackKeys } from './attack-anim.js';
import { summonStart, summonStep } from './abilities.js';
import { groundFx, pooledFx, spawnBurst } from './fx.js';
import { VIS, reducedMotion, visuals } from './visuals.js';
import { clamp01 } from './hud.js';
import { Game } from './game.js';
import { effectSlots } from './effect-slots.js';
import { ultraFx } from './ultra-fx.js';
import { effectLighting } from './effect-lighting.js';
import { summonBeasts } from './summon-beasts.js';
import { late } from './late.js';
// ============================================================================
// The Stone Guardian and the Lancer of Ash, drawn (pass 62): drawing only. The summons themselves (where they stand,
// their blows, the boss they draw) are the engine's (js/abilities.js); this listens to their `abilityPower` events, the
// server's for everyone online.
// ============================================================================
// Each is its own Blender model (the kind's `model`: the guardian since pass 78, tools/blender/guardian.py; the lancer
// since pass 80, tools/blender/lancer_of_ash.py), each of its material slots in its own colour of the summon's shader
// (`slots`) and its `glows` lit. Each strikes with its own `moves` (pass 81; before it, an enemy's attack), taken in turn
// by the blow's number, so online every client draws the same one: the wind-up played before each blow the engine
// lands, its key poses on the summon's own clock, then the strike, the impact (`impact`) and the recovery. The guard
// pose fades out through the wind-up and back in through the recovery, so nothing snaps.
// The guardian is lit stone with a cold glowing rim: it rises out of the floor where it will stand (`floor`), holds its
// tower shield up, bashes and slams with it, and plants it with a strike of its fist as it draws the boss (pass 141: no
// sword). The lancer is ash and charred plate with cinders of blue light in it: it forms from the feet up at the arena's
// edge on its holder's side (the engine's summonStart), a glowing seam climbing it, holds a breath (`hold`), charges
// across, and thrusts. Both crumble or burn away from the head down. Four of each in the pool (one a player), made at attach and
// warmed like the rest; nothing allocated per frame.
// Summons III (pass 147): the Ronin Shade is ink (`ink`: its cloth a dark, nearly opaque ghost under a hard blue rim,
// its blade and hat light), and turns its drawn boss's first blow aside (the engine's `parry` word: its `deflect` pose and
// a star of light at the blade). The Puppet Knight drops from the dark (CONFIG.abilities.summons.puppet.drop m) on lines
// of light (`strings`), the sixth to its holder's hand while it arrives, every move snapped through (outBack). A large
// one (`see`) thins by a dither while it stands between the camera and its boss (summonBeasts.see).
const summonFigures = (() => {
  const KINDS = ['guardian', 'lancer', 'archer', 'ronin', 'puppet'], pool = [];
  const vertex = `
    #include <common>
    #include <skinning_pars_vertex>
    varying vec3 vN; varying vec3 vV; varying float vY; varying vec2 vUv;
    void main() {
      vUv = uv;
      #include <skinbase_vertex>
      #include <beginnormal_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 world = modelMatrix * vec4(transformed, 1.0), mv = viewMatrix * world;
      vN = normalize(normalMatrix * objectNormal); vV = -mv.xyz; vY = world.y;
      gl_Position = projectionMatrix * mv;
    }`;
  // uSolid 1: lit stone under a glowing rim; 0: a ghost of light, bright at its edges. The part past the cut (above it,
  // uFrom 1; below it, uFrom -1) isn't there, and the line it is cut at glows. uGlow 1: a slot of light (a rune, an eye).
  // uMap: the model's own texture for that slot (its carving and cracks), its brightness only; uHasMap 0 for none.
  // uInk 1: ink (the ronin): its slot's colour flat, a hard rim of uColor, nearly opaque; its slots of light white-hot.
  // uSee under 1: a dither leaves out that much of it (see summonBeasts.see).
  const fragment = `
    uniform vec3 uColor; uniform vec3 uCore; uniform vec3 uStone; uniform float uSolid; uniform float uOpacity; uniform float uCut;
    uniform float uFrom; uniform float uTime; uniform float uBoost; uniform float uRim; uniform float uBody; uniform float uFlicker;
    uniform float uGlow; uniform sampler2D uMap; uniform float uHasMap; uniform float uInk; uniform float uSee;
    varying vec3 vN; varying vec3 vV; varying float vY; varying vec2 vUv;
    void main() {
      float edge = (vY - uCut) * uFrom;
      if (edge > 0.0) discard;
      if (uSee < 0.99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > uSee) discard;
      vec3 n = normalize(vN);
      float rim = pow(1.0 - abs(dot(n, normalize(vV))), 2.2);
      float flick = 1.0 + uFlicker * sin(uTime * 11.0 + vY * 13.0) * sin(uTime * 6.1 - vY * 5.3);
      float seam = smoothstep(-0.18, 0.0, edge);
      if (uInk > 0.5) {
        float hard = step(0.55 - 0.08 * (flick - 1.0), rim);
        vec3 c = mix(mix(uStone, uColor * uBoost, hard), uCore * uBoost, max(uGlow, step(-0.04, edge)));
        gl_FragColor = vec4(c, uOpacity * mix(0.82, 1.0, max(hard, uGlow)));
      } else if (uSolid > 0.5) {
        float lit = 0.3 + 0.7 * max(dot(n, normalize(vec3(0.35, 0.85, 0.4))), 0.0);
        float tone = mix(1.0, 2.2 * dot(texture2D(uMap, vUv).rgb, vec3(0.3, 0.59, 0.11)), uHasMap);
        vec3 c = uStone * lit * tone + mix(uColor, uCore, seam) * (pow(rim, 1.6) * uRim + seam * 1.6) * flick * uBoost;
        c = mix(c, mix(uColor, uCore, 0.6) * (1.3 + 0.5 * rim) * flick * uBoost, uGlow);
        gl_FragColor = vec4(c, 1.0);
      } else {
        vec3 c = mix(uColor, uCore, rim * 0.55 + seam) * (uBody + rim * uRim) * flick * uBoost;
        gl_FragColor = vec4(c, uOpacity * (0.3 + 0.7 * rim + seam));
      }
    }`;
  // One material per slot colour: `shared` holds the uniforms every slot of one summon moves together (the cut, the rise,
  // the strike's glow), so drawing sets them once.
  function material(F, shared, stone, glow, map = null) {
    return new THREE.ShaderMaterial({
      uniforms: { ...shared, uStone: { value: new THREE.Color(stone) }, uGlow: { value: glow ? 1 : 0 }, uMap: { value: map }, uHasMap: { value: map ? 1 : 0 } },
      vertexShader: vertex, fragmentShader: fragment, transparent: !F.solid, depthWrite: !!(F.solid || F.ink),
      blending: F.solid || F.ink ? THREE.NormalBlending : THREE.AdditiveBlending });
  }
  function make(kind) {
    const F = VIS.abilityFx[kind];
    const rig = new Rig({ scale: F.scale, bulk: F.bulk ?? 1, model: F.model });
    const shared = { uColor: { value: new THREE.Color(F.color) }, uCore: { value: new THREE.Color(F.core) }, uSolid: { value: F.solid ? 1 : 0 },
      uOpacity: { value: 0 }, uCut: { value: 0 }, uFrom: { value: 1 }, uTime: { value: 0 }, uBoost: { value: 1 }, uRim: { value: F.rim },
      uBody: { value: F.body }, uFlicker: { value: F.flicker }, uInk: { value: F.ink ? 1 : 0 }, uSee: { value: 1 } };
    const mat = material(F, shared, F.stone ?? 0, false), bySlot = new Map();   // each mesh of a model: its slot's material
    if (F.slots) for (const meshes of [rig.slotMeshes, rig.weaponSlotMeshes]) for (const slot in meshes || {}) {
      const glow = (F.glows || []).includes(slot), own = meshes[slot].material;
      bySlot.set(meshes[slot], material(F, shared, glow ? 0 : F.slots[slot], glow, !glow && own && own.map || null));
    }
    rig.root.traverse(o => {
      o.userData.warmUp = true;
      if (o.isMesh) { o.material = bySlot.get(o) || mat; o.castShadow = !!F.solid; o.receiveShadow = false; o.renderOrder = F.solid ? 0 : 2; }
      else if (o.isSprite || o.isPoints) o.visible = false;   // a glint, an aura, embers: not on a summon
    });
    rig.root.visible = rig.shadow.visible = false;
    let strings = null;   // a puppet's lines of light: head, wrists and knees up into the dark, and one to its holder
    if (F.strings) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STRINGS.length * 6 + 6), 3));
      strings = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: F.core, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      strings.frustumCulled = false; strings.visible = false; strings.renderOrder = 3; strings.userData.warmUp = true; scene.add(strings);
    }
    const tied = strings ? STRINGS.map(([bone, down]) => [rig[bone] || rig.head, down]) : null;   // each string's bone
    return { kind, F, rig, mat, strings, tied, moves: F.moves.map(timed), m: null, n: 0, mn: 0, landed: true, hop: 0, parry: Infinity, see: 1, dropped: true,
      body: null, enemy: null, enemies: null, x: 0, y: 0, z: 0, yaw: 0, left: 0, time: 1, every: 1, speed: 0, phase: 0,
      ac: Infinity, rate: 1, next: Infinity, cry: Infinity, boost: 0, mote: 0, gone: false, guarded: Object.keys(F.guard).length > 0 };
  }
  // A move with its timeline's marks: where the blow starts (`activeAt`), where it ends (`strikeEnd`) and its last moment.
  function timed(a) {
    const activeAt = phaseSpan(a, 'active', 0)[0], last = a.hits.length - 1;
    return { a, activeAt, strikeEnd: phaseSpan(a, 'follow', last)[0], end: phaseSpan(a, 'recovery', last)[0] + a.recovery };
  }
  const moveFor = (f, n) => f.moves[(Math.max(1, n) - 1) % f.moves.length];   // blow n's move: in turn, the same for everyone
  // How much of the guard pose shows: all of it at rest, none from the end of the wind-up to the end of the follow-through.
  function guardWeight(f) {
    if (f.ac === Infinity) return 1;
    const M = f.m;
    if (f.ac < M.activeAt) return 1 - ease(f.ac / M.activeAt);
    if (f.ac < M.strikeEnd) return 0;
    return ease((f.ac - M.strikeEnd) / Math.max(1e-3, M.end - M.strikeEnd));
  }
  // A leap's height at this point of the move: up through the wind-up, down through the strike.
  function hopAt(f) {
    const M = f.m, h = M && M.a.hop;
    if (!h || f.ac === Infinity) return 0;
    if (f.ac < M.activeAt) return h * Math.sin(Math.PI / 2 * ease(f.ac / M.activeAt));
    const p = (f.ac - M.activeAt) / Math.max(1e-3, M.a.hits[0].active);
    return p >= 1 ? 0 : h * (1 - p * p);
  }
  const at = { x: 0, y: 0, z: 0 };
  // A puppet's strings: from each of these bones (offset down its own length, in its own frame) straight up.
  const STRINGS = [['head', 0.2], ['elbowL', -0.26], ['elbowR', -0.26], ['kneeL', -0.05], ['kneeR', -0.05]], SV = new THREE.Vector3();
  const near = (x, z) => Game.player && Math.hypot(Game.player.x - x, Game.player.z - z) < VIS.abilityFx.near;
  const light = (p, color, k, range) => effectLighting.flash(p, color, k * (reducedMotion() ? 0.5 : 1), range);
  function ground(x, z, y) { const g = world.groundAt(x, z, y + 0.5); return Number.isFinite(g) ? g : y; }
  const mine = d => pool.find(f => f.kind === d.then && f.body && f.body === d.body);
  // The enemy it fights: the one it was called on while it lives, else the nearest live one to its holder.
  function foe(f, b) {
    if (f.enemy && f.enemy.alive() && Game.enemies.includes(f.enemy)) return f.enemy;
    let best = CONFIG.abilities.summons.near, e = null;
    for (const o of Game.enemies) if (o.alive()) { const dd = Math.hypot(o.x - b.x, o.z - b.z); if (dd < best) { best = dd; e = o; } }
    return (f.enemy = e);
  }
  function call(d) {
    let f = mine(d);
    const F = VIS.abilityFx[d.then], K = CONFIG.abilities.summons[d.then], renew = !!f && f.left > F.fade;   // one fading away comes again fresh, as the engine's does
    f = f || pool.find(q => q.kind === d.then && !q.body) || pool.filter(q => q.kind === d.then).reduce((p, q) => (p.left < q.left ? p : q));
    f.body = d.body; f.enemy = d.enemy || null; f.left = d.v.time; f.every = d.v.every; f.enemies = Game.enemies; f.spread = d.spread || 0;   // its own place beside another holder's (spreadFor)
    if (renew) { f.time = d.v.time + F.rise; f.gone = false; return; }   // up already: it stays up
    f.time = d.v.time; f.gone = false; f.ac = f.cry = f.next = f.parry = Infinity; f.speed = 0; f.boost = 0; f.m = null; f.n = f.mn = 0; f.landed = true; f.hop = 0;
    f.dropped = !K.drop; f.see = 1;
    const from = d.body || d;
    f.x = from.x; f.z = from.z; f.yaw = d.body ? d.body.yaw || 0 : 0;
    if (K.rises) summonStep(f, foe(f, from), d.body, 60);   // it comes up where it will stand
    else summonStart(f, foe(f, from), d.body);              // a lancer forms far off and charges in
    f.y = ground(f.x, f.z, from.y);
    at.x = f.x; at.y = f.y + 0.5; at.z = f.z;
    groundFx.ring(f.x, f.z, F.solid ? 2.2 : 1.5, F.color, 0.8, f.y); spawnBurst(at, F.burst);
    if (F.solid) ultraFx.sparkBurst(at, 22, 'lunar', [0, 1, 0], 0.7, 0.8);
    ultraFx.moteBurst(at, 36, F.color, { r: 0.6, speed: 0.9, lift: 2, life: [0.6, 1.3], up: 1 }); light(at, F.color, 8, 10);
    if (near(f.x, f.z)) Game.addShake(F.shake[0], F.shake[1]);
  }
  // A blow lands (the engine's `strike`, its number n): its move's wind-up, if it wasn't already under way for this blow,
  // is caught up in `catchUp` s, and the blow is drawn as the strike begins.
  const CATCH_UP = 0.1, HOLD = 0.25;
  function strike(d) {
    const f = mine(d);
    if (!f) return;
    const off = Math.hypot(d.x - f.x, d.z - f.z);
    if (off > 2.5) { f.x = d.x; f.z = d.z; }   // the engine's place, at once if it is far off
    if (d.enemy) f.enemy = d.enemy;
    f.n = d.strike || f.n + 1; f.next = f.every;
    if (f.mn === f.n && f.ac !== Infinity && f.ac < f.m.strikeEnd) {   // this blow's move is under way
      if (f.ac < f.m.activeAt) f.rate = Math.max(1, (f.m.activeAt - f.ac) / CATCH_UP);
      return;
    }
    f.m = moveFor(f, f.n); f.mn = f.n; f.ac = 0; f.landed = false; f.rate = f.m.activeAt / CATCH_UP;
  }
  // The blow meets the enemy as the strike begins: a flash where it lands on the enemy's side facing it, and the move's
  // impact on the floor before the summon.
  function land(f) {
    f.landed = true; f.boost = 1;
    const e = f.enemy, F = f.F, I = f.m.a.impact;
    if (I) {
      const s = Math.sin(f.yaw), c = Math.cos(f.yaw), x = f.x + s * I.ahead, z = f.z + c * I.ahead, y = ground(x, z, f.y);
      groundFx.spawn(x, z, I, y); groundFx.ring(x, z, I.ring * 0.7, F.color, 0.6, y);
      if (I.chunks) ultraFx.chunkBurst(x, y, z, I.chunks, 0.8);
      at.x = x; at.y = y + 0.2; at.z = z; light(at, F.color, 5, 7);
      if (I.shake && near(f.x, f.z)) Game.addShake(F.shake[0] * I.shake, F.shake[1] * I.shake);
    }
    if (!e || !e.alive() || F.shoots) return;   // an archer's blow is its arrow (arrows below)
    const dx = f.x - e.x, dz = f.z - e.z, l = Math.hypot(dx, dz) || 1, r = (e.radius || 1) * 0.85;
    at.x = e.x + dx / l * r; at.y = e.y + Math.min(1.2, (e.height || 1.8) * 0.5); at.z = e.z + dz / l * r;
    ultraFx.sparkBurst(at, 14, 'lunar', [dx / l, 0.3, dz / l], 0.5, 0.8);
    ultraFx.moteBurst(at, 10, F.color, { r: 0.2, speed: 2, lift: 0.5, life: [0.3, 0.6] });
    spawnBurst(at, F.hitBurst); light(at, F.color, 4, 6);
  }
  // It draws the boss's eye: its challenge pose, a ring round its feet and a flare at its chest.
  function cry(d) {
    const f = mine(d);
    if (!f) return;
    f.cry = 0; f.boost = 1.4; if (d.enemy) f.enemy = d.enemy;
    const F = f.F;
    at.x = f.x; at.y = f.y + 1.4; at.z = f.z;
    groundFx.ring(f.x, f.z, 2.8, F.color, 0.75, f.y); ultraFx.flare(at, F.color, 2.2);
    ultraFx.moteBurst(at, 24, F.color, { r: 0.4, speed: 1.4, lift: 2, life: [0.5, 1.1], up: 1 }); light(at, F.color, 6, 9);
    if (F.solid && near(f.x, f.z)) Game.addShake(F.shake[0] * 0.6, F.shake[1] * 0.6);
  }
  // The ronin turns its drawn boss's first blow aside: its deflect pose, a star of light and sparks at its blade.
  function deflect(d) {
    const f = mine(d);
    if (!f) return;
    const F = f.F, s = Math.sin(f.yaw), c = Math.cos(f.yaw);
    f.parry = 0; f.boost = 1.6;
    at.x = f.x + s * 0.55; at.y = f.y + 1.55 * F.scale; at.z = f.z + c * 0.55;
    const st = STAR.find(o => o.age === Infinity) || STAR[0];
    st.age = 0; st.size = F.star; st.s.position.set(at.x, at.y, at.z); st.s.material.rotation = Math.random() * 1.5; st.s.visible = true;
    ultraFx.sparkBurst(at, 18, 'lunar', [s, 0.5, c], 0.7, 0.8); spawnBurst(at, F.hitBurst); light(at, F.core, 6, 8);
    if (near(f.x, f.z)) Game.addShake(F.shake[0] * 0.8, F.shake[1] * 0.8);
  }
  // A puppet lands from its drop: dust and a ring where its feet meet the floor.
  function touchDown(f) {
    f.dropped = true;
    groundFx.ring(f.x, f.z, 1.6, f.F.color, 0.6, f.y); at.x = f.x; at.y = f.y + 0.2; at.z = f.z;
    ultraFx.moteBurst(at, 14, 0x9a958c, { r: 0.6, speed: 1.2, lift: 0.6, life: [0.4, 0.9], up: 0.4 });
    if (near(f.x, f.z)) Game.addShake(f.F.shake[0] * 0.7, f.F.shake[1] * 0.7);
  }
  // Its strings this frame: the five from its limbs straight up `strings` m, and while it arrives one more from its
  // head to its holder's hand, fading as it lands.
  function string(f, b, rising, fading) {
    const L = f.strings, pos = L.geometry.attributes.position, a = pos.array, r = f.rig, top = f.F.strings;
    r.root.updateMatrixWorld(true);
    let i = 0;
    for (let k = 0; k < f.tied.length; k++) {
      SV.set(0, f.tied[k][1], 0); f.tied[k][0].localToWorld(SV);
      a[i++] = SV.x; a[i++] = SV.y; a[i++] = SV.z; a[i++] = SV.x; a[i++] = SV.y + top; a[i++] = SV.z;
    }
    const tie = rising < 1 && b ? 1 : 0;
    SV.set(0, 0.2, 0); r.head.localToWorld(SV);
    a[i++] = SV.x; a[i++] = SV.y; a[i++] = SV.z;
    a[i++] = tie ? b.x : SV.x; a[i++] = tie ? (b.y || 0) + 1.3 : SV.y; a[i++] = tie ? b.z : SV.z;
    pos.needsUpdate = true;
    L.material.opacity = 0.55 * Math.min(1, rising * 4) * fading * f.see; L.visible = true;
  }
  const MOTES = { r: 0.35, speed: 0.4, lift: 1.4, life: [0.4, 0.9], up: 1, size: 0.8 };
  function pose(f, dt, now) {
    const r = f.rig, F = f.F, run = clamp01(f.speed / 4);
    // The next blow's wind-up starts its own length before the blow is due, once the last move is in its recovery. It
    // holds at the end of the wind-up until the engine lands the blow (a whiff if that is `HOLD` s overdue). None while
    // it is going, or with no enemy left to strike.
    if ((f.ac === Infinity || f.ac >= f.m.strikeEnd) && f.mn <= f.n && f.next <= moveFor(f, f.n + 1).activeAt && f.next > 0.05
      && f.left > f.next + F.fade && f.enemy && f.enemy.alive()) {
      f.m = moveFor(f, f.n + 1); f.mn = f.n + 1; f.ac = Math.max(0, f.m.activeAt - f.next); f.rate = 1; f.landed = false;
    }
    if (f.ac !== Infinity) {
      const M = f.m, due = f.mn <= f.n;
      f.ac += dt * (f.ac < M.activeAt ? f.rate : 1);
      if (!due && f.ac >= M.activeAt && f.next > -HOLD) f.ac = M.activeAt - 1e-4;
      if (due && !f.landed && f.ac >= M.activeAt) land(f);
      if (f.ac >= M.end) f.ac = Infinity;
    }
    // Its stance (walking, or its idle and guard) gives way to a move as the wind-up builds and comes back in the recovery.
    const w = guardWeight(f);
    r.reset();
    if (run > 0.05) {
      const bow = F.shoots && r.armL.rotation.x;   // an archer's bow arm keeps its posture (the walk swings it from hanging)
      f.phase += dt * (4 + f.speed * 1.2); r.walk(f.phase, 0.55 * run * w);
      if (F.shoots) r.armL.rotation.x = bow;
    }
    else lookup(IDLE_STYLES, F.idle || 'none', 'idle style', 'none')(r, now * 0.9 + f.x, w);
    if (f.ac !== Infinity) poseAttackKeys(r, f.m.a, f.ac);
    f.hop = hopAt(f);
    if (f.guarded) applyKeyPose(r, F.guard, w);
    if (f.cry !== Infinity) {
      f.cry += dt;
      if (f.cry > F.cryTime) f.cry = Infinity; else applyKeyPose(r, F.cry, Math.sin(Math.PI * Math.min(1, f.cry / F.cryTime)));
    }
    if (f.parry !== Infinity) {   // the deflect: snapped up, held, eased back
      f.parry += dt;
      if (f.parry > F.deflectTime) f.parry = Infinity; else applyKeyPose(r, F.deflect, Math.min(1, f.parry * 12) * (1 - Math.max(0, (f.parry / F.deflectTime - 0.6) / 0.4)));
    }
    if (r.grip) r.holdHaft(1);
  }
  function draw() {
    const dt = effectSlots.dt(), now = effectSlots.time(), A = CONFIG.abilities.summons;
    flyArrows(dt);
    for (const f of pool) {
      if (!f.body) continue;
      const b = f.body, alive = b.alive ? b.alive() : true, F = f.F, K = A[f.kind];
      if (alive) f.left -= dt; else f.left = Math.min(f.left, F.fade);
      if (f.left <= 0 || f.enemies !== Game.enemies) { f.body = null; f.rig.root.visible = f.rig.shadow.visible = false; if (f.strings) f.strings.visible = false; continue; }   // a new fight ends it too
      const e = foe(f, b), x0 = f.x, z0 = f.z, yaw0 = f.yaw;
      if (K.rises || f.time - f.left > (K.hold ?? A.arrive * 0.5)) summonStep(f, e, alive ? b : null, dt);   // a runner forms first
      const moved = Math.hypot(f.x - x0, f.z - z0) / Math.max(dt, 1e-4);
      f.speed += (moved - f.speed) * (1 - Math.exp(-8 * dt));
      f.yaw = yaw0 + angDiff(f.yaw, yaw0) * (1 - Math.exp(-F.turn * dt));
      f.y += (ground(f.x, f.z, e ? e.y : b.y) - f.y) * (1 - Math.exp(-12 * dt));
      f.next -= dt;
      f.boost = Math.max(0, f.boost - dt / F.strikeGlow);
      pose(f, dt, now);
      const rising = clamp01((f.time - f.left) / F.rise), fading = clamp01(f.left / F.fade), tall = K.height + 0.3, u = f.mat.uniforms;
      let lift = 0;
      if (K.drop && rising < 1) lift = K.drop * (1 - rising) * (1 - rising);   // a puppet drops from the dark
      if (!f.dropped && rising >= 1) touchDown(f);
      if (fading < 1) { u.uFrom.value = 1; u.uCut.value = f.y - 0.1 + (tall + 0.4) * fading; }   // crumbling or burning away from the head down
      else if (F.floor) { lift = -tall * (1 - rising) * (1 - rising); u.uFrom.value = -1; u.uCut.value = f.y; }   // stone rises out of the floor
      else { u.uFrom.value = 1; u.uCut.value = rising < 1 && !K.drop ? f.y - 0.1 + (tall + 0.4) * rising : f.y + 99; }   // it forms from the feet up (a crest or a raised spear over its height too)
      f.see += (summonBeasts.see(f.x, f.z, e, F.see) - f.see) * (1 - Math.exp(-8 * dt)); u.uSee.value = f.see;
      u.uOpacity.value = 0.92 * Math.min(1, rising * 3); u.uTime.value = now; u.uBoost.value = 1 + f.boost * F.strikeBoost;
      if (fading < 1 && !f.gone) { f.gone = true; at.x = f.x; at.y = f.y + 1; at.z = f.z; spawnBurst(at, F.burst); ultraFx.moteBurst(at, 30, F.color, { r: 0.5, speed: 0.9, lift: 2, life: [0.5, 1.1], up: 1 }); }
      if ((f.mote -= dt) <= 0) { f.mote = F.motes; at.x = f.x; at.y = f.y + 0.3 + Math.random() * K.height * 0.8; at.z = f.z; ultraFx.moteBurst(at, 2, F.color, MOTES); }
      const r = f.rig;
      r.place(f.x, f.y + lift + f.hop, f.z, f.yaw, F.solid && fading >= 1 ? f.y : -Infinity);
      r.warnGlow.visible = false; if (r.tellGlows) for (const n in r.tellGlows) r.tellGlows[n].visible = false;
      r.root.visible = true;
      if (f.strings) string(f, alive ? b : null, rising, fading);
    }
  }
  // ---- The archer's arrows (pass 144): each loosed at the engine's `flight` word from its right hand, flying straight
  // with a slight arc for `flight` s, a trail of motes behind; it lands with the engine's `land` word in a star of light.
  const ARROWS = 12, arrows = [], A0 = new THREE.Vector3(), A1 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let arrowAt = 0, STAR = null;
  function makeArrows() {
    const geo = new THREE.CylinderGeometry(0.018, 0.018, 1, 5, 1); geo.rotateX(Math.PI / 2);   // along z, so lookAt aims it
    const head = new THREE.ConeGeometry(0.05, 0.16, 5, 1); head.rotateX(Math.PI / 2); head.translate(0, 0, 0.55);
    const core = new THREE.MeshBasicMaterial({ color: 0xf2f6fa, toneMapped: false }), rim = new THREE.MeshBasicMaterial({ color: 0x0b0d12, side: THREE.BackSide });
    for (let i = 0; i < ARROWS; i++) {
      const g = new THREE.Group();
      for (const [geom, m, s] of [[geo, core, 1], [head, core, 1], [geo, rim, 1.8], [head, rim, 1.25]]) { const o = new THREE.Mesh(geom, m); o.scale.set(s, s, 1); g.add(o); }
      g.visible = false; g.userData.warmUp = true; scene.add(g);   // warmed as a body (visuals.warmUp), not a pooled effect (it has no one material)
      arrows.push({ g, e: null, t: Infinity, T: 1, x: 0, y: 0, z: 0, trail: 0 });
    }
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), star = (r0, r1, col) => { x.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = i % 2 ? r0 : r1; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.closePath(); x.fillStyle = col; x.fill(); };
    star(9, 31, '#0b0d12'); star(7, 26, '#8fb8dc'); star(4, 15, '#f2f6fa');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    STAR = [];
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); s.renderOrder = 14; s.visible = false; scene.add(s); pooledFx.push(s); STAR.push({ s, age: Infinity }); }
  }
  const chestOf = (e, p) => { p.x = e.x; p.y = e.y + Math.min(1.3, (e.height || 1.8) * 0.55); p.z = e.z; return p; };
  function loose(d) {
    const f = mine(d), e = d.enemy;
    if (!f || !e) return;
    const q = arrows[arrowAt++ % ARROWS], s = Math.sin(f.yaw), c = Math.cos(f.yaw), K = f.F.scale;
    q.e = e; q.t = 0; q.T = Math.max(0.05, d.flight); q.trail = 0;
    q.x = f.x + s * 0.35 * K - c * 0.1 * K; q.y = f.y + 1.45 * K; q.z = f.z + c * 0.35 * K + s * 0.1 * K;   // from the drawn hand by the jaw
    q.g.position.set(q.x, q.y, q.z); q.g.visible = true;
  }
  function hit(d) {
    const e = d.enemy;
    if (!e) return;
    for (const q of arrows) if (q.e === e && q.t !== Infinity && q.t >= q.T * 0.5) { q.t = Infinity; q.g.visible = false; break; }   // the arrow that landed
    const F = VIS.abilityFx.archer, p = chestOf(e, at), st = STAR.find(o => o.age === Infinity) || STAR[0];
    st.age = 0; st.size = F.star; st.s.position.set(p.x, p.y, p.z); st.s.material.rotation = Math.random() * 1.5; st.s.visible = true;
    ultraFx.sparkBurst(p, 6, 'lunar', [0, 0.4, 0], 0.4, 0.5); spawnBurst(p, F.hitBurst); light(p, F.color, 2.5, 5);
  }
  function flyArrows(dt) {
    const F = VIS.abilityFx.archer;
    for (const q of arrows) {
      if (q.t === Infinity) continue;
      q.t += dt;
      const e = q.e;
      if (!e || !e.alive() || q.t > q.T + 0.15) { q.t = Infinity; q.g.visible = false; continue; }
      const p = Math.min(1, q.t / q.T), to = chestOf(e, at);
      A0.set(q.x + (to.x - q.x) * p, q.y + (to.y - q.y) * p + Math.sin(Math.PI * p) * 0.25, q.z + (to.z - q.z) * p);
      A1.set(to.x, to.y, to.z);
      q.g.position.copy(A0); q.g.up.copy(UP); q.g.lookAt(A1); q.g.scale.set(1, 1, F.arrow);
      if ((q.trail -= dt) <= 0) { q.trail = F.trail; ultraFx.moteBurst(A0, 1, F.color, TRAIL); }
    }
    for (const o of STAR || []) {
      if (o.age === Infinity) continue;
      o.age += dt; const p = o.age / 0.3;
      if (p >= 1) { o.age = Infinity; o.s.visible = false; continue; }
      o.s.scale.setScalar((o.size || F.star) * (0.6 + 0.4 * Math.min(1, p * 4))); o.s.material.opacity = 1 - p * p;
    }
  }
  const TRAIL = { r: 0.04, speed: 0.1, lift: 0.1, life: [0.2, 0.4], up: 0, size: 0.6 };
  events.on('abilityPower', d => {
    if (!KINDS.includes(d.then)) return;
    if (d.land) { if (VIS.abilityFx[d.then].shoots) hit(d); return; }   // an arrow lands (the loose was its strike)
    if (d.parry) { deflect(d); return; }   // before the call below: a parry is no new summon
    if (d.draw) cry(d);
    else if (d.strike) { strike(d); if (d.flight !== undefined && VIS.abilityFx[d.then].shoots) loose(d); }
    else call(d);
  });
  function clear() {
    for (const f of pool) { f.body = null; f.rig.root.visible = f.rig.shadow.visible = false; if (f.strings) f.strings.visible = false; }
    for (const q of arrows) { q.t = Infinity; q.g.visible = false; }
    for (const o of STAR || []) { o.age = Infinity; o.s.visible = false; }
  }
  return {
    attach() { if (!pool.length) { makeArrows(); for (const k of KINDS) for (let i = 0; i < 4; i++) pool.push(make(k)); } Game.renderHooks.push(draw); visuals.hooks.clear.push(clear); },
    // The model lab's view (js/model-lab.js): `kind`'s move i, t s into it (past its end, standing guard). Returns its hop.
    poseAt(r, kind, i, t, now) {
      const F = VIS.abilityFx[kind], m = timed(F.moves[i]), f = { F, m, ac: t < m.end ? t : Infinity };
      const w = guardWeight(f);
      r.reset(); lookup(IDLE_STYLES, F.idle || 'none', 'idle style', 'none')(r, now * 0.9, w);
      if (f.ac !== Infinity) poseAttackKeys(r, m.a, f.ac);
      if (Object.keys(F.guard).length) applyKeyPose(r, F.guard, w);
      return hopAt(f);
    },
    clear, info: () => pool.filter(f => f.body).map(f => ({ kind: f.kind, x: f.x, z: f.z, speed: f.speed, striking: f.ac !== Infinity, move: f.ac !== Infinity ? f.m.a.pose : null, n: f.n, hop: f.hop, cry: f.cry !== Infinity,
      parry: f.parry !== Infinity, see: f.see, strings: !!(f.strings && f.strings.visible) })),
  };
})();

late.register({ get summonFigures() { return summonFigures; } });
export { summonFigures };
