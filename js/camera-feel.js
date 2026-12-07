'use strict';
// ============================================================================
// Camera feel: small springy camera motions that answer the player's actions (drawing only)
// ============================================================================
// A swing nudges the view forward, a roll widens it a little and dips, a blow taken knocks it away from the attacker
// with a slight roll, a parry or a heavy hit punches in, landings dip, moving sideways leans the horizon a hair, a
// legendary ability's power hits the view as hard as it looks, a rare's less.
// It offsets the drawn camera after Game.render places it, so it never touches Game.cam, aim or movement. Every
// motion is a critically damped spring (CONFIG.camera.feel), never a shake. The "Camera motion" option scales the drawn
// offsets from 0% (none) to 100% (as designed); the springs themselves run the same, so a change takes effect smoothly.
const cameraFeel = (() => {
  const F = CONFIG.camera.feel, w = F.omega, keys = ['x', 'y', 'z', 'roll', 'fov'];
  const pos = { x: 0, y: 0, z: 0, roll: 0, fov: 0 }, vel = { x: 0, y: 0, z: 0, roll: 0, fov: 0 }, goal = { x: 0, y: 0, z: 0, roll: 0, fov: 0 };
  const right = new THREE.Vector3(), up = new THREE.Vector3(), fwd = new THREE.Vector3();
  let prevState = null, owner = null, wasOn = true;
  // The drawn share of every motion: the option's 0..1, and none while reduced motion is asked for (reducedMotion()).
  const scale = () => reducedMotion() ? 0 : cameraScale();
  const enabled = () => scale() > 0;
  // An impulse that peaks near `amount` (a critically damped spring kicked at rest peaks at v0 / (w e)).
  const kick = (k, amount) => { if (enabled()) vel[k] += amount * w * Math.E; };
  // A world direction in the camera's own frame (right, forward), flattened. Written to `lc` (no array per call: this runs every frame).
  const lc = { x: 0, z: 0 };
  const local = (dx, dz) => { const l = Math.hypot(dx, dz) || 1; lc.x = (dx * right.x + dz * right.z) / l; lc.z = (dx * fwd.x + dz * fwd.z) / l; return lc; };
  const isPlayer = b => b && b === Game.player;
  const heavy = a => a && (a.feel === 'heavy' || a.charge);   // charged heavies, or attacks that opt in (jumpHeavy)

  // A counter (a riposte's blow, pass 92): its swing kicks like a heavy's and the view punches in as it starts.
  const counter = b => !!(b && b.payload && b.payload.riposte);
  events.on('attackPhase', d => {
    if (!isPlayer(d.actor) || d.phase !== PHASE.ACTIVE) return;
    const C = counter(d.actor), H = heavy(d.attack) || C;
    kick('z', H ? F.heavy : F.swing);
    kick('roll', (d.hitIndex % 2 ? -1 : 1) * F.swingRoll * (H ? 1.6 : 1));
    if (H) kick('y', -F.heavyDip);
    if (C) kick('fov', F.counterFov);
    if (d.attack.flashStep) kick('z', F.flashPush);   // a flash step: the view surges after the body (pass 95)
  });
  events.on('strike', d => {
    if (isPlayer(d.target) && d.rooted) kick('fov', F.hurtFov * 0.5);   // Iron Root: planted, the view stays with the body
    else if (isPlayer(d.target)) {   // knocked away from the blow
      const k = clamp((d.strike.damage || 10) / F.hurtRef, 0.3, 1.4) * (d.blocked || d.plated ? F.blockMul : 1);
      if (d.attacker) local(d.target.x - d.attacker.x, d.target.z - d.attacker.z); else { lc.x = 0; lc.z = -1; }
      const lx = lc.x, lz = lc.z;
      kick('x', lx * F.hurtPush * k); kick('z', lz * F.hurtPush * k);
      kick('roll', (lx >= 0 ? -1 : 1) * F.hurtRoll * k); kick('fov', F.hurtFov * k);
    } else if (isPlayer(d.attacker) && !d.blocked) {   // a heavy, a finisher or a counter landing punches in (pass 92), and any big blow
      const big = d.strike.riposte || (d.strike.charge > 0) || heavy(d.attacker.attack);
      if (d.strike.riposte) {   // a counter landing (pass 95): a hard punch in and a swing of the view with the cut
        const a = d.attacker.attack, rising = a && a.cut && a.cut.kind === 'arc';
        kick('fov', F.counterHitFov); kick('roll', (rising ? 1 : -1) * F.counterRoll);
        if (rising) kick('y', F.counterSwing); else kick('x', F.counterSwing);
      } else if (big || (d.strike.damage || 0) >= F.punchFrom) kick('fov', big ? F.heavyHitFov : F.hitFov);
      if (big) kick('y', -F.heavyDip * 0.6);
    }
  });
  events.on('parry', d => { if (d.player && !isPlayer(d.player)) return; kick('fov', F.parryFov); kick('z', F.parryPush); });
  events.on('postureBreak', () => kick('fov', F.breakFov));
  events.on('execution', d => { if (!d.player || isPlayer(d.player)) kick('fov', F.executeFov); });
  events.on('land', d => { if (!d.player || isPlayer(d.player)) kick('y', -F.landDip * 1.5); });
  events.on('fallDamage', d => { if (isPlayer(d.body)) kick('y', -F.landDip * 1.3); });
  events.on('bossPhase', () => kick('fov', F.phaseFov));
  events.on('seized', d => { if (isPlayer(d.body)) { kick('fov', F.hurtFov); kick('y', F.landDip * 2); } });   // a boss's hand closing on you (pass 72)
  events.on('struggle', d => { if (isPlayer(d.body)) kick('roll', (Math.random() < 0.5 ? -1 : 1) * F.hurtRoll); });
  // A power: in full for its holder, less the further off it is for everyone else. A bolt's, a twin's or a striking summon's
  // blow kicks as itself (`strike`, `echo`, `bite`), a summon drawing the boss as `draw`.
  const LATE_KICK = { stitch: 1, iai: 2 };
  const ULT_KICKS = new Set(['dragon', 'quake', 'beam', 'iceLotus', 'tempest', 'greatWave', 'skyBlade', 'phoenix', 'blackStar', 'inkWorld', 'worldCut', 'colossus', 'legion', 'scarfBlade', 'oathShield', 'seven', 'bellToll']);
  events.on('abilityPower', d => {
    if (ABILITY_BY_ID[d.power] && ABILITY_BY_ID[d.power].rarity === 'common') return;   // commons never move the camera
    if (d.end || d.flight || (d.then === 'flurry' && d.strike)) return;   // a fireball kicks where it lands, not as it flies   // a flurry's thrusts are too many to kick; a cut-short power is still
    // Shadow Stitch kicks at its first spike, Quick Draw at its split, never at the press (the stance is still).
    const late = LATE_KICK[d.then];
    if (late !== undefined && (d.strike || 0) !== late) return;
    // Batch 11: no kick a peck, an arrow or an owl's mark (too many, or too quiet); a hawk's dive kicks as it lands (`stoop`).
    if (d.strike && (d.then === 'crows' || d.then === 'archer' || d.then === 'owl' || (d.then === 'hawk' && !d.land))) return;
    // Batch 12: no kick a ronin's cut, a squeeze, a puppet's blow or a mantis's cut; a bear's swipe kicks as it lands
    // (`maul`); a ronin kicks as `draw` on its deflect (`parry`), not as it starts drawing.
    if (d.strike && (d.then === 'ronin' || d.then === 'serpent' || d.then === 'puppet' || d.then === 'mantis' || (d.then === 'bear' && !d.land))) return;
    if (d.draw && d.then === 'ronin') return;
    // Batch 13: the crown's ring bolts kick as `spark`, its last as the crown closing (`boltCrown`); the cage kicks as it
    // closes (its call), never a cut; Storm King's call is the heavy's own kick.
    if (d.then === 'bladeCage' && d.strike) return;
    if (d.then === 'boltCrown') {
      if (!d.strike) return;
      const C = F.powers[d.v && d.strike >= d.v.strikes ? 'boltCrown' : 'spark'], p = Game.player, k = !p ? 0 : isPlayer(d.body) ? 1 : clamp(1 - Math.hypot(p.x - d.x, p.z - d.z) / F.powerNear, 0, 1);
      if (k > 0) { kick('fov', C[0] * k); kick('y', -C[1] * k); }
      return;
    }
    // Batch 15 (Ultimates I): each kicks once, as it lands, never with every burn or tick. Thunder Call at the call
    // and its first bite (`strike`); Cataclysm as it bursts; the Lance as the pillar lands; the Lotus at its first petal
    // and as it shatters (`lotusBreak`); Tempest at the call, then each small bolt (every 4th tick) as `spark`.
    if (ULT_KICKS.has(d.then)) {
      const n = d.strike || 0, last = d.v && d.v.time && d.v.every ? Math.round(d.v.time / d.v.every) : 0;
      const name = d.then === 'dragon' ? (n === 0 ? 'dragon' : n === 1 ? 'strike' : null)
        : d.then === 'quake' ? (n ? 'quake' : null)
        : d.then === 'beam' ? (n === 1 ? 'beam' : null)
        : d.then === 'iceLotus' ? (n === 1 ? 'iceLotus' : n === last ? 'lotusBreak' : null)
        // Batch 16: the Wave as it crashes, the Blade as it lands, the Phoenix at its last pass, the Star pulling in as it
        // arrives (`starPull`) and kicking out as it implodes.
        : d.then === 'greatWave' ? (n ? 'greatWave' : null)
        : d.then === 'skyBlade' ? (n ? 'skyBlade' : null)
        : d.then === 'phoenix' ? (n && d.v && n === d.v.strikes ? 'phoenix' : null)
        : d.then === 'blackStar' ? (n === 1 ? 'starPull' : n === 2 ? 'blackStar' : null)
        // Batch 17: the ink world pulls in as it is cast and each echo kicks as `echo`; Severance only at its snap (the
        // stillness first is the point); the giant as it rises and at its swing; the legion at its first rank's blow,
        // then two rumbles in the stampede.
        : d.then === 'inkWorld' ? (n ? 'echo' : 'inkWorld')
        : d.then === 'worldCut' ? (n ? 'worldCut' : null)
        : d.then === 'colossus' ? (n ? 'colossus' : 'colossusRise')
        : d.then === 'legion' ? (n === 1 ? 'legion' : n === 9 || n === 16 ? 'legionRumble' : null)
        // Batch 18 (Story's four): the scarf as its line opens; the oath shield as it blooms (each turned blow keeps the
        // deflect's own feel); the Seven only at their blow all together; the Bell pulls in at its first toll, kicks at the shatter.
        : d.then === 'scarfBlade' ? (n ? 'scarfBlade' : null)
        : d.then === 'oathShield' ? (n ? null : 'oathShield')
        : d.then === 'seven' ? (d.draw ? 'draw' : n === CONFIG.abilities.summons.seven.count + 2 ? 'seven' : null)
        : d.then === 'bellToll' ? (n === 1 ? 'bellCall' : n === 2 ? 'bellToll' : null)
        : n === 0 ? 'tempest' : n % 4 === 0 ? 'spark' : null;
      const C = name && F.powers[name], p = Game.player;
      if (!C || !p) return;
      const k = isPlayer(d.body) ? 1 : clamp(1 - Math.hypot(p.x - d.x, p.z - d.z) / F.powerNear, 0, 1);
      if (k > 0) { kick('fov', C[0] * k); kick('y', -C[1] * k); }
      return;
    }
    // Batch 14: Fourfold never kicks (the Ultimate is the moment); a lightning line kicks only when it cut a boss; a shade
    // host kicks at its first clone only, and its clones' blows never (three would shake the view).
    if (d.then === 'refillKeys' || (d.then === 'lightningDash' && (d.strike || !d.boss)) || (d.then === 'shadeClone' && (d.strike || !d.first))) return;
    const P = F.powers[late !== undefined ? d.then : d.draw || d.parry ? 'draw' : d.then === 'hawk' && d.land ? 'stoop' : d.then === 'bear' && d.land ? 'maul' : d.strike ? (d.then === 'twin' || d.then === 'ghostBlade' ? 'echo' : SUMMON_STRIKERS.has(d.then) ? 'bite' : 'strike') : d.then], p = Game.player;
    if (!P || !p) return;
    const k = isPlayer(d.body) ? 1 : clamp(1 - Math.hypot(p.x - d.x, p.z - d.z) / F.powerNear, 0, 1);
    if (k > 0) { kick('fov', P[0] * k); kick('y', -P[1] * k); }
  });
  events.on('lastChance', d => { if (isPlayer(d.body)) { const P = F.powers.undying; kick('fov', P[0]); kick('y', -P[1]); } });   // (pass 458) a boss's killing blow held: the kneel's kick
  events.on('abilityPerk', d => {
    if (!isPlayer(d.body)) return;
    if (d.saved) { const P = F.powers.undying; kick('fov', P[0]); kick('y', -P[1]); return; }   // Unbroken holding a killing blow: wide, with the kneel
    if (!COMMON_PERKS.has(d.perk) && !RARE_QUIET_PERKS.has(d.perk)) kick('fov', F.perkFov);
  });   // a rare acting: a small punch in (a common is drawn alone)

  Game.renderHooks.unshift((game) => {   // first of the hooks: effects drawn after it see the moved camera
    const dt = game.renderDt;
    const p = game.player;
    if (owner !== p) {
      owner = p; prevState = p && p.state;
      for (const k of keys) pos[k] = vel[k] = goal[k] = 0;
    }
    if (typeof multiplayer !== 'undefined' && multiplayer.spectating) {
      // The shared camera already includes its owner's effects. Clear personal
      // springs so an old kick cannot resume after the next team attempt.
      for (const k of keys) pos[k] = vel[k] = goal[k] = 0;
      prevState = p && p.state;
      wasOn = false;
      return;
    }
    if (!enabled()) {
      if (wasOn) { for (const k of keys) pos[k] = vel[k] = goal[k] = 0; wasOn = false; }
      { const fov = CONFIG.camera.fov + ((game.cam && game.cam.fovAdd) || 0); if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); } }   // (pass 429) the play camera's own widening holds with the feel off
      prevState = p && p.state;
      return;
    }
    wasOn = true;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion); fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    // state changes: a roll begins (wider, lower), a fall ends (a small dip)
    if (p && p.state !== prevState) {
      if (p.state === PS.ROLL) { kick('fov', F.rollFov); kick('y', -F.rollDip); }
      if ((prevState === PS.FALL || prevState === PS.JUMP) && p.state !== PS.JUMP_ATTACK) kick('y', -F.landDip * 0.5);
      prevState = p.state;
    }
    // held motions: moving sideways leans the horizon, moving at all opens the view a touch
    if (p && p.alive()) {
      local(p.vx, p.vz);
      const sp = Math.hypot(p.vx, p.vz), k = clamp(sp / F.moveRef, 0, 1);
      goal.roll = -lc.x * k * F.strafeRoll; goal.fov = k * F.moveFov * Math.max(0, lc.z * 0.5 + 0.5);
    } else goal.roll = goal.fov = 0;
    const decay = Math.exp(-w * dt);
    for (const k of keys) {   // exact critically damped solution: the same response at every display rate
      const offset = pos[k] - goal[k], impulse = vel[k] + w * offset;
      pos[k] = goal[k] + (offset + impulse * dt) * decay;
      vel[k] = (vel[k] - w * impulse * dt) * decay;
    }
    const s = scale();   // the drawn share of the springs (0 < s <= 1 here): linear, so 50% is exactly half the offsets
    camera.position.addScaledVector(right, pos.x * s).addScaledVector(up, pos.y * s).addScaledVector(fwd, pos.z * s);
    camera.rotateZ(clamp(pos.roll, -F.maxRoll, F.maxRoll) * s);
    const fov = CONFIG.camera.fov + ((game.cam && game.cam.fovAdd) || 0) + clamp(pos.fov, -F.maxFov, F.maxFov) * s;   // (pass 429) fovAdd: the play camera's widening in a tight fight (js/game-view.js placeBoom)
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
  });
  return { state: () => ({ ...pos }) };
})();
