// Moved from js/validate.js by tools/migrate/to-modules.mjs.
import { BAKED } from './baked/store.js';
import { boxHas, canParryAttack, canParryHit, clamp, inArea, inPoly, inRect, isPoly, lerp, obWorld, polyDist, rectAnd, turnedBox } from './helpers.js';
import { CONFIG, VERSION } from './config.js';
import { ArenaNet } from './net-protocol.js';
import { EDGES, EDGE_KINDS, LEVEL_LAYOUTS, gatedEntries, houseBase, houseFaces, houseHeight, inRegion, terrainFor, trapRoom } from './terrain.js';
import { ACTION_ALIASES } from './data/actions.js';
import { ITEMS, PLAYER_DEF } from './data/player.js';
import { BOT_PROFILES } from './data/bots.js';
import { ABILITIES, ABILITY_BY_ID, ABILITY_SHARES, ABILITY_UNITS, STORY_ABILITIES } from './data/abilities.js';
import { CRATES, CRATE_MIN, cratePool } from './data/crates.js';
import { LESSONS, LESSON_TRIGGERS, MARK_LINES } from './data/lessons.js';
import { TEST_DEFS } from './data/test-enemies.js';
import { SPARRING_DRILLS } from './data/sparring.js';
import { COURSE_SAIL, COURSE_STEPS } from './data/course.js';
import { ENEMY_BY_ID, ENEMY_DEFS, TRAINING_DEFS, isBossDef } from './data/enemies.js';
import { PROP_KINDS, propBoxes } from './data/props.js';
import { MENU_SCENES } from './data/menu-scenes.js';
import { STYLE_DEFS } from './data/styles.js';
import { TEXTURE_DEFS, TEXTURE_SETTINGS } from './data/textures.js';
import { MODEL_DEFS, MODEL_VARIANTS } from './data/models.js';
import { ANIM_SETTINGS } from './data/animations.js';
import { ATTACK_POSES } from './data/attack-poses.js';
import { BOSS_FX, BOSS_FX_IMPACTS, FX_ELEMENTS } from './data/boss-fx.js';
import { RUSH, RUSH_MODIFIER_BY_ID } from './data/rush.js';
import { SHOWCASE } from './data/showcase.js';
import { ARENA } from './levels/arena.js';
import { BOSS_BATTLE_ARENA, BOSS_TEAMS } from './data/boss-battle.js';
import { CORVEL_FOES } from './levels/corvel-foes.js';
import { ALL_LEVELS } from './data/levels.js';
import { LOBBY_INTROS } from './data/lobby-intros.js';
import { CHANGELOG } from './data/changelog.js';
import { BEHAVIORS, PS } from './states.js';
import { ANIMS, IDLE_STYLES, OFFHANDS, WEAPONS } from './registries.js';
import { late } from './late.js';
// ============================================================================
// 2d. Data check
// ============================================================================
// Verifies every cross-reference and the level ordering rules. Any problem stops the game at load
// with a readable list on screen, instead of a frozen screen or a soft-locked level later.
// The server (server/headless.cjs) runs it with `{ visual: false }`: everything but the checks that need the drawing
// half of the game (models, spectral weapons, stage builders, looks and realms), which the browser still runs.
// Attack turns (CONFIG.turns, or a level's own `turns` over it; js/crowd.js): `all` asks for every number.
function validTurns(T, num, all) {
  if (!T || typeof T !== 'object') return false;
  const keys = ['at', 'fighters', 'gap', 'hold', 'archerGap', 'wait', 'reserve', 'breakerTell', 'feint'];
  if (Object.keys(T).some(k => !keys.includes(k))) return false;
  const whole = k => !(k in T) ? !all : Number.isInteger(T[k]) && T[k] >= 1, nonNeg = (o, k) => !(k in o) ? !all : num(o[k]) && o[k] >= 0;
  const F = T.feint;
  return whole('at') && whole('fighters') && ['gap', 'hold', 'archerGap', 'wait', 'reserve', 'breakerTell'].every(k => nonNeg(T, k))
    && (F === undefined ? !all : !!F && typeof F === 'object' && Object.keys(F).every(k => ['chance', 'depth', 'time'].includes(k)) && ['chance', 'depth', 'time'].every(k => nonNeg(F, k)));
}
function validateData({ visual = true } = {}) {
  const errors = [];
  const need = (ok, msg) => { if (!ok) errors.push(msg); };
  const introIds = new Set();
  for (const intro of LOBBY_INTROS) {
    need(!introIds.has(intro.id), `Duplicate lobby intro: ${intro.id}.`); introIds.add(intro.id);
    need([ArenaNet.config.calling.id, ArenaNet.config.weekly.id].includes(intro.id), `Unknown lobby intro: ${intro.id}.`);
    for (const field of ['title', 'goal']) need(typeof intro[field] === 'string' && intro[field].trim(), `Lobby intro ${intro.id}: missing ${field}.`);
  }
  for (const id of [ArenaNet.config.calling.id, ArenaNet.config.weekly.id]) need(introIds.has(id), `Missing lobby intro: ${id}.`);
  // The player's look (pass 91, js/player-pose.js, Rig.settle): blend times, the deflect's pose, the player's easings.
  // The art style exploration (js/data/styles.js, js/style-lab.js): numbers it writes into shaders must be numbers.
  if (visual) {
    const n = v => Number.isFinite(v), pos = v => n(v) && v > 0, rgb = c => Array.isArray(c) && c.length === 3 && c.every(n), seen = new Set();
    need(STYLE_DEFS.filter(S => S.default === true).length === 1 && STYLE_DEFS.every(S => [undefined, true].includes(S.default)), 'Styles: exactly one style is `default: true` (the look without ?style=).');
    for (const S of STYLE_DEFS) {
      const at = `Style "${S.id}"`, P = S.post, B = S.bands;
      need(typeof S.id === 'string' && /^[a-z]+$/.test(S.id) && !seen.has(S.id) && typeof S.name === 'string', `${at}: a unique lower-case id and a name.`); seen.add(S.id);
      need([null, 'bands', 'soft'].includes(S.shade), `${at}: shade is null, 'bands' or 'soft'.`);
      if (S.shade === 'bands') need(B && Array.isArray(B.at) && Array.isArray(B.level) && B.at.length === B.level.length && B.at.every(n) && B.level.every(pos) && pos(B.keep) && pos(B.soft)
        && B.at.every((a, i) => !i || a > B.at[i - 1]), `${at}: bands need rising \`at\`, one positive \`level\` each, \`keep\` and \`soft\`.`);
      const Bd = S.body;   // (pass 118) a modelled body's own bands
      if (Bd) need(S.shade === 'bands' && Array.isArray(Bd.at) && Array.isArray(Bd.level) && Bd.at.length === Bd.level.length && Bd.at.every(n) && Bd.level.every(pos) && pos(Bd.soft)
        && Bd.at.every((a, i) => !i || a > Bd.at[i - 1]), `${at}: body bands need shade 'bands', rising \`at\`, one positive \`level\` each, and \`soft\`.`);
      const St = S.steel;   // (pass 121) a steel slot's bands and glint
      if (St) need(S.shade === 'bands' && Array.isArray(St.at) && Array.isArray(St.level) && St.at.length === St.level.length && St.at.every(n) && St.level.every(pos) && pos(St.soft)
        && St.at.every((a, i) => !i || a > St.at[i - 1]) && pos(St.glint) && n(St.glintLevel) && St.glintLevel >= 0, `${at}: steel needs shade 'bands', rising \`at\`, one positive \`level\` each, \`soft\`, a positive \`glint\` and \`glintLevel\` 0 or more.`);
      if (S.shade === 'soft') need(pos(S.knee), `${at}: a soft shade needs a positive knee.`);
      need((S.hitFlash === undefined || n(S.hitFlash) && S.hitFlash >= 0 && S.hitFlash <= 1) && [undefined, true].includes(S.tintFromSkin), `${at}: hitFlash is 0 to 1; tintFromSkin only true.`);
      if (S.flat) need(pos(S.flat.bias) && n(S.flat.keep) && S.flat.keep >= 0 && S.flat.keep <= 1, `${at}: flat needs a positive mip bias and keep 0 to 1.`);
      if (!P) continue;
      need(P.sceneDepth === undefined || P.ink && !P.rim && pos(P.sceneDepth.depth), `${at}: post.sceneDepth needs ink, no rim, and a positive depth.`);
      need(pos(P.prepass) && P.prepass <= 1 && (P.sat === undefined || n(P.sat)) && (P.exposure === undefined || pos(P.exposure)) && (P.tint === undefined || rgb(P.tint)), `${at}: post.prepass is 0 to 1 of the screen; sat a number; exposure above 0; tint [r, g, b].`);
      if (P.ink) need(['depth', 'width', 'color', 'fade'].every(k => n(P.ink[k])) && (P.ink.fold === undefined || pos(P.ink.fold)), `${at}: ink needs depth, width, color and fade (fold optional).`);
      if (P.haze) need(n(P.haze.from) && P.haze.to > P.haze.from && rgb(P.haze.color) && n(P.haze.amount), `${at}: haze needs from < to, an [r, g, b] color and amount.`);
      if (P.rim) need(rgb(P.rim.color) && ['power', 'strength', 'near'].every(k => pos(P.rim[k])), `${at}: rim needs an [r, g, b] color, power, strength and near.`);
      if (P.brush) need(Number.isInteger(P.brush.radius) && P.brush.radius >= 1 && P.brush.radius <= 6 && n(P.brush.wobble) && n(P.brush.canvas), `${at}: brush needs a whole radius 1 to 6, wobble and canvas.`);
    }
  }
  if (visual) {
    need(Number.isInteger(TEXTURE_SETTINGS.workers) && TEXTURE_SETTINGS.workers >= 1 && TEXTURE_SETTINGS.workers <= 16, 'TEXTURE_SETTINGS.workers: a whole number of background texture bakers, 1 to 16.');
    const A = ANIM_SETTINGS, num =v => typeof v === 'number' && v > 0 && v < 1, rot = P => P && typeof P === 'object' && Object.values(P).every(v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite));
    need(A.settle && num(A.settle.time) && Object.entries(A.settle.into || {}).every(([s, t]) => Object.values(PS).includes(s) && num(t)), 'ANIM_SETTINGS.settle: time and every `into` time must be 0 to 1 s (states from PS).');
    const D = A.deflect;
    need(D && [D, D.clang].every(d => d && num(d.rise) && num(d.hold) && num(d.fall) && num(d.drop) && rot(d.pose)), 'ANIM_SETTINGS.deflect: rise, hold and fall (s), drop (m) and a pose of [x, y, z] per bone, for the press and its clang.');
    need(D && D.clang && Array.isArray(D.clang.step) && D.clang.step.length === 2 && D.clang.step.every(v => Number.isFinite(v) && Math.abs(v) <= 0.6),
      'ANIM_SETTINGS.deflect.clang.step: [side, back] m the body steps off its line (at most 0.6 each).');
    const Rb = D && D.clang && D.clang.rebound;
    need(Rb && num(Rb.delay) && num(Rb.rise) && num(Rb.hold) && num(Rb.fall) && num(Rb.drop) && rot(Rb.pose),
      'ANIM_SETTINGS.deflect.clang.rebound: delay, rise, hold and fall (s), drop (m) and a pose of [x, y, z] per bone.');
    const OH = A.offHand, v3 = v => Array.isArray(v) && v.length === 3 && v.every(x => Number.isFinite(x) && Math.abs(x) <= 2);
    need(rot(A.rest) && OH && num(OH.k) && rot(OH.pose) && rot(OH.blade) && [OH.skip, OH.bladeSkip, OH.twoHand].every(L => Array.isArray(L) && L.every(n => ATTACK_POSES[n]))
      && OH.by && Object.entries(OH.by).every(([n, P]) => ATTACK_POSES[n] && rot(P)) && [OH.fist, OH.pole, OH.guard, OH.grip].every(v3),
      'ANIM_SETTINGS.rest ([x, y, z] per bone) and offHand: k (0 to 1), pose and blade ([x, y, z] per bone), skip, bladeSkip and twoHand (ATTACK_POSES names), by (an ATTACK_POSES name to its own pose), fist, pole, guard and grip ([x, y, z], at most 2 each).');   // (pass 363)
    need(A.clothClamp > 0 && A.clothSpeed > 0, 'ANIM_SETTINGS.clothClamp (rad) and clothSpeed (m/s): both above 0.');
    for (const [id, M] of Object.entries(MODEL_DEFS)) {
      for (const c of (M.anim && M.anim.cloth) || [])
        need(c.max === undefined || (c.max > 0 && c.max <= A.clothClamp), `Model "${id}": cloth ${c.bone}'s max must be above 0 and at most ANIM_SETTINGS.clothClamp (rad).`);
      for (const s of (M.anim && M.anim.spin) || [])
        need(s && typeof s.bone === 'string' && ['x', 'y', 'z'].includes(s.axis) && Number.isFinite(s.speed) && s.speed !== 0
          && (s.revealMul === undefined || (Number.isFinite(s.revealMul) && s.revealMul > 0)),
          `Model "${id}": spin needs bone (string), axis ('x'|'y'|'z'), non-zero speed (rad/s), and optional positive revealMul.`);
    }
    { const CK = A.climb, r3c = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);   // (pass 454) context moves' keys
      need(CK && ['vault', 'climb'].every(k => Array.isArray(CK[k]) && CK[k].length >= 2 && CK[k][0].at === 0 && CK[k][CK[k].length - 1].at === 1
        && CK[k].every((q, i, all) => (i === 0 || q.at > all[i - 1].at) && ['legL', 'legR', 'armL', 'armR', 'weapon'].every(b => r3c(q[b]))
          && ['kneeL', 'kneeR', 'elbowL', 'elbowR', 'lean', 'tip', 'head', 'roll', 'crouch'].every(b => Number.isFinite(q[b])))),
        'ANIM_SETTINGS.climb: vault and climb keys (at least two, `at` rising from 0 to 1), each with [x, y, z] for legL, legR, armL, armR and weapon, and kneeL, kneeR, elbowL, elbowR, lean, tip, head, roll and crouch.'); }
    const Da = A.dash, L = A.land, r3 = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
    const Dk = Da && Da.keys;
    need(Da && num(Da.rise) && Da.lift >= 0 && Da.lift <= 0.3 && Array.isArray(Dk) && Dk.length >= 2 && Dk[0].at === 0 && Dk[Dk.length - 1].at === 1
      && Dk.every((k, i) => (i === 0 || k.at > Dk[i - 1].at) && Math.abs(k.lean) < 1.5 && Math.abs(k.tip) < 0.5 && Number.isFinite(k.head)
        && ['legL', 'legR', 'armL', 'armR', 'weapon'].every(b => r3(k[b])) && ['kneeL', 'kneeR', 'elbowL', 'elbowR'].every(b => Number.isFinite(k[b]))),
      'ANIM_SETTINGS.dash: rise (s), lift (0 to 0.3 m) and keys (at least two, `at` rising from 0 to 1), each with lean and tip (rad), head, [x, y, z] for legL, legR, armL, armR and weapon, and a bend for each knee and elbow.');
    const Cg = A.counterGlow;
    need(Cg && Number.isInteger(Cg.color) && Number.isInteger(Cg.bone) && Cg.emissive > 0 && Cg.emissive <= 4 && Cg.min >= 0 && Cg.min < 1 && Cg.glint >= 0 && Cg.glint <= 1
      && Cg.flare >= 0 && Cg.flare <= 4 && num(Cg.flareTime),
      'ANIM_SETTINGS.counterGlow: a colour and a bone colour, emissive (above 0, at most 4), min (0 to 1), glint (0 to 1), flare (0 to 4) and flareTime (s).');
    const Bl = A.bladeLit;   // pass 425: the blade lit through a blow
    need(Bl && Number.isInteger(Bl.color) && Bl.emissive > 0 && Bl.emissive <= 4 && Bl.lead > 0 && Bl.lead <= 1 && Bl.fade > 0 && Bl.fade <= 1 && Bl.flow >= 0 && Bl.flow <= 3,
      'ANIM_SETTINGS.bladeLit: a colour, emissive (above 0, at most 4), lead and fade (shares, above 0 up to 1) and flow (0 to 3).');
    const Rbp = A.rebound;   // pass 316: the clang's bounce
    need(Rbp && Rbp.snap > 0 && Rbp.snap < 1 && Rbp.cut >= 0 && Rbp.cut <= 1 && Rbp.release > 0 && Rbp.release <= 1 && ['lean', 'arm', 'armOut', 'elbow', 'head', 'blade', 'step', 'knee', 'trail', 'crouch'].every(k => Number.isFinite(Rbp[k]) && Math.abs(Rbp[k]) <= 2),
      'ANIM_SETTINGS.rebound: snap, cut and release (0 to 1) and lean, arm, armOut, elbow, head, blade, step, knee, trail and crouch (rad, at most 2 either way).');
    const Cf = A.counterFx, hex = c => Number.isInteger(c) && c >= 0 && c <= 0xffffff, pos = v => typeof v === 'number' && v > 0 && v < 20;
    const Hm = A.hitMarks, hmOk = P => P && hex(P.color) && pos(P.length) && pos(P.width) && P.show > 0 && P.show < 1 && pos(P.boost) && Number.isInteger(P.sparks) && P.sparks >= 0;
    need(Hm && hmOk(Hm.light) && hmOk(Hm.heavy) && Hm.draw > 0 && Hm.draw < Hm.light.show && Hm.dust && Number.isInteger(Hm.dust.puffs) && pos(Hm.dust.radius) && pos(Hm.dust.scorch) && Hm.flatBelow >= 0 && Hm.flatBelow < 1 && Math.abs(Hm.flatTilt) < 1.6,
      'ANIM_SETTINGS.hitMarks: light and heavy (colour, length and width m, show under 1 s, boost, a whole count of sparks), draw (s, shorter than a light\'s show) dust (puffs, radius m, scorch m), flatBelow (0 to 1) and flatTilt (rad).');
    need(Hm && Hm.climb && [Hm.climb.size, Hm.climb.sparks, Hm.climb.boost].every(x => x >= 0 && x <= 3),
      'ANIM_SETTINGS.hitMarks.climb (pass 529): size, sparks and boost (0 to 3): how much more a plain blow\'s mark, sparks and brightness grow at a full combo.');
    need(Hm && Hm.stunFlare && hex(Hm.stunFlare.color) && pos(Hm.stunFlare.size) && Hm.stunFlare.wave >= 0 && Hm.stunFlare.wave <= 2 && Number.isInteger(Hm.stunFlare.dust) && Hm.stunFlare.dust >= 0,
      'ANIM_SETTINGS.hitMarks.stunFlare: a colour and a size (m), the star at the stun hit (pass 428); wave (0 to 2) and a whole count of dust puffs (pass 438).');
    const Sr = A.stunReel, srPose = q => q && typeof q === 'object' && Object.entries(q).every(([b, v]) => (b === 'crouch' || b === 'lean') ? Number.isFinite(v) : late.POSE_BONES.includes(b) && Array.isArray(v) && v.length === 3 && v.every(Number.isFinite));
    need(Sr && ['snap', 'hold', 'settle', 'out'].every(k => Sr[k] > 0 && Sr[k] < 2) && Sr.snap <= Sr.hold && Sr.pop >= 0 && Sr.pop <= 1 && Sr.sway >= 0 && Sr.swayAmp >= 0 && Sr.swayAmp < 1 && srPose(Sr.back) && srPose(Sr.slump),
      'ANIM_SETTINGS.stunReel (pass 438): pop (0 to 1), snap, hold, settle and out (s, under 2; snap no later than hold), sway (rad/s), swayAmp (rad, under 1), and back and slump key poses (bones as [x, y, z], crouch and lean numbers).');
    const Cgr = A.comboGrowth;   // pass 428: the combo's moves drawn by its count
    need(Cgr && Cgr.low > 0 && Cgr.high >= Cgr.low && Cgr.high < 3 && Cgr.finisher >= 0 && Cgr.finisher < 1,
      'ANIM_SETTINGS.comboGrowth: low (above 0) and high (at least low, under 3), the size of the moves on a fresh and a full combo, and finisher (0 to 1) on top.');
    const Hs = Hm && Hm.stun;   // pass 425: the stunned foe's ring of stars
    need(Hs && hex(Hs.color) && Number.isInteger(Hs.stars) && Hs.stars >= 1 && Hs.stars <= 8 && pos(Hs.size) && pos(Hs.radius) && Hs.lift >= 0 && Hs.lift < 2 && Hs.spin >= 0 && Hs.spin < 20 && pos(Hs.fade) && pos(Hs.boost),
      'ANIM_SETTINGS.hitMarks.stun: a colour, stars (1 to 8), size, radius and lift (m), spin (rad/s), fade (s) and boost.');
    need(Cf && Cf.dim && Cf.dim.peak >= 0 && Cf.dim.peak <= 0.8 && num(Cf.dim.in) && num(Cf.dim.out) && Cf.mark && pos(Cf.mark.size) && num(Cf.mark.time) && hex(Cf.mark.color)
      && Cf.trail && hex(Cf.trail.color) && pos(Cf.trail.boost) && Cf.trail.life >= 1 && Cf.trail.life < 6 && Cf.cut && pos(Cf.cut.length) && num(Cf.cut.thin) && Cf.cut.wide > Cf.cut.thin
      && num(Cf.cut.show) && hex(Cf.cut.color) && Number.isInteger(Cf.cut.sparks) && Number.isInteger(Cf.cut.arcSparks) && Number.isFinite(Cf.cut.tilt)
      && Cf.aura && hex(Cf.aura.color) && pos(Cf.aura.size) && pos(Cf.aura.boost) && Cf.aura.min >= 0 && Cf.aura.min <= 1 && Cf.aura.breath >= 0 && Cf.aura.breath < 0.5
      && Cf.aura.pulse > 0 && Cf.aura.pulse < 3 && Cf.aura.body >= 0 && Cf.aura.body <= 1 && num(Cf.aura.in) && num(Cf.aura.out)
      && Cf.aura.ring && hex(Cf.aura.ring.color) && pos(Cf.aura.ring.from) && pos(Cf.aura.ring.to) && Cf.aura.ring.to < Cf.aura.ring.from,
      'ANIM_SETTINGS.counterFx: dim (peak 0 to 0.8, in and out s), mark (size m, time s, colour), trail (colour, boost, life at least 1), cut (length, thin < wide m, show s, colour, sparks and arcSparks counts, tilt rad), aura (colour, size, boost, min 0 to 1, breath under 0.5, pulse under 3 Hz, body 0 to 1, in and out s, ring colour and from > to m).');
    const Ff = A.finisherFx, Fk = Ff && Ff.crack, Fz = Ff && Ff.freeze, Fc = Ff && Ff.cut, unit = v => typeof v === 'number' && v >= 0 && v <= 1;
    need(Fk && pos(Fk.size) && unit(Fk.depth) && pos(Fk.boost) && [Fk.color, Fk.hot].every(hex) && num(Fk.pop) && Fk.breath >= 0 && Fk.breath < 0.5
      && Fk.pulse > 0 && Fk.pulse < 3 && pos(Fk.out) && pos(Fk.burstTime) && Array.isArray(Fk.strain) && Fk.strain.length === 2 && Fk.strain.every(v => num(v) && v > 0) && Fk.strain[0] + Fk.strain[1] <= 1
      && Fz && unit(Fz.sat) && unit(Fz.vignette) && unit(Fz.dark) && Fz.dark < 1 && unit(Fz.hold) && num(Fz.in) && num(Fz.out) && unit(Fz.kick) && unit(Fz.flash)
      && Array.isArray(Fz.tint) && Fz.tint.length === 3 && Fz.tint.every(v => v >= 0 && v <= 2) && hex(Fz.flashColor)
      && Ff.streak && pos(Ff.streak.width) && num(Ff.streak.life) && unit(Ff.streak.held) && hex(Ff.streak.color)
      && Fc && pos(Fc.length) && num(Fc.thin) && Fc.wide > Fc.thin && unit(Fc.held) && num(Fc.show) && hex(Fc.color) && hex(Fc.glow) && Fc.delay >= 0
      && Array.isArray(Fc.heights) && Fc.heights.length > 0 && Fc.heights.every(unit) && Array.isArray(Fc.tilts) && Fc.tilts.length > 0 && Fc.tilts.every(Number.isFinite)
      && Ff.burst && pos(Ff.burst.size) && num(Ff.burst.time) && hex(Ff.burst.color) && Number.isInteger(Ff.burst.sparks) && unit(Ff.burst.flash)
      && Ff.burst.light >= 0 && Ff.burst.light <= 20 && ['parry', 'ember'].includes(Ff.burst.kind) && hex(Ff.burst.flashColor) && unit(Ff.burst.tint)
      && Ff.camera && Ff.camera.swing >= 0 && Ff.camera.swing < 1.2 && num(Ff.camera.back) && unit(Ff.camera.punch) && pos(Ff.camera.punchRate),
      'ANIM_SETTINGS.finisherFx: crack (size, depth 0 to 1, boost, colour, hot colour, pop s, breath under 0.5, pulse under 3 Hz, out and burstTime s, strain [base, per posture] summing to at most 1), freeze (sat, vignette, hold, kick and flash 0 to 1, dark 0 to under 1, in and out s, tint [r, g, b] 0 to 2, flashColor), streak (width, life s, held 0 to 1, colour), cut (length, thin < wide m, held 0 to 1, show and delay s, colour, glow colour, heights 0 to 1, tilts rad), burst (size, time s, colour, sparks, flash 0 to 1, light 0 to 20, kind parry or ember, flashColor, tint 0 to 1) and camera (swing under 1.2 rad, back s, punch 0 to 1, punchRate 1/s).');
    const St = A.stance;
    need(St && St.near > 0 && St.ease > 0 && St.drop >= 0 && St.drop < 0.3 && Math.abs(St.lean) < 0.6 && rot(St.pose) && rot(St.legs),
      'ANIM_SETTINGS.stance: near (m), ease (s), drop (0 to 0.3 m), lean (under 0.6 rad), and a pose and legs of [x, y, z] per bone.');
    const Gd = A.guard;
    need(Gd && Gd.drop >= 0 && Gd.drop < 0.3 && rot(Gd.pose), 'ANIM_SETTINGS.guard: drop (0 to 0.3 m) and a pose of [x, y, z] per bone.');
    need(L && num(L.rise) && num(L.hold) && num(L.fall) && num(L.drop) && num(L.min) && L.ref > 0 && Number.isFinite(L.lean), 'ANIM_SETTINGS.land: rise, hold and fall (s), drop (m), min (0 to 1), ref (m/s) and lean (rad).');
    need(Object.entries(A.playerEase || {}).every(([ph, e]) => late.MARKER_PHASES.includes(ph) && e in late.EASE), `ANIM_SETTINGS.playerEase: phases ${late.MARKER_PHASES.join(', ')}, easings from EASE.`);
    const G = A.afterimage, look = g => g && num(g.life) && num(g.opacity) && Number.isInteger(g.color) && g.color >= 0 && g.color <= 0xffffff;
    need(G && look(G) && look(G.dodge) && look(G.finisher) && look(G.flow) && Number.isInteger(G.finisher.perStep) && G.finisher.perStep >= 1 && G.finisher.perStep <= G.pool && num(G.core) && num(G.inLine) && G.cover > 0 && Array.isArray(G.clear) && G.clear.length === 2 && G.clear[0] >= 0 && G.clear[1] > G.clear[0] && Number.isInteger(G.pool) && G.pool >= 1 && G.pool <= 12 && G.gap > 0
      && Object.keys(CONFIG.VISUALS.fxBudgets).every(b => Number.isInteger(G.perDash && G.perDash[b]) && G.perDash[b] >= 1 && G.perDash[b] <= G.pool) && Number.isFinite(G.counterFade) && G.counterFade >= 1 && Number.isFinite(G.stunFade) && G.stunFade >= 1,
      'ANIM_SETTINGS.afterimage: counterFade and stunFade 1 or more; pool (1 to 12 figures), gap (m), core and inLine (0 to 1), cover (m), clear ([from, to] m), life and opacity (0 to 1), a colour, perDash per effect budget (1 to pool), and the same look for `dodge`, `finisher` and `flow` (pass 420) (its perStep: copies a flash step, 1 to pool).');
    const Sw = A.swing;
    need(Sw && Math.abs(Sw.lean) < 0.5 && Sw.load >= 0 && Sw.load <= 1 && Sw.twist >= 0 && Sw.twist < 0.8 && Sw.reach >= 0 && Sw.reach <= 1 && Sw.sway >= 0 && Sw.sway < 0.3,
      'ANIM_SETTINGS.swing: lean (under 0.5 rad), load (0 to 1), twist (0 to 0.8 rad), reach (0 to 1), sway (0 to 0.3 rad).');   // (pass 218)
    const X = A.xray;
    need(X && typeof X.on === 'boolean' && hex(X.core) && hex(X.rim) && Array.isArray(X.edge) && X.edge.length === 2 && X.edge[0] >= 0 && X.edge[1] > X.edge[0] && X.edge[1] <= 1 && X.bias >= 0 && X.bias <= 1,
      'ANIM_SETTINGS.xray: on (true or false), core and rim colours, edge ([from, to] within 0 to 1), bias (0 to 1 m).');   // (pass 218)
  }
  // The changelog in the game (js/data/changelog.js): newest first, starting at the running version.
  need(Array.isArray(CHANGELOG) && CHANGELOG.length && CHANGELOG[0].version === VERSION, `Changelog: the first entry must be the running version ${VERSION} (js/data/changelog.js).`);
  const changeLabels = new Set();
  for (const c of CHANGELOG || []) {
    for (const field of ['version', 'title', 'text']) need(typeof c[field] === 'string' && c[field].trim(), `Changelog ${c.version}: missing ${field}.`);
    need(!changeLabels.has(c.version), `Changelog: ${c.version} is listed twice.`); changeLabels.add(c.version);
  }
  for (const [id, s] of Object.entries(LESSONS)) {
    need(typeof s.title === 'string' && s.title.trim() && typeof s.text === 'function', `Lesson ${id}: needs a title and text().`);
    need(typeof s.on === 'function' || typeof s.check === 'function', `Lesson ${id}: missing completion rule.`);
    need(!('fight' in s) || typeof s.fight === 'boolean', `Lesson ${id}: fight must be true or false.`);
    need(!('ready' in s) || typeof s.ready === 'function', `Lesson ${id}: ready must be a function of the game.`);   // pass 279
    need(!('noKeys' in s) || s.noKeys === true, `Lesson ${id}: noKeys must be true when set.`);   // pass 458: a card with nothing to press (the lantern lights by itself)
    need(Array.isArray(s.keys) && (s.keys.length > 0 || s.noKeys === true) && s.keys.every(k => k === 'move' || k === 'camera' || typeof late.ACTIONS === 'undefined' || (typeof k === 'string' ? k in late.ACTIONS
      : !!k && k.action in late.ACTIONS && typeof k.key === 'string' && late.ACTIONS[k.action].includes(k.key))), `Lesson ${id}: keys must name actions (or { action, key } with a key bound to it).`);   // the server has no ACTIONS
  }
  // The sparring scene's drills (js/data/sparring.js): each names its keys, shows a timed demo and has a completion rule.
  need(new Set(SPARRING_DRILLS.map(d => d.id)).size === SPARRING_DRILLS.length, 'Sparring: drill ids must be unique.');
  for (const d of SPARRING_DRILLS) {
    const tag = `Sparring drill ${d.id}`, steps = d.demo && d.demo.steps;
    need(typeof d.id === 'string' && typeof d.name === 'string' && d.name.trim() && (typeof d.on === 'function' || typeof d.check === 'function'), `${tag}: needs a name and an on() or check() rule.`);
    need(Array.isArray(d.keys) && d.keys.length > 0 && d.keys.every(k => k === 'move' || (typeof late.ACTIONS === 'undefined' ? typeof k === 'string' : k in late.ACTIONS)), `${tag}: keys must name actions or 'move'.`);
    need(d.demo && typeof d.demo.time === 'number' && d.demo.time > 0 && Array.isArray(steps) && steps.length > 0
      && steps.every((s, i) => typeof s.at === 'number' && s.at >= 0 && s.at < d.demo.time && (i === 0 || s.at >= steps[i - 1].at)
        && ('press' in s ? typeof late.ACTIONS === 'undefined' || s.press in late.ACTIONS : 'move' in s ? [null, 'left', 'right', 'forward'].includes(s.move) : s.swing === true)),
      `${tag}: demo needs time > 0 and steps in order, each at a time inside it that presses an action, moves (left, right, forward or null) or swings.`);
    need(!d.ability || ABILITIES.some(b => b.id === d.ability), `${tag}: unknown ability ${d.ability}.`);
    need(d.hurt === undefined || (typeof d.hurt === 'number' && d.hurt > 0 && d.hurt < 1), `${tag}: hurt is the share of health left, 0 to 1.`);
  }
  const num = v => typeof v === 'number' && Number.isFinite(v);
  need(BOSS_TEAMS.length === 2 && new Set(BOSS_TEAMS.map(t => t.id)).size === 2,
    'Boss battle needs two teams with unique string ids.');
  for (const t of BOSS_TEAMS) need(typeof t.id === 'string' && typeof t.name === 'string' && /^#[0-9a-f]{6}$/i.test(t.color) && [-1, 1].includes(t.side),
    `Boss battle team ${t.id}: invalid name, color or side.`);
  need(CONFIG.bossBattle.maxTeam === 6, 'Boss battle team limit must be six.');
  for (const k of ['notice', 'spacing', 'startX', 'rowWidth', 'victoryTime']) need(num(CONFIG.bossBattle[k]) && CONFIG.bossBattle[k] > 0, `Boss battle: ${k} must be positive.`);
  for (const [k, v] of Object.entries(CONFIG.bossBattle.camera)) need(num(v) && v > 0, `Boss battle camera: ${k} must be positive.`);
  need(num(CONFIG.camera.fitRate) && CONFIG.camera.fitRate > 0, 'CONFIG.camera.fitRate must be positive.');
  { const Mi = CONFIG.might, Mk = ['strike', 'counter', 'dodge', 'hurt', 'decayWait', 'decay', 'blastDamage', 'blastPoise', 'blastKnock'];   // (pass 531) Might
    need(Mi && num(Mi.max) && Mi.max > 0 && Mk.every(k => num(Mi[k]) && Mi[k] >= 0) && num(Mi.blastRadius) && Mi.blastRadius > 0,
      'CONFIG.might: max above 0; strike, counter, dodge, hurt, decayWait, decay, blastDamage, blastPoise and blastKnock 0 or more; blastRadius above 0.'); }
  need(num(CONFIG.gamepad.chordWindow) && CONFIG.gamepad.chordWindow >= 0 && CONFIG.gamepad.chordWindow <= 0.5,
    'CONFIG.gamepad.chordWindow (s) from 0 to 0.5: how long a chord button waits for its partner.');
  need(num(CONFIG.rooms.floorLift) && CONFIG.rooms.floorLift > 0 && CONFIG.rooms.floorLift <= 0.014, 'CONFIG.rooms.floorLift (m) above 0, at most 0.014 (two steps stay under the blob shadows and scorch at 0.03).');
  { const Cs = CONFIG.camera.see; need(Cs && num(Cs.amount) && Cs.amount > 0 && Cs.amount < 1 && num(Cs.margin) && Cs.margin >= 0 && num(Cs.rate) && Cs.rate > 0 && num(Cs.cell) && Cs.cell >= 2 && num(Cs.edge) && Cs.edge > 0 && Cs.edge < 1 && Array.isArray(Cs.ink) && Cs.ink.length === 3 && Cs.ink.every(v => num(v) && v >= 0 && v <= 1) && num(Cs.tone) && Cs.tone >= 0 && Cs.tone <= 1, 'CONFIG.camera.see: amount above 0 and under 1, margin 0 or more, rate positive, cell 2 px or more, edge between 0 and 1, ink three numbers 0 to 1, tone 0 to 1.'); }
  need(num(CONFIG.camera.railTop) && CONFIG.camera.railTop >= 0, 'CONFIG.camera.railTop (m) 0 or more.');
  need(num(CONFIG.camera.propMargin) && CONFIG.camera.propMargin >= 0 && CONFIG.camera.propMargin <= CONFIG.camera.wallMargin, 'CONFIG.camera.propMargin (m) from 0 to wallMargin.');
  { const Cg = CONFIG.camera.group; need(Cg && num(Cg.flankFov) && Cg.flankFov >= 0 && Cg.flankFov <= 10 && num(Cg.flankN) && Cg.flankN >= 1 && [Cg.range, Cg.pull, Cg.pullRate, Cg.turnRate, Cg.maxYaw, Cg.backRate].every(v => num(v) && v > 0) && num(Cg.near) && Cg.near >= 0 && num(Cg.maxPull) && Cg.maxPull >= 0 && Cg.edge > 0 && Cg.edge <= 1, 'CONFIG.camera.group: range, pull, pullRate, turnRate, maxYaw, backRate positive; near and maxPull 0 or more; edge above 0 to 1.');
    need(Cg && Cg.tight && num(Cg.tight.down) && Cg.tight.down > 0 && Cg.tight.down < Math.PI / 2 && num(Cg.tight.reach) && Cg.tight.reach >= 0 && num(Cg.tight.fov) && Cg.tight.fov >= 0 && Cg.tight.fov <= 40 && num(Cg.tight.near) && Cg.tight.near > 0 && num(Cg.tight.fovRate) && Cg.tight.fovRate > 0
      && Cg.tight.search && ['below', 'step', 'strike', 'boom', 'rate', 'ease', 'soft'].every(k => num(Cg.tight.search[k]) && Cg.tight.search[k] > 0) && Cg.tight.search.below <= 1 && Number.isInteger(Cg.tight.search.n) && Cg.tight.search.n >= 1 && num(Cg.tight.search.turn) && Cg.tight.search.turn >= 0,
      'CONFIG.camera.group.tight: down (rad) above 0 and under pi/2, reach (m) 0 or more, fov (deg) 0 to 40, near (m) and fovRate positive; search: below (0 to 1), step, strike, boom, rate, ease, soft positive, n a whole number 1 or more, turn 0 or more.'); }
  { const Cb = CONFIG.camera.boom; need(Cb && [Cb.inRate, Cb.outRate, Cb.slew, Cb.heightRate, Cb.hardMargin, Cb.hardFloor, Cb.lift, Cb.liftGain, Cb.pivotRate].every(v => num(v) && v > 0) && num(Cb.ahead) && Cb.ahead >= 0 && num(Cb.aheadSlack) && Cb.aheadSlack >= 0 && Cb.hardMargin <= CONFIG.camera.wallMargin && num(Cb.uphill) && Cb.uphill >= 0 && Cb.uphill <= 1.5 && num(Cb.thin) && Cb.thin >= 0, 'CONFIG.camera.boom: uphill 0 to 1.5; thin (m) 0 or more; inRate, outRate, heightRate (1/s), slew (1/s), hardMargin, hardFloor and lift (m) and liftGain positive, hardMargin no more than wallMargin; ahead (s) and aheadSlack 0 or more.'); }
  need(CONFIG.camera.shake && num(CONFIG.camera.shake.scale) && CONFIG.camera.shake.scale >= 0 && CONFIG.camera.shake.scale <= 1 && num(CONFIG.camera.shake.hz) && CONFIG.camera.shake.hz > 0 && CONFIG.camera.shake.hz <= 12, 'CONFIG.camera.shake: scale 0 to 1, hz above 0 to 12.');
  { const Fo = CONFIG.camera.follow, Wy = Fo && Fo.way;   // (pass 361) the free camera's follow and its turn to the way on
    need(Fo && ['heading', 'rate', 'full', 'respond', 'accel', 'back', 'minSpeed', 'start'].every(k => num(Fo[k]) && Fo[k] > 0) && num(Fo.dead) && Fo.dead >= 0 && Fo.dead < Fo.full && Fo.back < Math.PI
      && Wy && ['hold', 'rate', 'full', 'respond', 'accel', 'steer', 'along', 'release', 'away'].every(k => num(Wy[k]) && Wy[k] > 0) && num(CONFIG.camera.leadRate) && CONFIG.camera.leadRate > 0,
      'CONFIG.camera.follow: heading, rate, full, respond, accel, back (under pi), minSpeed and start above 0, dead from 0 to under full; way: hold, rate, full, respond, accel, steer, along, release, away above 0; CONFIG.camera.leadRate above 0.'); }
  { const Sg = CONFIG.camera.follow.sight, Wl = CONFIG.camera.follow.wall;   // (pass 392) a sight's hold; a free turn giving way to a wall
    need(Sg && ['rate', 'full', 'respond', 'accel', 'along', 'release', 'away', 'still', 'min', 'steer', 'hold'].every(k => num(Sg[k]) && Sg[k] > 0) && num(Sg.near) && Sg.near >= 0 && num(Sg.rearm) && Sg.rearm >= 1
      && Wl && num(Wl.probe) && Wl.probe > 0 && num(Wl.low) && num(Wl.high) && Wl.low >= 0 && Wl.low < Wl.high && Wl.high <= 1,
      'CONFIG.camera.follow.sight: rate, full, respond, accel, along, release, away, still, min, steer, hold above 0, near 0 or more, rearm 1 or more; wall: probe above 0, 0 <= low < high <= 1.'); }
  { const St = CONFIG.camera.follow.settle;   // (pass 406) standing, the camera settles behind his facing
    need(St && ['delay', 'rate', 'full', 'dead', 'respond', 'accel', 'turn'].every(k => num(St[k]) && St[k] > 0) && St.dead < St.full && St.threat && num(St.threat.range) && St.threat.range > 0 && num(St.threat.cone) && St.threat.cone > 0 && num(St.threat.side) && St.threat.side >= 0 && num(St.threat.hold) && St.threat.hold > 0,
      'CONFIG.camera.follow.settle: delay, rate, full, dead, respond, accel and turn above 0; dead under full; threat: range, cone and hold above 0, side 0 or more.'); }
  need(num(CONFIG.storyRun.goalLock) && CONFIG.storyRun.goalLock > 0, 'CONFIG.storyRun.goalLock (m) must be positive.');
  need(num(CONFIG.camera.leanRate) && CONFIG.camera.leanRate > 0, 'CONFIG.camera.leanRate must be positive.');
  { const Ck = CONFIG.camera.keys; need(Ck && ['recenter', 'hold'].every(k => num(Ck[k]) && Ck[k] > 0), 'CONFIG.camera.keys: recenter, hold positive.'); }
  { const Ss = CONFIG.camera.sidestep; need(Ss && num(Ss.hold) && Ss.hold > 0 && num(Ss.lateral) && Ss.lateral > 0 && Ss.lateral <= 1, 'CONFIG.camera.sidestep: hold > 0, lateral in (0, 1].'); }
  { const Gp = CONFIG.camera.group; need(Gp && ['range', 'maxPull', 'lockPull', 'pullRate', 'edge', 'gain', 'turnRate', 'turnEase', 'duelDead', 'crowd', 'pair', 'wideRate', 'centre', 'wide', 'lockTurn', 'maxYaw', 'backRate'].every(k => num(Gp[k]) && Gp[k] > 0) && num(Gp.raise) && num(Gp.margin), 'CONFIG.camera.group: its rates, limits and weights positive.'); }
  { const Cc = CONFIG.camera.clear; need(Cc && [Cc.minHeight, Cc.margin, Cc.probe, Cc.rate, Cc.fightRate, Cc.hold, Cc.ease, Cc.accel].every(v => num(v) && v > 0) && Cc.wall > 0 && Cc.wall <= 1 && Cc.flip >= 0 && Cc.flip < 1, 'CONFIG.camera.clear: minHeight, margin (m), probe (rad), rate and fightRate (rad/s), hold (s), ease and accel (rad/s2) positive; wall above 0 to 1; flip 0 to under 1.'); }
  need(Number.isInteger(CONFIG.practice.maxGroup) && CONFIG.practice.maxGroup >= 2, 'Practice: maxGroup must be a whole number, 2 or more.');
  const PF = CONFIG.practice.fights;
  need(Array.isArray(PF) && PF[0] === 1 && PF.every((f, i) => Number.isInteger(f) && (i === 0 || f > PF[i - 1] && f > CONFIG.pace.warm)),
    'Practice: fights must be whole numbers, rising, starting at 1 (the base pace), the rest past the Boss Rush warm-up.');
  const botConfig = CONFIG.bot, nav = botConfig.navigation || {};
  need(Array.isArray(botConfig.follow) && botConfig.follow.length === 2 && botConfig.follow.every(num) && botConfig.follow[0] > 0 && botConfig.follow[1] > botConfig.follow[0],
    'Bot follow needs ordered positive inner/outer distances.');
  for (const key of ['cell', 'sample', 'tile', 'clearance', 'heightTolerance', 'maxDrop', 'anchor', 'anchors', 'maxNodes', 'searchSteps', 'waypoint', 'lookAhead',
    'goalMoved', 'replan', 'retry', 'directionEpsilon', 'progressTime', 'progressDistance', 'stuckTime', 'recoverMin', 'recoverMax'])
    need(num(nav[key]) && nav[key] > 0, `Bot navigation.${key} must be positive.`);
  need(Number.isInteger(nav.anchors) && Number.isInteger(nav.maxNodes) && Number.isInteger(nav.searchSteps) && nav.sample <= nav.cell &&
    nav.maxDrop < CONFIG.fall.lethal && nav.progressTime < nav.stuckTime && nav.recoverMin < nav.recoverMax,
    'Bot navigation needs integer search limits, fine floor samples and ordered recovery limits.');
  // Boss Rush's abilities (v7.70.0, js/abilities.js): every card can be drawn and read.
  const BL = CONFIG.abilities, RAR = BL.rarity || {};
  const DRAWN = Object.keys(RAR).filter(r => !RAR[r].given);   // the rarities a pick or a crate draws (a `given` one is handed out by a level)
  need(Number.isInteger(BL.offer) && BL.offer >= 1 && num(BL.pickTime) && BL.pickTime > 0 && num(BL.pickHold) && BL.pickHold >= 0 && BL.pickHold < BL.pickTime,
    'CONFIG.abilities: offer a whole number of 1 or more, pickTime positive, pickHold 0 or more and under pickTime.');
  need(['common', 'rare', 'legendary'].every(r => RAR[r]) && Object.values(RAR).every(R => Number.isInteger(R.levels) && R.levels >= 1 && num(R.weight) && R.weight >= 0 && num(R.grow) && R.grow >= 0
    && [undefined, true].includes(R.given) && (!R.given || R.weight === 0 && R.grow === 0)),
    'CONFIG.abilities.rarity: common, rare and legendary, each with whole levels of 1 or more and a weight and grow of 0 or more; a `given` one (only true) weighs 0.');
  need(Array.isArray(BL.first) && BL.first.length >= 1 && BL.first.every(r => RAR[r]) && ABILITIES.filter(b => BL.first.includes(b.rarity)).length >= BL.offer,
    'CONFIG.abilities: first a list of rarities with enough abilities for an offer.');
  need(num(BL.plainWeight) && BL.plainWeight > 0 && BL.plainWeight <= 1, 'CONFIG.abilities.plainWeight: above 0, at most 1 (a plain common against another common).');
  need(new Set(ABILITIES.map(b => b.id)).size === ABILITIES.length, 'Ability ids must be unique.');
  const SUM = BL.summons;   // where each summon stands and how fast it runs (js/abilities.js summonStep)
  need(SUM && [SUM.arrive, SUM.near, SUM.side, SUM.radius].every(x => num(x) && x >= 0) && [...late.SUMMONS].every(k => SUM[k] && num(SUM[k].gap) && SUM[k].gap >= 0
    && num(SUM[k].flank) && num(SUM[k].speed) && SUM[k].speed > 0 && num(SUM[k].height) && SUM[k].height > 0 && [undefined, true, false].includes(SUM[k].rises)) && [...late.SUMMON_STRIKERS].every(k => num(SUM[k].reach) && SUM[k].reach > 0),
    `CONFIG.abilities.summons: arrive, near, side and radius 0 or more; each summon (${[...late.SUMMONS].join(', ')}) a gap, a flank, a speed and a height above 0 (rises true or false); each that strikes (${[...late.SUMMON_STRIKERS].join(', ')}) a reach above 0.`);
  need(SUM && Array.isArray(SUM.spread) && SUM.spread.length >= 2 && SUM.spread[0] === 0 && SUM.spread.every(num) && new Set(SUM.spread).size === SUM.spread.length,
    'CONFIG.abilities.summons.spread: a list of different turns (rad), the first 0 (one per holder of a summon of one kind).');
  // Batch 10's placements: a kind's own arrive, a charge's start (`from`, `fromTurn`, `hold`), a circle (`orbit`), a perch
  // (its `side`, `lift` and `shot` speed; a perched kind never draws the boss: its levels carry no `draw`).
  if (SUM) for (const k of late.SUMMONS) {
    const S = SUM[k] || {}, opt = (key, lo = 0) => S[key] === undefined || (num(S[key]) && S[key] >= lo);
    need(opt('arrive') && opt('from') && opt('hold') && (S.fromTurn === undefined || num(S.fromTurn)) && (S.orbit === undefined || num(S.orbit))
      && [undefined, true, false].includes(S.perch) && opt('side') && opt('lift') && (S.shot === undefined || (num(S.shot) && S.shot > 0))
      && (S.hold === undefined || S.hold < (S.arrive ?? SUM.arrive)) && (!S.perch || (num(S.side) && num(S.lift) && num(S.shot)))
      && opt('alt') && opt('dive') && [undefined, true, false].includes(S.head) && [undefined, true, false].includes(S.coil) && opt('drop'),
      `CONFIG.abilities.summons.${k}: arrive, from, hold, side, lift, alt, dive and drop 0 or more, fromTurn and orbit numbers, perch, head and coil true or false (a perch needs side, lift and shot), shot above 0, hold under its arrive.`);
  }
  for (const b of ABILITIES) {
    const pw = b.power;
    if (!pw || !late.SUMMONS.has(pw.then) || !SUM || !SUM[pw.then]) continue;
    if (SUM[pw.then].perch) need(b.levels.every(v => v.draw === undefined), `Ability ${b.id}: a perched summon never draws the boss (no draw).`);
    // Batch 11: a summon whose blow flies needs its speed (`shot`) or its time (`dive`); an owl's `mark` a share above 0.
    if (late.SUMMON_SHOTS.has(pw.then)) need((num(SUM[pw.then].shot) && SUM[pw.then].shot > 0) || (num(SUM[pw.then].dive) && SUM[pw.then].dive > 0),
      `CONFIG.abilities.summons.${pw.then}: a shot speed or a dive time above 0 (its blow flies).`);
    if (pw.then === 'owl') need(b.levels.every(v => num(v.mark) && v.mark > 0 && v.mark <= 1 && v.draw === undefined) && num(SUM.owl.markLife) && SUM.owl.markLife > 0,
      `Ability ${b.id}: mark a share above 0, at most 1, no draw (an owl draws nothing), and CONFIG.abilities.summons.owl a markLife above 0.`);
    if (pw.then === 'lantern') need(b.levels.every(v => num(v.heal) && v.heal > 0 && v.heal <= 1) && SUM.lantern.shot > 0,
      `Ability ${b.id}: heal a share above 0, at most 1, and CONFIG.abilities.summons.lantern a shot speed.`);
  }
  if (visual) { const T = CONFIG.VISUALS.ultra.trails;   // the player's ribbon and smear (pass 187)
    need(num(T.playerLife) && T.playerLife > 0 && T.playerLife <= 1 && num(T.playerSmear) && T.playerSmear >= 0 && T.playerSmear <= 1 && num(T.playerLead) && T.playerLead >= 0 && T.playerLead < 1 && num(T.playerFrom) && T.playerFrom >= 0 && T.playerFrom < 1.2 && num(T.playerFlow) && T.playerFlow >= 0 && T.playerFlow <= 3 && Number.isInteger(T.playerFlowColor) && num(T.playerFlowLife) && T.playerFlowLife >= 0 && T.playerFlowLife <= 2 && Number.isInteger(T.smear.max) && T.smear.max >= 1,
      'CONFIG.VISUALS.ultra.trails: playerLife above 0 up to 1 s, playerSmear a share of the blade 0 to 1, playerLead a share of the life 0 to under 1, playerFrom 0 to under 1.2 along the blade, playerFlow 0 to 3, playerFlowColor a colour, playerFlowLife 0 to 2, smear.max a whole number from 1.'); }
  if (visual) { const Cl = CONFIG.VISUALS.ultra.clang;   // (pass 438) the player's clang spark
    need(Cl && Array.isArray(Cl.blade) && Cl.blade.length === 2 && Cl.blade.every(Number.isFinite) && Cl.blade[0] >= 0 && Cl.blade[1] > Cl.blade[0] && Cl.blade[1] < 3 && Cl.onGuard >= 0 && Cl.onGuard <= 1 && Cl.face >= 0 && Cl.face < 2,
      'CONFIG.VISUALS.ultra.clang: blade [from, to] m up the blade (rising, under 3), onGuard (0 to 1) and face (m, under 2).'); }
  if (visual) { const U = CONFIG.VISUALS.ultra, D = U.deflect, C = U.crack, lit = q => q && num(q.light) && q.light >= 0 && q.light <= 12 && num(q.range) && q.range > 0 && num(q.flare) && q.flare > 0;   // (pass 341)
    need(lit(D) && lit(C) && num(D.pulse) && D.pulse >= 0 && D.pulse <= 0.06,
      'CONFIG.VISUALS.ultra.deflect and crack: light 0 to 12, range and flare above 0; the screen pulse of a deflect 0 to 0.06 (more washes the scene out, tools/flash-meter.cjs).'); }
  // A summon drawn as a figure (js/summon-figures.js): its own model and its own moves (pass 81), each a timeline of key
  // poses no enemy or boss strikes with (VISION.md: no two share attacks).
  const enemyPoses = new Set(ENEMY_DEFS.flatMap(d => [...(d.attacks || []), ...Object.values(d.phases || {}).flatMap(P => P.attacks || [])])
    .filter(a => a && typeof a === 'object').map(a => a.pose));
  if (visual) for (const [k, F] of Object.entries(CONFIG.VISUALS.abilityFx)) if (F && (F.moves !== undefined || F.guard !== undefined)) {   // a figure: it stands guard
    need(Array.isArray(F.moves) && F.moves.length > 0 && F.moves.every(a => a && typeof a.name === 'string' && ATTACK_POSES[a.pose] && !enemyPoses.has(a.pose)
      && Array.isArray(a.hits) && a.hits.length === ATTACK_POSES[a.pose].hits.length && a.hits.every(h => num(h.startup) && h.startup > 0 && num(h.active) && h.active > 0)
      && num(a.recovery) && a.recovery >= 0 && (a.hop === undefined || num(a.hop) && a.hop >= 0)
      && (a.impact === undefined || ['ahead', 'ring', 'crack', 'dust', 'chunks', 'shake'].every(n => num(a.impact[n]) && a.impact[n] >= 0))),
      `CONFIG.VISUALS.abilityFx.${k}: moves must be a list of { name, pose (key poses no enemy uses, one per hit), hits [{ startup, active above 0 }], recovery, hop?, impact? { ahead, ring, crack, dust, chunks, shake } }.`);
    if (Array.isArray(F.moves)) F.moves.forEach((a, i) => a && Array.isArray(a.hits) && late.checkAttackAnim(a, `CONFIG.VISUALS.abilityFx.${k}.moves[${i}]`, need));
    need(F.idle === undefined || F.idle in IDLE_STYLES, `CONFIG.VISUALS.abilityFx.${k}: idle must be an idle style (${Object.keys(IDLE_STYLES).join(', ')}).`);
    need(typeof F.model === 'string' && ['rise', 'fade', 'strikeGlow', 'cryTime', 'turn', 'scale'].every(n => num(F[n]) && F[n] > 0) && !!F.guard && !!F.cry,
      `CONFIG.VISUALS.abilityFx.${k}: a figure needs a model, rise, fade, strikeGlow, cryTime, turn and scale above 0, and guard and cry poses.`);
    need(['solid', 'floor'].every(n => F[n] === undefined || typeof F[n] === 'boolean'), `CONFIG.VISUALS.abilityFx.${k}: solid and floor are true or false.`);
    // Its own model (pass 78): a model definition, each slot it colours and lights one of that model's materials.
    if ('model' in F) {
      const mats = [], used = [];   // its materials and the slots its parts are drawn in, through what it extends
      for (let M = MODEL_DEFS[F.model]; M; M = MODEL_DEFS[M.extends]) { mats.push(...Object.keys(M.materials || {})); if (!used.length) used.push(...(M.parts || []).map(o => o.slot).filter(Boolean)); }
      need(F.model in MODEL_DEFS && (F.bulk === undefined || num(F.bulk) && F.bulk > 0) && F.slots && typeof F.slots === 'object'
        && Object.entries(F.slots).every(([s, c]) => mats.includes(s) && Number.isInteger(c)) && Array.isArray(F.glows) && F.glows.every(s => mats.includes(s))
        && used.every(s => s in F.slots || F.glows.includes(s)),
        `CONFIG.VISUALS.abilityFx.${k}: model must be a model definition, bulk above 0, slots { <its material slot>: colour } and glows a list of its material slots, every slot its parts use in one of them.`);
    }
  }
  // The plain commons' touches (js/ability-touch.js): times and sizes above 0, each fade ending after it starts, the
  // Keen Eye ring under 3 Hz.
  if (visual) {
    const Tc = CONFIG.VISUALS.abilityFx.touch, pos = (o, ks) => o && ks.every(k => num(o[k]) && o[k] > 0), hx = c => Number.isInteger(c) && c >= 0 && c <= 0xffffff;
    need(Tc && pos(Tc.edge, ['run', 'fade', 'size', 'step']) && hx(Tc.edge.color) && Array.isArray(Tc.edge.bright) && Tc.edge.bright.length >= 1 && Tc.edge.bright.every(b => num(b) && b > 0 && b <= 1)
      && pos(Tc.iron, ['sparks']) && hx(Tc.iron.color) && pos(Tc.feather, ['flick', 'fadeAt', 'life', 'lift', 'size']) && pos(Tc.flask, ['hold', 'fade', 'size']) && hx(Tc.flask.color)
      && pos(Tc.ring, ['radius', 'gap', 'peak']) && Tc.ring.gap >= 1 / 3 && hx(Tc.ring.color)
      && pos(Tc.frost, ['length', 'grow', 'flakeAt', 'fadeAt', 'life', 'flakes']) && hx(Tc.frost.color) && pos(Tc.ink, ['length', 'width', 'sweep', 'fadeAt', 'life']) && num(Tc.ink.tilt)
      && [Tc.feather, Tc.frost, Tc.ink].every(o => o.fadeAt < o.life),
      'CONFIG.VISUALS.abilityFx.touch: edge, iron, feather, flask, ring, frost and ink, their times and sizes above 0, colours as hex, edge.bright 0 to 1, fadeAt before life, ring.gap at least 1/3 s.');
    // Batch 13: the impact frame (one a second at most: under 3 Hz), the crown, the cage, the twin's own model.
    const U1 = CONFIG.VISUALS.abilityFx.ults1;   // Ultimates I's look (js/legend-fx-3.js)
    need(U1 && Object.values(U1).every(x => num(x) && x > 0) && U1.see < 1 && Number.isInteger(U1.rain) && U1.rain <= 60 && Object.keys(U1).length === 27,
      'CONFIG.VISUALS.abilityFx.ults1: every number above 0 (all 27 of them), see under 1, rain a whole number up to 60.');
    const U2 = CONFIG.VISUALS.abilityFx.ults2;   // Ultimates II's look (js/legend-fx-4.js)
    need(U2 && Object.values(U2).every(x => num(x) && x > 0) && U2.see < 1 && U2.drop < CONFIG.abilities.ult.sky && Object.keys(U2).length === 26,
      'CONFIG.VISUALS.abilityFx.ults2: every number above 0 (all 26 of them), see under 1, drop shorter than CONFIG.abilities.ult.sky.');
    const U3 = CONFIG.VISUALS.abilityFx.ults3;   // Ultimates III's look (js/legend-fx-5.js)
    need(U3 && Object.values(U3).every(x => num(x) && x > 0) && U3.see < 1 && U3.half <= 1 && Number.isInteger(U3.riders) && Number.isInteger(U3.spearmen)
      && Number.isInteger(U3.ranks) && U3.close > 0.45 && Object.keys(U3).length === 18,
      'CONFIG.VISUALS.abilityFx.ults3: every number above 0 (all 18 of them), close over 0.45 s (the circle draws from 0.45 s), see under 1, half at most 1, riders, spearmen and ranks whole numbers.');
    const SF = CONFIG.VISUALS.abilityFx.story;   // Story's four's look (js/story-fx.js)
    need(SF && Object.values(SF).every(x => num(x) && x > 0) && SF.half <= 1 && SF.bellMin <= 1 && Object.keys(SF).length === 10,
      'CONFIG.VISUALS.abilityFx.story: every number above 0 (all 10 of them), half and bellMin at most 1.');
    const IF = CONFIG.VISUALS.impactFrame, FX = CONFIG.VISUALS.abilityFx, CRn = FX.crown, CGn = FX.cage, TW = FX.twin;
    need(pos(IF, ['time', 'calm', 'gap', 'near']) && IF.gap >= 1 && IF.time < IF.gap && num(IF.darken) && IF.darken > 0 && IF.darken < 1 && typeof IF.filter === 'string'
      && num(IF.dim) && IF.dim > 0 && IF.dim < 1 && Number.isInteger(IF.dimSteps) && IF.dimSteps >= 1,
      'CONFIG.VISUALS.impactFrame: time, calm, gap (at least 1 s) and near above 0, darken between 0 and 1, filter a CSS filter, dim between 0 and 1 in a whole number of dimSteps.');
    need(pos(CRn, ['fall', 'height', 'jitter', 'width', 'after', 'converge', 'cool', 'scorch', 'arcs']) && ['color', 'core', 'edge', 'ink'].every(c => hx(CRn[c])) && CRn.shards && CRn.burst
      && pos(CGn, ['n', 'size', 'pad', 'spin', 'climb', 'close', 'burst', 'out', 'see', 'slivers', 'light']) && Number.isInteger(CGn.n) && CGn.see <= 1 && CGn.close < CONFIG.abilities.cage.lead + 1e-9
      && ['color', 'edge', 'ink'].every(c => hx(CGn[c])),
      'CONFIG.VISUALS.abilityFx: crown { fall, height, jitter, width, after, converge, cool, scorch, arcs above 0, hex colours, shards, burst } and cage { n whole, sizes and times above 0, see up to 1, close within the cage\'s lead }.');
    const twinMats = []; for (let M = MODEL_DEFS[TW.model]; M; M = MODEL_DEFS[M.extends]) twinMats.push(...Object.keys(M.materials || {}));
    need(TW.model in MODEL_DEFS && hx(TW.ink) && TW.slots && Object.entries(TW.slots).every(([s, c]) => twinMats.includes(s) && hx(c)) && Array.isArray(TW.glows) && TW.glows.every(s => twinMats.includes(s)),
      'CONFIG.VISUALS.abilityFx.twin: model a model definition, ink a colour, slots { <its material slot>: colour } and glows its material slots.');
    // The beasts (js/summon-beasts.js: a kind with a `bright` slot) and the lantern (js/summon-lantern.js), pass 141.
    for (const [k, F] of Object.entries(CONFIG.VISUALS.abilityFx)) if (F && F.bright !== undefined) {
      need(['color', 'core', 'eye', 'ink', 'lit'].every(n => hx(F[n])) && typeof F.bright === 'string'
        && pos(F, ['outline', 'size', 'turn', 'rise', 'fade', 'gallopAt', 'strideRate', 'prowlRate', 'lunge', 'howlTime', 'snap', 'motes', 'pool', 'biteBoost'])
        && num(F.climb) && F.climb >= 0 && num(F.flicker) && F.flicker >= 0 && F.snapAt > 0 && F.snapAt < 1 && (F.ring === undefined || pos(F.ring, ['every', 'width', 'life']))
        && [F.burst, F.hitBurst].every(B => B && pos(B, ['count', 'speed']) && hx(B.color)) && Array.isArray(F.shake) && F.shake.length === 2 && F.shake.every(num),
        `CONFIG.VISUALS.abilityFx.${k}: a beast needs colours color, core, eye, ink and lit as hex, a bright slot's name, outline, size, turn, rise, fade, gallopAt, strideRate, prowlRate, lunge, howlTime, snap, motes, pool and biteBoost above 0, climb and flicker 0 or more, snapAt between 0 and 1, a ring (if any) with every, width and life above 0, burst and hitBurst with count, speed and a hex colour, and shake two numbers.`);
    }
    // The birds (js/summon-birds.js) and the crows (js/summon-crows.js), pass 144.
    for (const k of ['hawk', 'owl']) {
      const B = CONFIG.VISUALS.abilityFx[k];
      need(B && ['color', 'core', 'eye', 'ink', 'lit'].every(n => hx(B[n])) && typeof B.light === 'string' && (B.bar === undefined || (hx(B.bar) && hx(B.barLit)))
        && pos(B, ['outline', 'size', 'flap', 'wing', 'glide', 'turn', 'rise', 'fade', 'glowBoost', 'glowTime', 'motes']) && num(B.flicker) && B.flicker >= 0 && B.burst && pos(B.burst, ['count', 'speed']),
        `CONFIG.VISUALS.abilityFx.${k}: a bird needs color, core, eye, ink and lit as hex (bar and barLit too, if it has bars), a light slot's name, outline, size, flap, wing, glide, turn, rise, fade, glowBoost, glowTime and motes above 0, flicker 0 or more, and a burst.`);
    }
    const Hk = CONFIG.VISUALS.abilityFx.hawk, Ow = CONFIG.VISUALS.abilityFx.owl, Cr = CONFIG.VISUALS.abilityFx.crows;
    need(Hk && pos(Hk, ['climb', 'star', 'scorch']) && Hk.hitBurst && Array.isArray(Hk.shake) && Hk.shake.length === 2 && Hk.shake.every(num)
      && Ow && pos(Ow, ['rune', 'runeUp', 'pulse', 'burstTime', 'burstRing']) && Ow.pulse < 1,
      'CONFIG.VISUALS.abilityFx: the hawk needs climb, star and scorch above 0, a hitBurst and a shake; the owl rune, runeUp, burstTime and burstRing above 0 and a pulse under 1 Hz.');
    need(Cr && Number.isInteger(Cr.count) && Cr.count > 0 && ['color', 'eye', 'ink', 'lit'].every(n => hx(Cr[n]))
      && pos(Cr, ['outline', 'size', 'stagger', 'pour', 'head', 'ring', 'spin', 'spread', 'follow', 'dart', 'flap', 'flapAmp', 'cryTime', 'fade']) && Cr.burst,
      'CONFIG.VISUALS.abilityFx.crows: a whole count above 0, color, eye, ink and lit as hex, outline, size, stagger, pour, head, ring, spin, spread, follow, dart, flap, flapAmp, cryTime and fade above 0, and a burst.');
    // Summons III (pass 147): the brutes (js/summon-brutes.js), the serpent (js/summon-coil.js), the ronin's deflect and
    // the puppet's strings (js/summon-figures.js), and a large summon's `see` (0 to 1).
    const hb = B => B && pos(B, ['count', 'speed']) && hx(B.color), slotsOf = pre => new Set(Object.keys(BAKED).filter(n => n.startsWith(pre)).map(n => n.split('__')[1].split('.')[0]));
    for (const [k, B] of Object.entries(CONFIG.VISUALS.abilityFx)) if (B && B.brute) {
      const slots = slotsOf(k + ':');
      need(['color', 'core', 'ink', 'lit'].every(n => hx(B[n])) && Array.isArray(B.lights) && B.lights.every(s => slots.has(s))
        && Object.entries(B.tones || {}).every(([s, t]) => slots.has(s) && Array.isArray(t) && t.length === 2 && t.every(hx))
        && pos(B, ['outline', 'size', 'turn', 'rise', 'fade', 'strideRate', 'cryTime', 'boost', 'motes']) && num(B.flicker) && B.flicker >= 0
        && num(B.see) && B.see > 0 && B.see <= 1 && hb(B.burst) && hb(B.hitBurst) && Array.isArray(B.shake) && B.shake.length === 2 && B.shake.every(num)
        && (k !== 'bear' || (pos(B, ['swipeTime']) && B.impact && pos(B.impact, ['ahead', 'ring', 'shake']) && ['crack', 'dust', 'chunks'].every(n => num(B.impact[n]) && B.impact[n] >= 0))) && (k !== 'mantis' || pos(B, ['cutTime', 'shatter'])),
        `CONFIG.VISUALS.abilityFx.${k}: a brute needs color, core, ink and lit as hex, lights a list of its model's slots, tones { slot: [ink, lit] }, outline, size, turn, rise, fade, strideRate, cryTime, boost and motes above 0, flicker 0 or more, see above 0 up to 1, burst and hitBurst, a shake, and the bear swipeTime and an impact (ahead, ring and shake above 0, crack, dust and chunks 0 or more), the mantis cutTime and shatter.`);
    }
    need(pos(CONFIG.VISUALS.abilityFx, ['seeWidth']), 'CONFIG.VISUALS.abilityFx.seeWidth: above 0 (m).');
    const Sp = CONFIG.VISUALS.abilityFx.serpent, Ro = CONFIG.VISUALS.abilityFx.ronin, Pu = CONFIG.VISUALS.abilityFx.puppet;
    need(Sp && ['color', 'core', 'ink', 'lit'].every(n => hx(Sp[n])) && Array.isArray(Sp.lights) && Sp.lights.every(s => slotsOf('serpent:').has(s))
      && Number.isInteger(Sp.segs) && Sp.segs >= 4 && pos(Sp, ['outline', 'thick', 'turns', 'gap', 'climb', 'head', 'squeeze', 'squeezeTime', 'hissTime', 'boost', 'rise', 'fade', 'motes'])
      && Sp.squeeze < 0.5 && num(Sp.spin) && hb(Sp.burst) && hb(Sp.hitBurst),
      "CONFIG.VISUALS.abilityFx.serpent: color, core, ink and lit as hex, lights a list of its model's slots, a whole segs of 4 or more, outline, thick, turns, gap, climb, head, squeeze (under 0.5), squeezeTime, hissTime, boost, rise, fade and motes above 0, a spin, burst and hitBurst.");
    need(Ro && Ro.ink === true && pos(Ro, ['star', 'deflectTime']) && Ro.deflect && typeof Ro.deflect === 'object' && Pu && pos(Pu, ['strings'])
      && num(Pu.see) && Pu.see > 0 && Pu.see <= 1 && pos(CONFIG.abilities.summons.puppet, ['drop']),
      'CONFIG.VISUALS.abilityFx: the ronin is ink with star and deflectTime above 0 and a deflect key pose; the puppet strings above 0, see above 0 up to 1, and CONFIG.abilities.summons.puppet a drop above 0.');
    const L = CONFIG.VISUALS.abilityFx.lantern;
    need(L && ['color', 'core', 'deep', 'ink'].every(n => hx(L[n])) && [L.burst, L.hitBurst].every(B => B && pos(B, ['count', 'speed']) && hx(B.color)) && pos(L, ['outline', 'bob', 'bobTime', 'rise', 'fade', 'ball', 'burstSize', 'warm', 'puff', 'sway', 'turn', 'motes']),
      'CONFIG.VISUALS.abilityFx.lantern: color, core, deep and ink as hex, burst and hitBurst with count, speed and a hex colour; outline, bob, bobTime, rise, fade, ball, burstSize, warm, puff, sway, turn and motes above 0.');
  }
  // An ability's text is only its trigger and effect, in the fewest plain words (Aleix, 2026-11-14; a {key} is one word).
  const ABILITY_TEXT_MAX = { words: 9, chars: 56 };
  // (pass 513) Story's permanent abilities: each won from a Story boss, its mods real and its text fits the same card.
  {
    const storyBosses = ALL_LEVELS.filter(l => l.story && l.story.boss).map(l => l.story.boss);
    const seen = new Set();
    for (const b of STORY_ABILITIES) {
      const where = `Story ability ${b.id}`, mods = Object.keys(b.mods || {});
      need(typeof b.id === 'string' && /^[a-z0-9-]+$/.test(b.id) && !seen.has(b.id) && typeof b.name === 'string' && b.name.trim(),
        `${where}: an id (a-z, 0-9, -) unique among Story abilities, and a name.`);
      seen.add(b.id);
      need(storyBosses.includes(b.boss) && !!ENEMY_BY_ID[b.boss], `${where}: its boss ${b.boss} must be the boss of a Story level.`);
      need(mods.length > 0 && mods.every(k => late.ABILITY_MODS[k] && Number.isFinite(b.mods[k]) && b.mods[k] > 0 && b.mods[k] <= 1),
        `${where}: mods are known ABILITY_MODS keys with a fraction in (0, 1].`);
      const holes = [...(typeof b.text === 'string' ? b.text : '').matchAll(/\{(\w+)\}/g)].map(m => m[1]);
      need(typeof b.text === 'string' && b.text.trim() && holes.every(k => mods.includes(k)) && mods.every(k => holes.includes(k)),
        `${where}: its text needs one {placeholder} per mod, and only those.`);
      if (typeof b.text === 'string') { const words = b.text.replace(/\{\w+\}/g, 'n').trim().split(/\s+/).length;
        need(words <= ABILITY_TEXT_MAX.words && b.text.length <= ABILITY_TEXT_MAX.chars,
          `${where}: its text is ${words} words and ${b.text.length} characters; at most ${ABILITY_TEXT_MAX.words} and ${ABILITY_TEXT_MAX.chars}.`); }
    }
  }
  const COMMON_POWERS = ['spark', 'lick', 'molten', 'lateCut', 'afterimage', 'whirl', 'thorns', 'burnHits', 'shards', 'reflect'];
  for (const b of ABILITIES) {
    const where = `Ability ${b.id}`, R = RAR[b.rarity], kinds = ['mods', 'perk', 'power'].filter(k => b[k]);
    need(typeof b.id === 'string' && /^[a-z0-9-]+$/.test(b.id) && typeof b.name === 'string' && b.name.trim() && typeof b.text === 'string' && b.text.trim(),
      `${where}: an id (a-z, 0-9, -), a name and a text.`);
    if (typeof b.text === 'string') { const words = b.text.replace(/\{\w+\}/g, 'n').trim().split(/\s+/).length;
      need(words <= ABILITY_TEXT_MAX.words && b.text.length <= ABILITY_TEXT_MAX.chars,
        `${where}: its text is ${words} words and ${b.text.length} characters; at most ${ABILITY_TEXT_MAX.words} and ${ABILITY_TEXT_MAX.chars}: only the trigger and the effect.`); }
    need(!!R, `${where}: unknown rarity ${b.rarity} (CONFIG.abilities.rarity).`);
    need(b.plain === undefined || b.plain === true && b.mods && b.rarity === 'common', `${where}: plain is only true, and only on a common with mods.`);
    need(kinds.length === 1 && (b.mods ? b.rarity === 'common' : b.perk ? b.rarity !== 'legendary' : true),
      `${where}: one of mods (a common), perk (a common or a rare) or power (any rarity).`);
    need(b.party === undefined || b.party === true, `${where}: party is only true.`);
    need(b.needs === undefined || late.ABILITY_KEYS.includes(b.needs), `${where}: needs names a key (${late.ABILITY_KEYS.join(', ')}).`);
    // Legendaries II (pass 154): each new power's numbers in their range.
    const pv = b.power && Array.isArray(b.levels) ? b.levels : [];
    if (b.power && b.power.then === 'sunLines') need(pv.every(v => v.strikes === 2 * CONFIG.finisher.steps && v.damage > 0),
      `${where}: sunLines' strikes are two a cut, 2 × CONFIG.finisher.steps (${2 * CONFIG.finisher.steps}), with a damage.`);
    if (b.power && b.power.then === 'shadeClone') need(pv.every(v => Number.isInteger(v.most) && v.most >= 1 && v.most <= CONFIG.abilities.summons.shadeClone.flanks.length),
      `${where}: shadeClone's most is a whole number from 1 to its flanks (${CONFIG.abilities.summons.shadeClone.flanks.length}).`);
    if (b.power && b.power.then === 'refillKeys') need(b.needs === 'ultimate', `${where}: refillKeys needs the ultimate key held (needs: 'ultimate').`);
    // Ultimates I (pass 156): key 4's, each a whole number of blows.
    const ult = b.power && ['dragon', 'quake', 'beam', 'iceLotus', 'tempest', 'greatWave', 'skyBlade', 'phoenix', 'blackStar', 'inkWorld', 'worldCut', 'colossus', 'legion'].includes(b.power.then);
    if (ult) need(b.key === 'ultimate' && b.power.when === 'press', `${where}: ${b.power.then} is an Ultimate's (key 'ultimate', when 'press').`);
    if (ult && b.power.then === 'dragon') need(pv.every(v => Number.isInteger(v.strikes) && v.strikes >= 1 && v.lead > 0 && v.every > 0),
      `${where}: dragon's strikes a whole number from 1, lead and every above 0.`);
    if (ult && ['beam', 'iceLotus', 'tempest'].includes(b.power.then)) need(pv.every(v => v.every > 0 && Math.abs(v.time / v.every - Math.round(v.time / v.every)) < 1e-6 && v.time / v.every >= 1),
      `${where}: ${b.power.then}'s time is a whole number of \`every\` (one blow each).`);
    // Ultimates II (pass 157).
    if (ult && b.power.then === 'phoenix') need(pv.every(v => Number.isInteger(v.strikes) && v.strikes >= 1 && v.strikes <= 6 && v.damage > 0),
      `${where}: phoenix's strikes a whole number from 1 to 6, with a damage.`);
    if (ult && b.power.then === 'greatWave') need(pv.every(v => v.width > 0 && v.reach > 0 && v.damage > 0), `${where}: greatWave's width, reach and damage above 0.`);
    if (ult && b.power.then === 'skyBlade') need(pv.every(v => v.damage > 0), `${where}: skyBlade's damage above 0.`);
    // Ultimates III (pass 158).
    if (ult && b.power.then === 'inkWorld') need(pv.every(v => v.time > 0 && v.share > 0 && v.share <= 1), `${where}: inkWorld's time above 0, its share above 0 and at most 1.`);
    if (ult && b.power.then === 'worldCut') need(pv.every(v => v.damage > 0), `${where}: worldCut's damage above 0.`);
    if (ult && b.power.then === 'colossus') need(pv.every(v => v.damage > 0 && v.reach > 0), `${where}: colossus's damage and reach above 0.`);
    if (ult && b.power.then === 'legion') need(pv.every(v => v.damage > 0 && v.every > 0 && Math.abs(v.time / v.every - Math.round(v.time / v.every)) < 1e-6 && v.time / v.every >= 1),
      `${where}: legion's damage above 0, its time a whole number of \`every\`.`);
    if (ult && b.power.then === 'blackStar') need(pv.every(v => v.time > 0 && v.radius > 0 && v.damage > 0), `${where}: blackStar's time, radius and damage above 0.`);
    // A common's perk (pass 114) is one js/common-fx.js draws: its cue in COMMON_PERKS (never a camera kick).
    if (b.perk && b.rarity === 'common') need(late.COMMON_PERKS.has(b.perk.when + '/' + b.perk.then) || b.perk.when + '/' + b.perk.then === 'revive/reviveHeal',
      `${where}: a common's perk is one of COMMON_PERKS (js/abilities.js) or revive/reviveHeal.`);
    // A common's power (pass 112) is one of the small strikes js/common-fx.js draws, never pressed.
    if (b.power && b.rarity === 'common') need(b.power.when !== 'press' && COMMON_POWERS.includes(b.power.then),
      `${where}: a common's power is not pressed and is one js/common-fx.js draws (${COMMON_POWERS.join(', ')}).`);
    // The number keys (pass 87): every pressed ability names exactly one key, always the same; nothing else names one.
    const pressed = (b.perk || b.power || {}).when === 'press';
    need(pressed === (b.key !== undefined) && (b.key === undefined || late.ABILITY_KEYS.includes(b.key)),
      `${where}: a pressed ability (when: 'press') names exactly one key (${late.ABILITY_KEYS.join(', ')}), and only a pressed one names a key.`);
    if (b.key !== undefined && !(R && R.given)) need((b.key === 'ultimate') === (b.rarity === 'legendary'),
      `${where}: key ultimate is a legendary's, strike, guard and summon a rare's (a given rarity's may be any key).`);
    // A given ability (pass 159, Story's four): one per key, never a starter. The old road's levels gave them; since pass
    // 373 none does (S6 makes Story's own).
    if (R && R.given) {
      need(b.story && Number.isInteger(b.story.chapter) && b.story.chapter >= 1 && typeof b.story.place === 'string' && b.story.place.trim() && b.key !== undefined,
        `${where}: a ${b.rarity} ability names a key and a story { chapter (a whole number from 1), place }.`);
      need(ABILITIES.filter(o => o.rarity === b.rarity && o.key === b.key).length === 1, `${where}: no other ${b.rarity} ability for key ${b.key}.`);
    } else need(b.story === undefined, `${where}: only a given rarity's ability has a story.`);
    // Story's four (pass 159): each new power's numbers in their range.
    if (b.power && b.power.then === 'scarfBlade') need(pv.every(v => v.damage > 0 && v.reach > 0), `${where}: scarfBlade's damage and reach above 0.`);
    if (b.power && b.power.then === 'oathShield') need(pv.every(v => v.time > 0 && v.damage > 0), `${where}: oathShield's time and damage above 0.`);
    if (b.power && b.power.then === 'seven') need(pv.every(v => v.every > 0 && v.damage > 0 && v.draw >= 0 && v.draw <= v.time
      && Math.abs(v.time - v.every * (CONFIG.abilities.summons.seven.count + 2)) < 1e-6),
      `${where}: seven's every and damage above 0, draw from 0 to time, time one \`every\` for each founder, the gather and the blow together (count + 2).`);
    if (b.power && b.power.then === 'bellToll') need(pv.every(v => v.time > 0 && v.damage > 0), `${where}: bellToll's time and damage above 0.`);
    if (!R || kinds.length !== 1 || !Array.isArray(b.levels)) { need(Array.isArray(b.levels), `${where}: levels must be a list.`); continue; }
    need(b.levels.length === R.levels, `${where}: ${R.levels} levels for a ${b.rarity}.`);
    const plan = b.perk ? late.ABILITY_PERKS[b.perk.when + '/' + b.perk.then] : b.power ? late.ABILITY_POWERS[b.power.when + '/' + b.power.then] : null;
    if (b.perk) need(!!plan, `${where}: unknown perk ${b.perk.when}/${b.perk.then} (ABILITY_PERKS).`);
    if (b.power) {
      need(!!plan, `${where}: unknown power ${b.power.when}/${b.power.then} (ABILITY_POWERS).`);
      need(b.power.action === undefined || Object.hasOwn(PLAYER_DEF.moveset.air, b.power.action), `${where}: power action must be one of the player's air attacks.`);
      need(b.power.once === undefined || typeof b.power.once === 'boolean', `${where}: power once must be true or false.`);
    }
    const keys = Object.keys(b.levels[0] || {});
    for (const [i, v] of b.levels.entries()) {
      need(v && Object.keys(v).length && Object.values(v).every(x => num(x) && x > 0), `${where}: level ${i + 1} needs positive numbers.`);
      need(v && Object.keys(v).join() === keys.join(), `${where}: every level has the same numbers.`);
      need(v && Object.entries(v).every(([k, x]) => (ABILITY_UNITS[k] !== 'n' || Number.isInteger(x)) && (!ABILITY_SHARES.includes(k) || x <= 1)),
        `${where}: level ${i + 1}: counts whole, shares (${ABILITY_SHARES.join(', ')}) at most 1.`);
      if (b.mods) need(v && Object.keys(v).every(k => Object.hasOwn(late.ABILITY_MODS, k)) && (late.ABILITY_MODS[keys[0]] !== 'less' || Object.values(v).every(x => x < 1)),
        `${where}: level ${i + 1}: each number one of ABILITY_MODS (a cut below 1).`);
      if (plan) need(v && plan.every(k => num(v[k])), `${where}: level ${i + 1} needs ${plan.join(', ')}.`);
      if (i && v && b.mods) need(keys.every(k => v[k] > b.levels[i - 1][k]), `${where}: each level gives more than the one before.`);
    }
    for (const m of b.text.matchAll(/\{(\w+)\}/g)) need(keys.includes(m[1]), `${where}: its text names {${m[1]}}, not one of its numbers.`);
    need(!/\{[^}]*$|^[^{]*\}/.test(b.text), `${where}: unbalanced braces in its text.`);
    if (visual) need(typeof late.ABILITY_ICONS === 'object' && typeof late.ABILITY_ICONS[b.id] === 'string', `${where}: no icon in ABILITY_ICONS (js/ability-cards.js).`);
  }
  const BC = BL.commons;
  need(BC && ['pastGap', 'lateCut', 'imageDelay', 'imageReach', 'whirlRadius', 'thornReach', 'shardDelay'].every(k => num(BC[k]) && BC[k] > 0),
    'CONFIG.abilities.commons: pastGap, lateCut, imageDelay, imageReach, whirlRadius, thornReach and shardDelay, each above 0.');
  const FB = BL.flashBehind;
  need(FB && ['range', 'gap', 'time'].every(k => num(FB[k]) && FB[k] > 0), 'CONFIG.abilities.flashBehind: range, gap and time, each above 0.');
  // Legendaries I (pass 151): Storm King's crown, Gale Crescent's cage, the rest after a hold.
  need(BL.crown && ['gap', 'reach'].every(k => num(BL.crown[k]) && BL.crown[k] > 0) && BL.cage && ['lead', 'reach'].every(k => num(BL.cage[k]) && BL.cage[k] > 0)
    && num(BL.holdRest) && BL.holdRest >= 0, 'CONFIG.abilities: crown { gap, reach } and cage { lead, reach } above 0, holdRest 0 or more.');
  // Story's four (pass 159): the scarf's beat and band, the bell's first toll, the Seven's blow together and how many rise.
  need(BL.story && ['scarf', 'scarfWidth', 'bell', 'together'].every(k => num(BL.story[k]) && BL.story[k] > 0) && Object.keys(BL.story).length === 4
    && Number.isInteger(BL.summons.seven.count) && BL.summons.seven.count >= 1,
    'CONFIG.abilities.story: scarf, scarfWidth, bell and together above 0; summons.seven.count a whole number from 1.');
  const UL = BL.ult;
  need(UL && ['quake', 'beam', 'lotus', 'tempest', 'follow'].every(k => num(UL[k]) && UL[k] > 0) && num(UL.pinTurn) && UL.pinTurn >= 0 && UL.pinTurn <= 1,
    'CONFIG.abilities.ult: quake, beam, lotus, tempest and follow above 0; pinTurn from 0 to 1.');
  need(['wave', 'sky', 'skyRadius', 'star', 'pull', 'diveReach'].every(k => num(UL[k]) && UL[k] > 0),
    'CONFIG.abilities.ult: wave, sky, skyRadius, star, pull and diveReach above 0 (Ultimates II).');
  need(['inkDelay', 'cut', 'cutLength', 'cutWidth', 'giant', 'giantArc', 'legion', 'legionBack', 'legionLength', 'legionWidth'].every(k => num(UL[k]) && UL[k] > 0) && UL.giantArc <= 360 && UL.cut > 0.4 && UL.giant > 0.85,   // the drawing's glint and wind-up (js/legend-fx-5.js) come first
    'CONFIG.abilities.ult: inkDelay, cut, cutLength, cutWidth, giant, giantArc (at most 360), legion, legionBack, legionLength and legionWidth above 0, cut over 0.4 s and giant over 0.85 s (Ultimates III).');
  const PX = BL.phoenix;
  need(PX && ['burst', 'up', 'rise', 'dive', 'gap', 'past', 'land'].every(k => num(PX[k]) && PX[k] > 0) && num(PX.grace) && PX.grace >= 0,
    'CONFIG.abilities.phoenix: burst, up, rise, dive, gap, past and land above 0; grace 0 or more.');
  const CS = BL.crescent, CY = BL.cyclone, MK = BL.mark;
  need(CS && num(CS.reach) && CS.reach > 0 && num(CS.width) && CS.width > 0, 'CONFIG.abilities.crescent: reach and width, each above 0.');
  need(CY && num(CY.gap) && CY.gap > 0, 'CONFIG.abilities.cyclone: gap above 0.');
  need(MK && num(MK.keep) && MK.keep > 0, 'CONFIG.abilities.mark: keep above 0.');
  const SP = BL.spikes, FI = BL.fist, RF = BL.risingFire, CL = BL.clap;
  need(SP && num(SP.width) && SP.width > 0 && num(SP.speed) && SP.speed > 0, 'CONFIG.abilities.spikes: width and speed, each above 0.');
  need(FI && num(FI.delay) && FI.delay >= 0 && FI.delay <= 0.6 && num(FI.radius) && FI.radius > 0, 'CONFIG.abilities.fist: delay from 0 to 0.6, radius above 0.');
  need(RF && num(RF.delay) && RF.delay >= 0 && RF.delay <= 0.5 && num(RF.radius) && RF.radius > 0, 'CONFIG.abilities.risingFire: delay from 0 to 0.5, radius above 0.');
  need(CL && num(CL.angle) && CL.angle > 0 && CL.angle <= 180, 'CONFIG.abilities.clap: angle above 0, up to 180.');
  const FL = BL.flurry, DR = BL.drill, STI = BL.stitch, BO = BL.boomerang, CN = BL.clones, IA = BL.iai, lead = v => num(v) && v >= 0 && v <= 0.5;
  need(FL && num(FL.reach) && FL.reach > 0 && num(FL.time) && FL.time > 0, 'CONFIG.abilities.flurry: reach and time, each above 0.');
  need(DR && lead(DR.lead), 'CONFIG.abilities.drill: lead from 0 to 0.5.');
  need(STI && lead(STI.lead) && num(STI.every) && STI.every > 0, 'CONFIG.abilities.stitch: lead from 0 to 0.5, every above 0.');
  need(BO && num(BO.time) && BO.time > 0 && num(BO.past) && BO.past >= 0 && num(BO.width) && BO.width > 0, 'CONFIG.abilities.boomerang: time above 0, past 0 or more, width above 0.');
  need(CN && lead(CN.lead), 'CONFIG.abilities.clones: lead from 0 to 0.5.');
  need(IA && num(IA.stance) && IA.stance > 0 && num(IA.beat) && IA.beat >= 0 && IA.beat <= 0.6 && num(IA.width) && IA.width > 0, 'CONFIG.abilities.iai: stance above 0, beat from 0 to 0.6, width above 0.');
  need(num(BL.rootSlip) && BL.rootSlip > 0, 'CONFIG.abilities.rootSlip: above 0.');
  // Guard I (batch 8): Unbroken's floor, a pool's share for another, how many pools at once, a vanish's slack on the server.
  need(BL.undying && num(BL.undying.floor) && BL.undying.floor > 0 && BL.shared && num(BL.shared.pool) && BL.shared.pool >= 0 && BL.shared.pool <= 1
    && Number.isInteger(BL.pools) && BL.pools >= 1 && num(BL.guardSlack) && BL.guardSlack >= 0,
    'CONFIG.abilities: undying.floor above 0, shared.pool from 0 to 1, pools a whole number from 1, guardSlack 0 or more.');
  // Guard II (batch 9): the bounce's multiplier, the husk's step and body, how many domes, the rewind's trail, the seal's recovery.
  const HK = BL.husk, RW = BL.rewind;
  need(BL.reflect && num(BL.reflect.mul) && BL.reflect.mul > 0 && HK && ['step', 'body', 'height', 'radius'].every(k => num(HK[k]) && HK[k] > 0)
    && Number.isInteger(BL.domes) && BL.domes >= 1 && RW && num(RW.every) && RW.every > 0 && Number.isInteger(RW.slots) && RW.slots >= 2
    && num(RW.glide) && RW.glide > 0 && BL.seal && num(BL.seal.recover) && BL.seal.recover >= 0,
    'CONFIG.abilities: reflect.mul, husk step, body, height and radius above 0, domes a whole number from 1, rewind.every and glide above 0 with slots a whole number from 2, seal.recover 0 or more.');
  // Hourglass's trail must reach back as far as its longest rewind.
  if (RW) for (const b of ABILITIES) if (b.perk && b.perk.then === 'rewind') need(b.levels.every(v => v.time <= (RW.slots - 1) * RW.every + 1e-9),
    `Ability ${b.id}: a rewind of at most ${(RW.slots - 1) * RW.every} s (CONFIG.abilities.rewind slots and every).`);
  const GF = CONFIG.VISUALS.abilityFx.guard;   // js/guard-fx.js's sizes and times
  if (visual) need(GF && ['mend', 'mendRise', 'mendTime', 'shell', 'star', 'roots', 'flame', 'flare', 'flareRing', 'plate'].every(k => num(GF[k]) && GF[k] > 0) && num(GF.faint) && GF.faint >= 0 && GF.faint < 1,
    'VIS.abilityFx.guard: mend, mendRise, mendTime, shell, star, roots, flame, flare, flareRing and plate above 0; faint from 0 to under 1.');
  const G2 = CONFIG.VISUALS.abilityFx.guard2;   // js/guard-fx-2.js's sizes
  if (visual) need(G2 && ['pane', 'paneOff', 'star', 'huskRing', 'scorch', 'dial', 'answer', 'waist', 'rewindRing', 'seal'].every(k => num(G2[k]) && G2[k] > 0) && num(G2.sealUp) && G2.sealUp > 0 && G2.sealUp <= 1.5,
    'VIS.abilityFx.guard2: pane, paneOff, star, huskRing, scorch, dial, answer, waist, rewindRing and seal above 0; sealUp above 0, at most 1.5.');
  const EC = BL.echo, OC = BL.overcharge;
  need(EC && num(EC.keep) && EC.keep > 0 && num(EC.delay) && EC.delay >= 0 && EC.delay <= 0.5, 'CONFIG.abilities.echo: keep above 0, delay from 0 to 0.5.');
  need(OC && num(OC.most) && OC.most > 0 && OC.most <= 2, 'CONFIG.abilities.overcharge: most above 0, at most 2.');
  const RS = CONFIG.VISUALS.abilityFx.rareStrike;   // js/rare-strike-fx.js's sizes and times
  const SFX = CONFIG.VISUALS.abilityFx.strike;   // js/strike-fx.js's sizes
  const SF2 = CONFIG.VISUALS.abilityFx.strike2;   // js/strike-fx-2.js's
  if (visual) need(SF2 && ['fan', 'drill', 'spike', 'disc', 'waist', 'clone'].every(k => num(SF2[k]) && SF2[k] > 0) && num(SF2.drillTurn) && num(SF2.drillPitch) && Math.abs(SF2.drillPitch) < 1.5,
    'VIS.abilityFx.strike2: fan, drill, spike, disc, waist and clone, each above 0; drillTurn and drillPitch (rad, the pitch under 1.5).');
  if (visual) need(SFX && ['petal', 'petalGap', 'burst', 'sweep', 'crescent', 'waist', 'cutStar', 'spike', 'fist', 'fang', 'clapStar'].every(k => num(SFX[k]) && SFX[k] > 0),
    'VIS.abilityFx.strike: petal, petalGap, burst, sweep, crescent, waist, cutStar, spike, fist, fang and clapStar, each above 0.');
  if (visual) need(RS && ['tide', 'crest', 'moon', 'moonLift', 'cutWidth', 'waist', 'dustLife', 'burst', 'petal', 'whirl', 'shell', 'mark'].every(k => num(RS[k]) && RS[k] > 0),
    'VIS.abilityFx.rareStrike: tide, crest, moon, moonLift, cutWidth, waist, dustLife, burst, petal, whirl, shell and mark, each above 0.');
  const FK = CONFIG.VISUALS.foeKit;   // pass 331: js/foe-kit-fx.js's sizes and lives
  if (visual) need(FK && FK.rope && FK.shout && FK.rallied && FK.icon && ['width', 'barbSize', 'cutLife', 'snap'].every(k => num(FK.rope[k]) && FK.rope[k] > 0) && ['beamWidth', 'beamLife', 'brokenLife', 'shatter'].every(k => num(FK.shout[k]) && FK.shout[k] > 0)
      && num(FK.rallied.tint) && FK.rallied.tint >= 0 && FK.rallied.tint <= 1 && num(FK.rallied.breathe) && FK.rallied.breathe > 0 && FK.rallied.breathe < 3
      && ['rally', 'pip', 'hunt', 'lift'].every(k => num(FK.icon[k]) && FK.icon[k] > 0) && Number.isInteger(FK.icon.pool) && FK.icon.pool >= 4,
    'VIS.foeKit: rope width, barbSize, cutLife and snap, shout beamWidth, beamLife, brokenLife and shatter above 0; rallied tint 0..1 and breathe under 3 Hz; icon rally, pip, hunt and lift above 0, a pool of 4 or more.');
  // pass 362: what each mark over a foe means (js/mark-lines.js), one short line each; its timings; the helm's light
  need(typeof MARK_LINES === 'object' && ['door', 'shout', 'rallied', 'hunt'].every(k => k in MARK_LINES)
      && Object.values(MARK_LINES).every(t => typeof t === 'string' && t.trim() && t.length <= 60),
    'MARK_LINES: a line for door, shout, rallied and hunt, each a plain sentence of at most 60 characters.');
  const ML = CONFIG.VISUALS.markLines, HB = CONFIG.VISUALS.helmBeam, HR = CONFIG.VISUALS.helmRing;
  if (visual) need(ML && num(ML.least) && ML.least > 0 && num(ML.hold) && ML.hold >= ML.least && num(ML.side) && num(ML.top) && ML.top >= 0 && ML.top < 0.5 && typeof ML.storageKey === 'string'
      && HB && num(HB.radius) && HB.radius > 0 && num(HB.opacity) && HB.opacity > 0 && HB.opacity <= 1 && num(HB.wheel) && HB.wheel >= 0
      && HR && num(HR.every) && HR.every >= 1 / 3 && num(HR.peak) && HR.peak > 0 && HR.peak <= 1,
    'VIS.markLines: least above 0, hold at least least, side, a storageKey; VIS.helmBeam radius above 0, opacity in (0, 1], wheel 0 or more; VIS.helmRing every at least 1/3 s (under 3 Hz), peak in (0, 1].');
  for (const k of Object.keys(ABILITY_UNITS)) need(['s', 'm', 'n'].includes(ABILITY_UNITS[k]), `ABILITY_UNITS ${k}: s, m or n.`);
  const BP = BL.press, PG = BP && BP.gain;
  need(PG && ['hit', 'skill', 'deflect', 'dodge', 'finisher'].every(k => num(PG[k]) && PG[k] >= 0) && PG.hit > 0 && num(BP.range) && BP.range > 0
    && num(BP.slack) && BP.slack >= 0 && BP.slack < 1 && num(BP.reachSlack) && BP.reachSlack >= 0 && num(BP.botReach) && BP.botReach > 0 && num(BP.botHeal) && BP.botHeal > 0 && BP.botHeal <= 1,
    'CONFIG.abilities.press: gain { hit above 0; skill, deflect, dodge, finisher 0 or more }, range above 0, slack from 0 to under 1, reachSlack 0 or more, botReach above 0, botHeal above 0 up to 1.');
  for (const key of late.ABILITY_KEYS) need(ABILITIES.some(b => b.key === key), `Abilities: key ${key} needs at least one ability to fill it.`);
  // (pass 410) the hand-look lock release and the pad's rumble
  { const Mo = CONFIG.mouse, Gp = CONFIG.gamepad, Ru = Gp && Gp.rumble;
    need(Mo && num(Mo.unlock) && Mo.unlock > 0 && num(Mo.unlockFade) && Mo.unlockFade > 0 && Gp && num(Gp.unlock) && Gp.unlock > Gp.flick && Gp.unlock <= 1
      && num(Gp.unlockHold) && Gp.unlockHold > 0 && Ru && ['hit', 'counter', 'takedown'].every(k => Array.isArray(Ru[k]) && Ru[k].length === 3 && Ru[k].every(x => num(x) && x >= 0 && x <= 1)),
      'CONFIG.mouse.unlock and unlockFade above 0; CONFIG.gamepad.unlock above flick and at most 1, unlockHold above 0, rumble hit/counter/takedown each [seconds, strong, weak] from 0 to 1.'); }
  // (pass 410) every older action name stands for a named action the devices bind (js/data/actions.js, js/input.js)
  for (const [old, a] of Object.entries(ACTION_ALIASES)) need(typeof a === 'string' && old !== a && !(a in ACTION_ALIASES)
    && (!visual || (Object.hasOwn(late.DEFAULT_ACTIONS, a) && !Object.hasOwn(late.DEFAULT_ACTIONS, old))), `ACTION_ALIASES ${old}: must name an action of DEFAULT_ACTIONS (js/input.js), itself no alias.`);
  if (visual) late.ABILITY_KEYS.forEach((k, i) => need(Object.hasOwn(late.DEFAULT_ACTIONS, `ability${i + 1}`), `Key ${k}: no ability${i + 1} binding (js/input.js).`));
  // Levels and crates (js/data/crates.js): xp, levels, odds, the roll and the starter set.
  const CR = CRATES, whole0 = x => Number.isInteger(x) && x >= 0;
  need(CR && ['fight', 'crowned', 'minute', 'least'].every(k => whole0(CR.xp?.[k])) && ['first', 'step', 'most'].every(k => whole0(CR.level?.[k])) && CR.level.first > 0 && CR.level.most >= CR.level.first,
    'CRATES: xp fight, crowned, minute and least, and level first, step and most, whole numbers of 0 or more (first above 0, most at least first).');
  need(DRAWN.every(r => num(CR.odds?.[r]) && CR.odds[r] >= 0) && Object.values(CR.odds).some(w => w > 0), 'CRATES.odds: a weight of 0 or more for each rarity, one above 0.');
  need(Number.isInteger(CR.roll?.tiles) && Number.isInteger(CR.roll.land) && CR.roll.land > 0 && CR.roll.land < CR.roll.tiles - 2 && num(CR.roll.time) && CR.roll.time > 0 && num(CR.roll.still) && CR.roll.still > 0,
    'CRATES.roll: whole tiles, the reward at a whole land with tiles after it, a time and a still above 0.');
  // The starter set (PLAN.md item 7): known abilities, each once, some of each rarity, every number key filled (a fresh
  // player can be offered something for each) and a pick before fight 1.
  const STARTER = CR.starter;
  need(Array.isArray(STARTER) && STARTER.every(id => Object.hasOwn(ABILITY_BY_ID, id)) && new Set(STARTER).size === STARTER.length, 'CRATES.starter: ability ids, each once.');
  need(Number.isInteger(CR.save) && CR.save >= 1, 'CRATES.save: a whole version of 1 or more.');
  need(Number.isInteger(CR.pity?.first) && Number.isInteger(CR.pity?.apart) && CR.pity.first >= 1 && CR.pity.apart >= CR.pity.first,
    'CRATES.pity: whole numbers first (1 or more) and apart (at least first).');
  if (Array.isArray(STARTER)) {
    need(DRAWN.every(r => CRATE_MIN[r] >= 1) && cratePool(STARTER)?.length === STARTER.length, 'CRATES.starter: at least one of each rarity.');
    for (const key of late.ABILITY_KEYS) need(STARTER.some(id => ABILITY_BY_ID[id]?.key === key), `CRATES.starter: an ability for key ${key}.`);
    need(STARTER.filter(id => BL.first.includes(ABILITY_BY_ID[id]?.rarity)).length >= BL.offer, 'CRATES.starter: a whole offer for the first pick (CONFIG.abilities.first).');
    need(ABILITIES.length > STARTER.length, 'CRATES.starter: a crate needs abilities outside the starter set.');
  }
  for (const r of DRAWN) need(ABILITIES.filter(b => b.rarity === r).length >= BL.offer + CONFIG.swift.extra, `Abilities: at least ${BL.offer + CONFIG.swift.extra} of rarity ${r}, to fill an offer.`);
  need(num(botConfig.parryChanceScale) && botConfig.parryChanceScale >= 0 && botConfig.parryChanceScale <= 1, 'Bot parryChanceScale must be 0..1.');
  need(typeof botConfig.cancelDeflect === 'boolean', 'Bot cancelDeflect must be true or false.');
  for (const [group, fields] of Object.entries({ tempo: ['comboBase', 'comboAggression', 'punishCombo', 'finishBelow'],
    defence: ['walkMargin', 'walkLead', 'margin', 'clear'], string: ['outrun'], yieldTo: ['range', 'late'], jumpDodge: ['clearance', 'timingMargin', 'followMargin', 'maxSpeed'] }))
    for (const key of fields) need(num(botConfig[group]?.[key]) && botConfig[group][key] >= 0, `Bot ${group}.${key} must be non-negative.`);
  // Temperaments (v7.52.0): ordered positive pairs and positive gaps.
  const pair = r => Array.isArray(r) && r.length === 2 && r.every(num) && r[0] >= 0 && r[1] >= r[0];
  need(pair(botConfig.moodJitter) && botConfig.moodJitter[0] > 0 && pair(botConfig.slip?.early) && pair(botConfig.slip?.late) && num(botConfig.slip.lateShare) && botConfig.slip.lateShare >= 0 && botConfig.slip.lateShare <= 1 &&
    num(botConfig.behindMargin) && botConfig.behindMargin >= 0 && num(botConfig.fightGap) && botConfig.fightGap > 0,
    'Bot moodJitter, slip.early and slip.late need ordered pairs and slip.lateShare a share (0..1); behindMargin and fightGap must be non-negative and positive.');
  for (const key of ['comboBase', 'comboAggression', 'punishCombo', 'finishBelow'])
    need(botConfig.tempo[key] <= 1, `Bot tempo.${key} must be 0..1.`);
  for (const key of ['punishWindow', 'punishRecovery', 'punishCommit']) need(num(botConfig.tempo[key]) && botConfig.tempo[key] > 0, `Bot tempo.${key} must be positive.`);
  { const D = botConfig.dashIn, T = botConfig.tempo;   // pass 88: finishers and dash attacks
    need(['finisher', 'finisherOpening'].every(k => num(T[k]) && T[k] >= 0) && D && pair(D.gap) && ['rate', 'rest', 'heavy', 'counterReach'].every(k => num(D[k]) && D[k] >= 0),
      'Bot tempo.finisher and finisherOpening must be 0 or more; dashIn needs gap [near, far] and rate, rest, heavy, counterReach of 0 or more.'); }
  for (const key of ['windowSlack', 'minWindow'])
    need(num(botConfig.risk?.[key]) && botConfig.risk[key] > 0, `Bot risk.${key} must be positive.`);
  for (const key of ['combo', 'earlyRollChance'])
    need(num(botConfig.risk?.[key]) && botConfig.risk[key] >= 0 && botConfig.risk[key] <= 1, `Bot risk.${key} must be 0..1.`);
  for (const key of ['interval', 'duration', 'rollLead']) {
    const range = botConfig.risk?.[key];
    need(Array.isArray(range) && range.length === 2 && range.every(num) && range[0] > 0 && range[1] >= range[0],
      `Bot risk.${key} needs an ordered positive range.`);
  }
  // An aid, not a carry (pass 32, pass 35): caution, room and support; a bot keeps a player's full stats.
  const CA = botConfig.caution, RM = botConfig.room, SU = botConfig.support;
  need(CA && ['below', 'dry', 'slip'].every(k => num(CA[k]) && CA[k] >= 0 && CA[k] <= 1) && ['spacing', 'hunted', 'company', 'safety'].every(k => num(CA[k]) && CA[k] >= 0) && num(CA.patience) && CA.patience >= 1,
    'Bot caution needs below, dry and slip shares (0..1), non-negative spacing, hunted, company and safety, and patience of 1 or more.');
  need(RM && ['player', 'bot', 'lane', 'laneDepth', 'push'].every(k => num(RM[k]) && RM[k] >= 0) && RM.lane < Math.PI,
    'Bot room needs non-negative player, bot, laneDepth and push, and a lane under pi.');
  const BF = botConfig.fire;
  need(BF && ['margin', 'push', 'ending'].every(k => num(BF[k]) && BF[k] >= 0), 'Bot fire needs non-negative margin (m), push and ending (s).');
  const ST = CONFIG.storm;
  need(CONFIG.lamps && num(CONFIG.lamps.sync) && CONFIG.lamps.sync > 0 && CONFIG.lamps.sync <= 10, 'CONFIG.lamps.sync: s between the server lamp clocks, above 0 to 10.');   // (pass 447)
  need(num(CONFIG.lamps.lag) && CONFIG.lamps.lag >= 0 && CONFIG.lamps.lag <= 1, 'CONFIG.lamps.lag: s of a lamp’s turn the server allows a claim, 0 to 1.');
  if (visual) { const LB = late.VIS.lampBeam; need(!!LB && ['range', 'pool', 'lensSize', 'flare', 'rate'].every(k => num(LB[k]) && LB[k] > 0) && [LB.floor, LB.air].every(a => Array.isArray(a) && a.length === 2 && a.every(v => num(v) && v >= 0 && v <= 1)),
    'VIS.lampBeam: range, pool, lensSize, flare, rate above 0; floor and air [opacity at the lens, at the reach], 0 to 1.'); }   // (pass 447)
  const LK = CONFIG.lock;
  need(num(LK.range) && num(LK.breakRange) && LK.breakRange >= LK.range && LK.edge && num(LK.edge.inset) && LK.edge.inset >= 0 && num(LK.edge.size) && LK.edge.size > 0,
    'CONFIG.lock: range and breakRange (m, breakRange the further) and edge { inset, size } (px).');
  const ZP = CONFIG.player.zip;   // (pass 408) the zip
  need(num(CONFIG.enemy.reel) && CONFIG.enemy.reel >= 0 && CONFIG.enemy.reel <= 1, 'CONFIG.enemy.reel: m a countered foe reels clear (pass 453), 0 to 1.');
  need(['lead', 'hold', 'grace'].every(k => num(CONFIG.parry[k]) && CONFIG.parry[k] >= 0), 'CONFIG.parry: lead, hold and grace (s, 0 or more): the counter window and its sign (pass 453).');
  need(ZP && num(ZP.heldReach) && ZP.heldReach >= 0 && num(ZP.heldCone) && ZP.heldCone > 0 && ZP.heldCone <= Math.PI, 'CONFIG.player.zip: heldReach (m) 0 or more, heldCone (rad) above 0 to pi (the held-direction magnet, pass 485).');
  need(ZP && ['range', 'angleWeight', 'levelGap', 'speed', 'gap', 'arrive', 'wait'].every(k => num(ZP[k]) && ZP[k] >= 0) && ZP.speed > 0 && !('cone' in ZP) && ZP.speed * CONFIG.step < PLAYER_DEF.radius + CONFIG.height.railThickness,
    'CONFIG.player.zip needs range (no cone since pass 453: any foe in reach is a target), angleWeight, levelGap, gap, arrive, wait (0 or more) and a speed above 0 that moves less than a body and a rail in a step (no tunnelling).');
  { const K = CONFIG.player.climb;   // (pass 454) context moves
    need(K && ['dwell', 'vaultMax', 'depth', 'clear', 'vaultTime', 'climbMax', 'climbTime', 'climbPerM', 'keep'].every(k => num(K[k]) && K[k] >= 0) && K.vaultTime > 0 && K.climbTime > 0
      && K.pull > 0 && K.pull < 1 && K.vaultMax > CONFIG.height.stepUp && K.climbMax >= K.vaultMax,
      'CONFIG.player.climb: times (s) and heights (m) 0 or more (vaultTime and climbTime above 0), pull between 0 and 1, vaultMax above height.stepUp and climbMax at least vaultMax.'); }
  { const P = CONFIG.player.pivot;   // (pass 454) the plant-and-pivot (Player.update)
    need(P && ['speed', 'angle', 'spin', 'done'].every(k => num(P[k]) && P[k] > 0) && P.angle < Math.PI && P.spin >= 1,
      'CONFIG.player.pivot: speed (m/s), angle and done (rad) above 0, angle under pi, spin (x turnRate) 1 or more.'); }
  const VT = CONFIG.player.vault;
  need(VT && ['range', 'cone', 'lift'].every(k => num(VT[k]) && VT[k] > 0), 'CONFIG.player.vault needs range (m), cone (rad) and lift (m), all above 0.');
  need(num(LK.side) && LK.side >= 0 && LK.side < Math.PI / 2 && num(LK.sideFlip) && LK.sideFlip >= 0,
    'CONFIG.lock needs side (rad, 0 to under pi/2: the lock-on camera off the player-target line) and sideFlip (rad, 0 or more).');
  need(['shoulder', 'raise', 'lookUp', 'lookUpMax', 'leapFrame', 'leapDist'].every(k => num(LK[k]) && LK[k] >= 0) && ['yawOmega', 'rateSmooth', 'maxTurn', 'maxAccel', 'releaseDamp', 'frameOmega'].every(k => num(LK[k]) && LK[k] > 0),
    'CONFIG.lock: shoulder (m), raise, lookUp, lookUpMax, leapFrame, leapDist 0 or more; yawOmega, rateSmooth, maxTurn, maxAccel, releaseDamp, frameOmega positive (pass 325).');
  need(LK.top && ['room', 'feet'].every(k => num(LK.top[k]) && LK.top[k] > 0 && LK.top[k] < 1) && num(LK.top.pull) && LK.top.pull >= 0 && num(LK.top.weapon) && LK.top.weapon >= 0,
    'CONFIG.lock.top: room and feet between 0 and 1 (shares of half the screen), pull and weapon 0 or more m (pass 381, 450).');
  need(LK.clear && ['head', 'body', 'chest', 'foeBody', 'margin', 'side', 'up'].every(k => num(LK.clear[k]) && LK.clear[k] >= 0) && LK.clear.margin > 0 && LK.clear.chest <= 1,
    'CONFIG.lock.clear needs head, body (m), chest (0..1 of the foe), foeBody, margin (rad, above 0), side and up (m), none negative (pass 335).');
  need(ST && num(ST.lock) && ST.lock > 0 && ST.lock < 1 && num(ST.minTell) && ST.minTell > 0, 'CONFIG.storm needs lock (0 to 1) and minTell (s).');
  const PR = CONFIG.prisms;
  need(PR && Number.isInteger(PR.max) && PR.max >= 1 && Number.isInteger(PR.callAt) && PR.callAt >= 1 && PR.callAt <= PR.max
    && ['width', 'height', 'beamLen', 'minTell', 'flyHeight', 'life'].every(k => num(PR[k]) && PR[k] > 0) && num(PR.lock) && PR.lock > 0 && PR.lock < 1,
    'CONFIG.prisms needs max/callAt (whole, 1..max), lock (0 to 1), and positive width, height, beamLen, minTell, flyHeight and life.');
  need(CONFIG.burrow && num(CONFIG.burrow.near) && CONFIG.burrow.near > 0 && num(CONFIG.burrow.minTell) && CONFIG.burrow.minTell > 0, 'CONFIG.burrow needs near (m) and minTell (s).');
  const AR = CONFIG.area;
  need(AR && ['reach', 'tell', 'offset', 'locked'].every(k => num(AR[k]) && AR[k] > 0) && num(AR.held) && AR.held > 0 && AR.held < 1 && num(AR.dash) && AR.dash > 0 && AR.dash <= 1,
    'CONFIG.area needs reach and offset (m), tell and locked (s), and held and dash (fractions, 0 to 1).');
  const BM = CONFIG.bossMove, pos = v => num(v) && v > 0;
  need(BM && pos(BM.pace) && pos(BM.floor) && BM.floor <= 1 && num(BM.max) && BM.max >= 1 && BM.close && pos(BM.close.beyond) && num(BM.close.mul) && BM.close.mul >= 1 && num(BM.close.approach) && BM.close.approach >= 1
    && BM.circle && pos(BM.circle.speed) && BM.circle.speed <= 1 && Array.isArray(BM.circle.flip) && BM.circle.flip.length === 2 && pos(BM.circle.flip[0]) && BM.circle.flip[1] >= BM.circle.flip[0]
    && BM.respace && pos(BM.respace.time) && num(BM.respace.mul) && BM.respace.mul >= 1 && num(BM.respace.turn) && BM.respace.turn >= 1
    && BM.dodged && num(BM.dodged.recovery) && BM.dodged.recovery >= 1,
    'CONFIG.bossMove needs pace (above 0), floor (0 to 1) and max (1 or more); close {beyond (m), mul, approach}; circle {speed (0 to 1), flip [s, s]}; respace {time (s), mul, turn}; dodged {recovery}: multipliers 1 or more.');
  need(CONFIG.undeflectable && Number.isInteger(CONFIG.undeflectable.bigMoments) && CONFIG.undeflectable.bigMoments >= 0, 'CONFIG.undeflectable needs bigMoments (a whole number, 0 or more).');
  const AM = CONFIG.VISUALS.areaMark;
  if (visual) need(AM && Number.isInteger(AM.color) && num(AM.opacity) && AM.opacity > 0 && AM.opacity <= 1 && num(AM.fade) && AM.fade > 0 && Number.isInteger(AM.pool) && AM.pool >= 2,
    'VISUALS.areaMark needs a color, an opacity (0 to 1), a fade (s) and a pool of 2 or more.');
  const HT = CONFIG.VISUALS.heavyTell;   // pass 96: the amber a heavy attack's wind-up ramps to
  if (visual) need(HT && Number.isInteger(HT.color) && num(HT.tint) && HT.tint > 0 && HT.tint <= 1 && num(HT.edge) && HT.edge >= 0, 'VISUALS.heavyTell needs a color, a tint (0 to 1) and an edge (0 or more).');
  need(SU && ['first', 'near', 'slack', 'reposition', 'settle', 'patience'].every(k => num(SU[k]) && SU[k] >= 0) && SU.slack <= SU.reposition && Array.isArray(SU.behind) && SU.behind.length > 0 && SU.behind.every(d => num(d) && d >= 0 && d <= Math.PI / 2) && num(SU.greed) && SU.greed >= 0 && SU.greed <= 1 && SU.patience >= 1,
    'Bot support needs non-negative first, near, settle, and slack no more than reposition, behind offsets in 0..pi/2, a greed share (0..1) and patience of 1 or more.');
  const jumpRange = botConfig.jumpDodge.lead;
  need(Array.isArray(jumpRange) && jumpRange.length === 2 && jumpRange.every(num) && jumpRange[0] > 0 && jumpRange[1] >= jumpRange[0],
    'Bot jumpDodge.lead needs an ordered positive range.');
  const checkAttack = (a, owner) => {
    const tag = `${owner} attack "${a && a.id}"`;
    need(a && typeof a.id === 'string', `${owner}: an attack has no id.`);
    if (!a) return;
    need(a.anim in ANIMS, `${tag}: unknown animation "${a.anim}" (known: ${Object.keys(ANIMS).join(', ')}).`);
    need(Array.isArray(a.hits) && a.hits.length > 0 && a.hits.every(h => num(h.startup) && (num(h.active) || h.active === Infinity)),
      `${tag}: "hits" must list { startup, active } for each strike.`);
    need(num(a.recovery) && num(a.damage) && num(a.poise) && num(a.knock), `${tag}: recovery, damage, poise and knock must be numbers.`);
    need(a.box && ['w', 'h', 'd', 'fwd', 'y'].every(k => num(a.box[k])), `${tag}: box needs w, h, d, fwd and y.`);
    // The counter's signature moves (pass 95): a flash step through or past the foe, and a cut that opens a beat later.
    if ('flashStep' in a) { const F = a.flashStep; need(F && [F.past, F.min, F.max, F.range, F.cone, F.brake, F.exit].every(v => num(v) && v >= 0) && F.min > 0 && F.max >= F.min && F.max <= 9 && a.hits.length === 1 && num(a.hits[0].active) && a.hits[0].active > 0
      && F.max / a.hits[0].active * CONFIG.step < PLAYER_DEF.radius + CONFIG.height.railThickness
      && (F.side === undefined || (num(F.side) && F.side >= 0 && PLAYER_DEF.radius + F.side < 0.5 * a.box.w)),   // pass 312: the box still meets the flank it passes
      `${tag}: flashStep needs past, side (0 to half the box's width less the body's radius) if any, min <= max (at most 9 m), range, cone, brake (m/s^2) and exit (m/s), on a one-hit attack whose active phase covers max in steps shorter than the body's radius and a rail (no tunnelling through walls).`); }
    if ('mark' in a) need(a.mark && ['slash', 'smash', 'pierce', 'arc'].includes(a.mark.kind) && (a.mark.tilt === undefined || (Number.isFinite(a.mark.tilt) && Math.abs(a.mark.tilt) <= Math.PI)),
      `${tag}: mark needs kind ('slash', 'smash', 'pierce' or 'arc') and an optional tilt (rad, at most pi either way).`);
    if ('cut' in a) need(a.cut && ['line', 'arc'].includes(a.cut.kind) && num(a.cut.open) && a.cut.open >= 0 && a.cut.open < 1, `${tag}: cut needs kind ('line' or 'arc') and open (0 to 1 s).`);
    // Optional mechanics (enemy attacks): roll-only, gap-closing dash, tracking.
    if ('rollOnly' in a) need(typeof a.rollOnly === 'boolean', `${tag}: rollOnly must be true or false.`);
    if ('windupTrail' in a) {   // (pass 256) a ribbon drawn through the wind-up between two points on the weapon bone (a sling's whirl)
      const W = a.windupTrail, pt = v => Array.isArray(v) && v.length === 3 && v.every(num);
      need(W && pt(W.from) && pt(W.to) && num(W.life) && W.life > 0 && W.life <= 0.4, `${tag}: windupTrail needs from and to ([x, y, z] m on the weapon bone) and a life in s (0 to 0.4).`);
    }
    if ('minRange' in a) need(num(a.minRange) && num(a.range) && a.minRange < a.range, `${tag}: minRange must be a number below range.`);
    if ('chance' in a) need(num(a.chance) && a.chance >= 0, `${tag}: chance must be a number of 0 or more (per second).`);
    if ('dash' in a) need(a.dash && num(a.dash.speed) && a.dash.speed > 0 && num(a.dash.from) && a.dash.from >= 0 && a.dash.from < 1,
      `${tag}: dash needs speed > 0 and from (a fraction of the wind-up, 0 to 1).`);
    if ('track' in a) need(num(a.track) && a.track > 0, `${tag}: track must be a turn rate above 0 (rad/s).`);
    if ('projectile' in a) need(a.projectile && num(a.projectile.speed) && a.projectile.speed > 0 && num(a.projectile.gravity) && a.projectile.gravity >= 0
      && num(a.projectile.size) && a.projectile.size > 0 && num(a.range), `${tag}: projectile needs speed > 0, gravity >= 0 and size > 0, and the attack a range.`);
    if ('shove' in a) need(typeof a.shove === 'boolean', `${tag}: shove must be true or false.`);
    // v5.3: blockable but not parryable, a spectral weapon drawn, a reaction, branching follow-ups.
    if ('noParry' in a) need(typeof a.noParry === 'boolean', `${tag}: noParry must be true or false.`);
    // v5.4: untouchable through its wind-ups and strikes; a flame breath drawn from the off hand.
    if ('invulnerable' in a) need(typeof a.invulnerable === 'boolean', `${tag}: invulnerable must be true or false.`);
    if ('breath' in a) need(a.breath && num(a.breath.len) && a.breath.len > 0 && num(a.breath.width) && a.breath.width > 0 && (!('from' in a.breath) || num(a.breath.from)),
      `${tag}: breath needs len and width (m, above 0), optionally from (the first hit it burns on).`);
    // v5.8: Destined Death on the player, the sphere drawn, a golden blast drawn along a hit's box, fanned or stone bolts.
    if ('destined' in a) need(typeof a.destined === 'boolean', `${tag}: destined must be true or false.`);
    if ('sphere' in a) need(a.sphere && num(a.sphere.fwd) && num(a.sphere.r) && a.sphere.r > 0, `${tag}: sphere needs fwd (m) and r (m, above 0).`);
    if (a.hits) need(a.hits.every(h => !('line' in h) || typeof h.line === 'boolean'), `${tag}: a hit's line must be true or false.`);
    if (a.projectile && 'spread' in a.projectile) need(Array.isArray(a.projectile.spread) && a.projectile.spread.length > 0 && a.projectile.spread.every(num),
      `${tag}: projectile spread must list angles (rad).`);
    if (a.projectile && 'colors' in a.projectile) need(Array.isArray(a.projectile.colors) && a.projectile.colors.length === 2 && a.projectile.colors.every(num),
      `${tag}: projectile colors must be [core, rim] (hex numbers).`);
    if (a.projectile && 'look' in a.projectile) need(['arrow', 'slash', 'dagger', 'rock', 'coal', 'thorn'].includes(a.projectile.look),
      `${tag}: projectile look must be arrow, slash, dagger, rock, coal or thorn.`);
    if (visual && 'spectral' in a) need(a.spectral in late.SPECTRAL_WEAPONS, `${tag}: unknown spectral weapon "${a.spectral}" (known: ${Object.keys(late.SPECTRAL_WEAPONS).join(', ')}).`);
    if ('hpBelow' in a) need(num(a.hpBelow) && a.hpBelow > 0 && a.hpBelow <= 1, `${tag}: hpBelow must be a fraction of the bar (0 to 1).`);   // v5.9 (Malenia)
    if ('when' in a) need(a.when in late.REACTIONS, `${tag}: when must be one of ${Object.keys(late.REACTIONS).join(', ')}.`);
    // Pass 327 (foes do more than hit, docs/level1-rebuild.md): each mechanic has a readable tell of 0.5 s or more.
    if ('open' in a) need(a.open === true && a.hits[0].startup >= 0.5, `${tag}: open (a shout any blow breaks) must be true, its wind-up 0.5 s or more.`);
    if (a.when === 'braced' || a.when === 'rally') need(a.hits[0].startup >= 0.5, `${tag}: a ${a.when} attack's wind-up must be 0.5 s or more (its tell).`);
    if (a.hits) a.hits.forEach((h, i) => {
      if ('hook' in h) need(h.hook && num(h.hook.time) && h.hook.time >= 0.3 && h.hook.time <= 3 && num(h.hook.speed) && h.hook.speed >= 1 && h.hook.speed <= 12
        && num(h.hook.stop) && h.hook.stop >= 0.8 && h.hook.stop <= 4 && !a.projectile && !h.pull && !h.seize && h.startup >= 0.5,
        `${tag}: hit ${i + 1}'s hook must be { time 0.3-3 s, speed 1-12 m/s, stop 0.8-4 m }, with a wind-up of 0.5 s or more, and no pull, seize or projectile.`);
      if ('rally' in h) need(h.rally === true && a.when === 'rally' && a.open === true, `${tag}: hit ${i + 1}'s rally must be true, on an open when: 'rally' attack.`);
    });
    if ('followUps' in a) need(Array.isArray(a.followUps) && a.followUps.every(f => f && typeof f.attack === 'string' && num(f.chance) && f.chance >= 0 && f.chance <= 1
      && (!('if' in f) || f.if in late.FOLLOW_IF)), `${tag}: followUps must list { attack, chance (0 to 1), if? (${Object.keys(late.FOLLOW_IF).join(', ')}) }.`);
    if ('impact' in a) need(a.impact && ['ring', 'crack', 'dust', 'shake'].every(k => num(a.impact[k]) && a.impact[k] >= 0) && (a.impact.at === undefined || (num(a.impact.at) && a.impact.at >= 0 && a.impact.at < 1)),
      `${tag}: impact needs ring, crack, dust and shake (numbers, 0 or more), and at (0 to below 1) if given.`);
    // v7.62.0 (the Castellans): a kin answers with its own attack (js/enemy.js cueKin), another move than this one.
    if ('cue' in a) need(a.cue && typeof a.cue.attack === 'string' && (a.cue.attack !== a.id || a.when === 'pincer') && ENEMY_DEFS.some(d => d.attacks.some(x => x && x.id === a.cue.attack))
      && num(a.cue.delay) && a.cue.delay >= 0 && num(a.cue.chance) && a.cue.chance > 0 && a.cue.chance <= 1 && num(a.cue.near) && a.cue.near > 0,
      `${tag}: cue needs attack (another enemy's attack id), delay (s, 0 or more), chance (above 0, at most 1) and near (m, above 0).`);
    // A leap's landing then a ground ring (v7.51.1): room for a roll through each (`CONFIG.enemy.ringAfterLanding`).
    if (Array.isArray(a.hits)) a.hits.forEach((h, i) => {
      const next = a.hits[i + 1], box = next && (next.box || a.box);
      if (!h || !h.leap || !box || !box.ring) return;
      const gap = h.active + (h.follow || 0) + next.startup, want = CONFIG.player.rollTime + CONFIG.enemy.ringAfterLanding;
      need(gap >= want - 1e-6, `${tag}: the ring after the landing of hit ${i + 1} opens ${gap.toFixed(2)} s after it; it needs ${want.toFixed(2)} s (a roll through each).`);
    });
    // A hit's `echo` (pass 44): the cut of an earlier hit of the same attack (`of`), struck again where it hangs; `home`
    // draws it back to the owner; `line` is how its gilt hangs (js/gilt-echo.js) and `tilt` the cut's slant (rad).
    if (Array.isArray(a.hits)) a.hits.forEach((h, i) => {
      if (!h || !('echo' in h)) return;
      const E = h.echo;
      need(E && Number.isInteger(E.of) && E.of >= 0 && E.of < i && !(a.hits[E.of] || {}).echo && !h.leap && !h.blink && !h.step && !(h.box || a.box || {}).ring && !a.projectile,
        `${tag}: hit ${i + 1}'s echo needs of (an earlier hit's index, itself no echo); not with a leap, blink, step, ring or projectile.`);
      need(!E || !('home' in E) || typeof E.home === 'boolean', `${tag}: hit ${i + 1}'s echo.home must be true or false.`);
      need(!E || ['sweep', 'chop', 'thrust', 'field'].includes(E.line), `${tag}: hit ${i + 1}'s echo.line must be sweep, chop, thrust or field.`);
      need(!E || !('tilt' in E) || (num(E.tilt) && Math.abs(E.tilt) <= 1.5), `${tag}: hit ${i + 1}'s echo.tilt must be an angle (rad) from -1.5 to 1.5.`);
    });
    // A hit's `seam` and `erupt` (pass 47, Oswin; js/enemy.js noteSeams): the floor cracked open along a line ahead, and
    // every open seam erupting at once. The first eruption of an attack has a wind-up of at least CONFIG.seams.minTell s.
    if (Array.isArray(a.hits)) a.hits.forEach((h, i) => {
      if (!h) return;
      if ('seam' in h) need(h.seam && num(h.seam.len) && h.seam.len > 0 && (!('from' in h.seam) || (num(h.seam.from) && h.seam.from >= 0))
        && (!('spread' in h.seam) || (Array.isArray(h.seam.spread) && h.seam.spread.length > 0 && h.seam.spread.every(v => num(v) && Math.abs(v) <= Math.PI))) && !h.echo && !a.projectile,
        `${tag}: hit ${i + 1}'s seam needs len (m), optionally from (m ahead) and spread (angles, rad); not with an echo or a projectile.`);
      if ('erupt' in h) {
        need(!(h.box || a.box).ground && !(h.box || a.box).ring, `${tag}: an erupt hit stands walls on the seams: give it a plain box (no ground, no ring).`);
        const E = h.erupt, prev = a.hits[i - 1];
        need((E === true || (E && typeof E === 'object' && (!('keep' in E) || typeof E.keep === 'boolean'))) && !h.echo && !h.seam && !a.projectile,
          `${tag}: hit ${i + 1}'s erupt must be true or { keep }; not with an echo, a seam or a projectile.`);
        need(h.startup >= CONFIG.seams.minTell - 1e-6 || (prev && prev.erupt && prev.erupt.keep),
          `${tag}: hit ${i + 1}'s eruption needs a wind-up of at least ${CONFIG.seams.minTell} s (the seams' tell), unless it follows one that keeps them.`);
      }
      // A `burrow` (pass 50, the Kindling Tree): under the floor from `from` of the wind-up, its heave running after the
      // player at `speed` m/s (turning at most `turn` rad/s) until `lock`, then held still at least CONFIG.burrow.minTell s;
      // it rises in a ring round itself. Never with another way of moving or placing the blow.
      if ('burrow' in h) {
        const B = h.burrow, b = h.box || a.box || {};
        need(B && typeof B === 'object' && num(B.from) && B.from > 0 && num(B.lock) && B.lock > B.from && B.lock < 1 && num(B.speed) && B.speed > 0 && num(B.turn) && B.turn >= 0
          && !h.echo && !h.seam && !h.erupt && !h.bolt && !h.leap && !h.blink && !h.step && !h.hold && !h.abort && !!b.ring && b.fwd === 0 && !a.projectile && !a.dash && !a.track && !a.lunge,
          `${tag}: hit ${i + 1}'s burrow needs from and lock (0 < from < lock < 1), speed (m/s, above 0) and turn (rad/s), and a ring round itself (fwd 0); not with an echo, seam, erupt, bolt, leap, blink, step, hold, abort, projectile, dash, track or lunge.`);
        need(!B || h.startup * (1 - B.lock) >= CONFIG.burrow.minTell - 1e-6, `${tag}: hit ${i + 1}'s burrow holds still ${(h.startup * (1 - ((B && B.lock) || 0))).toFixed(2)} s before it rises; it needs ${CONFIG.burrow.minTell} s.`);
      }
      // A `fire` (pass 63, the Pillager Captain; Enemy.noteFires): fires left burning on the floor where it lands, at [fwd,
      // side] m from him, `r` m across, for `time` s, `dps` a second once caught (within CONFIG.groundFire's limits).
      // A `pull` (pass 63): a hook that drags you in to `pull` m from him instead of throwing you back; it never holds on a
      // guard and cannot be parried (that hit is roll-only).
      if ('fire' in h) {
        const F = h.fire, G = CONFIG.groundFire;
        need(F && Array.isArray(F.at) && F.at.length > 0 && F.at.length <= G.max && F.at.every(p => Array.isArray(p) && p.length === 2 && p.every(num) && Math.hypot(...p) <= 12)
          && num(F.r) && F.r >= 0.4 && F.r <= 3 && num(F.time) && F.time > G.kindle && F.time <= G.maxTime && num(F.dps) && F.dps > 0 && F.dps <= G.maxDps && !a.projectile && !h.echo,
          `${tag}: hit ${i + 1}'s fire needs at (1 to ${G.max} [fwd, side] places within 12 m), r (0.4 to 3 m), time (${G.kindle} to ${G.maxTime} s) and dps (up to ${G.maxDps}); not on a projectile or an echo.`);
      }
      if ('noParry' in h) need(h.noParry === true, `${tag}: hit ${i + 1}'s noParry must be true (the attack's other hits may still be parried).`);
      if ('pull' in h) need(num(h.pull) && h.pull >= 0.8 && h.pull <= 4 && !a.shove && !a.projectile, `${tag}: hit ${i + 1}'s pull must be 0.8 to 4 m (not on a shove or a projectile).`);
      // A `seize` (pass 72, the Giant Skeleton; Player.seize): a hand that closes on you and carries you to `at` ([side, up,
      // fwd] m from him) over `lift` s, burning `dps` a second for at most `time` s; each press in the grip wins back
      // `escape` s; thrown `throw` m/s when he lets go. It is the attack's last hit, roll-only, and he still holds the
      // attack (its follow and recovery) for the whole grip, so his letting go is never a stale frame.
      if ('seize' in h) {
        const S = h.seize;
        need(S && Array.isArray(S.at) && S.at.length === 3 && S.at.every(num) && S.at[1] >= 0 && S.at[1] <= 4 && Math.hypot(S.at[0], S.at[2]) <= 5
          && num(S.lift) && S.lift >= 0 && num(S.time) && S.time > S.lift && S.time <= 4 && num(S.dps) && S.dps >= 0 && S.dps <= 30
          && num(S.escape) && S.escape > 0 && S.escape <= 1 && num(S.throw) && S.throw >= 0 && S.throw <= 20
          && i === a.hits.length - 1 && !a.followUps && (!a.track || a.tracking) && !a.projectile && !a.shove && !h.pull && !h.echo && !h.bolt && !h.erupt && !(h.box || a.box).ring
          && S.time <= (h.follow || 0) + a.recovery + 1e-6,
          `${tag}: hit ${i + 1}'s seize needs at ([side, up 0-4, fwd] within 5 m), lift (s), time (s, above lift, at most 4 and within the hit's follow and the recovery), dps (0-30), escape (0-1 s) and throw (0-20 m/s); only on the attack's last hit, with no followUps, a tracking turn (not track) if it turns (he would spin chasing the body in his hand), and not with a projectile, shove, pull, echo, bolt, erupt or ring.`);
      }
      // A `still` hit (pass 50): it does not turn through its wind-up, so it falls where the hit before it was aimed.
      if ('still' in h) need(h.still === true && i > 0, `${tag}: hit ${i + 1}'s still must be true, and not on the first hit.`);
      // A `bolt` (pass 48): lightning on the spot its target stood as the mark locked (Enemy.noteBolt); `lock` a fraction of
      // the wind-up. Never with another way of placing the blow, and never with less than CONFIG.storm.minTell s of mark.
      if ('bolt' in h) {
        const B = h.bolt, b = h.box || a.box || {};
        need((B === true || (B && typeof B === 'object' && (!('lock' in B) || (num(B.lock) && B.lock > 0 && B.lock < 1)) && (!('look' in B) || ['storm', 'root', 'load'].includes(B.look))))
          && !h.echo && !h.seam && !h.erupt && !h.leap && !h.blink && !h.step && !b.ring && b.fwd === 0 && !a.projectile,
          `${tag}: hit ${i + 1}'s bolt must be true or { lock (0 to 1), look ('storm', 'root' or 'load') }, its box centred on the mark (fwd 0); not with an echo, seam, erupt, leap, blink, step, ring or projectile.`);
        need(h.startup >= CONFIG.storm.minTell - 1e-6, `${tag}: hit ${i + 1}'s bolt needs a wind-up of at least ${CONFIG.storm.minTell} s (its mark).`);
      }
      if ('pump' in h) need(h.pump === true, `${tag}: hit ${i + 1}'s pump is true: as it lands, every loose wound on its owner's air line pumps back (js/airline.js, pass 446).`);
      // Floating astral prisms (`prism` / `prismFire`, js/enemy.js notePrisms & notePrismAim).
      if ('prism' in h) {
        const Pm = h.prism;
        need(Pm && Array.isArray(Pm.at) && Pm.at.length > 0 && Pm.at.every(q => Array.isArray(q) && q.length === 2 && q.every(num))
          && (!('height' in Pm) || (num(Pm.height) && Pm.height > 0 && Pm.height <= 4)) && !h.prismFire && !a.projectile,
          `${tag}: hit ${i + 1}'s prism needs at (non-empty list of [fwd, side]), optional height (0 to 4 m); not with prismFire or a projectile.`);
      }
      if ('prismFire' in h) {
        const Pf = h.prismFire, b = h.box || a.box || {};
        need((Pf === true || (Pf && typeof Pf === 'object'
            && (!('lock' in Pf) || (num(Pf.lock) && Pf.lock > 0 && Pf.lock < 1))
            && (!('len' in Pf) || (num(Pf.len) && Pf.len > 0))
            && (!('keep' in Pf) || typeof Pf.keep === 'boolean')))
          && !b.ground && !b.ring && !h.echo && !h.seam && !h.erupt && !h.bolt && !h.prism && !a.projectile,
          `${tag}: hit ${i + 1}'s prismFire must be true or { lock? (0..1), len? (>0), keep? }; plain box, not with echo, seam, erupt, bolt, prism or projectile.`);
        need(h.startup >= CONFIG.prisms.minTell - 1e-6, `${tag}: hit ${i + 1}'s prismFire needs a wind-up of at least ${CONFIG.prisms.minTell} s (its locked sightline tell).`);
      }
      // Every area attack fair on its own (pass 93, CONFIG.area; areaHit in js/enemy.js, drawn by js/area-marks.js).
      if (h && late.areaHit(a, i)) {
        const A = CONFIG.area, b = h.box || a.box, prev = a.hits[i - 1], at = `${tag}: hit ${i + 1} (a ground area hit, CONFIG.area)`;
        // Its mark shows from the start of its wind-up, or from the strike before it; a burrow's once it stops (CONFIG.burrow).
        const shown = h.startup + (prev ? prev.active + (prev.follow || 0) : 0);
        need(h.burrow || shown >= A.tell - 1e-6, `${at} shows its reach ${shown.toFixed(2)} s before it strikes; it needs ${A.tell} s.`);
        need(!h.step && !h.blink && !h.abort, `${at} must not move under its mark (no step, blink or abort).`);
        need(!b.round || (b.w === b.d && !b.ring), `${at}: a round burst is as deep as it is wide (w = d), and not a ring.`);
        if (!b.ring && !(b.round && Math.abs(b.fwd) <= A.offset)) {   // turning would carry it: it locks first
          const lock = a.tracking ? h.startup * (1 - a.tracking.commit) : 0;
          need(!a.track && lock >= A.locked - 1e-6, `${at} turns with the body until ${lock.toFixed(2)} s before it strikes; it must stop at least ${A.locked} s before (tracking.commit).`);
        }
        // No spot under it longer than a dash's i-frames allow, so a dash on it always gets through (a body PLAYER_DEF.radius across).
        const iframes = CONFIG.player.rollIFrames * A.dash, under = late.areaDwell(b, h.active, PLAYER_DEF.radius);
        need(under <= iframes + 1e-6, `${at} holds a spot for ${under.toFixed(2)} s; a dash gets through ${iframes.toFixed(2)} s at most.`);
      }
    });
    // Pass 96 (PLAN.md "No hidden meters"): the only blows that stagger the player; the wind-up shows it (Enemy.drawWindup).
    if ('heavy' in a) need(a.heavy === true, `${tag}: heavy must be true (or left out).`);
    // Pass 346: an attack's own hit-pause (js/combat.js makeStrike), in place of the damage formula's capped one.
    if ('hitstop' in a) need(num(a.hitstop) && a.hitstop >= 0 && a.hitstop <= 0.5, `${tag}: hitstop must be 0 to 0.5 s.`);
    // Per hit (v4.3): its own `box` (an expanding `ring` round the owner when given), its own `impact`, and `leap`.
    for (const h of Array.isArray(a.hits) ? a.hits : []) {
      if ('box' in h) need(h.box && ['w', 'h', 'd', 'fwd', 'y'].every(k => num(h.box[k])), `${tag}: a hit's box needs w, h, d, fwd and y.`);
      if (h.box && 'ring' in h.box) need(h.box.ring && ['from', 'to', 'width', 'time'].every(k => num(h.box.ring[k]) && h.box.ring[k] >= 0) && h.box.ring.time > 0,
        `${tag}: a hit's ring needs from, to, width and time (numbers; time above 0).`);
      if ('impact' in h) need(h.impact && ['ring', 'crack', 'dust', 'shake'].every(k => num(h.impact[k]) && h.impact[k] >= 0) && (h.impact.at === undefined || (num(h.impact.at) && h.impact.at >= 0 && h.impact.at < 1)), `${tag}: a hit's impact needs ring, crack, dust and shake, and at (0 to below 1, the share of its active when the blade lands) if given.`);
      if ('step' in h) need(h.step && num(h.step.from) && h.step.from >= 0 && h.step.from < 1 && num(h.step.speed) && h.step.speed >= 0 && num(h.step.side),
        `${tag}: a hit's step needs from (0 to 1 of its wind-up), speed (m/s, 0 or more) and side (m/s, + to its left).`);
      if ('blink' in h) need(h.blink && num(h.blink.from) && h.blink.from >= 0 && h.blink.from < 1 && (num(h.blink.dist) || num(h.blink.back)) && (!('time' in h.blink) || (num(h.blink.time) && h.blink.time > 0)) && !h.leap,
        `${tag}: a hit's blink needs from (0 to 1 of its wind-up) and dist (m before the player) or back (m away), optionally time (s); not with a leap.`);
      if ('damage' in h) need(num(h.damage) && h.damage > 0, `${tag}: a hit's damage must be a number above 0.`);
      // Pass 55 (the King's Blade): a counter stance through the wind-up (js/enemy.js takeHit), and a wind-up that falters.
      if ('counter' in h) need(h.counter && typeof h.counter.answer === 'string' && (!('arc' in h.counter) || (num(h.counter.arc) && h.counter.arc > 0 && h.counter.arc <= Math.PI))
        && (!('from' in h.counter) || (num(h.counter.from) && h.counter.from >= 0 && h.counter.from < 1))
        && (!('breakers' in h.counter) || (Array.isArray(h.counter.breakers) && h.counter.breakers.every(x => typeof x === 'string'))) && !h.falter,
        `${tag}: a hit's counter needs answer (an attack id), optionally arc (rad), from (0 to 1 of its wind-up) and breakers (player attack ids); not with falter.`);
      if ('falter' in h) need(h.falter && Number.isInteger(h.falter.hits) && h.falter.hits > 0, `${tag}: a hit's falter needs hits (a whole number above 0).`);
      if ('tell' in h) need(typeof h.tell === 'string' && h.tell.length > 0, `${tag}: a hit's tell names where its wind-up glows: 'shield' (the model's shieldTell) or one of the model's tells.`);   // v5.9: overrides the attack's
      if ('sigil' in h) need(num(h.sigil) && h.sigil > 0, `${tag}: a hit's sigil is the radius (m) of the rune drawn where it strikes.`);
      if (h.leap && 'back' in h.leap) need(num(h.leap.back) && h.leap.back > 0, `${tag}: a hit's leap.back must be metres above 0.`);
      if ('abort' in h) need(h.abort && num(h.abort.at) && h.abort.at > 0 && h.abort.at < 1 && num(h.abort.beyond) && typeof h.abort.into === 'string',
        `${tag}: a hit's abort needs at (0 to 1 of its wind-up), beyond (m) and into (an attack id).`);
      if ('leap' in h) need(h.leap && num(h.leap.from) && h.leap.from > 0 && h.leap.from < 1 && num(h.leap.max) && h.leap.max > 0 && (!('short' in h.leap) || num(h.leap.short)) && !a.dash,
        `${tag}: a hit's leap needs from (0 to 1 of its wind-up) and max (m), optionally short (m); not on a dashing attack.`);
    }
    if (Array.isArray(a.hits) && a.hits.length) late.checkAttackAnim(a, tag, need);   // four-phase fields (js/attack-anim.js)
  };
  // Enemies
  const ids = new Set();
  for (const d of [...ENEMY_DEFS, ...TRAINING_DEFS, ...TEST_DEFS]) {
    const aidList = new Set(d.attacks.map(a => a && a.id));   // follow-ups and aborts name attacks of the same enemy
    for (const a of d.attacks) if (a) {
      // Freeflow's signal (pass 408, docs/combat-freeflow.md): every foe's and boss's attack says its colour, blue (a counter
      // turns it: L) or red (it can't be countered: dodge or jump). A red one is what no deflect turns; a blue one has a
      // hit a deflect turns (tools/signal-map.cjs proposes them). Training and test foes may leave it to canParryAttack.
      const sig = a.signal, turns = !a.rollOnly && !a.noParry && !a.projectile && a.hits && a.hits.some((h, i) => canParryHit({ ...a, signal: 'blue' }, i));
      if ('signal' in a || ENEMY_DEFS.includes(d)) need((sig === 'blue' || sig === 'red') && (sig === 'red') === !turns,
        `Enemy "${d.id}" attack "${a.id}": signal must be 'blue' (a deflect turns it) or 'red' (none does: rollOnly, noParry, a projectile, or no hit a deflect turns); it is ${JSON.stringify(sig)} and the attack ${turns ? 'can' : 'cannot'} be countered (node tools/signal-map.cjs proposes it).`);
      for (const f of a.followUps || []) need(aidList.has(f.attack), `Enemy "${d.id}" attack "${a.id}": follow-up "${f.attack}" is not one of its attacks.`);
      for (const h of a.hits || []) if (h.counter) need(aidList.has(h.counter.answer) && h.counter.answer !== a.id, `Enemy "${d.id}" attack "${a.id}": counter answer "${h.counter.answer}" is not another of its attacks.`);
      for (const h of a.hits || []) if (h.abort) need(aidList.has(h.abort.into), `Enemy "${d.id}" attack "${a.id}": abort into "${h.abort.into}" is not one of its attacks.`);
      // Pass 77 (the Antlered Hunger): `learns` names the learned form it comes as once it has learned this attack: another of
      // its attacks, marked `learned: true`, that learns nothing itself and is never chosen by a phase (only learned into).
      if ('learns' in a) { const L = d.attacks.find(x => x && x.id === a.learns);
        need(!!L && L !== a && L.learned === true && !('learns' in L) && !Object.values(d.phases || {}).some(ph => (ph.attacks || []).includes(L.id)),
          `Enemy "${d.id}" attack "${a.id}": learns "${a.learns}" must be another of its attacks, marked learned: true, learning nothing itself, in no phase's attacks.`); }
      if ('learned' in a) need(a.learned === true && d.attacks.some(x => x && x.learns === a.id), `Enemy "${d.id}" attack "${a.id}": learned must be true, on an attack another one learns.`);
      if (visual && 'learns' in a && a === d.attacks.find(x => x && 'learns' in x)) {   // one mark on its figure for each attack it can learn
        const n = d.attacks.filter(x => x && 'learns' in x).length, M = d.model && late.KIT.resolve(d.model);
        // (pass 396) a foe that learns (Mosshorn's Crew) may go unmarked; a boss, or a model with marks, needs one each
        need(!!(M && (M.marks ? M.marks.length >= n : !d.phases)), `Enemy "${d.id}": it can learn ${n} attacks, so its model needs as many marks.`);
      }
      if (visual) for (const h of (a.hits || []).filter(h => h.tell)) { const M = d.model && late.KIT.resolve(d.model); need(!!(M && (h.tell === 'shield' ? M.shieldTell : M.tells && M.tells[h.tell])), `Enemy "${d.id}" attack "${a.id}": tell "${h.tell}" needs the model's ${h.tell === 'shield' ? 'shieldTell' : 'tells.' + h.tell}.`); }
    }
    need(typeof d.id === 'string' && !ids.has(d.id), `Enemy "${d.name}": missing or duplicate id "${d.id}".`);
    ids.add(d.id);
    need(d.weapon in WEAPONS, `Enemy "${d.id}": unknown weapon "${d.weapon}".`);
    if ('bossBar' in d) need(d.bossBar === true && TRAINING_DEFS.includes(d), `Enemy "${d.id}": bossBar is for training dummies (a boss has it already), true or left out.`);
    // (pass 306, 311) A duel: a named foe fought as a mini-boss (Corvel's elite, First Mate Odo), drawn with the top bar a boss has.
    if ('duel' in d) need(d.duel === true && !isBossDef(d) && !TRAINING_DEFS.includes(d), `Enemy "${d.id}": duel is true or left out, and only on a foe that is no boss and no dummy.`);
    if ('refill' in d) need(TRAINING_DEFS.includes(d) && d.refill && num(d.refill.delay) && d.refill.delay >= 0 && num(d.refill.time) && d.refill.time > 0,
      `Enemy "${d.id}": refill is for training dummies, { delay (s, 0 or more), time (s, above 0) }.`);
    if ('noRepeat' in d) need(Number.isInteger(d.noRepeat) && d.noRepeat > 0, `Enemy "${d.id}": noRepeat must be a positive whole number.`);
    if (d.crowd) need(['busyMul', 'busyCooldown', 'groupCooldown'].every(k => !(k in d.crowd) || (num(d.crowd[k]) && d.crowd[k] >= 0)),
      `Enemy "${d.id}": crowd may set busyMul, busyCooldown and groupCooldown (numbers, 0 or more).`);
    if (d.model) need(d.model in MODEL_DEFS, `Enemy "${d.id}": unknown model "${d.model}".`);
    { let M = MODEL_DEFS[d.model]; while (M && !M.stature && M.extends) M = MODEL_DEFS[M.extends];   // (pass 328) the sim's height reads stature.legs (statureHeight)
      if (M && M.stature) need(M.stature.legs === undefined || (num(M.stature.legs) && M.stature.legs >= 0.7 && M.stature.legs <= 1.6), `Enemy "${d.id}": its model's stature.legs is a factor from 0.7 to 1.6.`); }
    if (d.offhand) need(d.offhand in OFFHANDS, `Enemy "${d.id}": unknown off-hand "${d.offhand}".`);
    if (d.idle) need(d.idle in IDLE_STYLES, `Enemy "${d.id}": unknown idle style "${d.idle}".`);
    need(num(d.hp) && num(d.scale) && num(d.radius), `Enemy "${d.id}": hp, scale and radius must be numbers.`);
    need(d.frameTop === undefined || num(d.frameTop) && d.frameTop >= 1 && d.frameTop <= 2, `Enemy "${d.id}": frameTop (the top of its drawn figure the lock camera keeps in view, a share of its height) is 1 to 2.`);
    if (d.spacing !== undefined) need(d.spacing === false || (d.spacing && typeof d.spacing === 'object' && Object.keys(d.spacing).every(k => k === 'gap') && num(d.spacing.gap) && d.spacing.gap >= 0 && d.spacing.gap <= 4),
      `Enemy "${d.id}": spacing is false (no spacing in a group) or { gap } (m between its body and another foe's, 0 to 4).`);   // pass 347, Enemy.spacingSteer
    if (d.holdGround !== undefined) need(d.holdGround === false, `Enemy "${d.id}": holdGround is false (it backs off from a player in its reach, pass 364) or left out.`);
    if (d.wind !== undefined) {   // (pass 432) how a level's gusts take it (js/wind.js)
      const W = d.wind;
      need(W && typeof W === 'object' && Object.keys(W).every(k => ['catch', 'topple', 'ride'].includes(k)) && (W.catch === undefined || (num(W.catch) && W.catch >= 0 && W.catch <= 4))
        && (W.topple === undefined || (num(W.topple) && W.topple >= 0 && W.topple <= 1)) && (W.ride === undefined || (num(W.ride) && W.ride >= 0 && W.ride <= 2)) && !isBossDef(d),
        `Enemy "${d.id}": wind takes catch (0 to 4: 0 anchored), topple (0 to 1) and ride (0 to 2); never a boss (no gust moves one).`);
    }
    for (const a of d.attacks || []) if (a && 'wind' in a) need(a.wind === 'call' && !isBossDef(d) && a.hits && a.hits[0] && a.hits[0].startup >= CONFIG.wind.rise,
      `Enemy "${d.id}" attack "${a && a.id}": wind is 'call' (its wind-up turns the gust on whoever it faces; the wind-up is the gust's tell), on a foe, not a boss.`);
    if (d.beat !== undefined) {   // (pass 395) a foe that keeps time (Enemy.keepBeat; js/game-level.js bells hears each tock)
      const B = d.beat;
      need(B && typeof B === 'object' && Object.keys(B).every(k => ['every', 'quicken', 'blows', 'reach', 'ring', 'guard'].includes(k))
        && num(B.every) && B.every >= 0.4 && B.every <= 3 && num(B.quicken) && B.quicken >= 0.4 && B.quicken <= 1 && num(B.blows) && B.blows >= 0 && B.blows <= 2
        && num(B.reach) && B.reach >= 0 && B.reach <= 30 && (B.ring === undefined || (num(B.ring) && B.ring >= 0 && B.ring <= 30))
        && (B.guard === undefined || (num(B.guard) && B.guard > 0 && B.guard < B.every * B.quicken / 2 && !!d.guard)) && !isBossDef(d),
        `Enemy "${d.id}": beat needs every (s, 0.4 to 3), quicken (0.4 to 1), blows (0 to 2), reach (m, up to 30), ring (m, up to 30) if given and guard (s, under half its quickest beat, with a guard) if given; never a boss.`);
    }
    // (pass 437) Ground heat's foes (js/ground-heat.js): `fireproof` (walks the burning ground, no burst touches it);
    // `fireFed` (heals `heal` of its bar a second on burning ground, its guard only while fed; a spring puts it out `douse` s).
    if ('fireproof' in d) need(d.fireproof === true, `Enemy "${d.id}": fireproof is true or left out.`);
    if ('fireFed' in d) need(d.fireFed && num(d.fireFed.heal) && d.fireFed.heal > 0 && d.fireFed.heal < 0.1 && num(d.fireFed.douse) && d.fireFed.douse >= 0.5 && d.fireFed.douse <= 6
      && Object.keys(d.fireFed).every(k => ['heal', 'douse'].includes(k)) && !!d.guard && !isBossDef(d), `Enemy "${d.id}": fireFed needs heal (a share a second, under 0.1) and douse (0.5-6 s), a guard, and is never a boss.`);
    for (const a of d.attacks || []) for (const h of (a && a.hits) || []) for (const k of ['vent', 'patch']) if (h && k in h)   // a blow that lights the ground where it lands
      need(num(h[k]) && h[k] >= 0.8 && h[k] <= 6 && a.signal === 'red' && (k !== 'vent' || (h.vent + 0.2) / CONFIG.player.walkSpeed + CONFIG.area.locked <= CONFIG.heat.foeShake + 1e-6),
        `Enemy "${d.id}" attack "${a.id}": a hit's ${k} is its radius (0.8-6 m), on a red attack (the fire it leaves is dodged, never countered); a vent narrow enough to walk out of in its shake (CONFIG.heat.foeShake), a reaction late.`);
    for (const a of d.attacks || []) for (const h of (a && a.hits) || []) if (h && 'bell' in h)   // (pass 395) a blow that tolls the bell it lands by
      need(h.bell === 'toll' && a.heavy === true && h.startup >= 0.9, `Enemy "${d.id}" attack "${a.id}": a hit's bell is 'toll', on a heavy attack with a 0.9 s wind-up or more (the bell's shake follows).`);
    if (d.moves !== undefined) {   // (pass 374) foe movement as data (js/foe-moves.js); its header says what each block does
      const M = d.moves, A = M && M.approach, pair = v => Array.isArray(v) && v.length === 2 && v.every(num) && v[0] >= 0 && v[0] <= v[1];
      const share = v => num(v) && v >= 0 && v <= 1, tag = `Enemy "${d.id}": moves`;
      need(M && typeof M === 'object' && Object.keys(M).every(k => ['approach', 'pounce', 'flank', 'pack', 'hide', 'riot', 'raise', 'watch'].includes(k)) && !d.phases,
        `${tag} holds only approach, pounce, flank, pack, hide, riot, raise and watch, and never on a boss with phases.`);
      // (pass 436) raise: to a body of its own fight lying mending (a zone member's `rise`), and stands it up
      if (M && M.raise !== undefined) need(M.raise && Object.keys(M.raise).every(k => ['range', 'speed', 'time'].includes(k)) && num(M.raise.range) && M.raise.range >= 2 && M.raise.range <= 40
        && num(M.raise.speed) && M.raise.speed > 0 && M.raise.speed <= 3 && num(M.raise.time) && M.raise.time >= 0.3 && M.raise.time <= 5 && num(CONFIG.enemy.raiseReach) && CONFIG.enemy.raiseReach > 0,
        `${tag}.raise needs range (m, 2 to 40), speed (of its own, up to 3) and time (s stood over the body, 0.3 to 5); CONFIG.enemy.raiseReach above 0.`);
      // (pass 433) watch: its pace while the player stands still (under `below` m/s) and while he moves (js/foe-moves.js)
      if (M && M.watch !== undefined) need(M.watch && Object.keys(M.watch).every(k => ['below', 'still', 'moving'].includes(k)) && num(M.watch.below) && M.watch.below > 0 && M.watch.below <= 4
        && num(M.watch.still) && M.watch.still > 0 && M.watch.still <= 4 && num(M.watch.moving) && M.watch.moving >= 0 && M.watch.moving <= 4,
        `${tag}.watch needs below (m/s, above 0 to 4), still (above 0 to 4) and moving (0 to 4).`);
      if (M && M.riot !== undefined) need(M.riot && Object.keys(M.riot).every(k => k === 'prey' || k === 'dmg') && ['nearest', 'weakest', 'strongest'].includes(M.riot.prey ?? 'nearest') && (M.riot.dmg === undefined || (num(M.riot.dmg) && M.riot.dmg > 0 && M.riot.dmg <= 3)),
        `${tag}.riot is { prey: nearest, weakest or strongest, dmg: 0 to 3 (its blows on rivals in a riot, js/riot.js) }.`);
      if (A !== undefined) {
        const keys = { walk: [], stalk: ['speed', 'burst'], dart: ['speed', 'time', 'rest', 'side'], sidestep: ['speed'], circle: ['speed', 'flip'], still: [] }[A && A.style];
        need(!!keys && Object.keys(A).every(k => k === 'style' || keys.includes(k)), `${tag}.approach.style is walk, stalk, dart, sidestep, circle or still, with only its own fields.`);
        if (A && A.style === 'stalk') need(num(A.speed) && A.speed > 0 && A.speed <= 1 && num(A.burst) && A.burst >= 1 && A.burst <= 3, `${tag}: stalk needs speed (0 to 1 of its own) and burst (1 to 3 of its own).`);
        if (A && A.style === 'dart') need(num(A.speed) && A.speed > 0 && A.speed <= 16 && num(A.time) && A.time > 0 && A.time <= 1 && pair(A.rest) && A.rest[1] <= 3 && share(A.side),
          `${tag}: dart needs speed (m/s, up to 16), time (s, up to 1), rest [min, max] (s, up to 3) and side (0 to 1).`);
        if (A && A.style === 'sidestep') need(num(A.speed) && A.speed > 0 && A.speed <= 12, `${tag}: sidestep needs speed (m/s, up to 12).`);
        if (A && A.style === 'circle') need(num(A.speed) && A.speed > 0 && A.speed <= 2 && (A.flip === undefined || (pair(A.flip) && A.flip[0] > 0)),
          `${tag}: circle needs speed (0 to 2 of its own) and flip [min, max] s if given.`);
      }
      if (M && M.pounce !== undefined) need(M.pounce && num(M.pounce.min) && num(M.pounce.max) && M.pounce.min >= 1 && M.pounce.max > M.pounce.min && M.pounce.max <= 12
        && num(M.pounce.chance) && M.pounce.chance > 0 && M.pounce.chance <= 5 && num(M.pounce.rest) && M.pounce.rest >= 1,
        `${tag}.pounce needs min (1 m or more), max (above min, up to 12 m), chance (per s, up to 5) and rest (s, 1 or more).`);
      if (M && M.flank !== undefined) need(M.flank && num(M.flank.at) && M.flank.at > 0 && M.flank.at <= Math.PI && share(M.flank.weight),
        `${tag}.flank needs at (rad from the player's front, above 0 to PI) and weight (0 to 1).`);
      if (M && M.pack !== undefined) need(M.pack && share(M.pack.weight), `${tag}.pack needs weight (0 to 1).`);
      if (M && M.hide !== undefined) need(M.hide && ['buried', 'still'].includes(M.hide.as) && num(M.hide.near) && M.hide.near >= 1 && M.hide.near <= 20
        && (M.hide.rise === undefined || (num(M.hide.rise) && M.hide.rise > 0 && M.hide.rise <= 3)),
        `${tag}.hide needs as (buried or still), near (m, 1 to 20) and rise (s, up to 3) if given.`);
      if (A && A.style === 'still') need(!(M && M.pounce), `${tag}: a still foe never takes a step, so no pounce.`);
    }
    if (d.solidRadius !== undefined) need(num(d.solidRadius) && d.solidRadius >= d.radius && d.solidRadius <= d.radius * 1.6, `Enemy "${d.id}": solidRadius (m, how near a wall it stands) is from its radius to 1.6x it.`);
    if (d.bodyRadius !== undefined) need(num(d.bodyRadius) && d.bodyRadius >= d.radius && d.bodyRadius <= d.radius * 1.6, `Enemy "${d.id}": bodyRadius (m) is from its radius to 1.6x it.`);
    if (d.lean !== undefined) need(num(d.lean) && d.lean > 0 && d.lean <= Math.max(1, d.radius * 1.5), `Enemy "${d.id}": lean (m) above 0, at most 1 (or 1.5x its radius: a towering boss's arms, pass 398).`);
    if (d.reel !== undefined) need(num(d.reel) && d.reel > 0 && d.reel <= 1, `Enemy "${d.id}": reel (m, its parried reel's reach past its body) above 0, at most 1.`);
    if (d.front !== undefined) need(num(d.front) && d.front > 0 && d.front <= 1.5, `Enemy "${d.id}": front (m) above 0, at most 1.5.`);
    for (const a of d.attacks) {
      checkAttack(a, `Enemy "${d.id}"`);
      need(a && num(a.range) && a.range > 0, `Enemy "${d.id}" attack "${a && a.id}": range must be a number above 0.`);
    }
    if ('approach' in d) need(num(d.approach) && d.approach >= 0, `Enemy "${d.id}": approach must be a number of 0 or more (per second).`);
    if ('autoLock' in d) need(typeof d.autoLock === 'boolean', `Enemy "${d.id}": autoLock must be true or false.`);
    // (pass 273) A foe that breaks the attack turns (js/crowd.js) shows it: each of its attacks winds up for CONFIG.turns.breakerTell s.
    if ('turns' in d) need(d.turns === false && d.attacks.every(a => a.hits && a.hits[0].startup >= CONFIG.turns.breakerTell),
      `Enemy "${d.id}": turns is false or left out; a foe that breaks the turns winds every attack up for at least ${CONFIG.turns.breakerTell} s (its tell).`);
    if ('kite' in d) need(num(d.kite) && d.kite >= 0 && d.kite <= 1, `Enemy "${d.id}": kite must be a number from 0 to 1 (a chance).`);
    if ('lifesteal' in d) need(d.lifesteal && num(d.lifesteal.flat) && d.lifesteal.flat >= 0 && num(d.lifesteal.pct) && d.lifesteal.pct >= 0 && d.lifesteal.pct < 0.2,
      `Enemy "${d.id}": lifesteal needs flat (HP, 0 or more) and pct (a fraction of the bar under 0.2).`);   // v5.9 (Malenia)
    if ('critMul' in d) need(num(d.critMul) && d.critMul > 0 && d.critMul <= 1, `Enemy "${d.id}": critMul must be a number in (0, 1].`);
    // Pass 100: the posture bar, the stagger meter and the guard meter went (the Finishing Blow, js/finisher.js).
    need(!('posture' in d) && !('stagger' in d) && !(d.guard && ('max' in d.guard || 'breakTime' in d.guard)), `Enemy "${d.id}": posture, stagger and a guard's meter are gone (pass 100: the Finishing Blow).`);
    // Group scaling is gone (v7.65.0): no enemy grows with the team, so a leftover `groupScale` is a mistake.
    need(!('groupScale' in d), `Enemy "${d.id}": groupScale is gone; no enemy scales with the number of players (CONFIG.pace).`);
    if ('fireworks' in d) need(Array.isArray(d.fireworks) && d.fireworks.length >= 2 && d.fireworks.every(c => Number.isInteger(c) && c >= 0 && c <= 0xffffff), `Enemy "${d.id}": fireworks is a list of at least two colours (0xRRGGBB), its walls of fire drawn as fireworks.`);
    if ('deathFade' in d) need(num(d.deathFade) && d.deathFade > 1, `Enemy "${d.id}": deathFade must be a number of seconds above 1.`);
    if ('holyLight' in d) need(d.holyLight && [d.holyLight.color, d.holyLight.core].every(v => Number.isInteger(v) && v >= 0 && v <= 0xffffff),
      `Enemy "${d.id}": holyLight needs a color and a core colour (js/holy.js).`);   // v7.50.0 (the Kindling Tree)
    // Pass 55 (the King's Blade): its own pose as a Finishing Blow's cuts open (pass 100: it was the kneel of a posture
    // break; js/finisher.js executedPose, js/attack-anim.js applyKeyPose).
    if ('brokenPose' in d) need(d.brokenPose && typeof d.brokenPose === 'object' && Object.entries(d.brokenPose).every(([k, v]) =>
      ['crouch', 'lean', 'kneel'].includes(k) ? num(v) && Math.abs(v) <= 1.5 : Array.isArray(v) && v.length === 3 && v.every(x => num(x) && Math.abs(x) <= 4)),
      `Enemy "${d.id}": brokenPose is a key pose (bone: [x, y, z] rad; crouch, lean, kneel numbers).`);
    if ('rooted' in d) need(typeof d.rooted === 'boolean', `Enemy "${d.id}": rooted must be true or false.`);   // pass 50 (the Kindling Tree)
    if ('signs' in d) need(d.signs === true && TRAINING_DEFS.includes(d), `Enemy "${d.id}": signs (a dummy showing the blue or red sign over its head, pass 422) is for training dummies, true or left out.`);
    if ('crackable' in d) need(d.crackable === true && TRAINING_DEFS.includes(d), `Enemy "${d.id}": crackable (a dummy whose guard counters crack, pass 313) is for training dummies, true or left out.`);
    if ('onlyFinisher' in d) need(d.onlyFinisher === true, `Enemy "${d.id}": onlyFinisher (only the Finishing Blow empties its bar) is true or left out.`);   // pass 279
    // PLAN S4 (the Pillager Captain's crew, js/enemy.js catchFire, flees, trampleKin; js/data/corvel-crew.js).
    if ('panic' in d) { const P = d.panic, T = P && P.trail, G = CONFIG.groundFire;
      need(P && num(P.after) && P.after >= 0 && P.after < 1 && num(P.time) && P.time > 0 && P.time <= 8 && num(P.speed) && P.speed > 0 && P.speed <= 12
        && num(P.dps) && P.dps >= 0 && num(P.seek) && P.seek > 0 && P.burn && num(P.burn.r) && P.burn.r > 0 && P.burn.r <= 3 && num(P.burn.dps) && P.burn.dps >= 0
        && T && num(T.every) && T.every >= 0.1 && num(T.r) && T.r >= 0.4 && T.r <= 3 && num(T.time) && T.time > G.kindle && T.time <= G.maxTime && num(T.dps) && T.dps > 0 && T.dps <= G.maxDps && !d.phases,
        `Enemy "${d.id}": panic needs after (0 to below 1 s), time (up to 8 s), speed (up to 12 m/s), dps, seek (m), burn { r (up to 3 m), dps } and trail { every (0.1 s or more), r, time, dps } within CONFIG.groundFire's limits; not on a boss.`); }
    if ('flee' in d) need(d.flee && num(d.flee.reach) && d.flee.reach > 0 && num(d.flee.time) && d.flee.time > 0 && d.flee.time <= 5 && num(d.flee.rest) && d.flee.rest >= 0
      && num(d.flee.speed) && d.flee.speed > 0 && d.flee.speed <= 2.5 && !d.phases,
      `Enemy "${d.id}": flee needs reach (m), time (up to 5 s), rest (s) and speed (times its own, up to 2.5); not on a boss.`);
    if ('stunToThrow' in d) need(d.stunToThrow === true && !isBossDef(d), `Enemy "${d.id}": stunToThrow is true (thrown by the ropes' rule only while stunned, js/ring-ropes.js), on a foe.`);   // (pass 444)
    for (const a of d.attacks) if (a && 'ropeRun' in a) need(!isBossDef(d) && !!a.ropeRun && Object.keys(a.ropeRun).every(k => ['speed', 'fly', 'dizzy'].includes(k))
      && num(a.ropeRun.speed) && a.ropeRun.speed > 0 && a.ropeRun.speed <= 20 && num(a.ropeRun.fly) && a.ropeRun.fly > 0 && a.ropeRun.fly <= 40 && num(a.ropeRun.dizzy) && a.ropeRun.dizzy >= 0 && a.ropeRun.dizzy <= 5
      && a.hits.length === 1 && (a.signal === 'red'),
      `Enemy "${d.id}" attack "${a.id}": ropeRun is { speed (m/s, to 20), fly (m/s, to 40), dizzy (s, to 5) }, on a foe's one-hit red attack (js/ring-ropes.js).`);   // (pass 444)
    for (const a of d.attacks) if (a && 'trample' in a) need(a.trample && num(a.trample.damage) && a.trample.damage >= 0 && num(a.trample.knock) && a.trample.knock >= 0
      && num(a.trample.poise) && a.trample.poise >= 0 && num(a.trample.reach) && a.trample.reach > 0 && a.trample.reach <= 3 && !!a.dash,
      `Enemy "${d.id}" attack "${a.id}": trample needs damage, knock and poise (0 or more) and reach (up to 3 m), on a dashing attack.`);
    // Pass 68 (the Bell Warden): blows landed on him fill his resonance; at max a `when: 'resonant'` attack answers. A phase may carry its own.
    const resOk = R => R && typeof R === 'object' && num(R.max) && R.max > 0 && num(R.light) && R.light >= 0 && num(R.heavy) && R.heavy >= 0
      && Array.isArray(R.breakers) && R.breakers.every(b => typeof b === 'string') && num(R.delay) && R.delay >= 0 && num(R.decay) && R.decay >= 0
      && (!('rest' in R) || num(R.rest) && R.rest >= 0);
    const hasAnswer = ids => d.attacks.some(a => a && a.when === 'resonant' && (!ids || ids.includes(a.id)));
    // Pass 327: a guard's `bash` (after N blows in a run on the shield, each within gap s) needs its when: 'braced' attack;
    // a `rally` (range, time, rest rate, every) its when: 'rally' shout. Each such attack needs its field.
    const whenOf = w => (d.attacks || []).some(a => a && a.when === w);
    if (d.guard && 'bash' in d.guard) need(!!d.guard.bash && typeof d.guard.bash === 'object' && Number.isInteger(d.guard.bash.after) && d.guard.bash.after >= 2 && d.guard.bash.after <= 6 && num(d.guard.bash.gap) && d.guard.bash.gap > 0 && num(d.guard.bash.hold) && d.guard.bash.hold >= 0 && whenOf('braced'),
      `Enemy "${d.id}": guard.bash needs after (2 to 6 blows), gap and hold (s) and an attack with when: 'braced'.`);
    need(!whenOf('braced') || (d.guard && d.guard.bash), `Enemy "${d.id}": a when: 'braced' attack needs a guard with a bash.`);
    if ('rally' in d) need(d.rally && ['range', 'time', 'every'].every(k => num(d.rally[k]) && d.rally[k] > 0) && num(d.rally.rest) && d.rally.rest >= 1 && d.rally.rest <= 3
      && (d.attacks || []).some(a => a && a.when === 'rally' && a.hits.some(h => h.rally)), `Enemy "${d.id}": rally needs range, time, every (above 0), rest (1 to 3) and a when: 'rally' attack with a rally hit.`);
    need(!whenOf('rally') || d.rally, `Enemy "${d.id}": a when: 'rally' attack needs the def's rally.`);
    // (pass 426) a def's own `stun` (Enemy.stunned): time (s it reels), after (0-1: above that share of its bar the stun only
    // stops its blow), burst ({ range m, time s }: its crew near it reel too). Each optional; a boss takes none.
    if ('stun' in d) { const S = d.stun; need(S && typeof S === 'object' && !isBossDef(d) && Object.keys(S).every(k => ['time', 'after', 'burst'].includes(k))
      && (!('time' in S) || num(S.time) && S.time > 0) && (!('after' in S) || num(S.after) && S.after > 0 && S.after < 1)
      && (!('burst' in S) || S.burst && num(S.burst.range) && S.burst.range > 0 && num(S.burst.time) && S.burst.time > 0),
      `Enemy "${d.id}": stun takes time (s, above 0), after (between 0 and 1) and burst ({ range, time } above 0), and no boss has one.`); }
    // (pass 433) the gilt (js/gilt.js): a def's own `gilt` { rate, statue, shatter } and a hit's `gild` { ring, add }
    if ('gilt' in d) { const G = d.gilt; need(G && typeof G === 'object' && !isBossDef(d) && Object.keys(G).every(k => ['rate', 'statue', 'shatter'].includes(k))
      && Object.values(G).every(v => num(v) && v > 0 && v <= 10), `Enemy "${d.id}": gilt takes rate, statue (s) and shatter, each above 0 to 10; never a boss.`); }
    for (const a of d.attacks || []) for (const h of [a, ...((a && a.hits) || [])]) if (h && 'gild' in h)
      need(h.gild && num(h.gild.ring) && h.gild.ring > 0 && h.gild.ring <= 12 && num(h.gild.add) && h.gild.add > 0 && h.gild.add <= 1 && a.signal === 'red',
        `Enemy "${d.id}" attack "${a.id}": gild is { ring (m, up to 12), add (0 to 1) } on a red attack (it is dodged, never countered).`);
    if ('crowdFoe' in d) need(d.crowdFoe === true && !isBossDef(d), `Enemy "${d.id}": crowdFoe is true (a crowd foe keeps its own bar in Story), never on a boss.`);
    // Pass 402 (Hushfall): `mimic` gives back the last string landed on it (Enemy.feed): gap, wait, keep (s) and strings
    // [{ from: the player's attack ids, answer: a when: 'mimic' attack id, or a list of them by count }]; `backBells` cut
    // off by breakers from behind (Enemy.cutBell): arc (rad), faster, breakers (the player's attack ids), bells [{ slot,
    // side -1..1, attack: a plain attack }], one plain attack never on a bell; `pincer` (rad) on a when: 'pincer' attack
    // with a cue to its own kind's same attack.
    const PA = PLAYER_DEF.moveset.attacks, plain = (d.attacks || []).filter(a => a && !a.when);
    if ('parade' in d) need(!!d.parade && typeof d.parade === 'object' && !isBossDef(d) && Object.keys(d.parade).every(k => k === 'near') && num(d.parade.near) && d.parade.near > 0 && d.parade.near <= 30,
      `Enemy "${d.id}": parade is { near: m (0-30) }, how near the player must be for it to break step from its procession (js/parade.js), never on a boss.`);   // (pass 440)
    if ('glass' in d) {   // (pass 447) a reflection, solid only in a lamp's light (js/lamp-light.js); with `carry`, its own lamp before it
      const Gl = d.glass, Cy = Gl && Gl.carry;
      need(!isBossDef(d) && (Gl === true || (!!Gl && typeof Gl === 'object' && Object.keys(Gl).every(k => k === 'carry') && !!Cy && Object.keys(Cy).every(k => ['width', 'reach', 'y'].includes(k))
          && num(Cy.width) && Cy.width > 0 && Cy.width < Math.PI && num(Cy.reach) && Cy.reach > 0 && Cy.reach <= 40 && (!('y' in Cy) || num(Cy.y)))),
        `Enemy "${d.id}": glass is true (a reflection: hurt only in a lamp's light) or { carry: { width (rad, 0 to under pi), reach (m, up to 40), y (m, its lamp's height) } }, never on a boss.`);
    }
    if ('drill' in d) {   // (pass 431) its part in a rank's drill (js/drill.js): a marine with its volleys, or the rank's caller
      const Dr = d.drill, vs = Dr && Dr.volleys;
      need(!!Dr && !isBossDef(d) && (Dr.role === 'rank' ? Object.keys(Dr).every(k => k === 'role' || k === 'volleys') && Array.isArray(vs) && vs.length > 0
          && vs.every(id => (d.attacks || []).some(a => a && a.id === id && a.when === 'volley')) && plain.length > 0
        : Dr.role === 'caller' && Object.keys(Dr).every(k => k === 'role' || k === 'quicken') && (!('quicken' in Dr) || (num(Dr.quicken) && Dr.quicken >= 0 && Dr.quicken < 1))),
        `Enemy "${d.id}": drill is { role: 'rank', volleys: [its when: 'volley' attack ids] } (with a plain attack for when its rank breaks) or { role: 'caller', quicken (0 to under 1) }, never on a boss.`);
    }
    need(!(d.attacks || []).some(a => a && a.when === 'volley') || (d.drill && d.drill.role === 'rank'), `Enemy "${d.id}": a when: 'volley' attack is a rank marine's (its def's drill), ordered on its caller's count.`);
    if ('mimic' in d) {
      const M = d.mimic, ids = S => (Array.isArray(S.answer) ? S.answer : [S.answer]);
      need(!!M && ['gap', 'wait', 'keep'].every(k => num(M[k]) && M[k] > 0) && M.keep > M.wait && Array.isArray(M.strings) && M.strings.length > 0
        && M.strings.every(S => S && Array.isArray(S.from) && S.from.length && S.from.every(id => Object.hasOwn(PA, id))
          && ids(S).length && ids(S).every(id => (d.attacks || []).some(a => a && a.id === id && a.when === 'mimic'))),
        `Enemy "${d.id}": mimic needs gap, wait, keep (s, keep past wait) and strings [{ from: player attack ids, answer: a when: 'mimic' attack id or a list }].`);
    }
    need(!whenOf('mimic') || d.mimic, `Enemy "${d.id}": a when: 'mimic' attack needs the def's mimic.`);
    if ('backBells' in d) {
      const B = d.backBells;
      need(!!B && num(B.arc) && B.arc > 0 && B.arc < Math.PI && num(B.faster) && B.faster >= 0 && Array.isArray(B.breakers) && B.breakers.length && B.breakers.every(id => Object.hasOwn(PA, id))
        && Array.isArray(B.bells) && B.bells.length > 0 && B.bells.every(b => b && typeof b.slot === 'string' && num(b.side) && Math.abs(b.side) <= 1 && plain.some(a => a.id === b.attack))
        && new Set(B.bells.map(b => b.attack)).size === B.bells.length && plain.some(a => !B.bells.some(b => b.attack === a.id))
        && (!visual || typeof MODEL_DEFS === 'undefined' || !MODEL_DEFS[d.model] || B.bells.every(b => MODEL_DEFS[d.model].materials[b.slot])),
        `Enemy "${d.id}": backBells needs arc (rad), faster, breakers (player attack ids) and bells [{ slot (a material of its model), side (-1 to 1), attack (a plain attack, one each) }], one plain attack on no bell.`);
    }
    for (const a of d.attacks || []) if (a && (a.when === 'pincer' || 'pincer' in a)) need(a.when === 'pincer' && num(a.pincer) && a.pincer > 0 && a.pincer <= Math.PI && a.cue && a.cue.attack === a.id,
      `Enemy "${d.id}" attack "${a.id}": a pincer (rad round the player apart, at most PI) goes on a when: 'pincer' attack whose cue is itself.`);
    need(!isBossDef(d) || (!('rally' in d) && !(d.attacks || []).some(a => a && a.open)), `Enemy "${d.id}": a boss takes no rally nor open attack (its swings never break).`);
    if ('resonance' in d) need(resOk(d.resonance) && hasAnswer(), `Enemy "${d.id}": resonance needs max (above 0), light, heavy, breakers (attack ids), delay and decay (and an optional rest, s), and an attack with when: 'resonant'.`);
    // Pass 75 (Aldric): `share` of each blow landed opens a wound (at most `cap` of the bar) that closes at `rate` of the bar a
    // second once no blow has landed for `delay` s. A phase may carry its own.
    const mendOk = M => M && typeof M === 'object' && num(M.share) && M.share > 0 && M.share <= 1 && num(M.cap) && M.cap > 0 && M.cap <= 1
      && num(M.delay) && M.delay >= 0 && num(M.rate) && M.rate > 0;
    const MEND_MSG = 'mend needs share and cap (fractions above 0, up to 1), delay (s, 0 or more) and rate (a fraction of the bar a second, above 0).';
    if ('mend' in d) need(mendOk(d.mend), `Enemy "${d.id}": ${MEND_MSG}`);
    need(!('tether' in d), `Enemy "${d.id}": tether belongs in a phase (a later phase without one lets it go).`);   // pass 42
    if ('echoColor' in d) need(Number.isInteger(d.echoColor) && d.echoColor >= 0 && d.echoColor <= 0xffffff, `Enemy "${d.id}": echoColor must be a colour (0xrrggbb).`);   // pass 44
    // Boss phases (v4.3): each a full health bar; attacks named by id; the transition into it in seconds.
    if ('phases' in d) {
      const P = d.phases, aids = new Set(d.attacks.map(a => a && a.id));
      need(P && typeof P === 'object' && Object.keys(P).length > 0, `Enemy "${d.id}": phases must name at least one phase.`);
      for (const [pid, ph] of Object.entries(P || {})) {
        const tag = `Enemy "${d.id}" phase "${pid}"`;
        // A mid-bar phase (`at`, v5.3) shares the bar it starts on; any other phase is a full bar of its own.
        if (ph && 'at' in ph) need(num(ph.at) && ph.at > 0 && ph.at < 1 && !('hp' in ph) && !('alone' in ph), `${tag}: at must be a fraction of the bar (0 to 1), with no hp of its own and no alone.`);
        // v7.40.0: an `alone` phase begins on the same bar once the rest of its zone has fallen (a pair of bosses).
        else if (ph && 'alone' in ph) need(ph.alone === true && !('hp' in ph) && Object.keys(P)[0] !== pid, `${tag}: alone must be true, with no hp of its own, and not the first phase.`);
        else need(ph && num(ph.hp) && ph.hp > 0, `${tag}: needs hp above 0.`);
        // Most of its moves can be deflected (pass 93, CONFIG.undeflectable): beside its area hits, grabs, leaps, shots and
        // fire, a phase keeps at most `bigMoments` undeflectable moves (a learned form shares its move's name).
        if (ph && Array.isArray(ph.attacks)) {
          const by = id => d.attacks.find(a => a && a.id === id), seen = new Set(), big = new Set();
          const own = ph.attacks.map(by).filter(Boolean), more = own.flatMap(a => [a.learns, ...(a.followUps || []).map(f => f.attack)]).map(id => id && by(id));
          for (const a of own.concat(more)) {   // its learned forms and follow-ups too
            if (!a || !a.hits || seen.has(a) || !(a.noParry || a.rollOnly) || a.projectile) continue;
            seen.add(a);
            if (a.hits.some((h, i) => late.areaHit(a, i) || h.seize || h.pull || h.leap || h.erupt || h.bolt || h.burrow || h.prismFire)) continue;
            big.add(a.name.replace(/, Learned$/, ''));
          }
          need(big.size <= CONFIG.undeflectable.bigMoments, `${tag}: ${big.size} moves no guard can deflect (${[...big].join(', ')}); a phase keeps at most ${CONFIG.undeflectable.bigMoments} besides its area hits, grabs, leaps, shots and fire (CONFIG.undeflectable).`);
        }
        if (visual && ph && 'reveal' in ph) { const M = d.model && late.KIT.resolve(d.model); need(Array.isArray(ph.reveal) && !!M && ph.reveal.every(sl => (M.hidden || []).includes(sl)),
          `${tag}: reveal must list material slots its model hides (its "hidden").`); }
        if (visual && ph && 'conceal' in ph) { const M = d.model && late.KIT.resolve(d.model); need(Array.isArray(ph.conceal) && !!M && ph.conceal.every(sl => sl === 'weapon' || sl in M.materials),
          `${tag}: conceal must list material slots of its model (or 'weapon').`); }
        if (ph && 'revealBurst' in ph) need(ph.revealBurst && Number.isInteger(ph.revealBurst.color) && num(ph.revealBurst.count) && ph.revealBurst.count > 0
          && num(ph.revealBurst.speed) && ph.revealBurst.speed > 0 && 'reveal' in ph, `${tag}: revealBurst needs color, count and speed (above 0), and a reveal.`);   // v7.62.0
        if (ph && 'opener' in ph) need(aids.has(ph.opener) && (!ph.attacks || ph.attacks.includes(ph.opener)), `${tag}: opener "${ph.opener}" must be one of its attacks, and of the phase's own when it lists them (the phase looks it up there).`);
        if (ph && 'attacks' in ph) need(Array.isArray(ph.attacks) && ph.attacks.length > 0 && ph.attacks.every(id => aids.has(id)),
          `${tag}: attacks must list attack ids of the enemy (unknown: ${(ph.attacks || []).filter(id => !aids.has(id)).join(', ')}).`);
        for (const k of ['storm', 'rooted']) if (ph && k in ph) need(typeof ph[k] === 'boolean', `${tag}: ${k} must be true or false.`);
        if (ph && 'ignite' in ph) need(ph.ignite === true || ph.ignite === 'weapon', `${tag}: ignite must be true (he burns) or 'weapon' (only his weapon does: js/finale.js).`);   // pass 63
        if (ph && 'tether' in ph) need(num(ph.tether) && ph.tether >= 2 && ph.tether <= 40, `${tag}: tether must be a radius in m (2 to 40) round where it stands.`);   // pass 42
        if (ph && 'resonance' in ph) need(resOk(ph.resonance) && hasAnswer(ph.attacks), `${tag}: resonance needs max (above 0), light, heavy, breakers, delay and decay, and one of its attacks with when: 'resonant'.`);   // pass 68
        if (ph && 'mend' in ph) need(mendOk(ph.mend), `${tag}: ${MEND_MSG}`);   // pass 75
        if (ph && 'echoColor' in ph) need(Number.isInteger(ph.echoColor) && ph.echoColor >= 0 && ph.echoColor <= 0xffffff, `${tag}: echoColor must be a colour (0xrrggbb).`);   // pass 44
        if (ph && 'fill' in ph) need(num(ph.fill) && ph.fill > 0 && ph.fill <= 1 && !('at' in ph), `${tag}: fill must be a fraction (0 to 1] of a refilled bar.`);   // v5.9
        if (ph && 'transition' in ph) need(num(ph.transition) && ph.transition > 0, `${tag}: transition must be seconds above 0.`);
        if (ph && 'name' in ph) need(typeof ph.name === 'string' && ph.name.length > 0, `${tag}: name must be text.`);
      }
      if ('defaultPhases' in d) need(Array.isArray(d.defaultPhases) && d.defaultPhases.length > 0 && d.defaultPhases.every(id => P && id in P), `Enemy "${d.id}": defaultPhases must list its phase ids.`);
      // (pass 139) an edgeTell on a slot the model hides: a phase reveals it, and until then every blow names its own tell,
      // so the halo never shows on a weapon not yet in its hands (the revealing phase's opener too: the reveal lands after it)
      const EM = visual && d.model && late.KIT.resolve(d.model), ES = EM && EM.edgeTell && (EM.hidden || []).includes(EM.edgeTell.slot) && EM.edgeTell.slot;
      if (ES && P) {
        const order = Array.isArray(d.defaultPhases) ? d.defaultPhases : Object.keys(P), at = order.findIndex(id => P[id] && (P[id].reveal || []).includes(ES));
        const by = id => d.attacks.find(x => x && x.id === id), untold = [];
        for (const id of at < 0 ? order : order.slice(0, at)) for (const x of (P[id] && P[id].attacks ? P[id].attacks.map(by) : d.attacks)) if (x && x.hits.some(h => !h.tell)) untold.push(x.id);
        if (at >= 0 && P[order[at]].opener && by(P[order[at]].opener).hits.some(h => !h.tell)) untold.push(P[order[at]].opener);
        need(at >= 0 && !untold.length, `Enemy "${d.id}": its edgeTell slot "${ES}" is hidden, so a phase must reveal it, and every blow before then needs a tell (untold: ${[...new Set(untold)].join(', ')}).`);
      }
    }
    if ('arena' in d) {   // a duel fought on a room level, or in an arena layout (the arena kit's greybox): both starts on its floor
      const L = ALL_LEVELS.find(l => l.id === d.arena), ok = p => p && num(p.x) && num(p.z) && num(p.yaw) && L
        && (L.layout === 'arena' ? Math.abs(p.x) < L.halfX && Math.abs(p.z) < L.halfZ : L.layout === 'rooms' && Number.isFinite(terrainFor(L).floorY(p.x, p.z, p.y)));
      need(!!L && (L.layout === 'rooms' || L.layout === 'arena'), `Enemy "${d.id}": arena "${d.arena}" must be a room or arena level.`);
      need(ok(d.playerStart) && ok(d.enemyStart), `Enemy "${d.id}": playerStart and enemyStart need x, z and yaw on a floor of "${d.arena}".`);
    }
  }
  // Player and items
  const M = PLAYER_DEF.moveset;
  for (const a of Object.values(M.attacks)) {
    checkAttack(a, 'Player');
    need(a.feel === undefined || a.feel === 'heavy', `Player attack "${a.id}": feel must be 'heavy' or left out.`);
    need(a.flow === undefined || a.flow === true, `Player attack "${a.id}": flow must be true or left out.`);
    need(a.stringEnd === undefined || a.stringEnd === true, `Player attack "${a.id}": stringEnd (the last blow of a full string: Ember Lick) must be true or left out.`);
    for (const [action, id] of Object.entries(a.next || {})) need(id in M.attacks && action in M.ground, `Player attack "${a.id}": next.${action} -> "${id}" is not a ground action and attack.`);
    // (pass 420) the combo's picks, a leap's flight and the stun
    const K = a.combo;
    need(K === undefined || (K && Number.isInteger(K.from) && K.from >= 0 && (K.finisher === true ? K.reach === undefined : (K.finisher === undefined && ['near', 'far', 'any'].includes(K.reach)))),
      `Player attack "${a.id}": combo is { from: a whole count of 0 or more, reach: near, far or any } or { from, finisher: true }.`);
    need(a.hop === undefined || (num(a.hop.h) && a.hop.h > 0 && a.hop.h <= 2 && num(a.hop.land) && a.hop.land > 0 && a.hop.land <= 1 && a.hits.length === 1),
      `Player attack "${a.id}": hop is { h: m above 0, at most 2, land: a share in (0, 1] of the strike }, on a one-hit attack.`);
    need(a.stun === undefined || (a.stun === true && !a.combo), `Player attack "${a.id}": stun must be true or left out, and no combo pick.`);
  }
  { const K = CONFIG.combo, A = Object.values(M.attacks).filter(a => a.combo);
    need(K && ['keep', 'far'].every(k => num(K[k]) && K[k] > 0) && [K.finisherEvery, K.takedown].every(v => Number.isInteger(v) && v >= 1)
      && Number.isInteger(K.serverSlack) && K.serverSlack >= 0 && K.serverSlack < K.takedown && K.stun && num(K.stun.time) && K.stun.time > 0 && num(K.stun.brace) && K.stun.brace >= 0,
      'CONFIG.combo: keep and far above 0, finisherEvery and takedown whole numbers 1 or more, serverSlack a whole number under takedown, stun.time above 0, stun.brace 0 or more.');
    need(M.attacks[M.ground.light].combo && A.some(a => !a.combo.finisher && a.combo.from === 0 && a.combo.reach !== 'far') && A.some(a => a.combo.finisher && a.combo.from === 0)
      && A.some(a => !a.combo.finisher && a.combo.reach !== 'near' && a.combo.from === 0),
      'Player moveset: the combo needs the opener among its picks, a near and a far-reaching strike and a finisher open from a count of 0.');
    need(M.ground.stun && M.attacks[M.ground.stun] && M.attacks[M.ground.stun].stun === true, 'Player moveset: ground.stun is the stun attack (stun: true).'); }
  const PC = CONFIG.pace;   // a boss's pace and Boss Rush's curve (v7.65.0): it only ever speeds a boss up
  need(PC && num(PC.boss) && PC.boss >= 1 && num(PC.rise) && PC.rise >= 0 && num(PC.scale) && PC.scale > 0 && num(PC.max) && PC.max >= PC.boss
    && num(PC.tell) && PC.tell >= 0 && num(PC.tellFloor) && PC.tellFloor > 0 && PC.tellFloor <= 1 && Number.isInteger(PC.warm) && PC.warm >= 0 && num(PC.warmFrom) && PC.warmFrom > 0 && PC.warmFrom <= 1
    && Number.isInteger(PC.steady) && PC.steady >= PC.warm,
    'CONFIG.pace: boss must be 1 or more, rise 0 or more, scale above 0, max at least boss, tell 0 or more, tellFloor in (0, 1], warm a whole number of 0 or more, warmFrom in (0, 1], steady a whole number of fights won, at least warm.');
  const SW = CONFIG.swift, KM = CONFIG.killMoment;   // v7.69.0: Boss Rush's par and swift kill, and the kill moment
  need(SW && num(SW.par) && SW.par > 0 && num(SW.late) && SW.late >= SW.par && num(SW.pair) && SW.pair >= 0 && num(SW.max) && SW.max >= SW.par && Number.isInteger(SW.extra) && SW.extra >= 0 && CONFIG.abilities.offer + SW.extra <= ABILITIES.length
    && SW.might && DRAWN.every(r => num(SW.might[r]) && SW.might[r] >= 0),
    'CONFIG.swift: par above 0, late at least par, pair 0 or more, max at least par, extra a whole number of 0 or more that still fits the abilities there are, and a might of 0 or more for every rarity.');
  need(KM && num(KM.slow) && KM.slow > 0 && KM.slow <= 1 && ['time', 'embers', 'emberSpeed'].every(k => num(KM[k]) && KM[k] >= 0),
    'CONFIG.killMoment: slow in (0, 1], and time, embers and emberSpeed 0 or more.');
  // Endless (pass 65): CONFIG.endless and RUSH (js/data/rush.js). A modifier only ever speeds a boss up.
  const EN = CONFIG.endless, whole = (v, min) => Number.isInteger(v) && v >= min;
  need(EN && Array.isArray(EN.warmHealth) && EN.warmHealth.length === PC.warm && EN.warmHealth.every((k, i) => num(k) && k > 0 && k <= 1 && (!i || k >= EN.warmHealth[i - 1])) && whole(EN.crowned, 2) && whole(EN.crownedOffer, CONFIG.abilities.offer) && EN.crownedOffer <= ABILITIES.length &&
    whole(EN.pairFrom, PC.warm + 1) && whole(EN.pairEvery, 1) && num(EN.pairRest) && EN.pairRest > 0 && EN.pairRest <= 1 && typeof EN.pairTurns === 'boolean' && Array.isArray(EN.settle) && EN.settle.every((k, i) => num(k) && k > 0 && k <= 1 && (!i || k >= EN.settle[i - 1])) && num(EN.pairHealth) && EN.pairHealth > 0 && EN.pairHealth <= 1 && Array.isArray(EN.mods) && EN.mods.every((f, i) => whole(f, 1) && (!i || f > EN.mods[i - 1])) && whole(EN.longest, 2),
    'CONFIG.endless: warmHealth rising shares in (0, 1], one per warm-up fight (CONFIG.pace.warm), crowned 2 or more, crownedOffer from CONFIG.abilities.offer to the abilities there are, pairFrom past the warm-up, pairEvery 1 or more, pairRest and pairHealth in (0, 1], pairTurns true or false, settle rising shares in (0, 1], mods rising fight numbers, longest 2 or more.');
  need(ABILITIES.some(b => b.rarity === 'legendary'), 'Endless: a Crowned win offers a legendary, so there must be one.');
  need(num(EN.mightBlows) && EN.mightBlows >= 0 && EN.mightBlows <= 2, "CONFIG.endless.mightBlows: 0 to 2, what each point of the party's might adds to a boss's blows (pass 174).");
  need(num(EN.mightHealth) && EN.mightHealth >= 0 && EN.mightHealth <= 2, "CONFIG.endless.mightHealth: 0 to 2, what each point of the party's might adds to a boss's bars (pass 191).");
  need(num(EN.mightStep) && EN.mightStep > 0 && EN.mightStep <= 0.5, "CONFIG.endless.mightStep: above 0, at most 0.5, the most a boss's bars grow from one fight to the next (pass 192).");
  need(num(EN.mightLate) && EN.mightLate >= 0 && EN.mightLate <= 1 && whole(EN.mightLateFrom, 1), "CONFIG.endless.mightLate: 0 to 1, how much more the kit's share of the blows grows each fight past mightLateFrom (a whole number, 1 or more) fights won (pass 193).");
  need(num(EN.mightCap) && EN.mightCap >= 1 && EN.mightCap <= 3, "CONFIG.endless.mightCap: 1 to 3, the most a kit grows a boss's bars (pass 192).");
  need(num(CONFIG.bot.counterReach) && CONFIG.bot.counterReach > 0 && CONFIG.bot.counterReach <= 1, "CONFIG.bot.counterReach: a share in (0, 1] of the counter's flash-step range (pass 174).");
  need(num(CONFIG.fx.topSway) && CONFIG.fx.topSway >= 0 && CONFIG.fx.topSway < 0.2, "CONFIG.fx.topSway: 0 to 0.2, the share of a figure's resting top its idle may lift it by (pass 351, Rig.drawnTop).");
  if (CONFIG.fx && CONFIG.fx.strikeShake) need(num(CONFIG.fx.strikeShake.player) && CONFIG.fx.strikeShake.player > 0, "CONFIG.fx.strikeShake.player: above 0, what a player's blow is divided by before it shakes the camera (pass 174).");
  need(RUSH.health && Object.entries(RUSH.health).every(([id, k]) => Object.hasOwn(ENEMY_BY_ID, id) && isBossDef(ENEMY_BY_ID[id]) && num(k) && k > 0 && k <= 1),
    'RUSH.health: a share in (0, 1] for bosses.');
  need(Array.isArray(RUSH.modifiers) && new Set(RUSH.modifiers.map(m => m.id)).size === RUSH.modifiers.length, 'RUSH.modifiers: a list with different ids.');
  // PLAN R5 (pass 500): a boss's own boss arena. Each names a level on ARENA's bounds, so the rush curve holds everywhere.
  need(RUSH.arenas && typeof RUSH.arenas === 'object' && Object.entries(RUSH.arenas).every(([id, lid]) => Object.hasOwn(ENEMY_BY_ID, id) && isBossDef(ENEMY_BY_ID[id])
    && typeof lid === 'string' && ALL_LEVELS.some(l => l.id === lid && l.layout === 'arena' && l.halfX === ARENA.halfX && l.halfZ === ARENA.halfZ)),
    'RUSH.arenas: a boss id to an arena level (layout arena) on ARENA\'s halfX and halfZ.');
  for (const m of RUSH.modifiers) {
    const where = `RUSH modifier "${m.id}"`, keys = ['pace', 'rest', 'chain'];
    need(typeof m.id === 'string' && /^[a-z][a-z-]*$/.test(m.id) && typeof m.name === 'string' && m.name.length > 0 && whole(m.from, 1), `${where}: an id, a name and the fight it may come from.`);
    need(Object.keys(m).every(k => ['id', 'name', 'from', ...keys].includes(k)) && keys.some(k => k in m) && keys.every(k => !(k in m) || num(m[k]) && m[k] > 1 && m[k] <= 3),
      `${where}: it changes pace, rest or chain, each above 1 and at most 3 (a modifier never adds damage or health, nor slows a boss).`);
  }
  const AG = CONFIG.aggro;   // a boss against a group (v7.35.0): its targeting and its area attacks
  need(AG && ['damage', 'healReach', 'hold', 'margin', 'crowd', 'areaWidth'].every(k => num(AG[k]) && AG[k] >= 0) && num(AG.memory) && AG.memory > 0
    && num(AG.areaMul) && AG.areaMul >= 1, 'CONFIG.aggro: damage, healReach, hold, margin, crowd and areaWidth must be 0 or more, memory above 0 and areaMul 1 or more.');
  need(num(CONFIG.parry.counterReel) && CONFIG.parry.counterReel > 0, 'CONFIG.parry.counterReel must be positive.');
  // The Finishing Blow (js/finisher.js): the attack it runs, and every tuning number.
  need(num(CONFIG.enemy.bossDamage) && CONFIG.enemy.bossDamage > 0, 'CONFIG.enemy.bossDamage: a share above 0 of the damage of every boss blow.');
  { const Fa = M.attacks.finisher, F = CONFIG.finisher;
    need(Fa && Fa.pose && Fa.hits.length === 1 && Fa.damage === 0, 'Player moveset: the Finishing Blow needs a one-hit "finisher" attack with a pose and no damage of its own.');
    need(F && Number.isInteger(F.cracks) && F.cracks >= 1 && Number.isInteger(F.steps) && F.steps >= 1
      && ['past', 'hitstop', 'grace', 'push'].every(k => num(F[k]) && F[k] >= 0)
      && ['base', 'mul', 'bossMul', 'bossCap'].every(k => num(F.damage[k]) && F.damage[k] > 0) && F.damage.bossCap <= 0.5
      && num(F.heal) && F.heal >= 0 && F.heal < 1 && num(F.camera.rate) && F.camera.rate > 0,
      'CONFIG.finisher: cracks and steps whole numbers 1 or more, the other numbers 0 or more, damage above 0 with bossCap at most 0.5, heal under 1.');
    need(num(F.deflect) && F.deflect > 0 && F.deflect < 1, 'CONFIG.finisher.deflect: the share a deflect fills of a crack, above 0 and under 1.');
    // (pass 464) natural regeneration: the calm delay in s above 0, the rate a share of the max a second above 0 and under 1
    const RG = CONFIG.player.regen;
    need(RG && num(RG.delay) && RG.delay > 0 && num(RG.rate) && RG.rate > 0 && RG.rate < 1, 'CONFIG.player.regen: delay (s) above 0, and rate (a share of the max health a second) above 0 and under 1.');
    // (pass 409) rally and the lanterns (no flasks: docs/combat-freeflow.md "Healing, no magic")
    const RA = CONFIG.rally, LA = CONFIG.lantern, hex = v => Number.isInteger(v) && v >= 0 && v <= 0xffffff;
    need(RA && ['hold', 'drain'].every(k => num(RA[k]) && RA[k] > 0) && ['light', 'heavy', 'counter', 'opening', 'bossCounter'].every(k => num(RA[k]) && RA[k] >= 0 && RA[k] < 1)
      && (!RA.lastChance || (num(RA.lastChance.left) && RA.lastChance.left > 0 && RA.lastChance.left < 1 && num(RA.lastChance.grace) && RA.lastChance.grace >= 0)),
      'CONFIG.rally: hold (s) and drain (a share of the bar a second) above 0; light, heavy, counter, opening and bossCounter shares of the bar, 0 or more and under 1; lastChance (or null) { left: a share of the bar above 0 and under 1, grace: s }.');
    need(LA && ['ahead', 'range', 'dim', 'glow', 'far', 'pass'].every(k => num(LA[k]) && LA[k] > 0) && num(LA.flicker) && LA.flicker >= 0 && LA.flicker < 1 && LA.ahead < LA.range
      && LA.looks && Object.values(LA.looks).length && Object.values(LA.looks).every(l => l && hex(l.glass) && Object.values(l).every(hex))
      && LA.scene && ['time', 'side', 'up', 'near', 'lamp'].every(k => num(LA.scene[k]) && LA.scene[k] > 0),
      'CONFIG.lantern: ahead (under range), range, dim, glow, far and pass above 0, flicker 0 to under 1; each look a set of hex colours with its glass; scene time, side, up, near and lamp above 0.');
    const GS = CONFIG.fx && CONFIG.fx.guardCrackShake, burst = b => b && num(b.color) && Number.isInteger(b.count) && b.count >= 0 && num(b.speed) && b.speed >= 0;
    need(F.shake && num(F.shake.time) && F.shake.time >= 0 && num(F.shake.amp) && F.shake.amp >= 0
      && num(F.camera.push) && F.camera.push >= 0 && F.camera.push < 1 && num(F.camera.lower) && F.bursts && ['enter', 'exit', 'step'].every(k => burst(F.bursts[k]))
      && GS && num(GS.time) && GS.time >= 0 && num(GS.amp) && GS.amp >= 0,
      'CONFIG.finisher: shake { time, amp } and camera.push (under 1) 0 or more, camera.lower a number, bursts enter, exit and step each { color, count, speed }; CONFIG.fx.guardCrackShake { time, amp } 0 or more.'); }
  for (const group of ['ground', 'air', 'dash', 'counter'])
    for (const [action, id] of Object.entries(M[group] || {})) need(id in M.attacks && action in M.ground, `Player moveset "${group}.${action}": no attack "${id}", or not a ground action.`);
  for (const it of PLAYER_DEF.inventory) need(it.item in ITEMS, `Player inventory: unknown item "${it.item}".`);
  const tri3 = v => Array.isArray(v) && v.length === 3 && v.every(num);
  for (const [id, W] of Object.entries(WEAPONS)) {   // where a weapon glows with embers (an enemy's visual `embers`)
    if ('head' in W) need(tri3(W.head), `Weapon "${id}": head must be [x, y, z].`);
    if ('edge' in W) need(W.edge && tri3(W.edge.size) && tri3(W.edge.at), `Weapon "${id}": edge needs size [w, h, d] and at [x, y, z].`);
  }
  if (PLAYER_DEF.look.model) need(PLAYER_DEF.look.model in MODEL_DEFS, `Player: unknown model "${PLAYER_DEF.look.model}".`);
  need(Number.isFinite(CONFIG.VISUALS.lobbyScene.bloomThreshold) && CONFIG.VISUALS.lobbyScene.bloomThreshold > 0, 'CONFIG.VISUALS.lobbyScene.bloomThreshold must be a positive number.');
  // The menus' scenes (PLAN S2b, js/data/menu-scenes.js): every piece a prop with a look, the party's slots and camera.
  if (typeof MENU_SCENES !== 'undefined') for (const [name, S] of Object.entries(MENU_SCENES)) {
    const tag = `Menu scene "${name}"`, num = v => typeof v === 'number' && Number.isFinite(v);
    need(S && Array.isArray(S.pieces) && S.pieces.length, `${tag}: pieces must be a list of props.`);
    for (const P of S && Array.isArray(S.pieces) ? S.pieces : []) {
      need(P && typeof P.prop === 'string' && (!visual || (typeof late.PROP_LOOKS !== 'undefined' && P.prop in late.PROP_LOOKS)), `${tag}: unknown prop "${P && P.prop}".`);
      for (const k of ['x', 'y', 'z', 'yaw', 'scale', 'size', 'length', 'w', 'd', 'eaves', 'seed']) if (P && k in P) need(num(P[k]), `${tag} piece "${P.prop}": ${k} must be a number.`);
      const quads = (L, n) => L === undefined || (Array.isArray(L) && L.length <= n && L.every(q => Array.isArray(q) && q.length === 4 && q.every(num)));
      if (P) need(quads(P.hulls, 2) && quads(P.boxes, 4), `${tag} piece "${P.prop}": hulls (up to 2) and boxes (up to 4) must be [x, z, half x, half z].`);
      if (P && 'at' in P) need(Array.isArray(P.at) && P.at.every(c => Array.isArray(c) && c.length === 5 && c.every(num)), `${tag} piece "${P.prop}": at must be a list of [x, y, z, width, seed].`);
      if (P && 'ridge' in P) need(P.ridge === 'x' || P.ridge === 'z', `${tag} piece "${P.prop}": ridge must be 'x' or 'z'.`);
    }
    const p = S && S.party, C = S && S.camera;
    need(p && Array.isArray(p.at) && p.at.length === 2 && p.at.every(num) && num(p.floor) && num(p.facing) && num(p.turn), `${tag}: party needs at [x, z], floor, facing and turn.`);
    need(p && Array.isArray(p.slots) && p.slots.length >= 1 && p.slots.every(s => Array.isArray(s) && s.length === 2 && s.every(num)), `${tag}: party slots must be [side, back] pairs, at least one.`);
    need(C && ['distance', 'height', 'lookHeight', 'shift'].every(k => num(C[k])) && C.drift && num(C.drift.angle) && C.drift.period > 0, `${tag}: camera needs distance, height, lookHeight, shift and drift { angle, period }.`);
  }
  need(PLAYER_DEF.look.drawScale === undefined || (Number.isFinite(PLAYER_DEF.look.drawScale) && PLAYER_DEF.look.drawScale >= 0.8 && PLAYER_DEF.look.drawScale <= 1.4),
    'Player: look.drawScale (drawing only) must be a number from 0.8 to 1.4.');
  need(PLAYER_DEF.look.weapon in WEAPONS, `Player: unknown weapon "${PLAYER_DEF.look.weapon}".`);
  need(typeof ARENA.fullTracking === 'boolean' && typeof BOSS_BATTLE_ARENA.fullTracking === 'boolean', 'Arena: fullTracking must be true or false.');
  // Levels
  // (pass 311) Corvel's fights by spot (js/levels/corvel-foes.js): known foes, none a boss, offsets in metres. (pass 426,
  // freeflow) crowds: the old cap of 3 a fight went with the door Brute (VISION: crowds to flow through, no fixed limits).
  if (typeof CORVEL_FOES !== 'undefined') {
    for (const [spot, f] of Object.entries(CORVEL_FOES)) {
      const where = `CORVEL_FOES "${spot}"`;
      const foes = f && Array.isArray(f.foes) ? f.foes : [];
      need(f && typeof f.why === 'string' && foes.length >= 1, `${where}: why (text) and a foe or more.`);
      for (const m of foes) need(m && ENEMY_BY_ID[m.enemy] && !isBossDef(ENEMY_BY_ID[m.enemy]) && (!('at' in m) || Array.isArray(m.at) && m.at.length === 2 && m.at.every(num)) && (!('yaw' in m) || num(m.yaw))
        && (!('hidden' in m) || typeof m.hidden === 'boolean') && (!('behavior' in m) || typeof m.behavior === 'string')
        && (!('variant' in m) || typeof m.variant === 'string' && (!visual || !!(MODEL_DEFS[ENEMY_BY_ID[m.enemy].model] || {}).looks && m.variant in MODEL_DEFS[ENEMY_BY_ID[m.enemy].model].looks)),
        `${where}: each foe a known enemy that is no boss, at [dx, dz] m, yaw (rad), hidden (true/false), behavior (text) and variant (one of its model's looks) if given.`);
      need(!f || !('might' in f) || f.might && Object.entries(f.might).every(([k, v]) => ['pace', 'health', 'damage', 'rest'].includes(k) && num(v) && v > 0), `${where}: might is { pace, health, damage, rest }, each a positive number.`);
      need(!f || !('intro' in f), `${where}: no intro: a fight gets no scene of its own (pass 455, STORY.md "How it is told").`);
    }
  }
  const levelIds = new Set();
  // (pass 162) `ruins: true`: the arena's walls and columns drawn from the Blender stones (js/baked/arena-ruins.js)
  // (PLAN R5a, pass 495) `sea: true`: the interim arena at sea (scene.js buildArenaSea) on an arena layout, on the arena's own bounds
  for (const L of [ARENA, ...ALL_LEVELS]) if ('sea' in L) need(L.layout === 'arena' && L.sea === true && Number.isInteger(L.halfX) && Number.isInteger(L.halfZ) && L.halfX >= 4 && L.halfZ >= 4 && L.wallHeight > 0 && L.wallThickness > 0,
    `Level "${L.id}": sea must be true, on an arena layout with whole-metre halfX/halfZ (at least 4) and a wall height and thickness for its rail.`);
  for (const L of [ARENA, ...ALL_LEVELS]) if ('ruins' in L) need(L.layout === 'arena' && L.ruins === true && L.wallHeight === 1.3 && L.wallThickness === 0.9 && Number.isInteger(L.halfX) && Number.isInteger(L.halfZ) && (!visual || ['column', 'broken', 'stump', 'drum', 'wall', 'pier'].every(k => `arena:${k}__stone` in BAKED)),
    `Level "${L.id}": ruins must be true, on an arena layout with whole-metre halfX/halfZ, the stones' 1.3 m wall height and 0.9 m thickness, and js/baked/arena-ruins.js loaded.`);
  for (const L of ALL_LEVELS) {
    const where = `Level "${L.id}"`;
    need(typeof L.id === 'string' && !levelIds.has(L.id), `${where}: missing or duplicate id.`);
    levelIds.add(L.id);
    need(LEVEL_LAYOUTS.includes(L.layout), `${where}: unknown layout "${L.layout}".`);
    if (L.next) need(ALL_LEVELS.some(o => o.id === L.next), `${where}: next level "${L.next}" does not exist.`);
    if ('completeHint' in L) need(typeof L.completeHint === 'string' && L.completeHint.length > 0, `${where}: completeHint must be a line of text.`);
    if ('cull' in L) need(typeof L.cull === 'boolean', `${where}: cull must be true or false.`);
    if ('lessons' in L) validateLessons(L, where, need);
    if ('abilityLab' in L) need(L.abilityLab === true, `${where}: abilityLab must be true or left out.`);
    if ('damageNumbers' in L) need(L.damageNumbers === true, `${where}: damageNumbers must be true or left out (Boss Rush and Story have none).`);
    if ('turns' in L) need(validTurns(L.turns, num, false), `${where}: turns may set at and fighters (whole, 1 or more), gap, hold, archerGap, wait, reserve, breakerTell and feint { chance, depth, time } (0 or more), and nothing else.`);
    for (const k of ['wakeZones', 'clearGates', 'steer', 'fullTracking']) if (k in L) need(typeof L[k] === 'boolean', `${where}: ${k} must be true or false.`);
    if ('airline' in L) {   // (pass 446) a level's air line (js/airline.js): how long a wound waits for the partner's blow, how fast it pumps back, the survivor's suit
      const A = L.airline, S = A && A.suit;
      need(!!A && typeof A === 'object' && Object.keys(A).every(k => ['hold', 'pump', 'suit'].includes(k)) && num(A.hold) && A.hold > 0 && A.hold <= 10 && num(A.pump) && A.pump > 0 && A.pump <= 5
        && !!S && Object.keys(S).length === 3 && ['pace', 'damage', 'poise'].every(k => num(S[k]) && S[k] >= 1 && S[k] <= 4),
        `${where}: airline is { hold (s a wound waits for a partner's blow, above 0 to 10), pump (share of the loose wound a second it pumps back, above 0 to 5), suit: { pace, damage, poise } (1 to 4 each) }.`);
    }
    if ('storm' in L) {   // (pass 441) a level's storm (js/storm-mark.js): its mark's clock, and what its bolt takes
      const S = L.storm, share = v => num(v) && v >= 0 && v <= 1, B = S && S.bolt, P = S && S.splash;
      need(!!S && typeof S === 'object' && Object.keys(S).every(k => ['first', 'again', 'count', 'pass', 'guard', 'back', 'bolt', 'splash'].includes(k)) && (!('back' in S) || S.back === 'red')
        && ['first', 'again', 'pass', 'guard'].every(k => num(S[k]) && S[k] >= 0) && num(S.count) && S.count >= 2 && S.pass > 0 && S.pass < S.count
        && !!B && ['player', 'foe', 'boss'].every(k => share(B[k])) && Object.keys(B).length === 3
        && !!P && num(P.radius) && P.radius > 0 && P.radius <= 12 && share(P.share) && Object.keys(P).length === 2,
        `${where}: storm is { first, again, count (2 s or more), pass (under count), guard (s, 0 or more), back ('red': a foe hands it back only with a red blow; left out, any), bolt: { player, foe, boss } (shares of a bar, 0-1), splash: { radius (m, up to 12), share (0-1) } }.`);
    }
    if ('ringRopes' in L) {   // (pass 444) a level's ring ropes (js/ring-ropes.js): what throws, what the ropes give back, what a flying body bowls
      const R = L.ringRopes, pos = v => num(v) && v > 0, share = v => num(v) && v >= 0 && v <= 1, only = (o, ks) => !!o && typeof o === 'object' && Object.keys(o).every(k => ks.includes(k)) && ks.every(k => k in o);
      need(only(R, ['fast', 'pad', 'throw', 'sling', 'bowl', 'roll']) && pos(R.fast) && num(R.pad) && R.pad >= 0 && R.pad <= 2
        && only(R.throw, ['speed', 'reach', 'down']) && pos(R.throw.speed) && R.throw.speed <= 40 && pos(R.throw.reach) && R.throw.reach <= 30 && pos(R.throw.down) && R.throw.down <= 5
        && only(R.sling, ['gain', 'max', 'reach']) && num(R.sling.gain) && R.sling.gain >= 1 && R.sling.gain <= 3 && pos(R.sling.max) && R.sling.max <= 40 && pos(R.sling.reach) && R.sling.reach <= 30
        && only(R.bowl, ['foe', 'player', 'boss', 'down', 'slow']) && ['foe', 'player', 'boss', 'slow'].every(k => share(R.bowl[k])) && pos(R.bowl.down) && R.bowl.down <= 5
        && only(R.roll, ['boost', 'window']) && num(R.roll.boost) && R.roll.boost >= 0 && R.roll.boost <= 20 && num(R.roll.window) && R.roll.window >= 0 && R.roll.window <= 3,
        `${where}: ringRopes is { fast (m/s), pad (m, 0-2), throw: { speed (m/s, to 40), reach (m, to 30), down (s, to 5) }, sling: { gain (1-3), max (m/s, to 40), reach (m) }, bowl: { foe, player, boss (shares of a bar), down (s), slow (0-1) }, roll: { boost (m/s, to 20), window (s, to 3) } }.`);
    }
    if ('wind' in L) {   // (pass 432) a level's gusts (js/wind.js)
      const W = L.wind, pair = v => Array.isArray(v) && v.length === 2 && v.every(num) && v[0] > 0 && v[0] <= v[1] && v[1] <= 60;
      need(W && typeof W === 'object' && Object.keys(W).every(k => ['calm', 'gust', 'push', 'fling', 'first', 'dirs', 'seed', 'mills', 'flags'].includes(k)) && pair(W.calm) && pair(W.gust)
        && num(W.push) && W.push >= 0 && W.push < CONFIG.player.walkSpeed / CONFIG.wind.player && num(W.fling) && W.fling >= 0 && W.fling <= 60
        && (W.first === undefined || (num(W.first) && W.first >= 0)) && (W.dirs === undefined || (Array.isArray(W.dirs) && W.dirs.length > 0 && W.dirs.every(num)))
        && (W.seed === undefined || Number.isInteger(W.seed)) && (W.mills === undefined || (Array.isArray(W.mills) && W.mills.every(m => Array.isArray(m) && m.length >= 3 && m.length <= 4 && m.every(num))))
        && (W.flags === undefined || (Array.isArray(W.flags) && W.flags.every(f => Array.isArray(f) && f.length === 3 && f.every(num)))),
        `${where}: wind takes calm and gust ([min, max] s, 0 to 60), push (m/s: the player's share of it under his walk, so he can always walk into it), fling (m/s², 0 to 60), first (s), dirs ([rad]), seed (whole), mills ([[x, z, tall, yaw?]], js/wind-view.js) and flags ([[x, z, y]]).`);
      need(W.gust && W.gust[0] > CONFIG.wind.rise + CONFIG.wind.fall - 1e-9 || !Array.isArray(W.gust), `${where}: a gust blows longer than it takes to rise and fall (CONFIG.wind).`);
    }
    if ('noise' in L && L.noise !== false) {   // (pass 388) what a level's players are heard doing (js/game-level.js noise); false: deaf (pass 457)
      const N = L.noise, keys = ['run', 'roll', 'blow', 'shout', 'hunt', 'creep', 'toll'];
      need(N && typeof N === 'object' && Object.keys(N).every(k => keys.includes(k)) && Object.values(N).every(v => typeof v === 'number' && v >= 0 && v <= 120),
        `${where}: noise takes only ${keys.join(', ')}, each a number from 0 to 120 (m; hunt in s).`);
    }
    if ('gilt' in L) {   // (pass 433) what holds still turns to gold (js/gilt.js; its header says what each number is)
      const G = L.gilt, keys = ['near', 'still', 'build', 'strike', 'shed', 'lock', 'foe', 'foeShed', 'statue', 'shatter', 'shards', 'wash', 'drain'];
      need(G && typeof G === 'object' && Object.keys(G).every(k => keys.includes(k)) && keys.filter(k => k !== 'wash').every(k => k in G)
        && ['near', 'still', 'build', 'shed', 'lock', 'foe', 'foeShed', 'statue', 'drain'].every(k => num(G[k]) && G[k] > 0 && G[k] <= 60)
        && num(G.strike) && G.strike >= 0 && G.strike <= 1 && num(G.shatter) && G.shatter >= 0 && G.shatter <= 2
        && G.shards && num(G.shards.r) && G.shards.r > 0 && G.shards.r <= 12 && num(G.shards.down) && G.shards.down >= 0 && G.shards.down <= 5 && num(G.shards.gilt) && G.shards.gilt >= 0 && G.shards.gilt <= 1
        && (G.wash === undefined || (Array.isArray(G.wash) && G.wash.every(w => w && num(w.x) && num(w.z) && num(w.r) && w.r > 0 && w.r <= 12 && (w.y === undefined || num(w.y))))),
        `${where}: gilt takes ${keys.join(', ')} (all but wash): times and distances above 0 to 60, strike 0 to 1, shatter 0 to 2, shards { r m, down s, gilt 0-1 }, wash a list of { x, z, r, y? }.`);
      need(G && G.lock < G.build, `${where}: gilt.lock (s held gilded) is shorter than gilt.build (s standing still to gild): the hold must never outlast the warning.`);
    }
    if ('bells' in L) {   // (pass 391) a level's bells (js/game-level.js bells, CONFIG.bells): each hangs on a floor, beside a fight that names it
      const T = L.layout === 'rooms' ? terrainFor(L) : null, ids = new Set();
      need(Array.isArray(L.bells) && L.bells.length > 0, `${where}: bells is a list of { id, x, z } (y: its floor, else the floor there).`);
      for (const b of Array.isArray(L.bells) ? L.bells : []) {
        const ok = b && typeof b.id === 'string' && num(b.x) && num(b.z) && (b.y === undefined || num(b.y)) && (b.frame === undefined || CONFIG.bells.frames.includes(b.frame))
          && Object.keys(b).every(k => ['id', 'x', 'z', 'y', 'frame'].includes(k));
        need(ok, `${where}: a bell is { id, x, z } and an optional y and frame (one of ${CONFIG.bells.frames.join(', ')}), nothing else.`);
        if (!ok) continue;
        need(!ids.has(b.id), `${where}: bell "${b.id}" twice.`); ids.add(b.id);
        if (T) need(Number.isFinite(T.floorY(b.x, b.z, (b.y ?? 60) + 1)), `${where}: bell "${b.id}" hangs over no floor.`);
        need((L.gated || []).some(g => (g.bells || []).includes(b.id)), `${where}: bell "${b.id}" is named by no fight (a zone's bells): it would never hum.`);
      }
      for (const g of L.gated || []) if ('bells' in g) need(Array.isArray(g.bells) && g.bells.every(id => ids.has(id)), `${where}: zone "${g.id}" names bells this level does not hang.`);
      // fair (Hushfall's sheet; CONFIG.area): its tell as long as a ground area hit's; a dash anywhere on the wave gets through;
      // a run from the bell's foot clears the ring in the shake and the wave, a reaction (CONFIG.area.locked) late
      const B = CONFIG.bells, A = CONFIG.area, P = CONFIG.player, R = typeof PLAYER_DEF !== 'undefined' ? PLAYER_DEF.radius : 0.4;
      need(B.shake >= A.tell, `CONFIG.bells.shake (${B.shake} s) must be at least CONFIG.area.tell (${A.tell} s): the full hum is a heavy blow's tell.`);
      if (typeof late.areaDwell === 'function') need(late.areaDwell({ ring: { from: 0, to: B.ring, width: B.width, time: B.wave } }, B.wave, R) <= P.rollIFrames * A.dash + 1e-6,
        `CONFIG.bells: the wave stays on a spot longer than ${A.dash} of a dash's i-frames; a dash through it must get through.`);
      need((B.ring - 1) / P.walkSpeed + A.locked <= B.shake + B.wave + 1e-6, `CONFIG.bells: a walk from the bell's foot (1 m), started CONFIG.area.locked s late, must leave the ring before the wave reaches its edge.`);
    }
    if ('heat' in L) {   // (pass 437) the mountain breathes (js/ground-heat.js, CONFIG.heat): springs (outlines) and flows (lines)
      const H = L.heat, pt = q => Array.isArray(q) && q.length === 2 && q.every(num);
      need(H && typeof H === 'object' && Object.keys(H).every(k => k === 'springs' || k === 'flows') && (H.springs === undefined || (Array.isArray(H.springs) && H.springs.every(isPoly)))
        && Array.isArray(H.flows) && H.flows.length > 0 && H.flows.every(f => Array.isArray(f) && f.length === 2 && f.every(pt) && Math.hypot(f[1][0] - f[0][0], f[1][1] - f[0][1]) > 1),
        `${where}: heat takes springs (a list of outlines [[x, z], ...] that never burn) and flows (lava channels, a list of lines [[x0, z0], [x1, z1]] over 1 m long).`);
      // fair: the vent's tell as long as a ground area hit's, and a walk from its middle a reaction late leaves the ring in time
      const C = CONFIG.heat, A = CONFIG.area, P = CONFIG.player;
      need(C.shake >= A.tell && C.foeShake >= A.tell, `CONFIG.heat: shake and foeShake (${C.shake}, ${C.foeShake} s) at least CONFIG.area.tell (${A.tell} s): a vent's shake is a heavy blow's tell.`);
      need(C.ring / P.walkSpeed + A.locked <= C.shake + 1e-6, `CONFIG.heat: a walk from a vent's middle, started CONFIG.area.locked s late, must leave the ring before it bursts.`);
      need(C.beat > C.shake + 1 && C.gap > 0 && C.gap <= 2 && C.wake > 0 && C.max >= 1 && C.burst.damage > 0 && C.burst.damage < 0.5 && C.patch.time > 0 && C.patch.dps >= 0,
        'CONFIG.heat: a beat longer than a vent shake by a breath, vents at most two rings apart (a channel with no gap to stand in), wake and max above 0, a burst under half a bar, a patch with a time and a burn.');
    }
    if ('story' in L || (L.gated || []).some(g => 'checkpoint' in g || 'lantern' in g)) validateStoryLevel(L, where, need, num);   // the Story frame (PLAN S2)
    // (pass 366, PLAN S5) the tools that walk a level (tools/camera-walk.cjs, tools/glitch-sweep.cjs): `walk` the way a player
    // takes across it, points [x, z] or [x, z, floor y], each on a floor; a zone's `approach` [x, z, facing] where a player
    // stands to walk into its fight (tools; left out: 12 m from its first foe toward the way out of the fight before).
    if ('walk' in L) { const T = L.layout === 'rooms' ? terrainFor(L) : { floorY: () => NaN }; need(Array.isArray(L.walk) && L.walk.length >= 2 && L.walk.every(q => Array.isArray(q) && (q.length === 2 || q.length === 3) && q.every(num) && Number.isFinite(T.floorY(q[0], q[1], (q[2] ?? 40) + 1))),
      `${where}: walk (a rooms level's) is two or more points [x, z] or [x, z, y], each on a floor.`); }
    // (pass 392, Game.nearSight) `sights`: what the camera turns to as the player walks up to it (the boat, a gangway, a helm)
    if ('sights' in L) need(Array.isArray(L.sights) && L.sights.every(q => q && num(q.x) && num(q.z) && num(q.r) && q.r > 0 && Object.keys(q).every(k => ['x', 'z', 'r', 'id'].includes(k))),
      `${where}: sights is a list of { x, z, r } (r m above 0; an id may name it).`);
    for (const g of L.gated || []) if ('approach' in g) { const T = terrainFor(L); need(Array.isArray(g.approach) && g.approach.length === 3 && g.approach.every(num) && Number.isFinite(T.floorY(g.approach[0], g.approach[1])),
      `${where} zone "${g.id}": approach is [x, z, facing] on a floor.`); }
    // a zone's `ground` (pass 364, tools/glitch-sweep.cjs --zone): the room its fight is on, where the player walks in from,
    // an open stretch of its edge (gap [x0, x1, z0, z1]) and the way the roam walks over it ([x, z] or [x, z, 1]: at a rail)
    for (const g of L.gated || []) if ('ground' in g) { const G = g.ground, xz = q => Array.isArray(q) && q.length === 2 && q.every(num);
      need(G && (L.rooms || []).some(r => r.id === G.room) && xz(G.from) && (!('gap' in G) || (Array.isArray(G.gap) && G.gap.length === 4 && G.gap.every(num)))
        && Array.isArray(G.way) && G.way.length >= 2 && G.way.every(q => Array.isArray(q) && (q.length === 2 || (q.length === 3 && q[2] === 1)) && q.every(num)),
        `${where} zone "${g.id}": ground is { room (one of its rooms), from [x, z], gap [x0, x1, z0, z1], way [[x, z] or [x, z, 1], ...] }.`); }
    // (pass 264) a zone's camera fit, read by js/game-view.js on any level
    for (const g of L.gated || []) need(!('view' in g) || (!!g.view && num(g.view.distance) && g.view.distance >= 0.6 && g.view.distance <= 1.6), `${where} zone "${g.id}": view is { distance } from 0.6 to 1.6 (a share of the camera's distance).`);
    if ('harbour' in L) validateHarbour(L, where, need, num, visual);   // a harbour's sea and ships (PLAN S4, js/sea-dress.js)
    if (typeof late.arenaKit !== 'undefined') late.arenaKit.check(L, where, need, num);   // the arena kit's fields (js/arena-kit.js; tools that load only the data skip it)
    if (L.layout === 'rooms') { validateRooms(L, where, need, num, visual); continue; }
    if (L.layout === 'arena') {   // a level in the duel arena (the Ability Grounds): training dummies inside its walls
      const inA = s => !!s && num(s.x) && num(s.z) && Math.abs(s.x) < L.halfX && Math.abs(s.z) < L.halfZ;
      need(num(L.halfX) && num(L.halfZ) && inA(L.playerStart) && Array.isArray(L.dispersed) && !('gated' in L),
        `${where}: an arena level needs halfX, halfZ, a playerStart inside them and a dispersed list, and no gated zones.`);
      for (const s of L.dispersed || []) need(s.enemy in ENEMY_BY_ID && BEHAVIORS[s.behavior]?.training && inA(s) && num(s.yaw),
        `${where} enemy "${s.enemy}" (${s.behavior}): an arena level holds training dummies (dummy, sparring) with x, z and yaw inside it.`);
      continue;
    }
    need(!('houses' in L) && !('props' in L), `${where}: houses and props belong in room levels.`);
    const inX = x => num(x) && x > 0 && x < L.length, inZ = z => num(z) && Math.abs(z) < L.halfZ;
    need(inX(L.start.x) && inZ(L.start.z), `${where}: start point is outside the hall.`);
    const alcoves = new Set(L.alcoves.map(a => a.id));
    need(alcoves.size === L.alcoves.length, `${where}: duplicate alcove ids.`);
    for (const a of L.alcoves) need(inX(a.x) && (a.side === 1 || a.side === -1), `${where}: alcove "${a.id}" needs x inside the hall and side 1 or -1.`);
    let lastGate = 0;
    for (const g of L.gated) {
      const tag = `${where} zone "${g.id}"`;
      validateZoneMight(g, tag, need);
      need(g.enemy in ENEMY_BY_ID, `${tag}: unknown enemy "${g.enemy}" (known: ${Object.keys(ENEMY_BY_ID).join(', ')}).`);
      need(num(g.trigger) && g.spawn && num(g.spawn.x) && num(g.spawn.z) && num(g.spawn.yaw) && num(g.gateX),
        `${tag}: needs trigger, spawn { x, z, yaw } and gateX.`);
      need(g.trigger < g.spawn.x && g.spawn.x < g.gateX, `${tag}: must be ordered trigger < spawn.x < gateX.`);
      need(g.trigger > lastGate, `${tag}: overlaps the previous zone (zones must be in order along the hall).`);
      need(g.gateX < L.length, `${tag}: gate is past the end of the hall.`);
      lastGate = g.gateX;
    }
    for (const s of L.dispersed) {
      const tag = `${where} enemy "${s.enemy}" (${s.behavior})`;
      need(s.enemy in ENEMY_BY_ID, `${tag}: unknown enemy "${s.enemy}".`);
      need(s.behavior in BEHAVIORS && !BEHAVIORS[s.behavior].training && s.behavior !== 'arena' && s.behavior !== 'gated',
        `${tag}: unknown or unusable behaviour "${s.behavior}" (use ambush, patrol, slumber or sentry).`);
      if (s.behavior === 'ambush') need(alcoves.has(s.alcove), `${tag}: unknown alcove "${s.alcove}".`);
      if (s.behavior === 'patrol') need(Array.isArray(s.path) && s.path.length === 2 && s.path.every(inX) && inZ(s.z), `${tag}: patrol needs path [x1, x2] and z inside the hall.`);
      if (s.behavior === 'slumber' || s.behavior === 'sentry') need(inX(s.x) && inZ(s.z) && num(s.yaw), `${tag}: needs x, z and yaw inside the hall.`);
    }
    for (const b of L.bonfires) {
      need(inX(b.x) && inZ(b.z), `${where} bonfire "${b.id}": outside the hall.`);
      for (const side of [-1, 1]) {
        const rx = b.x + side * CONFIG.rest.respawnOffset;
        const z = L.gated.find(g => rx >= g.trigger && rx <= g.gateX);
        need(!z, `${where} bonfire "${b.id}": its respawn point (x ${rx.toFixed(1)}) is inside zone "${z && z.id}".`);
      }
    }
    for (const t of L.torches) need(inX(t.x), `${where}: a torch is outside the hall.`);
    for (const b of L.braziers || []) need(inX(b.x) && Math.abs(b.z) < L.halfZ - 0.5 && !L.gated.some(g => Math.abs(g.gateX - b.x) < 1.2), `${where}: a brazier at x ${b.x} must stand in the hall, clear of the gates.`);
  }
  // Arena and timings
  if (visual) need(LEVEL_LAYOUTS.every(k => k in late.BUILDERS), 'Every layout in LEVEL_LAYOUTS (js/terrain.js) needs a stage builder in BUILDERS (js/scene.js).');
  need(LEVEL_LAYOUTS.includes(ARENA.layout) && ARENA.enemyStart && ARENA.playerStart, 'Arena: needs a layout, playerStart and enemyStart.');
  { const Ri = CONFIG.riot, sh = v => typeof v === 'number' && v >= 0 && v <= 1;   // (pass 387) js/riot.js
    need(Ri.near >= 2 && Ri.start >= Ri.near && Ri.start <= 60 && Ri.notice >= 0 && Ri.notice <= 5 && sh(Ri.brawl / 3) && sh(Ri.floor) && sh(Ri.harm / 3) && Ri.padSlack >= 0 && Ri.padSlack <= 1 && Ri.pace >= 1 && Ri.pace <= 4,
      'CONFIG.riot: near 2 m+, start from near to 60 m, notice up to 5 s, floor 0 to 1, brawl and harm 0 to 3 (pass 456: harder on each other than on the player), padSlack 0 to 1 m, pace 1 to 4.'); }
  const Cu = CONFIG.cull;
  need(Number.isInteger(Cu.maxLights) && Cu.maxLights >= 1 && Cu.lightRange > 0 && Cu.fadeBand > 0 && Cu.enemyRange > Math.max(...Object.values(CONFIG.notice)),
    'CONFIG.cull: maxLights must be a whole number of at least 1, ranges above 0, and enemyRange beyond every notice range.');
  const Bk = CONFIG.VISUALS.baked;
  need(Bk.cell > 0 && Number.isInteger(Bk.maxCells) && Bk.maxCells >= 3 && Bk.maxCells <= 120 && Number.isInteger(Bk.maxVolume) && Bk.maxVolume >= 1000 && Number.isInteger(Bk.cacheCells) && Bk.cacheCells >= 0
    && Bk.range > 0 && Bk.openRange > 0 && Bk.pad >= 0 && Bk.offset >= 0 && Bk.fill >= 0 && Bk.encode > 0
    && Object.values(CONFIG.VISUALS.quality).every(q => typeof q.baked === 'boolean'),
    'CONFIG.VISUALS.baked: cell, ranges and encode above 0, maxCells a whole number from 3 to 120, maxVolume a whole number of at least 1000, cacheCells a whole number, pad, offset and fill not negative; every preset says whether it is `baked`.');
  const AI = CONFIG.ai, nonNeg = v => num(v) && v >= 0;
  need(['basic', 'dash', 'rollOnly', 'shove', 'projectile'].every(k => nonNeg(AI.chance[k])) && nonNeg(AI.approach) && AI.busyMul >= 0 && AI.busyMul <= 1 && nonNeg(AI.gap)
    && AI.orbit && nonNeg(AI.orbit.speed) && AI.orbit.speed <= 1 && AI.orbit.flip && AI.orbit.flip[1] >= AI.orbit.flip[0] && AI.orbit.flip[0] > 0
    && nonNeg(AI.holdInset) && AI.holdMax > 0 && nonNeg(AI.holdBand) && AI.holdSpeedMul > 0 && nonNeg(AI.stepOut) && nonNeg(AI.commitReach) && nonNeg(AI.busyCooldown),
    'CONFIG.ai: chance (basic, dash, rollOnly, shove, projectile), approach, gap, holdInset, holdBand, stepOut, commitReach and busyCooldown must be 0 or more, busyMul between 0 and 1, holdMax and holdSpeedMul above 0; orbit {speed (0 to 1), flip [min, max] s}.');
  need(!AI.holdGround || (nonNeg(AI.holdGround.margin) && AI.holdGround.margin <= 4), 'CONFIG.ai.holdGround: { margin } m past a foe close reach, 0 to 4 (pass 364), or left out.');
  const Tn = CONFIG.turns;   // (pass 273) attack turns, js/crowd.js
  need(validTurns(Tn, num, true), 'CONFIG.turns: at and fighters whole numbers of 1 or more; gap, hold, archerGap, wait, reserve and breakerTell 0 or more; feint { chance, depth, time } 0 or more.');
  const Se = AI.search, Vi = CONFIG.vision;
  need(AI.kite >= 0 && AI.kite <= 1 && AI.leashResume > 0 && AI.leashResume <= 1 && Se.speedMul > 0 && nonNeg(Se.arrive) && nonNeg(Se.look) && Se.max > 0,
    'CONFIG.ai: kite must be 0..1, leashResume above 0 and at most 1, search.speedMul and search.max above 0, search.arrive and search.look 0 or more.');
  need(CONFIG.enemy.returnGiveUp > 0, 'CONFIG.enemy.returnGiveUp (s a foe walking home may get no nearer) must be above 0.');   // (pass 407)
  need(Vi.cone > 0 && Vi.cone <= Math.PI && nonNeg(Vi.near) && nonNeg(Vi.close) && nonNeg(Vi.closeHunt), 'CONFIG.vision: cone must be above 0 and at most pi (rad), near, close and closeHunt 0 or more.');
  { const NS = CONFIG.noise.story;   // (pass 457) a Story level's hearing by default (js/game-level.js noise)
    need(NS && ['run', 'roll', 'blow', 'shout', 'hunt'].every(k => nonNeg(NS[k]) && NS[k] <= 120) && NS.hear > 0 && NS.hear <= 4,
      'CONFIG.noise.story: run, roll, blow, shout and hunt from 0 to 120 (m; hunt in s), hear above 0 and at most 4.'); }
  const Pl = CONFIG.player, Mo = Pl.momentum;
  need(Mo && num(Mo.carryTime) && Mo.carryTime > 0 && num(Mo.flowSteer) && Mo.flowSteer > 0 && num(Mo.flowOut) && Mo.flowOut >= 0 && Mo.flowOut <= 1,
    'CONFIG.player.momentum: carryTime (s) and flowSteer (rad/s) above 0, flowOut from 0 to 1 (of the recovery).');
  need(Pl.ahead && [Pl.ahead.roll, Pl.ahead.attack].every(v => nonNeg(v) && v <= 1) && num(Pl.ahead.ramp) && Pl.ahead.ramp > 0 && Pl.ahead.ramp <= 0.5,
    'CONFIG.player.ahead: roll and attack (m) from 0 to 1, ramp (s) above 0 up to 0.5.');
  const GA = Pl.gait && Pl.gait.arm;   // (pass 378) the free arm at a run
  need(GA && num(GA.swing) && GA.swing > 0 && [GA.out, GA.outBack, GA.bend, GA.bendFwd].every(v => nonNeg(v) && v <= 2),
    'CONFIG.player.gait.arm: swing (rad) above 0; out, outBack, bend and bendFwd (rad) from 0 to 2.');
  // The pass-85 moveset: dash charges, the counter after a perfect dodge, the dash attack, drinking on the move.
  need(Number.isInteger(Pl.dashCharges) && Pl.dashCharges >= 1 && [Pl.dashRefill, Pl.counterTime, Pl.drinkSpeedMul].every(v => num(v) && v > 0)
    && nonNeg(Pl.dashAttackFrom) && Pl.dashAttackFrom < Pl.rollTime && Pl.rollIFrames < Pl.rollTime && nonNeg(Pl.comboGrace),
    'CONFIG.player: dashCharges must be a whole number 1 or more, dashRefill, counterTime and drinkSpeedMul above 0, dashAttackFrom and rollIFrames under rollTime.');
  { const Pa = CONFIG.parry, Ms = CONFIG.enemy.mash;   // the deflect, and the bosses' answer to mashing
    need(['arm', 'lead', 'grace', 'spamLock', 'reach', 'hitstop', 'riposteTime'].every(k => num(Pa[k]) && Pa[k] >= 0) && Pa.arm > 0 && Pa.spamLock >= Pa.arm,
      'CONFIG.parry: arm, lead, grace, spamLock, reach, hitstop and riposteTime must be 0 or more, arm above 0 and spamLock at least arm.');
    need(Ms && Number.isInteger(Ms.hits) && Ms.hits >= 2 && [Ms.gap, Ms.reach, Ms.areaBonus].every(v => num(v) && v >= 0) && Ms.recoverCut >= 0 && Ms.recoverCut <= 1,
      'CONFIG.enemy.mash: hits a whole number 2 or more, gap, reach and areaBonus 0 or more, recoverCut from 0 to 1.');
    const Re = CONFIG.enemy.react, Fx = CONFIG.fx;   // pass 312b: hit reactions by weight, and a counter's flinch
    need(Re && num(Re.heavyFlinch) && Re.heavyFlinch >= 1 && num(Re.heavyPush) && Re.heavyPush >= 0 && num(Fx.counterRecoil) && Fx.counterRecoil >= 1 && num(Fx.counterTint) && Fx.counterTint >= 0 && Fx.counterTint <= 1 && num(Fx.flowTint) && Fx.flowTint >= 0 && Fx.flowTint <= 1,
      'CONFIG.enemy.react: heavyFlinch 1 or more, heavyPush 0 or more; CONFIG.fx.counterRecoil 1 or more, counterTint and flowTint 0 to 1.');
    const Ar = CONFIG.enemy.armour, Rb = CONFIG.player.rebound;   // pass 316: hyper-armour and the clang
    need(Ar && num(Ar.from) && Ar.from >= 0 && Ar.from <= 1 && num(Ar.recoil) && Ar.recoil >= 0 && Rb && [Rb.push, Rb.hitstop, Rb.time].every(v => num(v) && v >= 0) && Rb.time > 0 && num(Fx.clangRecoil) && Fx.clangRecoil >= 0,
      'CONFIG.enemy.armour: from 0 to 1, recoil 0 or more; CONFIG.player.rebound: push, hitstop 0 or more, time above 0; CONFIG.fx.clangRecoil 0 or more.');
    const Cm = CONFIG.player.commit;   // pass 453: a heavy's wind-up keeps its armour from this share of it
    need(num(Cm.armour) && Cm.armour >= 0 && Cm.armour <= 1, 'CONFIG.player.commit.armour: from 0 to 1.');
    need(typeof Cm.active === 'boolean' && typeof Cm.follow === 'boolean', 'CONFIG.player.commit.active and follow: true or false (pass 465: whether a dodge cuts the strike\'s own frames, the follow-through).');
    const Bp = CONFIG.enemy.press;   // pass 90: every boss presses harder
    need(Bp && num(Bp.rest) && num(Bp.chain) && Bp.rest >= 1 && Bp.rest <= 2 && Bp.chain >= 1 && Bp.chain <= 2, 'CONFIG.enemy.press: rest and chain from 1 to 2.'); }
  { const D = CONFIG.hud.damageNumbers;   // the Ability Grounds' damage numbers
    need(Number.isInteger(D.pool) && D.pool > 0 && [D.life, D.rise, D.spread, D.big].every(v => num(v) && v > 0) && Array.isArray(D.lanes) && D.lanes.length && D.lanes.every(num),
      'CONFIG.hud.damageNumbers: pool (whole number), life, rise, spread and big above 0, and lanes (numbers).'); }
  { const S = CONFIG.loading.settle;   // pass 451: the loading screen held for the new level's first frames
    need(S && num(S.frame) && S.frame > 0 && Number.isInteger(S.frames) && S.frames >= 1 && num(S.max) && S.max >= 0,
      'CONFIG.loading.settle: frame (s) above 0, frames a whole number from 1, max (s) 0 or more.'); }
  need(Array.isArray(CONFIG.hud.text.deathTips) && CONFIG.hud.text.deathTips.length > 0 && CONFIG.hud.text.deathTips.every(t => typeof t === 'string' && t),
    'CONFIG.hud.text.deathTips must be a list of tips (text).');
  const D = CONFIG.death;
  need(D.textDelay + D.textFade <= D.respawnDelay && D.hintDelay < D.respawnDelay, 'CONFIG.death: the YOU DIED text must finish before the respawn.');
  if (visual) {
    late.checkVisualData(need, num);   // optional look fields (section 9b)
    late.checkRealmData(need, num);    // levels' set pieces (js/realms.js, v7.0)
    for (const id of Object.keys(MODEL_DEFS)) { const M = late.KIT.resolve(id); for (const [name, L] of Object.entries(M.looks || {}))   // (pass 413) a model's own colour looks, inherited ones too
      need(!(name in MODEL_VARIANTS) && !!L && typeof L === 'object' && Object.entries(L).every(([sl, m]) => sl in (M.materials || {}) && m && typeof m.tex === 'string' && Number.isFinite(m.tint)),
        `Model "${id}": look "${name}" may only recolour its own material slots ({ tex, tint }) and not share a name with MODEL_VARIANTS.`); }
    for (const [id, M] of Object.entries(MODEL_DEFS)) for (const o of M.parts || [])   // models built in Blender (js/baked.js)
      if (o.use === 'baked') need(o.mesh in BAKED, `Model "${id}": baked mesh "${o.mesh}" is not packed (run node tools/pack-baked.cjs).`);
    // A baked model sets every body piece to null; a model extending it without its own `body` would lose its limbs.
    const inherited = (id, k) => { for (let M = MODEL_DEFS[id]; M; M = MODEL_DEFS[M.extends]) if (k in M) return M[k]; };
    for (const id of Object.keys(MODEL_DEFS)) {
      const body = inherited(id, 'body');
      if (body && Object.values(body).every(v => v == null))
        need((inherited(id, 'parts') || []).some(o => o.use === 'baked'), `Model "${id}": its body is all null but it has no baked parts (it extends a baked model?): give it its own body.`);
    }
  }
  // Boss effects (js/data/boss-fx.js, the Ultra preset): known elements, impacts, bosses, phases and attacks.
  const isCol = v => Number.isInteger(v) && v >= 0 && v <= 0xffffff;
  const trailOk = t => !!t && typeof t === 'object' && Object.keys(t).every(k => k === 'edge' || k === 'life' || k === 'smear')
    && num(t.edge) && t.edge > 0 && t.edge <= 1 && num(t.life) && t.life > 0 && t.life <= 1
    && (t.smear === undefined || num(t.smear) && t.smear > 0 && t.smear <= 1);   // (pass 121) smear: the share of the blade from its tip smeared
  for (const [n, E] of Object.entries(FX_ELEMENTS))
    need(['core', 'glow', 'mote', 'trail'].every(k => isCol(E[k])) && E.sparks in CONFIG.VISUALS.ultra.sparks.colors && BOSS_FX_IMPACTS.includes(E.impact)
      && (E.smoke === undefined || isCol(E.smoke)),
      `FX_ELEMENTS.${n}: core, glow, mote and trail colours, sparks (a spark palette) and an impact (${BOSS_FX_IMPACTS.join(', ')}).`);
  for (const [id, B] of Object.entries(BOSS_FX)) {
    const d = ENEMY_BY_ID[id], w = `BOSS_FX.${id}`;
    need(!!d, `${w}: no enemy "${id}".`);
    if (!d) continue;
    need(B.element in FX_ELEMENTS, `${w}: unknown element "${B.element}".`);
    if ('aura' in B) need(isCol(B.aura), `${w}: aura must be a colour.`);
    if ('trail' in B) need(trailOk(B.trail), `${w}: trail is { edge (0 to 1), life (s, above 0, at most 1), smear (0 to 1, optional) }.`);
    for (const [ph, el] of Object.entries(B.phases || {}))
      need(!!(d.phases && d.phases[ph]) && el in FX_ELEMENTS, `${w}.phases.${ph}: needs a phase of "${id}" and a known element ("${el}").`);
    const ids = new Set([...(d.attacks || []), ...Object.values(d.phases || {}).flatMap(P => P.attacks || [])].filter(a => a && typeof a === 'object').map(a => a.id));
    for (const [aid, A] of Object.entries(B.attacks || {})) {
      need(ids.has(aid), `${w}.attacks.${aid}: "${id}" has no attack "${aid}".`);
      if (A.element !== undefined) need(A.element in FX_ELEMENTS, `${w}.attacks.${aid}: unknown element "${A.element}".`);
      if (A.impact !== undefined) need(BOSS_FX_IMPACTS.includes(A.impact), `${w}.attacks.${aid}: unknown impact "${A.impact}".`);
      if (A.windup !== undefined) need(['gather', 'none'].includes(A.windup), `${w}.attacks.${aid}: windup is "gather" or "none".`);
      if (A.aura !== undefined) need(isCol(A.aura), `${w}.attacks.${aid}: aura must be a colour.`);
      if (A.trail !== undefined) need(trailOk(A.trail), `${w}.attacks.${aid}: trail is { edge (0 to 1), life (s, above 0, at most 1), smear (0 to 1, optional) }.`);
      if (A.light !== undefined) need(num(A.light) && A.light >= 0 && A.light <= 1, `${w}.attacks.${aid}: light is the share of the effect light its blows cast, 0 to 1.`);   // pass 356
      if (A.burst !== undefined) need(num(A.burst) && A.burst >= 0.5 && A.burst <= 3, `${w}.attacks.${aid}: burst is an impact's size, 0.5 to 3.`);
      if (A.rope !== undefined) need(!!A.rope && isCol(A.rope.color) && num(A.rope.time) && A.rope.time > 0 && A.rope.time <= 2
        && [...(d.attacks || []), ...Object.values(d.phases || {}).flatMap(P => P.attacks || [])].some(a => a && a.id === aid && a.hits.some(h => h.pull)),
        `${w}.attacks.${aid}: rope is { color, time (s, above 0, at most 2) }, on an attack with a hit that pulls.`);
    }
  }
  errors.push(...validateEffectLight());
  if (typeof SHOWCASE !== 'undefined') validateShowcase(SHOWCASE, need);   // js/data/showcase.js
  return errors;
}
function validateEffectLight() {
  const errors = [], need = (ok, msg) => { if (!ok) errors.push(`Effect light: ${msg}`); };
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const E = CONFIG.VISUALS.effectLight;
  for (const key of ['range', 'intensity', 'decay', 'floor', 'fade', 'maxDistance', 'windup', 'active', 'sourceRetention', 'minPower', 'tip', 'maxDt', 'projectile', 'breath', 'sigil'])
    need(num(E[key]) && E[key] > 0, `CONFIG.VISUALS.effectLight.${key} must be positive.`);
  need(Number.isInteger(E.pulseSlots) && E.pulseSlots > 0, 'effect-light pulseSlots must be a positive integer.');
  need(Array.isArray(E.elements) && E.elements.every(id => id in FX_ELEMENTS), 'effect-light elements must name FX_ELEMENTS.');
  need(num(E.storm.intensity) && E.storm.intensity > 0 && num(E.storm.ambient) && E.storm.ambient > 0
    && Array.isArray(E.storm.direction) && E.storm.direction.length === 3 && E.storm.direction.every(num)
    && Math.hypot(...E.storm.direction) > 0, 'storm lighting needs positive intensity/fill and a nonzero direction.');
  for (const [preset, q] of Object.entries(CONFIG.VISUALS.quality)) {
    const n = CONFIG.VISUALS.effectLight.counts[preset];
    need(Number.isInteger(n) && n > 0 && n < q.lights, `${preset}: effect lights must fit inside its local-light budget.`);
  }
  return errors;
}
// The showcase's script (js/data/showcase.js, js/showcase.js): bosses, phases and strings that exist, keys its kit holds,
// beats in order inside the show, grounds that exist, fights and the title on the music's bars.
function validateShowcase(S, need) {
  const tag = 'SHOWCASE', num = v => Number.isFinite(v), len = S.length, fights = Array.isArray(S.fights) ? S.fights : [];
  need(num(S.bpm) && S.bpm >= 60 && S.bpm <= 200 && num(len) && len > 0 && num(S.preroll) && S.preroll >= 0 && Number.isInteger(S.seed), `${tag}: bpm 60-200, length > 0 beats, preroll >= 0 s and an integer seed.`);
  need(!!S.pace && Number.isInteger(S.pace.won) && S.pace.won >= 0 && Array.isArray(S.pace.modifiers) && S.pace.modifiers.every(id => id in RUSH_MODIFIER_BY_ID), `${tag}: pace needs won (fights) and known RUSH modifiers.`);
  need(Array.isArray(S.kit) && S.kit.every(id => id in ABILITY_BY_ID), `${tag}: kit must list known abilities.`);
  need(BOT_PROFILES.some(p => p.id === S.profile), `${tag}: unknown bot profile "${S.profile}".`);
  need(fights.length > 0 && fights[0].from === 0 && fights.every((f, i) => i === 0 || f.from > fights[i - 1].from), `${tag}: fights start at beat 0, in order.`);
  for (const f of fights) {
    const d = ENEMY_BY_ID[f.boss];
    need(!!d && isBossDef(d), `${tag}: fight from beat ${f.from}: "${f.boss}" is not a boss.`);
    if (d) need(f.phase === undefined || (d.phases && f.phase in d.phases && (d.defaultPhases || []).includes(f.phase)), `${tag}: ${f.boss} has no phase "${f.phase}" it fights through.`);
    need(num(f.health) && f.health > 0 && f.health <= 1, `${tag}: ${f.boss}'s health is a share of its bar, 0-1.`);
    need(f.cracks === undefined || (Number.isInteger(f.cracks) && f.cracks >= 0 && f.cracks < CONFIG.finisher.cracks), `${tag}: ${f.boss}'s cracks: 0 to ${CONFIG.finisher.cracks - 1} (its guard as the fight is joined).`);
  }
  const fightAt = b => fights.filter(f => f.from <= b).pop();
  const keyOf = id => ABILITY_BY_ID[id] && ABILITY_BY_ID[id].key;
  let prev = -Infinity; const ids = new Set();
  for (const b of S.beats || []) {
    const t = `${tag}: beat "${b.id}"`;
    need(typeof b.id === 'string' && !ids.has(b.id), `${t}: needs a unique id.`); ids.add(b.id);
    need(num(b.at) && b.at > prev && b.at < (S.title ? S.title.at : len), `${t}: at must be after the beat before it and before the title.`); prev = b.at;
    need(['dodge', 'deflect', 'ability'].includes(b.kind), `${t}: kind is dodge, deflect or ability.`);
    // The blow's cuts (up to half a bar) would kill a boss the script keeps up, so a Finishing Blow is always the kill.
    need(!b.finisher || (b.kill && b.counter), `${t}: a Finishing Blow needs its counter and ends the fight (kill).`);
    need(b.kind !== 'ability' || (!b.kill && !b.finisher && !b.counter), `${t}: an ability beat has no counter, kill or Finishing Blow.`);
    if (b.kind === 'ability') need(Number.isInteger(b.key) && b.key >= 1 && b.key <= late.ABILITY_KEYS.length && (S.kit || []).some(id => keyOf(id) === late.ABILITY_KEYS[b.key - 1]), `${t}: key ${b.key} is not one the kit holds.`);
    else {
      const f = fightAt(b.at), d = f && ENEMY_BY_ID[f.boss], P = d && d.phases && f.phase ? d.phases[f.phase] : null;
      const a = d && d.attacks.find(x => x.id === b.attack);
      need(!!a && (!P || !P.attacks || P.attacks.includes(b.attack)), `${t}: ${f ? f.boss : '?'} (${f && f.phase}) has no attack "${b.attack}".`);
      if (a && b.kind === 'deflect') need(a.hits.some((h, i) => canParryHit(a, i)), `${t}: "${b.attack}" has no blow a deflect can take.`);
      need(b.counter === undefined || b.counter in PLAYER_DEF.moveset.counter, `${t}: counter is an action with a counter (${Object.keys(PLAYER_DEF.moveset.counter).join(', ')}).`);
      need(!b.kill || b.counter, `${t}: a kill needs its counter.`);
      // The Finishing Blow (js/finisher.js): the fight's cracks and its earlier counters crack the guard to the last
      // exactly by a `finisher` beat's counter, and no sooner (its counter lands on a guard cracked to the last).
      if (b.counter && f) {
        const C = CONFIG.finisher;
        // Pass 312: a deflect beat cracks it too (its string deflected to the last blow; this beat's own before its counter).
        const before = (S.beats || []).filter(x => x !== b && x.at < b.at && fightAt(x.at) === f);
        const cracks = (f.cracks || 0) + before.filter(x => x.counter).length + before.filter(x => x.kind === 'deflect').length + (b.kind === 'deflect' ? 1 : 0);
        need(b.finisher ? cracks === C.cracks : cracks < C.cracks, b.finisher
          ? `${t}: its counter is the Finishing Blow only on a guard cracked ${C.cracks} times; ${f.boss}'s cracks and earlier counters make ${cracks}.`
          : `${t}: ${f.boss}'s guard is cracked ${cracks} times by then, so this counter would be a Finishing Blow: mark it finisher.`);
      }
    }
  }
  for (const f of fights) need(f.ground === undefined || f.ground === 'arena' || ALL_LEVELS.some(l => l.id === f.ground), `SHOWCASE: ${f.boss}'s ground "${f.ground}" is not a level.`);
  // The player's view (pass 166): the music's grid holds a fight's start and the title on a bar line, and a fade fits
  // between two of them.
  const lastBeat = (S.beats || []).reduce((m, b) => Math.max(m, b.at), -Infinity);
  need(fights.every(f => num(f.from) && f.from % 4 === 0), `${tag}: each fight starts on a bar line (from: a multiple of 4 beats; the music's chords and fills are on bars).`);
  need(!!S.title && num(S.title.at) && S.title.at < len && S.title.at % 4 === 0 && S.title.at > lastBeat && fights.every(f => f.from < S.title.at),
    `${tag}: the title comes after every beat and fight and before the end, on a bar line (a multiple of 4 beats: the music holds its chord from there).`);
  const gaps = fights.map((f, i) => ((i + 1 < fights.length ? fights[i + 1].from : S.title ? S.title.at : len) - f.from) * 60 / S.bpm);
  need(num(S.fade) && S.fade > 0 && S.fade <= 1 && gaps.every(g => g >= 3 * S.fade), `${tag}: fade is 0-1 s, and every fight lasts at least three fades.`);
  // A beat played in the light: its first blow a fade clear of every cut (both sides) and of the fade into the title.
  const beatS = 60 / S.bpm, cutsAt = fights.slice(1).map(f => f.from * beatS);
  for (const b of S.beats || []) need(num(S.fade) && cutsAt.every(c => Math.abs(b.at * beatS - c) >= S.fade + 0.1) && !!S.title && b.at * beatS <= S.title.at * beatS - 2 * S.fade,
    `${tag}: beat "${b.id}" lands under a fade's black (keep it ${S.fade} s and more from a fight's start and the title's fade).`);
  need(!!S.glare && num(S.glare.bloom) && S.glare.bloom >= 0 && S.glare.bloom <= 1 && num(S.glare.threshold) && S.glare.threshold >= 0 && num(S.glare.flash) && S.glare.flash >= 0 && S.glare.flash <= 1,
    `${tag}: glare needs bloom and flash (shares, 0-1) and a bloom threshold (>= 0).`);
  need(!!S.skip && ['from', 'for', 'again'].every(k => num(S.skip[k]) && S.skip[k] >= 0), `${tag}: skip needs from, for and again (s).`);
}
const GATE_STYLES = ['portcullis', 'barricade'];
const HOUSE_KINDS = ['house', 'tower'];
/// Room-style level checks (see LEVEL_2 and js/terrain.js): shapes first, then the 3D layout built from them.
// A level's lesson cards (v7.19.0, js/data/lessons.js): each a known lesson, once, with one trigger whose references exist
// in this level (a zone, a bonfire, an enemy kind, an earlier lesson of the same list).
// A gated zone's own `might` (Game.onRoad): { pace, health, damage, rest, chain }, each an optional share of the road's, 0.2-2,
// and `fires: false` (pass 272: its hits leave no fire on the floor).
function validateZoneMight(g, tag, need) {
  if (!('might' in g)) return;
  const m = g.might;
  need(!!m && typeof m === 'object' && Object.keys(m).length > 0 && Object.entries(m).every(([k, v]) => k === 'fires' ? v === false
    : ['pace', 'health', 'damage', 'rest', 'chain'].includes(k) && Number.isFinite(v) && v >= 0.2 && v <= 2),
    `${tag}: might holds pace, health, damage, rest and chain, each a share of the road's from 0.2 to 2, and fires: false or nothing.`);
}
function validateLessons(L, where, need) {
  need(Array.isArray(L.lessons) && L.lessons.length > 0, `${where}: lessons must be a non-empty list.`);
  if ('practise' in L) need(L.practise === true, `${where}: practise (every card stays until done once) is true or left out.`);   // pass 279
  if (!Array.isArray(L.lessons)) return;
  const seen = new Set();
  for (const e of L.lessons) {
    const tag = `${where} lesson "${e && e.lesson}"`;
    need(e && e.lesson in LESSONS && !seen.has(e.lesson), `${tag}: unknown or repeated lesson.`);
    const w = e && e.when, keys = w && typeof w === 'object' ? Object.keys(w) : [];
    need(keys.length === 1 && LESSON_TRIGGERS.includes(keys[0]), `${tag}: when needs exactly one of ${LESSON_TRIGGERS.join(', ')}.`);
    if (keys.length === 1) {
      const v = w[keys[0]];
      if (keys[0] === 'cracked') need(Number.isInteger(v) && v >= 1 && v <= CONFIG.finisher.cracks, `${tag}: cracked is a number of cracks, 1 to CONFIG.finisher.cracks (a guard cracks no further).`);
      if (keys[0] === 'x' || keys[0] === 'hurt' || keys[0] === 'group') need(Number.isFinite(v) && v >= 0, `${tag}: ${keys[0]} must be a number.`);
      if (keys[0] === 'hurt') need(v > 0 && v < 1, `${tag}: hurt is a fraction of the bar.`);
      if (keys[0] === 'held') need(v === true, `${tag}: held must be true.`);
      if (keys[0] === 'zone') need((L.gated || []).some(z => z.id === v), `${tag}: no zone "${v}" in this level.`);
      if (keys[0] === 'near') need((L.bonfires || []).some(b => b.id === v) || (L.gated || []).some(z => z.id === v && z.lantern), `${tag}: no bonfire or lantern "${v}" in this level.`);
      if (keys[0] === 'enemy') need(v in ENEMY_BY_ID, `${tag}: no enemy "${v}".`);
      if (keys[0] === 'glint') need(v === 'red' || v === 'blue', `${tag}: glint is red or blue.`);
      if (keys[0] === 'kneel') need(v === true, `${tag}: kneel must be true.`);
      if (keys[0] === 'after') need(seen.has(v), `${tag}: after must name an earlier lesson of this level.`);
    }
    if (e && e.lesson) seen.add(e.lesson);
  }
}
function validateRooms(L, where, need, num, visual = true) {
  const H = CONFIG.height, eps = 1e-6;
  const rectOk = r => Array.isArray(r) && r.length === 4 && r.every(num) && r[0] < r[1] && r[2] < r[3];
  // (pass 241) A polygon: at least 3 points, no side crossing another, some area.
  const polyOk = P => {
    if (!isPoly(P) || !P.every(p => p.every(num))) return false;
    const n = P.length, cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    let area = 0;
    for (let i = 0; i < n; i++) area += cross([0, 0], P[i], P[(i + 1) % n]);
    if (Math.abs(area) / 2 < 1) return false;
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n];
      if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return false;
    }
    return true;
  };
  const areaOk = a => rectOk(a) || polyOk(a) || (Array.isArray(a) && a.length > 0 && a.every(rectOk));   // a rect, a list of them, or a polygon
  const turnOk = t => t === undefined || (num(t) && Math.abs(t) <= Math.PI * 2);
  const within = (p, r) => p[0] >= r[0] && p[1] <= r[1] && p[2] >= r[2] && p[3] <= r[3];
  const edgesOk = e => e === undefined || (!!e && typeof e === 'object' && Object.entries(e).every(([k, v]) => k in EDGES && EDGE_KINDS.includes(v)));
  let shapesOk = true;
  const check = (ok, msg) => { need(ok, msg); if (!ok) shapesOk = false; };
  // (pass 254) A 'rock' side is the island's rock rising beside an open-air floor (js/scene.js buildRockFaces): never in a
  // roofed room, where it would be a cave wall under a ceiling; `rockHeight` (its height over the floor, else the
  // region's) only with a rock side, above a step (or it could be walked over) and at most the region's height.
  const rockOk = (R, tag, room) => {
    const kinds = typeof R.edges === 'string' ? [R.edges] : Array.isArray(R.edges) ? R.edges : R.edges && typeof R.edges === 'object' ? Object.values(R.edges) : [];
    const rock = kinds.includes('rock');
    if (rock && room) check(R.open === true, `${tag}: a 'rock' side stands only beside an open room (open: true), not under a roof.`);
    const hOk = h => num(h) && h > H.stepUp && h <= (R.height ?? L.wallHeight ?? Infinity), rh = R.rockHeight;
    if ('rockHeight' in R) check(rock && (hOk(rh) || (Array.isArray(rh) ? Array.isArray(R.outline) && rh.length === R.outline.length && rh.every(h => h === null || hOk(h))
      : !!rh && typeof rh === 'object' && !('outline' in R) && Object.entries(rh).every(([k, h]) => k in EDGES && hOk(h)))),
      `${tag}: rockHeight needs a 'rock' side; one height, or one per side (n, s, e, w; a list for an outline, null for the region's), each above CONFIG.height.stepUp (${H.stepUp} m) and at most the region's height.`);
  };
  check(num(L.wallHeight), `${where}: wallHeight must be a number.`);
  const ids = new Set();
  for (const R of L.rooms) {
    const tag = `${where} room "${R.id}"`;
    check(typeof R.id === 'string' && !ids.has(R.id), `${tag}: missing or duplicate id.`); ids.add(R.id);
    check(!('battlements' in R) || typeof R.battlements === 'boolean', `${tag}: battlements is true or false (pass 310c: a fort's bare stone walls, merlons on top).`);
    // (pass 241) A shaped room: an outline in place of its rect, or its rect turned; open to the sky, its sides' kinds
    // one for all ('wall', 'rail', 'open') or a list of them, one per side (a turned rect keeps its n, s, e, w).
    const shaped = 'outline' in R || !!R.turn;
    if ('outline' in R) check(!('rect' in R) && !('turn' in R) && polyOk(R.outline), `${tag}: outline must be a polygon [[x, z], ...] (3 points or more, no side crossing another), in place of a rect (and no turn).`);
    else check(rectOk(R.rect), `${tag}: rect must be [x0, x1, z0, z1] with x0 < x1 and z0 < z1.`);
    check(turnOk(R.turn), `${tag}: turn must be an angle in radians.`);
    if (shaped) check(R.open === true && !('pits' in R) && !('lamps' in R), `${tag}: a shaped room (an outline or a turn) is open to the sky, with no pits or lamps.`);
    if ('y' in R) check(num(R.y), `${tag}: y (floor height) must be a number.`);
    if ('height' in R) check(num(R.height) && R.height >= 2.5, `${tag}: height (headroom) must be at least 2.5 m.`);
    if ('open' in R) check(typeof R.open === 'boolean', `${tag}: open must be true or false.`);
    if ('outline' in R) check(R.edges === undefined || EDGE_KINDS.includes(R.edges) || (Array.isArray(R.edges) && isPoly(R.outline) && R.edges.length === R.outline.length && R.edges.every(k => EDGE_KINDS.includes(k))),
      `${tag}: edges must be one of 'wall', 'rail', 'open' or 'rock', or a list of them, one per side of its outline.`);
    else check(edgesOk(R.edges) || (!!R.turn && EDGE_KINDS.includes(R.edges)), `${tag}: edges must map n, s, e or w to 'wall', 'rail', 'open' or 'rock'.`);
    if ('railHeight' in R) check(num(R.railHeight) && R.railHeight > H.stepUp, `${tag}: railHeight must be a number above CONFIG.height.stepUp (${H.stepUp} m), or a rail could be walked over.`);
    if ('railGuard' in R) check(num(R.railGuard) && R.railGuard >= 1 && R.railGuard <= 10, `${tag}: railGuard (m an unseen wall stands over its rails for bodies) must be a number from 1 to 10.`);
    if ('rockGuard' in R) check(num(R.rockGuard) && R.rockGuard >= 1 && R.rockGuard <= 10 && 'rockHeight' in R, `${tag}: rockGuard (m an unseen wall stands over its low rock sides for bodies) must be a number from 1 to 10, on a room with a rockHeight.`);
    if ('ground' in R) check(typeof R.ground === 'string' && (!visual || R.ground in CONFIG.VISUALS.surfaces.kinds), `${tag}: ground must name a surface kind of CONFIG.VISUALS.surfaces.kinds.`);
    if ('railLets' in R) check(R.railLets === 'foes' && 'railGuard' in R, `${tag}: railLets is 'foes' (pass 432: its rail and guard hold only the player; a foe knocked at it goes over into the water), with a railGuard.`);
    rockOk(R, tag, true);
    if ('pits' in R) check(Array.isArray(R.pits) && rectOk(R.rect) && R.pits.every(p => rectOk(p) && within(p, R.rect)), `${tag}: pits must be rects inside the room.`);
    if ('grass' in R) check(typeof R.grass === 'boolean' && (!R.grass || R.open === true), `${tag}: grass must be true or false, and grows only in an open room.`);
    const harbourDraws = !!L.harbour && [...(L.harbour.decks || []).map(d => d.room), ...(L.harbour.ships || []).map(s => s.room), ...(L.harbour.bridges || []).flatMap(b => b.rooms || [])].includes(R.id);   // js/sea-dress.js
    if ('ground' in R && visual) check(R.ground in CONFIG.VISUALS.surfaces.kinds, `${tag}: ground names a surface kind (CONFIG.VISUALS.surfaces.kinds): ${Object.keys(CONFIG.VISUALS.surfaces.kinds).join(', ')}.`);   // (pass 329) a floor's own look, e.g. sand
    if ('unseen' in R) check(typeof R.unseen === 'boolean' && (!!L.scenery || harbourDraws), `${tag}: unseen must be true or false, and needs a level scenery (or its harbour's decks or ships) to draw the room.`);
    if ('unseenPillars' in R) check(R.unseenPillars === true && (Array.isArray(L.bells) || !!(L.harbour && L.harbour.pieces)) && 'pillars' in R, `${tag}: unseenPillars (pass 423: its pillars collide but its bells' frames draw them, js/bell-view.js; pass 459: or its level's pieces) is true, with pillars and a level's bells or pieces.`);
    if ('wallsUnseen' in R) check(R.wallsUnseen === true && !!(L.harbour && L.harbour.pieces) && !R.unseen, `${tag}: wallsUnseen (pass 459: its walls collide but its level's pieces draw them, a barracks round a yard) is true, on a drawn room, with harbour pieces.`);
    if ('pillarSize' in R) check(num(R.pillarSize) && R.pillarSize > 0, `${tag}: pillarSize must be a positive number.`);
    if ('pillarHeight' in R) check(num(R.pillarHeight) && R.pillarHeight > H.stepUp && R.pillarHeight <= (R.height ?? L.wallHeight ?? Infinity) && 'pillars' in R,
      `${tag}: pillarHeight must be above CONFIG.height.stepUp (${H.stepUp} m), at most the room's height, with pillars to raise.`);   // v7.62.0
    if ('pillars' in R) check(Array.isArray(R.pillars) && R.pillars.every(P => Array.isArray(P) && num(P[0]) && num(P[1]) && (P[2] === undefined || num(P[2]) && P[2] > 0)
        && (P[3] === undefined || num(P[3]) && P[3] > H.stepUp && P[3] <= (R.height ?? L.wallHeight ?? Infinity))),
      `${tag}: pillars must be a list of [x, z], [x, z, size] or [x, z, size, height] (pass 364: its own height, above CONFIG.height.stepUp and at most the room's).`);
    if ('lampFlame' in R) check(!!R.lampFlame && num(R.lampFlame.size) && num(R.lampFlame.y), `${tag}: lampFlame needs a size and a height y.`);
    if ('lamps' in R) check(Array.isArray(R.lamps) && rectOk(R.rect) && R.lamps.every(l => Array.isArray(l) && l.length === 2 && l.every(num)
      && inRect(R.rect, l[0], l[1])), `${tag}: lamps must be a list of [x, z] inside the room.`);
  }
  if ('ramps' in L) check(Array.isArray(L.ramps), `${where}: ramps must be a list.`);
  for (const R of Array.isArray(L.ramps) ? L.ramps : []) {
    const tag = `${where} ramp "${R.id}"`;
    if ('unseen' in R) check(typeof R.unseen === 'boolean' && (!!L.scenery || (!!L.harbour && (L.harbour.bridges || []).some(b => (b.rooms || []).includes(R.id)))), `${tag}: unseen must be true or false, and needs a level scenery (or its harbour's rope bridge) to draw the ramp.`);
    if ('railGuard' in R) check(typeof R.railGuard === 'number' && R.railGuard >= 1 && R.railGuard <= 10, `${tag}: railGuard (m an unseen wall stands over its rails for bodies) must be a number from 1 to 10.`);
    if ('rockGuard' in R) check(num(R.rockGuard) && R.rockGuard >= 1 && R.rockGuard <= 10 && 'rockHeight' in R, `${tag}: rockGuard (m an unseen wall stands over its low rock sides for bodies) must be a number from 1 to 10, on a ramp with a rockHeight.`);
    if ('ground' in R) check(typeof R.ground === 'string' && (!visual || R.ground in CONFIG.VISUALS.surfaces.kinds), `${tag}: ground must name a surface kind of CONFIG.VISUALS.surfaces.kinds.`);
    check(typeof R.id === 'string' && !ids.has(R.id), `${tag}: missing or duplicate id.`); ids.add(R.id);
    check(rectOk(R.rect), `${tag}: rect must be [x0, x1, z0, z1] with x0 < x1 and z0 < z1.`);
    check(R.axis === 'x' || R.axis === 'z', `${tag}: axis must be 'x' or 'z' (the direction it rises along).`);
    check(turnOk(R.turn), `${tag}: turn must be an angle in radians.`);
    check(num(R.from) && num(R.to), `${tag}: from and to (the floor height at the low and high coordinate ends) must be numbers.`);
    if ('height' in R) check(num(R.height) && R.height >= 2.5, `${tag}: height (headroom) must be at least 2.5 m.`);
    if ('stairs' in R) check(typeof R.stairs === 'boolean', `${tag}: stairs must be true or false.`);
    check(edgesOk(R.edges), `${tag}: edges must map n, s, e or w to 'wall', 'rail', 'open' or 'rock'.`);
    rockOk(R, tag, false);
    if (rectOk(R.rect) && num(R.from) && num(R.to) && (R.axis === 'x' || R.axis === 'z')) {
      const len = R.axis === 'x' ? R.rect[1] - R.rect[0] : R.rect[3] - R.rect[2];
      check(Math.abs(R.to - R.from) / len <= H.maxSlope + eps, `${tag}: too steep (more than ${H.maxSlope} m of rise per metre).`);
    }
  }
  if ('blocks' in L) check(Array.isArray(L.blocks) && L.blocks.every(B => B && rectOk(B.rect) && num(B.y0) && num(B.y1) && B.y0 < B.y1
      && (!('unseen' in B) || (typeof B.unseen === 'boolean' && (!!L.scenery || !!(L.harbour && L.harbour.ships))))),
    `${where}: blocks must be a list of { rect, y0, y1 } with y0 < y1; unseen (pass 364: drawn by another, a ship's stern house) true or false, with a level scenery or harbour ships to draw it.`);
  // A level's authored scenery (js/scenery.js): its meshes exist only in the browser.
  if ('scenery' in L) {
    const S = L.scenery, list = S && Array.isArray(S.meshes) ? S.meshes : [], slots = S && S.materials ? Object.keys(S.materials) : [];
    check(!!S && list.length > 0 && slots.length > 0 && Number.isFinite(S.far) && S.far > 0, `${where}: scenery needs meshes, materials and a far plane.`);
    if (S && S.instances) check(Object.values(S.instances).every(m => Array.isArray(m) && m.length > 0), `${where}: scenery instances map a kind to its meshes.`);
    if (S && S.veil) check(num(S.veil.x) && Array.isArray(S.veil.y) && Array.isArray(S.veil.z) && Number.isInteger(S.veil.color), `${where}: scenery veil needs x, y, z and color.`);
    if (S && S.veil) check(!!(L.atmosphere && L.atmosphere.interior), `${where}: a scenery veil lifts with atmosphere.interior, which it lacks.`);
    for (const k of ['plan', 'distant']) if (S && k in S) check(Array.isArray(S[k]) && S[k].every(n => list.includes(n)), `${where}: scenery ${k} must list scenery meshes.`);
    if (S && 'thin' in S) check(Array.isArray(S.thin) && S.thin.every(k => S.instances && k in S.instances), `${where}: scenery thin must list instance kinds.`);
    for (const [slot, M] of Object.entries((S && S.materials) || {})) {
      if ('tex' in M) check(TEXTURE_DEFS.some(t => t.id === M.tex), `${where}: scenery material "${slot}" has an unknown tex.`);
      if ('ground' in M) check(M.ground in CONFIG.VISUALS.realms.ground, `${where}: scenery material "${slot}" has an unknown ground.`);
      for (const k of ['tile', 'bump']) if (k in M) check(num(M[k]) && M[k] > 0, `${where}: scenery material "${slot}": ${k} must be a positive number.`);
      if (visual && 'painted' in M) check(late.scenery.painters.includes(M.painted), `${where}: scenery material "${slot}" has an unknown painter.`);
    }
    if (visual) for (const kind of Object.keys((S && S.instances) || {})) check(kind in late.BAKED_PLACES, `${where}: scenery instance "${kind}" has no placements.`);
    if (S && S.tracks) check(Array.isArray(S.tracks.rooms) && S.tracks.rooms.length > 0 && S.tracks.rooms.every(id => ids.has(id)), `${where}: scenery tracks need rooms of the level.`);
    if (visual) for (const name of [...list, ...Object.values((S && S.instances) || {}).flat()]) {
      check(name in BAKED, `${where}: scenery mesh "${name}" is not baked.`);
      check(slots.includes(name.split('__')[1]), `${where}: scenery mesh "${name}" has no material.`);
    }
  }
  // Houses (js/terrain.js, drawn by js/town.js) and props (js/data/props.js): their shapes.
  const houseTag = H => `${where} house at [${H && Array.isArray(H.rect) ? H.rect.join(', ') : '?'}]`;
  if ('houses' in L) check(Array.isArray(L.houses), `${where}: houses must be a list.`);
  if ('townLook' in L) {   // pass 169: the houses' palettes and pieces (js/town.js)
    const T = L.townLook, cols = v => Array.isArray(v) && v.length > 0 && v.every(c => Number.isInteger(c) && c >= 0 && c <= 0xffffff), share = v => v === undefined || (num(v) && v >= 0 && v <= 1);
    check(T && 'houses' in L && cols(T.plaster) && cols(T.roof) && cols(T.timber) && share(T.oriels) && share(T.dormers)
      && (T.patterns === undefined || Array.isArray(T.patterns) && T.patterns.length > 0 && T.patterns.every(k => ['ends', 'cross', 'rail'].includes(k))),
      `${where}: townLook needs houses, and plaster, roof and timber lists of colours; patterns of 'ends', 'cross' or 'rail'; oriels and dormers shares 0..1.`);
    if (T && T.shops !== undefined) check(T.shops && cols(T.shops.ground) && cols(T.shops.paint) && cols(T.shops.awnings) && share(T.shops.awning),
      `${where}: townLook.shops needs ground, paint and awnings lists of colours, and an awning share 0..1.`);   // pass 270
    if (T && 'desert' in T) check(typeof T.desert === 'boolean', `${where}: townLook.desert must be true or false (plain plaster fronts, js/town.js).`);   // pass 433
    if (T && T.carnival !== undefined) { const C = T.carnival;   // pass 460, Confetti Key (js/town.js carnivalFront)
      check(C && cols([C.trim]) && cols(C.shutters) && cols(C.bunting) && share(C.balconies) && !T.desert,
        `${where}: townLook.carnival needs a trim colour, shutters and bunting lists of colours, a balconies share 0..1 (and no desert).`); }
  }
  for (const Hs of Array.isArray(L.houses) ? L.houses : []) {
    const tag = houseTag(Hs);
    check(Hs && rectOk(Hs.rect), `${tag}: rect must be [x0, x1, z0, z1] with x0 < x1 and z0 < z1.`);
    if (!Hs) continue;
    check(num(Hs.eaves) && Hs.eaves >= 2.5, `${tag}: eaves (its walls' height) must be a number of at least 2.5 m.`);
    check(Hs.kind === undefined || HOUSE_KINDS.includes(Hs.kind), `${tag}: unknown kind "${Hs.kind}" (use ${HOUSE_KINDS.join(' or ')}).`);
    if (Hs.kind !== 'tower') check(Hs.ridge === 'x' || Hs.ridge === 'z', `${tag}: ridge must be 'x' or 'z' (the direction its roof's ridge runs).`);
    for (const k of ['flat', 'dome', 'minaret']) if (k in Hs) check(typeof Hs[k] === 'boolean', `${tag}: ${k} must be true or false (a flat roof, its dome, a minaret's top: js/town.js flatRoof).`);   // pass 433
    if (Hs.dome || Hs.minaret) check(!!Hs.flat, `${tag}: a dome or a minaret's top stands on a flat roof (flat: true).`);
    if ('y' in Hs) check(num(Hs.y), `${tag}: y (its base) must be a number.`);
    if ('turn' in Hs) check(turnOk(Hs.turn) && !('rooms' in Hs) && Number.isFinite(Hs.y), `${tag}: turn must be an angle in radians (a turned house has no rooms inside, and stands at its own y).`);
    for (const k of ['stone', 'burning', 'ruined']) if (k in Hs) check(typeof Hs[k] === 'boolean', `${tag}: ${k} must be true or false.`);
    if ('lit' in Hs) check(num(Hs.lit) && Hs.lit >= 0 && Hs.lit <= 1, `${tag}: lit (the share of glowing windows) must be from 0 to 1.`);
    if ('rooms' in Hs) check(Array.isArray(Hs.rooms) && Hs.rooms.every(id => ids.has(id)),
      `${tag}: rooms must list regions of the level (unknown: ${(Array.isArray(Hs.rooms) ? Hs.rooms : []).filter(id => !ids.has(id)).join(', ')}).`);
  }
  if ('props' in L) check(Array.isArray(L.props), `${where}: props must be a list.`);
  for (const P of Array.isArray(L.props) ? L.props : []) {
    const tag = `${where} prop "${P && P.kind}" at (${P && P.x}, ${P && P.z})`;
    check(P && P.kind in PROP_KINDS && (!visual || P.kind in late.PROP_LOOKS), `${tag}: unknown prop kind "${P && P.kind}" (known: ${Object.keys(PROP_KINDS).join(', ')}).`);
    check(!P || !(P.kind in PROP_KINDS) || [undefined, true].includes(PROP_KINDS[P.kind].noClimb), `${tag}: prop kind "${P && P.kind}": noClimb is true or left out.`);
    if (!P) continue;
    check(num(P.x) && num(P.z) && (!('y' in P) || num(P.y)), `${tag}: x and z (and y, if given) must be numbers.`);
    check(!('yaw' in P) || num(P.yaw), `${tag}: yaw must be an angle in radians.`);
    check(!('color' in P) || (Number.isInteger(P.color) && P.color >= 0), `${tag}: color must be a whole number 0 or more (an index into its look's colours).`);   // pass 270
  }
  if (!shapesOk) return;

  const T = terrainFor(L), regions = T.regions;
  const overlap = (a, b) => a[0] < b[1] - eps && a[1] > b[0] + eps && a[2] < b[3] - eps && a[3] > b[2] + eps;
  // (pass 241) Points every `step` m over the part of rect r inside both regions or boxes (a shaped one by its outline).
  const sharedPoints = (r, has, step = 0.5) => {
    const out = [];
    for (let x = r[0] + step / 2; x < r[1]; x += step) for (let z = r[2] + step / 2; z < r[3]; z += step) if (has(x, z)) out.push([x, z]);
    return out;
  };
  // Regions over the same ground must sit in separate height bands (a walkway above a courtyard). A shaped region joins
  // its neighbours by overlapping them (pass 241): there their floors meet within a step.
  for (let i = 0; i < regions.length; i++) for (let j = i + 1; j < regions.length; j++) {
    const A = regions[i], B = regions[j], r = rectAnd(A.rect, B.rect);
    if (!r || !overlap(A.rect, B.rect) || A.top <= B.lo - H.slab + eps || B.top <= A.lo - H.slab + eps) continue;
    if (!A.poly && !B.poly) { need(false, `${where}: "${A.id}" and "${B.id}" overlap. Regions over the same ground need separate heights: one's top at or below the other's floor slab.`); continue; }
    const pts = sharedPoints(r, (x, z) => inRegion(A, x, z) && inRegion(B, x, z));
    const bad = pts.find(([x, z]) => Math.abs(A.floorAt(x, z) - B.floorAt(x, z)) > H.stepUp);
    need(!bad, `${where}: "${A.id}" and "${B.id}" overlap at (${bad && bad[0].toFixed(1)}, ${bad && bad[1].toFixed(1)}) with floors more than a step apart. Shaped regions join their neighbours at the same floor; others need separate heights.`);
  }
  // Both ends of every ramp meet a floor at the ramp's height there.
  for (const R of regions.filter(R => R.kind === 'ramp' && R.src.turn)) {   // a turned ramp (pass 241): floor just past each end, all across it
    const r = R.src.rect, cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, c = Math.cos(R.src.turn), s = Math.sin(R.src.turn);
    const at = (x, z) => { const dx = x - cx, dz = z - cz; return [cx + dx * c - dz * s, cz + dx * s + dz * c]; };
    for (const end of [0, 1]) {
      const pts = R.axis === 'x' ? [0.02, 0.5, 0.98].map(t => [end ? r[1] + 0.1 : r[0] - 0.1, lerp(r[2], r[3], t)]) : [0.02, 0.5, 0.98].map(t => [lerp(r[0], r[1], t), end ? r[3] + 0.1 : r[2] - 0.1]);
      const h = end ? R.src.to : R.src.from;   // its corners too: a turned end meets a straight side by overlapping it
      const met = pts.every(([x, z]) => regions.some(O => O !== R && inRegion(O, ...at(x, z)) && Math.abs(O.floorAt(...at(x, z)) - h) < CONFIG.height.stepUp));
      need(met, `${where} ramp "${R.id}": its ${end ? 'high-coordinate' : 'low-coordinate'} end must meet a floor at height ${h} across its whole width.`);
    }
  }
  for (const R of regions.filter(R => R.kind === 'ramp' && !R.src.turn)) {
    for (const k of R.axis === 'x' ? ['w', 'e'] : ['s', 'n']) {
      const E = EDGES[k], O_E = EDGES[E.opp], at = R.rect[E.at], mid = (R.rect[E.lo] + R.rect[E.hi]) / 2;
      const [x, z] = E.along === 'x' ? [mid, at] : [at, mid], h = R.floorAt(x, z);
      const met = regions.some(O => O !== R && Math.abs(O.rect[O_E.at] - at) < eps && O.rect[O_E.lo] <= R.rect[E.lo] + eps
        && O.rect[O_E.hi] >= R.rect[E.hi] - eps && Math.abs(O.floorAt(x, z) - h) < 0.05)
        || [0.2, 0.5, 0.8].every(t => {   // (pass 241) or shaped floors just past it, all across it
          const s = lerp(R.rect[E.lo], R.rect[E.hi], t), [px, pz] = E.along === 'x' ? [s, at + E.out * 0.1] : [at + E.out * 0.1, s];
          return regions.some(O => O !== R && O.poly && inRegion(O, px, pz) && Math.abs(O.floorAt(px, pz) - h) < 0.15);
        });
      need(met, `${where} ramp "${R.id}": its ${k} end must meet a room or ramp across its whole width at height ${h}.`);
    }
  }
  // Walls never cut into another region's walkable space (rails and ledge faces sit inside their own region).
  // A ramp's walkable band is taken over the wall's own footprint, since its floor rises along it.
  const bandOver = (R, s) => {
    if (R.kind !== 'ramp') return [R.lo, R.top];
    const xs = [clamp(s.x0, R.rect[0], R.rect[1]), clamp(s.x1, R.rect[0], R.rect[1])], zs = [clamp(s.z0, R.rect[2], R.rect[3]), clamp(s.z1, R.rect[2], R.rect[3])];
    const f = [R.floorAt(xs[0], zs[0]), R.floorAt(xs[1], zs[1])];
    return [Math.min(...f), Math.max(...f) + R.height];
  };
  let cuts = 0;
  // A turned box or a shaped region (pass 241) meets another where points of one lie in the other (0.25 m apart).
  const boxMeets = (s, R) => {
    const r = rectAnd([s.x0, s.x1, s.z0, s.z1], R.rect);
    if (!r || !overlap([s.x0, s.x1, s.z0, s.z1], R.rect)) return false;
    if (!s.ob && !R.poly) return true;
    // a shaped side is decided in half-metre pieces, so where two meet at an angle a wall may graze the other's edge:
    // only a wall reaching 0.3 m into it cuts
    const deep = (x, z) => R.poly ? polyDist(R.poly, x, z) >= 0.3 : Math.min(x - R.rect[0], R.rect[1] - x, z - R.rect[2], R.rect[3] - z) >= 0.3;
    return sharedPoints(r, (x, z) => boxHas(s, x, z, -0.05) && inRegion(R, x, z) && deep(x, z), 0.25).length > 0;
  };
  for (const s of T.solids) for (const R of regions) {
    if (s.region === R || s.kind === 'prop' || s.kind === 'house' || cuts >= 3) continue;   // props and houses: checked below
    if ((s.ob || R.poly) && s.y1 - s.y0 <= H.stepUp) continue;   // a step's face where a shaped join meets a ramp: walked onto
    const [lo, top] = bandOver(R, s);
    if (s.y0 < top - eps && s.y1 > lo + eps && boxMeets(s, R)) {
      cuts++;
      need(false, `${where}: a ${s.kind} near (${s.x0.toFixed(1)}, ${s.z0.toFixed(1)}) cuts into "${R.id}"; rooms must touch edge to edge, not overlap.`);
    }
  }
  // Placements stand on a floor (at the given height, if any), inside a region, not over a pit.
  const onFloor = (x, z, y) => {
    if (!num(x) || !num(z) || (y !== undefined && !num(y))) return false;
    const f = T.floorY(x, z, y);
    if (!Number.isFinite(f) || (y !== undefined && Math.abs(f - y) > H.stepUp)) return false;
    return regions.some(R => x >= R.rect[0] + 0.3 && x <= R.rect[1] - 0.3 && z >= R.rect[2] + 0.3 && z <= R.rect[3] - 0.3
      && (!R.poly || (inPoly(R.poly, x, z) && polyDist(R.poly, x, z) >= 0.3)) && Math.abs(R.floorAt(x, z) - f) < 0.01);
  };
  need(onFloor(L.start.x, L.start.z, L.start.y), `${where}: the start point does not stand on a floor.`);
  // A gate in a doorway: a zone's, a shortcut's or a sealed one.
  const checkGate = (gt, tag) => {
    need(gt && num(gt.x) && num(gt.z) && num(gt.width) && (gt.along === 'x' || gt.along === 'z' || num(gt.along)), `${tag}: gate needs x, z, width and along ('x', 'z', or its line's angle in radians).`);
    if (gt && num(gt.x) && num(gt.z)) need(Number.isFinite(T.floorY(gt.x, gt.z, gt.y)), `${tag}: the gate does not stand on a floor.`);
    if (gt && 'style' in gt) need(GATE_STYLES.includes(gt.style), `${tag}: unknown gate style "${gt.style}" (use ${GATE_STYLES.join(' or ')}).`);
  };
  const zoneIds = new Set();
  for (const g of L.gated) {
    const tag = `${where} zone "${g.id}"`;
    validateZoneMight(g, tag, need);
    need(!zoneIds.has(g.id), `${tag}: duplicate id.`); zoneIds.add(g.id);
    need(areaOk(g.trigger), `${tag}: trigger must be a rect [x0, x1, z0, z1], a list of them, or a polygon [[x, z], ...].`);
    // (pass 283) A zone may stand with no gate, its foes the roadblock (Corvel's and Gull Rock's, Aleix's note 13: "why is
    // everything locked behind a gate?"). Its `way` (the street out of it) is lit by a pair of fire bowls (js/scene.js).
    if ('gate' in g) checkGate(g.gate, tag);
    if ('way' in g) {
      const w = g.way;
      need(w && num(w.x) && num(w.z) && num(w.width) && w.width >= 2 && (w.along === 'x' || w.along === 'z' || num(w.along)), `${tag}: way needs x, z, width (2 m or more) and along, like a gate.`);
      if (w && num(w.x) && num(w.z)) need(Number.isFinite(T.floorY(w.x, w.z, w.y)), `${tag}: its way does not stand on a floor.`);
    }
    if ('hear' in g) need(num(g.hear) && g.hear >= 0 && g.hear <= 4 && !!L.noise, `${tag}: hear is how far its foes hear (0-4 x a noise's reach), in a level with noise.`);
    if ('still' in g) need(g.still === true && g.hear > 0, `${tag}: still (true) is a fight only a noise wakes: it needs hear.`);
    for (const m of g.enemies || []) if ('hear' in m) need(num(m.hear) && m.hear >= 0 && m.hear <= 4 && !!L.noise, `${tag}: a foe's hear is 0-4, in a level with noise.`);
    if ('bells' in g) need(!!L.bells, `${tag}: bells names the bells it fights beside, in a level that hangs them.`);   // (pass 391)
    // (pass 436) a foe's `rise`: beaten, it lies mending `time` s and stands with `hp` of its bar unless struck down there (js/enemy.js)
    for (const m of g.enemies || []) if ('rise' in m) need(m.rise && Object.keys(m.rise).every(k => k === 'time' || k === 'hp') && num(m.rise.time) && m.rise.time >= 1.5 && m.rise.time <= 15
      && num(m.rise.hp) && m.rise.hp > 0 && m.rise.hp <= 1 && !(ENEMY_BY_ID[m.enemy] && isBossDef(ENEMY_BY_ID[m.enemy])) && !m.boss,
      `${tag}: a foe's rise is { time (s it lies mending, 1.5 to 15), hp (the share of its bar it stands with, above 0 to 1) }, never on a boss.`);
    for (const m of g.enemies || []) if ('line' in m) need(typeof m.line === 'string' && /^[a-z][a-zA-Z0-9]*$/.test(m.line) && !!L.airline && (g.enemies || []).filter(o => o.line === m.line).length >= 2,
      `${tag}: a foe's line is a word naming the air line it shares with at least one more foe of its zone, in a level with an airline (pass 446).`);
    for (const m of g.enemies || []) if ('toll' in m) need(num(m.toll) && m.toll >= 0.2 && m.toll <= 6 && !!L.bells, `${tag}: a foe's toll is how long a bell's toll downs it, 0.2-6 s, in a level with bells.`);   // (pass 391)
    if ('floor' in g) need(num(g.floor), `${tag}: floor is the y a player fights it on.`);
    need(Array.isArray(g.enemies) && g.enemies.length > 0, `${tag}: needs at least one enemy.`);
    if ('parade' in g) {   // (pass 440) a procession: its route, its pace, how near the player breaks a parader's step (js/parade.js)
      const P = g.parade, path = P && P.path;
      need(!!P && Array.isArray(path) && path.length >= 2 && path.every(q => Array.isArray(q) && q.length === 2 && q.every(num)) && path.slice(1).every((q, i) => Math.hypot(q[0] - path[i][0], q[1] - path[i][1]) > 0.5)
          && num(P.pace) && P.pace > 0 && P.pace <= 6 && num(P.near) && P.near > 0 && P.near <= 30 && Object.keys(P).every(k => ['path', 'pace', 'near'].includes(k)),
        `${tag}: parade is { path: [[x, z], ...] (2 or more points, each leg over 0.5 m), pace (m/s, 0-6), near (m, 0-30) }.`);
      need(!(g.enemies || []).some(m => ENEMY_BY_ID[m.enemy] && isBossDef(ENEMY_BY_ID[m.enemy])), `${tag}: a parade marches no boss.`);
    }
    for (const m of g.enemies || []) if ('band' in m) need(m.band === true && !('parade' in g) && !!ENEMY_BY_ID[m.enemy] && !isBossDef(ENEMY_BY_ID[m.enemy]),
      `${tag}: a member's band is true: a place filled by a parade's passers (js/parade.js), in a fight with no parade of its own, standing in as a foe that is no boss.`);
    for (const [i, m] of (g.enemies || []).entries()) if (m && 'might' in m) validateZoneMight(m, `${tag} member ${i}`, need);   // (pass 440) a member's own might (Game.zoneEnemies)
    if ('drill' in g) {   // (pass 431) its ranks keep time (js/drill.js): every ranked foe's rank has a caller
      const Dr = g.drill, ranked = (g.enemies || []).filter(m => 'rank' in m), roleOf = m => ENEMY_BY_ID[m.enemy] && ENEMY_BY_ID[m.enemy].drill && ENEMY_BY_ID[m.enemy].drill.role;
      need(!!Dr && ['beat', 'step', 'gap', 'hold', 'wheel', 'back'].every(k => num(Dr[k]) && Dr[k] >= 0) && (!('curl' in Dr) || num(Dr.curl) && Dr.curl >= 0 && Dr.curl <= 1) && Dr.beat >= 0.3 && Dr.gap > 0 && Number.isInteger(Dr.count) && Dr.count >= 2,
        `${tag}: drill needs beat (s, 0.3 or more), count (2 beats or more), step, gap, hold, wheel and back (m, rad, m: 0 or more); curl, if given, 0 to 1.`);
      const names = new Set(ranked.map(m => m.rank));
      need(ranked.length > 0 && [...names].every(n => ranked.some(m => m.rank === n && roleOf(m) === 'caller') && ranked.some(m => m.rank === n && roleOf(m) === 'rank')),
        `${tag}: each rank its drill names has a caller and a marine (an enemy whose def's drill role is caller or rank).`);
    }
    for (const m of g.enemies || []) if ('rank' in m) need('drill' in g && typeof m.rank === 'string' && /^[a-z][a-zA-Z0-9]*$/.test(m.rank) && !!(ENEMY_BY_ID[m.enemy] && ENEMY_BY_ID[m.enemy].drill),
      `${tag}: a foe's rank is a word naming its rank in its zone's drill (a zone with drill), on a foe whose def has a drill role.`);
    if ('lamps' in g) {   // (pass 447) the lamps that light its fight (js/lamp-light.js)
      const Ls = g.lamps;
      need(Array.isArray(Ls) && Ls.length > 0 && Ls.every(Q => Q && Array.isArray(Q.at) && Q.at.length === 2 && Q.at.every(num) && num(Q.y) && num(Q.turn) && Q.turn !== 0 && Math.abs(Q.turn) <= 6
          && num(Q.width) && Q.width > 0 && Q.width < Math.PI && num(Q.reach) && Q.reach > 0 && Q.reach <= 80 && (!('face' in Q) || num(Q.face))
          && (!('arc' in Q) || (num(Q.arc) && Q.arc > 0 && Q.arc <= 2 * Math.PI)) && (!('arms' in Q) || (Number.isInteger(Q.arms) && Q.arms >= 1 && Q.arms <= 4))
          && Object.keys(Q).every(k => ['at', 'y', 'turn', 'width', 'reach', 'face', 'arc', 'arms', 'floorY'].includes(k))),
        `${tag}: lamps is a list of { at: [x, z], y, turn (rad/s, not 0, up to 6), width (rad, 0 to under pi), reach (m, up to 80), face (rad), arc (rad, a swing), arms (1-4) }.`);
    }
    if ('ring' in g) need(!!L.ringRopes && ((typeof g.ring === 'string' && L.rooms.some(r => r.id === g.ring && Array.isArray(r.outline) && [].concat(r.edges || []).includes('rail')))
      || (Array.isArray(g.ring) && g.ring.length >= 3 && g.ring.every(p => Array.isArray(p) && p.length === 2 && p.every(num)))),
      `${tag}: ring is an outline room's id (its rail edges are the ropes) or an outline [[x, z], ...] of 3 or more points, in a level with ringRopes.`);   // (pass 444)
    if ('storm' in g) need(g.storm === true && !!L.storm, `${tag}: storm is true (its fight is under the storm), in a level with a storm.`);   // (pass 441)
    if ('riot' in g) {   // (pass 387) its sides fight each other first (js/riot.js; CONFIG.riot has each field's default)
      const R = g.riot, share = v => num(v) && v >= 0 && v <= 1, sides = new Set((g.enemies || []).map(m => m.side).filter(Boolean));
      need(R === true || (R && typeof R === 'object' && Object.keys(R).every(k => k in CONFIG.riot && k !== 'padSlack' && k !== 'pace') && (!('near' in R) || (num(R.near) && R.near >= 2 && R.near <= 20))
        && (!('start' in R) || (num(R.start) && R.start >= (R.near ?? CONFIG.riot.near) && R.start <= 60))
        && (!('notice' in R) || (num(R.notice) && R.notice >= 0 && R.notice <= 5)) && ['brawl', 'floor', 'harm'].every(k => !(k in R) || share(k === 'floor' ? R[k] : R[k] / 3))),
        `${tag}: riot is true or { start (m, near to 60), near (m, 2 to 20), notice (s, up to 5), floor (0 to 1), brawl, harm (each 0 to 3) }.`);
      need(sides.size >= 2 && (g.enemies || []).every(m => m.side), `${tag}: a riot needs every enemy on a side, and two sides or more.`);
    }
    for (const m of g.enemies || []) {
      need(m.enemy in ENEMY_BY_ID, `${tag}: unknown enemy "${m.enemy}".`);
      need(!m.behavior || ['gated', 'slumber', 'ambush'].includes(m.behavior), `${tag}: enemy behaviour must be gated, slumber or ambush.`);
      need(m.spawn && onFloor(m.spawn.x, m.spawn.z, m.spawn.y) && num(m.spawn.yaw), `${tag}: enemy "${m.enemy}" spawn does not stand on a floor (or has no yaw).`);
      if ('arena' in m) need(typeof m.arena === 'boolean', `${tag}: arena must be true or false.`);
      if ('hidden' in m) need(typeof m.hidden === 'boolean', `${tag}: hidden must be true or false.`);
      if ('side' in m) need('riot' in g && typeof m.side === 'string' && /^[a-z][a-zA-Z]*$/.test(m.side) && !m.boss, `${tag}: side is a word naming its side in its zone's riot (a zone with riot), never on a boss.`);
      if ('drop' in m) need(m.behavior === 'ambush' && Array.isArray(m.drop) && m.drop.length === 2 && m.drop.every(num) && Number.isFinite(T.floorY(m.drop[0], m.drop[1], m.spawn.y ?? 0)),
        `${tag}: drop is an ambusher's [x, z], over a floor.`);
      if ('boss' in m) {   // a boss placement: which phases it fights, and an optional retreat when the last one ends
        const D = ENEMY_BY_ID[m.enemy], B = m.boss, R = B && B.retreat, tri = v => Array.isArray(v) && v.length === 3 && v.every(num);
        need(D && D.phases && B && Array.isArray(B.phases) && B.phases.length > 0 && B.phases.every(id => id in D.phases),
          `${tag}: boss.phases must list phase ids of "${m.enemy}".`);
        if (B && 'retreat' in B) need(R && ['kneel', 'hop', 'wait', 'fly', 'height'].every(k => num(R[k]) && R[k] >= 0) && R.hop > 0 && R.fly > 0 && tri(R.to) && tri(R.out),
          `${tag}: boss.retreat needs kneel, hop, wait, fly and height (s and m) and to, out ([x, y, z]).`);
      }
    }
  }
  // Shortcut gates: a gate in a doorway that opens for good from its far side (`opensFrom`, a rect).
  if ('shortcuts' in L) need(Array.isArray(L.shortcuts), `${where}: shortcuts must be a list.`);
  for (const sc of Array.isArray(L.shortcuts) ? L.shortcuts : []) {
    const tag = `${where} shortcut "${sc.id}"`;
    need(typeof sc.id === 'string' && !zoneIds.has(sc.id), `${tag}: missing id, or the same as a zone or another shortcut.`); zoneIds.add(sc.id);
    checkGate(sc.gate, tag);
    need(rectOk(sc.opensFrom) && !(sc.gate && inRect(sc.opensFrom, sc.gate.x, sc.gate.z)), `${tag}: opensFrom must be a rect on the gate's far side (not over the gate).`);
  }
  // Sealed gates: always closed, part of no zone (somewhere the player can see but not reach).
  if ('sealed' in L) need(Array.isArray(L.sealed), `${where}: sealed must be a list.`);
  for (const sg of Array.isArray(L.sealed) ? L.sealed : []) {
    const tag = `${where} sealed gate "${sg.id}"`;
    need(typeof sg.id === 'string' && !zoneIds.has(sg.id), `${tag}: missing id, or the same as a zone, a shortcut or another sealed gate.`); zoneIds.add(sg.id);
    checkGate(sg.gate, tag);
    if ('fog' in sg) need(L.gated.some(g => g.id === sg.fog), `${tag}: fog must name the zone it seals (a zone of the level).`);
    if ('fogColor' in sg) need('fog' in sg && Number.isInteger(sg.fogColor) && sg.fogColor >= 0 && sg.fogColor <= 0xffffff, `${tag}: fogColor is a fog gate's colour (0xrrggbb), on a gate with fog.`);
    const fogged = 'fog' in sg && L.gated.find(g => g.id === sg.fog);
    if (fogged && fogged.gate) need(fogged.gate.along === 'x' || fogged.gate.along === 'z', `${tag}: a fog gate's zone gate runs along 'x' or 'z' (its fog wall is drawn square to the world).`);
  }
  // Traps: a collapse area on one room's floor, with a floor below it to land on; a trigger on a floor; a warning time.
  if ('traps' in L) need(Array.isArray(L.traps), `${where}: traps must be a list.`);
  const trapIds = new Set(), inset = r => [[r[0] + 0.3, r[2] + 0.3], [r[1] - 0.3, r[2] + 0.3], [r[0] + 0.3, r[3] - 0.3], [r[1] - 0.3, r[3] - 0.3],
    [(r[0] + r[1]) / 2, (r[2] + r[3]) / 2]];
  for (const t of Array.isArray(L.traps) ? L.traps : []) {
    const tag = `${where} trap "${t.id}"`;
    need(typeof t.id === 'string' && !trapIds.has(t.id), `${tag}: missing or duplicate id.`); trapIds.add(t.id);
    if ('y' in t) need(num(t.y), `${tag}: y (the height of its floor) must be a number.`);
    need(num(t.warning) && t.warning >= 0, `${tag}: warning must be a number of seconds, 0 or more.`);
    const R = rectOk(t.collapse) && (!('y' in t) || num(t.y)) ? trapRoom(T, t) : null;
    need(!!R, `${tag}: its collapse area must be a rect [x0, x1, z0, z1] lying on one room's floor.`);
    if (R) {
      const c = t.collapse, nx = Math.ceil(c[1] - c[0]), nz = Math.ceil(c[3] - c[2]), below = [];
      for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) below.push(T.floorY(lerp(c[0], c[1], i / nx), lerp(c[2], c[3], k / nz), R.lo - H.slab - 0.01));
      need(below.every(Number.isFinite), `${tag}: there must be a floor below its collapse area to land on, not a pit.`);
    }
    need(rectOk(t.trigger) && inset(t.trigger).every(([x, z]) => onFloor(x, z, R ? R.lo : t.y)), `${tag}: its trigger area must be a rect lying on a floor.`);
  }
  for (const s of L.dispersed) {
    const tag = `${where} enemy "${s.enemy}" (${s.behavior})`;
    need(s.enemy in ENEMY_BY_ID, `${tag}: unknown enemy "${s.enemy}".`);
    need(['patrol', 'slumber', 'sentry', 'perch'].includes(s.behavior) || (L.course && s.behavior === 'sparring'), `${tag}: use patrol, slumber, sentry or perch in a room level (a course's dummies: sparring).`);
    if (s.behavior === 'patrol') need(Array.isArray(s.path) && s.path.length === 2 && s.path.every(x => onFloor(x, s.z, s.y)), `${tag}: patrol path does not stand on a floor.`);
    if (s.behavior === 'slumber' || s.behavior === 'sentry' || s.behavior === 'perch') need(onFloor(s.x, s.z, s.y) && num(s.yaw), `${tag}: needs x, z and yaw on a floor.`);
    if ('zone' in s) need(zoneIds.has(s.zone) && L.gated.some(g => g.id === s.zone), `${tag}: zone "${s.zone}" is not a zone of the level.`);
  }
  for (const b of L.bonfires) {
    need(onFloor(b.x, b.z, b.y) && b.spawn && onFloor(b.spawn.x, b.spawn.z, b.spawn.y),
      `${where} bonfire "${b.id}": it and its spawn must stand on a floor (not over a pit).`);
    const z = b.spawn && L.gated.find(g => areaOk(g.trigger) && inArea(g.trigger, b.spawn.x, b.spawn.z));
    need(!z, `${where} bonfire "${b.id}": its spawn is inside zone "${z && z.id}".`);
    if ('litBy' in b) need(L.gated.some(g => g.id === b.litBy), `${where} bonfire "${b.id}": litBy must name a zone of the level.`);
  }
  // The last level's extras (v4.3, js/finale.js): out-of-reach sightings, ambush hints, developer jumps.
  need(!('ending' in L), `${where}: ending (the old road's last level, js/finale.js) is no longer a level field.`);   // pass 373
  // v7.0: a level may lay hazard floors (rot) that hurt while stood in. The old road's found flasks and given abilities
  // (`flaskFinds`, `giveAbility`) went with it (pass 373).
  for (const k of ['flasks', 'flaskFinds', 'giveAbility']) need(!(k in L), `${where}: ${k} is no longer a level field.`);
  if ('hazards' in L) need(Array.isArray(L.hazards), `${where}: hazards must be a list.`);
  for (const h of Array.isArray(L.hazards) ? L.hazards : []) {
    const tag = `${where} hazard "${h && h.id}"`;
    need(h && typeof h.id === 'string' && rectOk(h.rect) && num(h.dps) && h.dps > 0 && ['rot'].includes(h.kind) && (!('y' in h) || num(h.y)),
      `${tag}: needs an id, a rect, a kind ('rot') and dps above 0 (and y, if given, a number).`);
    if (h && rectOk(h.rect)) need(inset(h.rect).every(([x, z]) => onFloor(x, z, h.y ?? 0)), `${tag}: its rect must lie on the floor at y ${h.y ?? 0}.`);
    if (h && rectOk(h.rect)) need(!L.bonfires.some(b => inRect(h.rect, b.spawn.x, b.spawn.z) && Math.abs((b.spawn.y ?? 0) - (h.y ?? 0)) < 1), `${tag}: covers a bonfire's spawn.`);
  }
  for (const sp of L.spectators || []) {
    const tag = `${where} spectator "${sp.id}"`, D = ENEMY_BY_ID[sp.enemy];
    need(!!D && !!D.model, `${tag}: enemy "${sp.enemy}" must exist and have a model.`);
    need(['x', 'y', 'z', 'yaw', 'watch'].every(k => num(sp[k])) && rectOk(sp.trigger) && Array.isArray(sp.leave) && sp.leave.length === 2 && sp.leave.every(num),
      `${tag}: needs x, y, z, yaw, watch (s), trigger (a rect) and leave [dx, dz].`);
  }
  for (const h of L.hints || []) need(h.kind === 'corpse' && onFloor(h.x, h.z, h.y) && num(h.yaw), `${where}: a hint must be { kind: 'corpse', x, z, yaw } on a floor.`);
  for (const j of L.devJumps || []) need(typeof j.name === 'string' && (j.at === null || L.bonfires.some(b => b.id === j.at)) && Array.isArray(j.won) && j.won.every(id => L.gated.some(g => g.id === id)),
    `${where}: dev jump "${j.name}" needs at (a bonfire id or null) and won (zone ids).`);
  // A house's footprint as a box (turned, pass 241), its corners, and whether two boxes share ground.
  const houseBox = Hs => Hs.turn ? turnedBox((Hs.rect[0] + Hs.rect[1]) / 2, (Hs.rect[2] + Hs.rect[3]) / 2, Hs.turn, (Hs.rect[1] - Hs.rect[0]) / 2, (Hs.rect[3] - Hs.rect[2]) / 2, 0, 1)
    : { x0: Hs.rect[0], x1: Hs.rect[1], z0: Hs.rect[2], z1: Hs.rect[3] };
  const corners = b => b.ob ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => obWorld(b.ob, i * b.ob.hx, k * b.ob.hz)) : [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]];
  const boxesMeet = (a, b) => {
    const r = rectAnd([a.x0, a.x1, a.z0, a.z1], [b.x0, b.x1, b.z0, b.z1]);
    if (!r || !overlap([a.x0, a.x1, a.z0, a.z1], [b.x0, b.x1, b.z0, b.z1])) return false;
    if (!a.ob && !b.ob) return true;
    return sharedPoints(r, (x, z) => boxHas(a, x, z, -0.05) && boxHas(b, x, z, -0.05), 0.25).length > 0;
  };
  // Houses stand outside the rooms (or free on an open room's floor), on or below the floors they face; an enterable
  // house's rooms lie inside it.
  for (const Hs of L.houses || []) {
    const tag = houseTag(Hs), inner = regions.filter(R => (Hs.rooms || []).includes(R.id)), y = houseBase(Hs, regions), top = y + houseHeight(Hs);
    for (const R of inner) need(within(R.rect, Hs.rect), `${tag}: its room "${R.id}" must lie inside it.`);
    const hb = houseBox(Hs);
    for (const R of regions) {
      if (inner.includes(R) || !overlap(Hs.rect, R.rect) || R.lo - H.slab >= top || R.top <= y || !boxMeets(hb, R)) continue;
      const free = R.kind === 'room' && R.open && Math.abs(R.lo - y) < 0.05 && (R.poly || hb.ob ? corners(hb).every(([x, z]) => inRegion(R, x, z)) : within(Hs.rect, R.rect));
      need(free, `${tag}: overlaps "${R.id}". A house stands outside the rooms, or free on an open room's floor.`);
    }
    const other = (L.houses || []).find(O => O !== Hs && overlap(O.rect, Hs.rect) && boxesMeet(houseBox(O), hb));
    need(!other, `${tag}: overlaps the house at [${other && other.rect.join(', ')}]; houses may touch, not overlap.`);
    // v7.0: a house given its own `y` may stand over a room that lies wholly beneath it (a cellar under a street).
    const faces = houseFaces(Hs, regions).filter(R => !(Hs.y !== undefined && R.top <= y + 0.05));
    need(faces.length > 0 && y <= Math.min(...faces.map(R => R.lo)) + 0.05,
      `${tag}: is off a floor: it must face a room, and stand at or below the lowest floor it faces (its base is at ${y}).`);
  }
  // Props stand on a floor, inside the walls, and out of the way: no doorway, gate, bonfire, ramp end or spawn.
  const spots = [['the start', L.start], ...L.bonfires.flatMap(b => [[`bonfire "${b.id}"`, b], [`bonfire "${b.id}" spawn`, b.spawn]]),
    ...L.gated.flatMap(g => (g.enemies || []).map(m => [`zone "${g.id}" spawn`, m.spawn])),
    ...L.dispersed.flatMap(s => s.behavior === 'patrol' ? s.path.map(x => [`patrol of "${s.enemy}"`, { x, z: s.z }]) : [[`"${s.enemy}" (${s.behavior})`, s]])];
  const doorways = [];   // a strip across each stretch where two regions meet at the same floor height
  for (const R of regions) for (const k of ['n', 'e']) {
    const E = EDGES[k], O_E = EDGES[E.opp], at = R.rect[E.at];
    for (const O of regions) {
      const lo = Math.max(R.rect[E.lo], O.rect[O_E.lo]), hi = Math.min(R.rect[E.hi], O.rect[O_E.hi]);
      if (O === R || Math.abs(O.rect[O_E.at] - at) > eps || hi - lo < eps) continue;
      const m = (lo + hi) / 2, [x, z] = E.along === 'x' ? [m, at] : [at, m];
      if (Math.abs(R.floorAt(x, z) - O.floorAt(x, z)) > 0.05) continue;
      doorways.push({ ids: [R.id, O.id], r: E.along === 'x' ? [lo, hi, at - 1, at + 1] : [at - 1, at + 1, lo, hi] });
    }
  }
  const gateRects = gatedEntries(L).filter(e => e.gate && num(e.gate.x) && num(e.gate.z) && num(e.gate.width)).map(e => {
    const g = e.gate, w = g.width / 2 + 0.5;
    if (g.along !== 'x' && g.along !== 'z') { const b = turnedBox(g.x, g.z, g.along, w, 1.5, 0, 1); return { id: e.id, r: [b.x0, b.x1, b.z0, b.z1] }; }
    return { id: e.id, r: g.along === 'x' ? [g.x - w, g.x + w, g.z - 1.5, g.z + 1.5] : [g.x - 1.5, g.x + 1.5, g.z - w, g.z + w] };
  });
  const rampEnds = regions.filter(R => R.kind === 'ramp').flatMap(R => {
    if (R.src.turn) {   // a turned ramp (pass 241): the bounds of a 1.5 m strip past each end, turned with it
      const r = R.src.rect, cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, c = Math.cos(R.src.turn), s = Math.sin(R.src.turn), hl = (R.axis === 'x' ? r[1] - r[0] : r[3] - r[2]) / 2 + 0.75;
      const hw = (R.axis === 'x' ? r[3] - r[2] : r[1] - r[0]) / 2, a = R.src.turn + (R.axis === 'x' ? 0 : Math.PI / 2);
      return [-1, 1].map(k => { const b = turnedBox(cx + Math.cos(a) * hl * k, cz + Math.sin(a) * hl * k, a, 0.75, hw, 0, 1); return { id: R.id, r: [b.x0, b.x1, b.z0, b.z1] }; });
    }
    const r = R.rect;
    return R.axis === 'x' ? [[r[0] - 1.5, r[0], r[2], r[3]], [r[1], r[1] + 1.5, r[2], r[3]]].map(e => ({ id: R.id, r: e }))
                          : [[r[0], r[1], r[2] - 1.5, r[2]], [r[0], r[1], r[3], r[3] + 1.5]].map(e => ({ id: R.id, r: e }));
  });
  const walls = T.solids.filter(s => ['wall', 'post', 'lintel', 'house', 'block', 'pillar'].includes(s.kind));
  for (const P of L.props || []) {
    const tag = `${where} prop "${P.kind}" at (${P.x}, ${P.z})`;
    if (!onFloor(P.x, P.z, P.y)) { need(false, `${tag}: does not stand on a floor (or stands over a pit).`); continue; }
    const boxes = propBoxes(P, T.floorY(P.x, P.z, P.y)), flat = boxes.map(b => [b.x0, b.x1, b.z0, b.z1]);
    const hits = r => flat.some(f => overlap(f, r));
    const wall = walls.find(s => boxes.some(b => boxesMeet(b, s) && b.y0 < s.y1 - eps && b.y1 > s.y0 + eps));
    need(!wall, `${tag}: cuts into a wall or house (a ${wall && wall.kind} near (${wall && wall.x0.toFixed(1)}, ${wall && wall.z0.toFixed(1)})).`);
    const door = doorways.find(d => hits(d.r));
    need(!door, `${tag}: blocks the doorway between "${door && door.ids[0]}" and "${door && door.ids[1]}".`);
    const gate = gateRects.find(g => hits(g.r));
    need(!gate, `${tag}: blocks gate "${gate && gate.id}".`);
    const end = rampEnds.find(e => hits(e.r));
    need(!end, `${tag}: blocks an end of ramp "${end && end.id}".`);
    const spot = spots.find(([, s]) => s && num(s.x) && num(s.z) && flat.some(f => s.x > f[0] - 0.8 && s.x < f[1] + 0.8 && s.z > f[2] - 0.8 && s.z < f[3] + 0.8));
    need(!spot, `${tag}: stands on a spawn (${spot && spot[0]}).`);
  }
}

// A harbour (PLAN S4, js/sea-dress.js): the sea, the land under the town, decks drawn for `unseen` rooms, ships (one
// may carry a deck room), boats, far islands and clouds. Drawing only, so only its shape is checked off the page.
function validateHarbour(L, where, need, num, visual) {
  const H = L.harbour, tag = `${where} harbour`;
  const rectOk = r => Array.isArray(r) && r.length === 4 && r.every(num) && r[0] < r[1] && r[2] < r[3];
  const hex = v => Number.isInteger(v) && v >= 0 && v <= 0xffffff;
  need(L.layout === 'rooms' && H && typeof H === 'object' && H.sea && num(H.sea.y), `${tag}: only a rooms level has one, with a sea at a height y.`);
  if (!H || !H.sea) return;
  const rooms = new Map((L.rooms || []).map(R => [R.id, R]));
  const shapeOk = l => (rectOk(l.rect) && !('outline' in l) && (!('turn' in l) || num(l.turn))) || (!('rect' in l) && isPoly(l.outline) && l.outline.length >= 3 && l.outline.every(p => p.every(num)));
  need((H.land || []).every(l => l && shapeOk(l) && num(l.top) && l.top > H.sea.y && (l.kind === 'wall' || l.kind === 'rock')), `${tag}: land is a list of { rect (and a turn), or an outline; top above the sea; kind 'wall' or 'rock' }.`);
  need((H.decks || []).every(d => d && rooms.has(d.room) && rooms.get(d.room).unseen === true && rectOk(rooms.get(d.room).rect)), `${tag}: each deck names an unseen room with a rect (turned or not).`);
  const ramps = new Map((L.ramps || []).map(R => [R.id, R]));
  need(!('bridges' in H) || (Array.isArray(H.bridges) && H.bridges.every(b => b && Array.isArray(b.rooms) && b.rooms.length > 0
      && b.rooms.every(id => { const R = rooms.get(id) || ramps.get(id) || {}; return R.unseen === true && rectOk(R.rect); }) && [b.from, b.to].every(p => Array.isArray(p) && p.length === 2 && p.every(num)) && num(b.width) && b.width > 0 && (!('posts' in b) || (Array.isArray(b.posts) && b.posts.length === 2 && b.posts.every(v => typeof v === 'boolean'))))),
    `${tag}: bridges (pass 423) are a list of { rooms: ids of unseen rooms or ramps, from: [x, z], to: [x, z], width, posts: [at from, at to] (true or false) }.`);
  need(!('stacks' in H) || (Array.isArray(H.stacks) && H.stacks.every(t => Array.isArray(t) && t.length === 4 && t.every(num) && t[2] > 0 && t[3] > H.sea.y)),
    `${tag}: stacks (pass 423) are a list of [x, z, r, top], their tops above the sea.`);
  need(!('columns' in H) || (!!H.columns && ['width', 'out', 'drop'].every(k => num(H.columns[k]) && H.columns[k] >= 0) && H.columns.width > 0.3
      && (!('rise' in H.columns) || (num(H.columns.rise) && H.columns.rise >= 0))
      && (!('crowns' in H.columns) || (Array.isArray(H.columns.crowns) && H.columns.crowns.every(id => rooms.has(id) && Array.isArray(rooms.get(id).outline))))),
    `${tag}: columns (pass 427) are { width (over 0.3 m), out, drop, rise? } in m, none negative, and crowns? a list of the ids of rooms with an outline.`);
  need(!('pieces' in H) || (Array.isArray(H.pieces) && H.pieces.every(p => Array.isArray(p) && (p.length === 5 || p.length === 6) && typeof p[0] === 'string' && p.slice(1, 5).every(num) && (p[5] === undefined || (num(p[5]) && p[5] > 0) || (Array.isArray(p[5]) && p[5].length === 3 && p[5].every(k => num(k) && k > 0))))
      && !!H.pieceColors && Object.values(H.pieceColors).every(hex)),
    `${tag}: pieces (pass 427) are a list of [model, x, y, z, yaw, scale? (over 0, or [x, y, z] each over 0: pass 459, a bay stretched to its wall)] with pieceColors { slot: colour }.`);
  if (visual && Array.isArray(H.pieces) && typeof BAKED !== 'undefined') for (const [model] of H.pieces) {
    const slots = Object.keys(BAKED).filter(k => k.startsWith(model + ':')).map(k => k.split('__')[1].split('.')[0]);
    need(slots.length > 0 && slots.every(k => H.pieceColors && hex(H.pieceColors[k])), `${tag}: piece "${model}" is baked (js/baked) and pieceColors paints each of its slots (${slots.join(', ')}).`);
  }
  const ids = new Set();
  for (const S of H.ships || []) {
    need(S && typeof S.id === 'string' && !ids.has(S.id) && Array.isArray(S.at) && S.at.length === 2 && S.at.every(num) && num(S.yaw)
      && ['len', 'beam', 'deck'].every(k => num(S[k]) && S[k] > 0) && S.deck > H.sea.y && (!('room' in S) || (rooms.has(S.room) && rooms.get(S.room).unseen === true)),
      `${tag} ship "${S && S.id}": an id of its own, at [x, z], yaw, len, beam and a deck above the sea; room names an unseen room.`);
    if (S && 'deckTint' in S) need(hex(S.deckTint), `${tag} ship "${S.id}": deckTint (pass 459) is a colour her planks are painted.`);
    if (S && typeof S.id === 'string') ids.add(S.id);
  }
  if (!visual) return;
  const S = H.sea;
  need(['shallow', 'mid', 'deep', 'foam', 'mark'].every(k => hex(S[k])) && num(S.marks) && Array.isArray(S.centre) && S.centre.length === 2 && S.centre.every(num) && num(S.size) && S.size > 0,
    `${tag} sea: shallow, mid, deep, foam and mark colours, marks, centre [x, z] and size.`);
  // (pass 432) the shore is a baked texture since pass 241 (js/sea-dress.js shoreField), not 12 boxes in the shader: the cap only keeps its bake quick
  need((H.land || []).length + (H.decks || []).length <= 80 && (H.ships || []).filter(Sh => !Sh.wreck).length <= 4, `${tag}: at most 80 land and decks (the shore field's bake at load) and 4 ships that are no wreck (the sea's shader sees that many shores; a wreck past them lies with no foam, pass 436).`);
  const NEED = ['wall', 'weed', 'coping', 'rock', 'rock2', 'rock3', 'grass', 'plank', 'plank2', 'plank3', 'dark', 'beam', 'pile', 'bollard', 'post', 'rope',
    'port', 'boat', 'boatSeat', 'wheel', 'island', 'islandTop', 'charred', 'charredWale', 'charredDeck', 'charredSail', 'fireGlow'];
  need(H.colors && typeof H.colors === 'object' && NEED.every(k => hex(H.colors[k])), `${tag}: colors needs a colour for each of ${NEED.join(', ')}.`);
  const pair = v => Array.isArray(v) && v.length === 2 && v.every(num) && v[0] < v[1];
  need(['fade', 'bands'].every(k => !(k in S) || pair(S[k])) && ['foamW', 'markScale'].every(k => !(k in S) || (num(S[k]) && S[k] > 0)) && (!('far' in H) || (num(H.far) && H.far > 0)),
    `${tag} sea: fade and bands as [near, far], foamW and markScale above 0; far above 0.`);
  need((H.decks || []).every(d => (!('piles' in d) || typeof d.piles === 'boolean') && (!('bollards' in d) || (Array.isArray(d.bollards) && d.bollards.every(b => Array.isArray(b) && b.length === 2 && b.every(num))))),
    `${tag}: a deck's piles is true or false, its bollards a list of [x, z].`);
  for (const Sh of H.ships || []) need(['hull', 'wale', 'trim', 'castle', 'sail', 'flag', 'window', 'spar', 'rope'].every(k => hex(Sh[k])) && (!('stripe' in Sh) || hex(Sh.stripe))
    && (!('mast' in Sh) || (num(Sh.mast) && Sh.mast > 4)) && (!('mastAt' in Sh) || (num(Sh.mastAt) && Math.abs(Sh.mastAt) <= 0.4)) && (!('list' in Sh) || (num(Sh.list) && Math.abs(Sh.list) < 0.6)) && (!('burning' in Sh) || typeof Sh.burning === 'boolean')
    && (!('wreck' in Sh) || (Sh.wreck === true && !Sh.burning)) && (!('keel' in Sh) || (Sh.wreck && num(Sh.keel) && Sh.keel > 0)) && (!('pitch' in Sh) || (Sh.wreck && num(Sh.pitch) && Math.abs(Sh.pitch) < 0.6))
    && (!('junk' in Sh) || (Sh.junk === true && !Sh.wreck && !Sh.burning)) && (!('mastX' in Sh) || (Sh.junk && num(Sh.mastX) && Math.abs(Sh.mastX) < Sh.beam * 0.4)),
    `${tag} ship "${Sh.id}": hull, wale, trim, castle, sail, flag, window, spar and rope colours (stripe optional), mast above 4 m, mastAt within 0.4 of the middle, list under 0.6, burning true or false; wreck true (never burning), and only a wreck has keel (m, above 0) and pitch (under 0.6); junk true (no wreck, not burning), and only a junk has mastX (m off her middle line, inside her beam).`);
  for (const k of ['boats', 'islands', 'clouds']) need(!(k in H) || (Array.isArray(H[k]) && H[k].every(a => Array.isArray(a) && a.every(num))), `${tag}: ${k} must be a list of number lists.`);
  need(!('fires' in H) || (Array.isArray(H.fires) && H.fires.every(f => Array.isArray(f) && f.length === 4 && f.every(num) && f[3] > 0)), `${tag}: fires must be a list of [x, z, y, size above 0].`);
}

// A Story frame level (PLAN S2, js/story-run.js): a rooms level with `story` { boss, par, doors, cutscenes }; a zone may
// have a lantern (pass 409, the checkpoints: { x, z, yaw } on a floor, where a death brings the player back; its post
// CONFIG.lantern.ahead m on along the yaw, on a floor within a step of it; the level's `story.lantern` its look); with
// `twoCheckpoints` (pass 266, Aleix: "one checkpoint before the boss always, and only another one in the middle of the
// level") exactly two zones have one, the last of them the zone right before the boss's, the other before it; each door leads to
// another Story level; each cutscene plays at the start or in a trigger, its shots moving between [x, y, z] points.
function validateStoryLevel(L, where, need, num) {
  const St = L.story, tag = `${where} story`;
  const rectOk = r => Array.isArray(r) && r.length === 4 && r.every(num) && r[0] < r[1] && r[2] < r[3];
  const pt = v => Array.isArray(v) && v.length === 3 && v.every(num);
  const ok = L.layout === 'rooms' && !!St && typeof St === 'object';
  need(ok, `${tag}: only a rooms level carries a story block, and every zone lantern needs one.`);
  if (!ok) return;
  const T = terrainFor(L);
  // Level 0's course (pass 313, js/course.js): no boss and no fights, its dummies; the course is the level, won when done.
  if (L.course) need(L.course === true && !('boss' in St) && L.gated.length === 0 && (L.dispersed || []).some(d => d.behavior === 'sparring' && ENEMY_BY_ID[d.enemy] && ENEMY_BY_ID[d.enemy].crackable)
    && Array.isArray(COURSE_STEPS) && COURSE_STEPS.every(s => typeof s.id === 'string' && (!s.lesson || s.lesson in LESSONS) && (s.lesson || (s.title && s.keys && s.text)) && (s.on || s.check || (s.lesson && (LESSONS[s.lesson].on || LESSONS[s.lesson].check)))
      && (!('hurt' in s) || (num(s.hurt) && s.hurt > 0 && s.hurt < 1)) && (!('grey' in s) || (s.grey === true && 'hurt' in s)) && (!('swings' in s) || ['blue', 'red', 'mixed'].includes(s.swings)) && (!('stub' in s) || s.stub === true) && (!('foe' in s) || s.foe === true))
    && (!St.helm || (typeof COURSE_SAIL === 'object' && COURSE_SAIL.title && COURSE_SAIL.keys && typeof COURSE_SAIL.text === 'function')),
    `${tag}: a course level is true, has no boss and no zones, and at least one crackable straw dummy (behavior sparring); each step an id, a lesson or its own title, keys and text, a way to be done, a hurt share in (0, 1), grey true (with a hurt) or left out, swings 'blue', 'red' or 'mixed', stub and foe true or left out.`);
  else need(St.boss in ENEMY_BY_ID && L.gated.some(g => g.enemies.some(m => m.enemy === St.boss)), `${tag}: boss must name an enemy that stands in one of its zones.`);
  if (L.course && Array.isArray(COURSE_STEPS) && COURSE_STEPS.some(s => s.foe)) {   // (pass 422) a step's foe: the level's own, a real foe
    const F = L.courseFoe;
    need(!!F && F.enemy in ENEMY_BY_ID && !TRAINING_DEFS.includes(ENEMY_BY_ID[F.enemy]) && num(F.x) && num(F.z) && num(F.yaw) && Number.isFinite(T.floorY(F.x, F.z, 40)),
      `${tag}: a course step with a foe needs the level's courseFoe { enemy (a foe, not a dummy), x, z (on its floor), yaw }.`);
  }
  if (L.course && Array.isArray(COURSE_STEPS)) {   // (pass 422) each colour a step swings, every dummy of the course has a blow of it
    const wants = c => COURSE_STEPS.some(s => s.swings === c || s.swings === 'mixed');
    for (const d of new Set((L.dispersed || []).filter(d => d.behavior === 'sparring').map(d => ENEMY_BY_ID[d.enemy]).filter(Boolean)))
      need((!wants('blue') || d.attacks.some(a => canParryAttack(a))) && (!wants('red') || d.attacks.some(a => !canParryAttack(a))),
        `${tag}: the course's steps swing blue and red blows; dummy "${d.id}" needs an attack of each colour they swing.`);
  }
  need(St.par && num(St.par.time) && St.par.time > 0 && num(St.par.damage) && St.par.damage > 0, `${tag}: par needs time (s) and damage, both above 0.`);
  // A zone's `why` (pass 234): one line on why its foes stand where they do, drawn on the island's sketch map.
  for (const g of L.gated) need(!('why' in g) || (typeof g.why === 'string' && g.why.trim().length > 0 && g.why.length <= 90), `${tag} zone "${g.id}": why is one line of at most 90 characters.`);
  for (const g of L.gated) need(!('checkpoint' in g), `${tag} zone "${g.id}": checkpoint is no longer a field (pass 409): a zone's lantern is its checkpoint.`);
  for (const g of L.gated) {
    if (!('lantern' in g)) continue;
    const Lt = g.lantern, ok2 = Lt && num(Lt.x) && num(Lt.z) && num(Lt.yaw), fy = ok2 ? T.floorY(Lt.x, Lt.z, Lt.y ?? Infinity) : NaN;
    const A = CONFIG.lantern.ahead, py = ok2 ? T.floorY(Lt.x + Math.sin(Lt.yaw) * A, Lt.z + Math.cos(Lt.yaw) * A, fy + 1) : NaN;
    need(ok2 && Number.isFinite(fy) && Number.isFinite(py) && Math.abs(py - fy) <= 1, `${tag} zone "${g.id}": a lantern needs x, z and yaw on a floor, its post ${A} m on along the yaw on a floor within 1 m of it.`);
  }
  need(!('lantern' in St) || Object.hasOwn(CONFIG.lantern.looks, St.lantern), `${tag}: lantern is one of CONFIG.lantern.looks (${Object.keys(CONFIG.lantern.looks).join(', ')}).`);
  need(!('twoCheckpoints' in St) || St.twoCheckpoints === true, `${tag}: twoCheckpoints is true or left out.`);
  // (pass 400, PLAN S5: "Boss tries rise 2-4 to 3-6") `tries`: the new player's tries at its boss that tools/story-curve.cjs
  // holds it to, [fewest, most]; left out, 1-3 (the first islands').
  need(!('tries' in St) || (Array.isArray(St.tries) && St.tries.length === 2 && St.tries.every(num) && St.tries[0] >= 1 && St.tries[1] >= St.tries[0]),
    `${tag}: tries is [fewest, most] new-player tries at its boss, 1 or more, the most at least the fewest.`);
  // (pass 370) An island's block-out (PLAN S5, docs/story/island-recipe.md step 2): `blockout` true (reached from #dev's
  // Test grounds only, until the campaign sends players there); `views`, the scene-shot stand points (a name, at [x, z] on
  // a floor, look [x, z]).
  const xz = v => Array.isArray(v) && v.length === 2 && v.every(num), onFloor2 = v => xz(v) && Number.isFinite(T.floorY(v[0], v[1]));
  need(!('blockout' in L) || L.blockout === true, `${tag}: blockout is true or left out.`);
  need(!('views' in L) || (Array.isArray(L.views) && L.views.every(v => v && typeof v.name === 'string' && v.name.length > 0 && onFloor2(v.at) && xz(v.look))
    && new Set(L.views.map(v => v.name)).size === L.views.length), `${tag}: views is a list of { name (its own), at: [x, z] on a floor, look: [x, z] }.`);
  if (St.twoCheckpoints) {
    const at = L.gated.map((g, i) => g.lantern ? i : -1).filter(i => i >= 0), boss = L.gated.findIndex(g => g.enemies.some(m => m.enemy === St.boss));
    need(at.length === 2 && boss > 0 && at[1] === boss - 1, `${tag}: exactly two zones have lanterns, the last the zone right before the boss's (zones ${at.map(i => L.gated[i].id).join(', ') || 'none'}).`);
  }
  const F = CONFIG.storyRun.foes;
  need(F && ['damage', 'pace', 'rest', 'health'].every(k => num(F[k]) && F[k] > 0), 'CONFIG.storyRun.foes: damage, pace, rest and health, each above 0.');
  need(!('minPoise' in F) || num(F.minPoise) && F.minPoise > 0, 'CONFIG.storyRun.foes.minPoise: the least poise of a foe in Story, above 0.');
  need(!('minHp' in F) || num(F.minHp) && F.minHp > 0, 'CONFIG.storyRun.foes.minHp: the least health of a foe in Story, above 0.');
  need(num(CONFIG.storyRun.blowCap) && CONFIG.storyRun.blowCap > 0 && CONFIG.storyRun.blowCap <= 1, 'CONFIG.storyRun.blowCap: the most of a full player bar one blow takes in Story, above 0, at most 1.');
  need(Array.isArray(St.doors) && St.doors.length > 0, `${tag}: needs at least one door.`);
  const ids = new Set(), uv = a => Array.isArray(a) && a.length === 2 && a.every(v => num(v) && v >= 0 && v <= 1);
  for (const d of St.doors || []) {
    need(typeof d.id === 'string' && !ids.has(d.id), `${tag}: a door needs its own id.`); ids.add(d.id);
    need(ALL_LEVELS.some(o => o.id === d.to && o.story), `${tag} door "${d.id}": to must name a Story level.`);
    // With a helm (PLAN S4) the doors are the chart's islands: a name and a place on the chart, no frame in the world.
    if (St.helm) need(typeof d.island === 'string' && d.island.trim() && uv(d.at) && !('trigger' in d), `${tag} door "${d.id}": at a helm, an island name and at: [u, v] on the chart (0 to 1), no trigger.`);
    else need(num(d.x) && num(d.z) && num(d.yaw) && Number.isFinite(T.floorY(d.x, d.z)) && rectOk(d.trigger), `${tag} door "${d.id}": needs x, z, yaw on a floor and a trigger rect.`);
  }
  // The helm (js/story-run.js): on a ship of the level's harbour, its trigger on a floor round it; the chart; the sail
  // scene, a cutscene moving that ship `distance` m along her bow.
  for (const k of ['helm', 'chart', 'sail']) need(!(k in St) === !('helm' in St), `${tag}: helm, chart and sail come together.`);
  if (St.helm) {
    const H = St.helm, ship = L.harbour && (L.harbour.ships || []).find(s => s.id === H.ship);
    const zoneOk = a => rectOk(a) || (isPoly(a) && a.every(p => p.every(num)));   // (pass 241) a rect, or a polygon
    need(!!ship && Array.isArray(H.at) && H.at.length === 2 && H.at.every(num) && zoneOk(H.trigger) && inArea(H.trigger, H.at[0], H.at[1])
      && Number.isFinite(T.floorY(H.at[0], H.at[1])), `${tag} helm: ship names a ship of its harbour, at [x, z] on a floor inside a trigger (a rect or a polygon).`);
    // (pass 362) its lit halo's size and the ring pulsed on the deck round the wheel, m (both optional)
    need((!('glow' in H) || (num(H.glow) && H.glow > 0 && H.glow <= 12)) && (!('ring' in H) || (num(H.ring) && H.ring > 0 && H.ring <= 4))
      && (!('beam' in H) || (num(H.beam) && H.beam > 0 && H.beam <= 40)),
      `${tag} helm: glow (the halo, m) in (0, 12], ring (m) in (0, 4] and beam (m tall) in (0, 40].`);
    need(St.chart && St.chart.here && typeof St.chart.here.name === 'string' && uv(St.chart.here.at) && (!('dark' in St.chart) || (Array.isArray(St.chart.dark) && St.chart.dark.every(uv))),
      `${tag} chart: here { name, at: [u, v] } and dark: a list of [u, v], each 0 to 1.`);
    const S = St.sail;
    need(S && typeof S.id === 'string' && !ids.has(S.id) && S.ship === H.ship && num(S.distance) && S.distance > 0 && Array.isArray(S.shots) && S.shots.length > 0
      && S.shots.every(s => num(s.time) && s.time > 0 && pt(s.from) && pt(s.to) && pt(s.look) && (!('lookTo' in s) || pt(s.lookTo))),
      `${tag} sail: an id of its own, the helm's ship, distance above 0 and shots (time > 0, from, to, look as [x, y, z]).`);
    if (S && typeof S.id === 'string') ids.add(S.id);
  }
  // Level 0 (PLAN S4c): `result: false` shows no result screen; `skip` names the Story level the skip goes to.
  if ('result' in St) need(St.result === false, `${tag}: result is false (no result screen) or left out.`);
  if ('skip' in St) need(St.skip !== L.id && ALL_LEVELS.some(o => o.id === St.skip && o.story), `${tag}: skip must name another Story level.`);
  need(Array.isArray(St.cutscenes), `${tag}: cutscenes must be a list.`);
  for (const c of St.cutscenes || []) {
    need(typeof c.id === 'string' && !ids.has(c.id), `${tag}: a cutscene needs its own id.`); ids.add(c.id);
    // (pass 409) or at a lantern's first lighting (`lantern`: the zone id of a lantern of the level)
    need([c.at === 'start' || c.at === 'end', 'trigger' in c, 'lantern' in c].filter(Boolean).length === 1 && (!('trigger' in c) || rectOk(c.trigger) || (isPoly(c.trigger) && c.trigger.every(p => p.every(num))))
      && (!('lantern' in c) || L.gated.some(g => g.id === c.lantern && g.lantern)),
      `${tag} cutscene "${c.id}": plays at 'start', at 'end', in a trigger (a rect or a polygon) or as a lantern of the level is first lit, one of them.`);
    need(!('figures' in c) || (Array.isArray(c.figures) && c.figures.every(f => f && f.enemy in ENEMY_BY_ID && pt(f.at) && num(f.yaw))),
      `${tag} cutscene "${c.id}": figures must be a list of { enemy, at: [x, y, z], yaw }.`);
    // (pass 283) `then` may leave the player where they are (no `at`) and face its `goal`, the objective js/story-goal.js lights.
    const ptN = (v, n) => Array.isArray(v) && v.length === n && v.every(num), T0 = c.then;
    need(!('then' in c) || (T0 && (!('at' in T0) || ptN(T0.at, 2) || ptN(T0.at, 3)) && (!('yaw' in T0) || num(T0.yaw)) && (!('goal' in T0) || ptN(T0.goal, 3))
      && ('yaw' in T0 || 'goal' in T0)),
      `${tag} cutscene "${c.id}": then is { at: [x, z] or [x, z, floor y] (optional), yaw or goal: [x, y, z] }: where the player stands when it ends, and what they face.`);
    need(Array.isArray(c.shots) && c.shots.length > 0 && c.shots.every(s => num(s.time) && s.time > 0 && pt(s.from) && pt(s.to) && pt(s.look) && (!('lookTo' in s) || pt(s.lookTo)) && (!('line' in s) || typeof s.line === 'string')),
      `${tag} cutscene "${c.id}": each shot needs time > 0 and from, to and look as [x, y, z] (lookTo and line optional).`);
    // (pass 341) a shot `around` a zone's first fighter ([side, up, toward the player] m from him), his `fall` played at a
    // share of its speed, a `glideIn` from the shot before (s), a `title`; a closing scene's `delay` (s after the last fight)
    (Array.isArray(c.shots) ? c.shots : []).forEach((s, i) => need(s && (!('around' in s) || L.gated.some(g => g.id === s.around)) && (!('fall' in s) || ('around' in s && num(s.fall) && s.fall > 0 && s.fall <= 1))
      && (!('glideIn' in s) || (i > 0 && num(s.glideIn) && s.glideIn > 0)) && (!('title' in s) || (typeof s.title === 'string' && s.title.length > 0 && s.title.length <= 40)),
      `${tag} cutscene "${c.id}" shot ${i}: around names one of the level's zones; fall (0 to 1) needs around; glideIn (s above 0) not on the first shot; a title of 1 to 40 characters.`));
    need(!('delay' in c) || (c.at === 'end' && num(c.delay) && c.delay >= 0 && c.delay <= 3), `${tag} cutscene "${c.id}": delay (0 to 3 s) only on the closing scene (at 'end').`);
    // (pass 252) `cast`: a zone whose first fighter the shots' `move`s carry (js/story-run.js)
    need(!('cast' in c) || (L.gated.some(g => g.id === c.cast) && c.at !== 'end'), `${tag} cutscene "${c.id}": cast must name one of the level's zones, and play at the start or in a trigger (at the end its fighter would wait for good).`);
    for (const s of c.shots || []) if (s && 'move' in s) {
      const m = s.move;
      need('cast' in c && m && pt(m.from) && pt(m.to) && num(m.yaw) && (!('arc' in m) || (num(m.arc) && m.arc >= 0)) && (!('pose' in m) || ['leap', 'crouch', 'stand'].includes(m.pose)),
        `${tag} cutscene "${c.id}": a shot's move needs the cutscene's cast and from, to ([x, y, z]), yaw, an arc >= 0 and a pose of leap, crouch or stand.`);
    }
  }
  // (pass 389) `chase` (js/story-chase.js): the boss hunts the player between the fights; a shot's `{chase}` is its words.
  need(!(St.cutscenes || []).some(c => (c.shots || []).some(s => s && typeof s.line === 'string' && s.line.includes('{chase}'))) || 'chase' in St,
    `${tag}: a cutscene line's {chase} needs the level's chase.`);
  if ('chase' in St) {
    const C = St.chase || {}, E = ENEMY_BY_ID[C.enemy], HABITS = ['run', 'hide', 'roll', 'jump'], K = CONFIG.chase;
    const areaOk = a => rectOk(a) || (isPoly(a) && a.every(p => p.every(num)));
    const onFloor3 = v => pt(v) && Math.abs(T.floorY(v[0], v[2], v[1] + 1) - v[1]) < 0.6;
    need(K && ['show', 'windup', 'overshoot', 'rushTime', 'reach', 'high', 'knock', 'turn', 'lose', 'hunt', 'sniff', 'fade', 'clear', 'glance', 'told', 'arrive', 'burstFrom', 'burstTime', 'call', 'bound', 'hop', 'boundLen', 'goneAt', 'shakeNear'].every(k => num(K[k]) && K[k] > 0)
      && K.shake && num(K.shake.quake) && K.shake.quake > 0 && Array.isArray(K.shake.land) && K.shake.land.length === 2 && K.shake.land.every(v => num(v) && v > 0) && [K.quakeBurst, K.landBurst].every(b => b && num(b.color) && Number.isInteger(b.count) && b.count > 0 && num(b.speed) && b.speed > 0) && num(K.damage) && K.damage > 0 && K.damage <= 1
      && Number.isInteger(K.prints) && K.prints > 0 && K.glanceBurst && num(K.glanceBurst.color) && Number.isInteger(K.glanceBurst.count) && num(K.glanceBurst.speed),
      'CONFIG.chase: show, windup, overshoot, rushTime, reach, high, knock, turn, lose, hunt, sniff, fade, clear, glance, told, arrive, burstFrom, burstTime, call, bound, hop, boundLen, goneAt and shakeNear above 0; shake { quake, land: [s, amp] } above 0, quakeBurst and landBurst { color, count, speed } (count and speed above 0); damage (a share of the bar) in (0, 1]; prints a whole number above 0; glanceBurst { color, count, speed }.');
    need(!!E && (E.attacks || []).some(a => a.id === C.charge && Array.isArray(a.hits) && a.hits.length > 0), `${tag} chase: enemy names an enemy and charge one of its attacks with hits (the charge is drawn with it).`);
    const B = L.gated.find(g => g.id === C.boss), BD = B && B.enemies[0] && ENEMY_BY_ID[B.enemies[0].enemy];
    need(!!BD, `${tag} chase: boss names one of the level's zones (its fighters wait unseen until the chase is over).`);
    const S = C.stalk;
    need(S && num(S.speed) && S.speed > 0 && num(S.burst) && S.burst > S.speed && num(S.at) && S.at > 0,
      `${tag} chase: stalk is { speed, burst, at }: m/s walking and hunting, m/s charging (above speed), m it charges from.`);
    need(C.learns && typeof C.learns === 'object' && Object.entries(C.learns).every(([h, id]) => HABITS.includes(h) && !!BD && BD.attacks.some(a => a.id === id && a.learns)),
      `${tag} chase: learns maps run, hide, roll or jump to an attack of the boss zone's first fighter that learns (its own \`learns\`).`);
    const R = C.reveal;
    need(!('reveal' in C) || (R && (St.cutscenes || []).some(c => c.id === R.scene && 'trigger' in c) && num(R.at) && R.at >= 0 && num(R.gap) && R.gap > 0),
      `${tag} chase: reveal is { scene: a cutscene of the level played in a trigger, at (s into it), gap (s between caps) }.`);
    const told = C.told;
    need(told && typeof told.line === 'string' && told.line.includes('{habits}') && typeof told.none === 'string' && told.none.length > 0
      && HABITS.every(h => !(h in (C.learns || {})) || (typeof told[h] === 'string' && told[h].length > 0))
      && ['warn', 'glance', 'hidden'].every(k => !(k in told) || (typeof told[k] === 'string' && told[k].length > 0 && told[k].length <= 40)),
      `${tag} chase: told is { line with {habits}, none, the words for each habit it learns, and warn, glance and hidden notices (up to 40 characters) if any }.`);
    need(Array.isArray(C.legs) && C.legs.length > 0, `${tag} chase: legs is a list of at least one.`);
    const legIds = new Set();
    for (const g of C.legs || []) {
      const at = `${tag} chase leg "${g && g.id}"`;
      need(g && typeof g.id === 'string' && !legIds.has(g.id), `${at}: needs an id of its own.`); if (g) legIds.add(g.id);
      if (!g) continue;
      need(g.after === 'start' || L.gated.some(z => z.id === g.after), `${at}: after is 'start' or one of the level's zones (the fight it follows).`);
      need(!('trigger' in g) || areaOk(g.trigger), `${at}: trigger is a rect or a polygon.`);
      need(Array.isArray(g.path) && g.path.length > 0 && g.path.every(onFloor3), `${at}: path is a list of [x, y, z] points, each on a floor.`);
      need(Number.isInteger(g.charges) && g.charges >= 0 && g.charges <= 4, `${at}: charges is a whole number from 0 (a glimpse) to 4.`);
      need(Array.isArray(g.hide) && g.hide.every(h => h && onFloor3(h.at) && num(h.r) && h.r > 0 && h.r <= 6), `${at}: hide is a list of { at: [x, y, z] on a floor, r (m, up to 6) }.`);
      need(!('leave' in g) || pt(g.leave), `${at}: leave is an [x, y, z] point.`);
      need(!('reachScale' in g) || (num(g.reachScale) && g.reachScale > 0 && g.reachScale <= 3), `${at}: reachScale in (0, 3].`);
      need(!('hunt' in g) || (num(g.hunt) && g.hunt > 0 && g.hunt < CONFIG.player.run.speed), `${at}: hunt (its pace hunting you, m/s) above 0 and under the player's run.`);
    }
  }
}

late.register({ get validTurns() { return validTurns; }, set validTurns(v) { validTurns = v; }, get validateData() { return validateData; }, set validateData(v) { validateData = v; }, get validateEffectLight() { return validateEffectLight; }, set validateEffectLight(v) { validateEffectLight = v; }, get validateShowcase() { return validateShowcase; }, set validateShowcase(v) { validateShowcase = v; }, get GATE_STYLES() { return GATE_STYLES; }, get HOUSE_KINDS() { return HOUSE_KINDS; }, get validateZoneMight() { return validateZoneMight; }, set validateZoneMight(v) { validateZoneMight = v; }, get validateLessons() { return validateLessons; }, set validateLessons(v) { validateLessons = v; }, get validateRooms() { return validateRooms; }, set validateRooms(v) { validateRooms = v; }, get validateHarbour() { return validateHarbour; }, set validateHarbour(v) { validateHarbour = v; }, get validateStoryLevel() { return validateStoryLevel; }, set validateStoryLevel(v) { validateStoryLevel = v; } });
export { validTurns, validateData, validateEffectLight, validateShowcase, GATE_STYLES, HOUSE_KINDS, validateZoneMight, validateLessons, validateRooms, validateHarbour, validateStoryLevel };
