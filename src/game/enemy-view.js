// How a foe is drawn: its pose each frame (the attack's keys, flinch, stagger, death, the tells and tints) and its idle
// personality. Drawing only: it reads the simulation (src/game/enemy.js) and keeps only drawing clocks of its own
// (holdH/holdC, the held wind-up's creep). Installed on Enemy's prototype here, so the class keeps the simulation.
import * as THREE from 'three';
import { angDiff, canParryHit, clamp, ease, lerp } from './helpers.js';
import { CONFIG } from './config.js';
import { ANIM_SETTINGS } from './data/animations.js';
import { ES, HAFT_HELD, IDLE_BLEND, PHASE } from './states.js';
import { IDLE_STYLES, lookup } from './registries.js';
import { phaseSpan, poseAttackKeys } from './attack-anim.js';
import { deathPose, downPose, flinchPose, poseAttack, stunReelPose } from './character.js';
import { FoeMoves } from './foe-moves.js';
import { Enemy, areaHit } from './enemy.js';
import { late } from './late.js';

let heavyColor = null;   // a heavy's wind-up tint (CONFIG.VISUALS.heavyTell), made on first use: the server draws nothing
let finishColor = null;   // a Finishing Blow's red flash on the held foe (pass 103), made on first use

class EnemyView {
  // Idle personality layered on top of the base pose, weighted by how idle the enemy is.
  idleLayer(r, ctx, w) {
    if (w <= 0.001) return;
    const t = ctx.t * this.tempo + this.seed;
    // Head turns toward the player now and then.
    const look = ease((Math.sin(t * 0.37) - 0.2) * 1.5);
    const rel = angDiff(Math.atan2(ctx.px - this.x, ctx.pz - this.z), this.yaw);
    r.head.rotation.y += clamp(rel, -1.0, 1.0) * look * w;
    lookup(IDLE_STYLES, this.def.idle || 'none', 'idle style', 'none')(r, t, w);
  }

  // A held wind-up's drawn clock (pass 115, a hit's `hold.creep`): through the hold the body keeps creeping on through its
  // wind-up at `creep` times its pace (slowing to it over CONFIG.enemy.holdCreep.slow s), never frozen; after the hold the
  // rest of the wind-up is drawn over the time left, so the strike lands on the frame it always did. Without `creep` a held
  // wind-up is drawn perfectly still. Drawing only: the hold, the hitbox and the strike's timing are the simulation's.
  // holdH / holdC: seconds held so far and seconds of wind-up crept (cleared with each new hit, and on any client before the
  // hold point); dt is 0 through a hit-pause, as the player's visual clocks.
  creepTime(W, wt, dt) {
    const tH = W.startup * W.hold.at, C = CONFIG.enemy.holdCreep;
    if (!(this.holdLeft > 0) && this.stateTime < tH) { this.holdH = this.holdC = 0; return wt; }   // not there yet: reset
    if (this.holdLeft > 0 || (this.holdH > 0 && wt <= tH)) {   // (the hold's last step leaves the clock at tH once more)
      const rate = W.hold.creep + (1 - W.hold.creep) * Math.max(0, 1 - (this.holdH || 0) / C.slow);
      this.holdH = (this.holdH || 0) + dt; this.holdC = Math.min((this.holdC || 0) + rate * dt, (W.startup - tH) * C.cap);
      return tH + this.holdC;
    }
    const c = this.holdC || 0, left = W.startup - tH;
    return tH + c + (wt - tH) * (left - c) / left;
  }

  pose(tt, ctx) {
    const r = this.rig, d = this.def, E = CONFIG.enemy;
    r.reset(); r.setOpacity(1); r.root.visible = true;
    let warn = 0, glint = -1, heavy = 0;
    const a = this.attack;
    if (this.kneel > 0 && this.alive() && this.state !== ES.EXECUTED) {   // knelt by the Bell of Waking: down over 0.4 s, head bowed, up in the last 0.4 s
      const k = ease(clamp((this.kneelFor - this.kneel) / 0.4, 0, 1)) * ease(clamp(this.kneel / 0.4, 0, 1));
      r.kneel(k); r.lean(0.4 * k); r.head.rotation.x = 0.6 * k;
      r.armR.rotation.x = lerp(-0.4, 0.3, k); r.armL.rotation.x = lerp(-0.1, 0.4, k); r.weapon.rotation.x = lerp(0.5, 1.6, k);
    } else switch (this.state) {
      case ES.CHASE: case ES.PATROL: case ES.RETURN: case ES.SEARCH: r.walk(this.walkPhase, 0.5); r.weightLean(this.vx, this.vz, ctx.yaw, ctx.dt); break;
      case ES.LURK:
        r.crouch(0.38); r.tip.rotation.x = 0.3; r.armL.rotation.x = -0.9; r.armR.rotation.x = -0.7; break;
      case ES.LEAP: r.legL.rotation.x = -0.9; r.kneeL.rotation.x = 1.2; r.legR.rotation.x = 0.4; r.kneeR.rotation.x = 0.6; r.armR.rotation.x = -2.2; r.armL.rotation.x = -1.2; r.tip.rotation.x = 0.3; break;
      case ES.DORMANT: r.tip.rotation.x = -Math.PI / 2; r.armL.rotation.x = r.armR.rotation.x = -0.3; break;
      case ES.RISE: {
        const p = ease(tt / FoeMoves.riseTime(this));
        if (this.def.moves && this.def.moves.hide && this.def.moves.hide.as === 'buried') { r.crouch(0.5 * (1 - p)); r.armL.rotation.x = r.armR.rotation.x = -2.4 * (1 - p); break; }   // bursts up out of the floor, arms first
        r.tip.rotation.x = -Math.PI / 2 * (1 - p); r.legL.rotation.x = -1.2 * Math.sin(p * Math.PI);
        r.kneeL.rotation.x = 1.6 * Math.sin(p * Math.PI); r.armR.rotation.x = lerp(-0.3, -0.4, p); break;
      }
      case ES.WINDUP: case ES.ACTIVE: case ES.RECOVER: {
        // A ground area hit's wind-up (CONFIG.area): the body rises into its pose over the first `held` of it, then holds
        // there, trembling, until it lands, so the strike's moment reads from the body as well as from the floor.
        const W = this.state === ES.WINDUP ? a.hits[this.hitIndex] : null, held = W && !W.burrow && areaHit(a, this.hitIndex);
        const wt = held ? Math.min(W.startup, tt / CONFIG.area.held) : tt;
        if (a.pose) {   // four-phase key poses (js/attack-anim.js) on the attack's own clock
          const at = phaseSpan(a, this.state === ES.WINDUP ? 'windup' : this.state === ES.ACTIVE ? 'active' : 'recovery', this.hitIndex)[0] + (W && W.hold && W.hold.creep ? this.creepTime(W, wt, late.Game.hitstop > 0 ? 0 : Math.min(ctx.dt || 0, 0.1)) : wt);
          glint = poseAttackKeys(r, a, at);
        } else if (this.state === ES.WINDUP) poseAttack(r, a, PHASE.STARTUP, wt / W.startup, this.hitIndex);
        else if (this.state === ES.ACTIVE) poseAttack(r, a, PHASE.ACTIVE, tt / a.hits[this.hitIndex].active, this.hitIndex);
        else poseAttack(r, a, PHASE.RECOVERY, tt / a.recovery, this.hitIndex);
        if (held && wt >= W.startup) {   // the hold's tremble (small and fast; no flash)
          const k = clamp((tt - W.startup * CONFIG.area.held) / 0.15, 0, 1);
          r.spin.rotation.z += Math.sin(tt * 38) * 0.025 * k; r.tip.rotation.x += Math.sin(tt * 31) * 0.015 * k;
        }
        // (pass 453, Batman parity) a blue glow shows exactly while the counter key turns the blow (counterOpen: a boss's from
        // `lead` s before his strike, the one rule the counter reads); a red one through the wind-up, faded in
        if (a.hits[this.hitIndex].echo) { /* an echo's tell is the gilt's own (js/gilt-echo.js) */ }
        else if (canParryHit(a, this.hitIndex)) warn = late.counterOpen(this, late.counterWide(typeof late.Game !== 'undefined' ? late.Game.player : null)) ? 1 : 0;
        else if (this.state === ES.WINDUP) warn = clamp(tt / CONFIG.fx.windupGlowTime, 0, 1);
        if (this.state === ES.WINDUP && a.heavy) heavy = clamp(tt / Math.max(a.hits[this.hitIndex].startup, 0.01), 0, 1);   // pass 96: the body warms through a heavy's wind-up
        break;
      }
      case ES.HURT: flinchPose(r, false, tt / (this.flinchFor || d.flinchTime), tt, this.hitK || 1); break;
      case ES.STAGGER: if (this.gildedFor > 0) flinchPose(r, true, 0.2, 0.12);   // (pass 433) a gilded statue: its pose held (js/gilt.js)
        else if (this.downFor > 0) downPose(r, tt, this.downFor);   // (pass 391) downed by a bell's toll
        else if (this.stunFor > 0) stunReelPose(r, tt, this.stunFor, typeof late.reducedMotion === 'function' && late.reducedMotion());   // (pass 438) the stun: thrown back, then dazed
        else flinchPose(r, true, tt / d.staggerTime, tt);
        break;
      case ES.PARRIED: if (this.panicking && tt >= d.panic.after) {   // (S4) running, on fire: arms flung up and flailing, head back
        r.walk(this.walkPhase, 1); r.lean(0.25); r.head.rotation.x = -0.45 + Math.sin(tt * 17) * 0.12;
        r.armR.rotation.set(-2.7 + Math.sin(tt * 15) * 0.45, 0, -0.35); r.armL.rotation.set(-2.6 + Math.sin(tt * 15 + 2) * 0.45, 0, 0.35);
        break;
      } else {
        // Parried: the weapon flung up and wide, the torso thrown back over a stumbling back foot, wide open (riposte
        // window), then a slow haul back to guard.
        const k = ease(clamp(tt / 0.12, 0, 1)) * (1 - ease((tt - d.parriedTime * 0.6) / (d.parriedTime * 0.4)));
        r.tip.rotation.x = -0.5 * k; r.spin.rotation.y = 0.8 * k; r.spin.rotation.z = Math.sin(tt * 7) * 0.09 * k; r.crouch(0.12 * k);
        r.legR.rotation.x += 0.55 * k; r.kneeR.rotation.x += 0.4 * k; r.legL.rotation.x -= 0.25 * k;
        r.armR.rotation.set(lerp(-0.4, -2.8, k), 0, -1.1 * k); r.armL.rotation.set(lerp(-0.1, 0.6, k), 0, 0.6 * k); r.head.rotation.x = -0.4 * k; break;
      }
      case ES.PHASE: {   // sinks to a knee, head bowed, then rises as the new bar fills
        const T = d.transition || CONFIG.enemy.transition, k = ease(clamp(tt / 0.6, 0, 1)) * (1 - ease(clamp((tt - T * 0.62) / (T * 0.3), 0, 1)));
        r.kneel(k); r.lean(0.35 * k); r.head.rotation.x = 0.55 * k;
        r.armR.rotation.x = lerp(-0.4, 0.25, k); r.weapon.rotation.x = lerp(0.5, 1.5, k);
        r.spin.rotation.z = Math.sin(tt * 3) * 0.03 * k; break;
      }
      case ES.RETREAT: {   // staggers to a knee, then crouches and springs; airborne it tucks; on the wall it stands tall
        const R = this.boss.retreat, t1 = R.kneel, t2 = t1 + this.retreatHop, t3 = t2 + R.wait;
        if (tt < t1) { const k = ease(clamp(tt / 0.4, 0, 1)); r.kneel(k * (1 - ease(clamp((tt - t1 + 0.35) / 0.35, 0, 1)) * 0.5)); r.lean(0.4 * k); r.head.rotation.x = 0.5 * k; r.armR.rotation.x = lerp(-0.4, 0.1, k); }
        else if (tt < t2 || tt >= t3) { r.legL.rotation.x = -1.1; r.kneeL.rotation.x = 1.4; r.legR.rotation.x = 0.5; r.kneeR.rotation.x = 0.9; r.armR.rotation.x = -1.6; r.armL.rotation.x = -1.0; r.tip.rotation.x = 0.35; }
        else { r.head.rotation.x = -0.15; r.armR.rotation.x = -0.25; r.weapon.rotation.x = 0.9; }
        if (tt >= t3) r.setOpacity(1 - clamp((tt - t3) / R.fly, 0, 1));   // fades as it drops out of sight beyond the wall
        break;
      }
      case ES.EXECUTED: late.executedPose(r, this, tt); break;   // js/finisher.js
      case ES.GONE: r.setOpacity(0); r.root.visible = false; break;
      case ES.DEAD: { const fade = d.deathFade || E.deathFade; deathPose(r, tt, fade); r.root.visible = tt < fade; break; }
    }
    if (this.guarding()) {   // shield held up in front: a model's own `guardArm` (pass 55), or the old raised arm
      if (r.guardArm) for (const b in r.guardArm) { const g = r.guardArm[b], bone = r.bones ? r.bones[b] : r[b]; if (bone) bone.rotation.set(g[0], g[1], g[2]); }
      else { r.armL.rotation.x = -0.75; r.armL.rotation.z = -0.25; }
    }
    // Blend idle personality in and out so aggro never pops.
    r.idleW += ((IDLE_BLEND[this.state] || 0) - r.idleW) * (1 - Math.exp(-CONFIG.fx.idleBlendRate * ctx.dt));
    if (this.alive() && this.state !== ES.DORMANT && !this.training) this.idleLayer(r, ctx, r.idleW);
    if (this.recoil > 0) {
      const k = Math.sin(this.recoil * Math.PI) * CONFIG.fx.recoilLean * (this.recoilK || 1);
      r.tip.rotation.x += this.recoilF * k; r.tip.rotation.z += this.recoilS * k * 0.8;
      // A counter's flinch (pass 312b, the judges: "no flinch where the counter lands"): the chest twists off the cut and
      // the head snaps back, as big as the recoil.
      if (this.recoilK > 1) { if (r.chest) r.chest.rotation.y += this.recoilS * k * 0.9; r.head.rotation.x -= k * 0.6; }
    }
    // Turning (tracking the player): the feet lead, the hips and then the chest follow a beat behind.
    if (r.lastYaw !== null && ctx.dt > 0 && this.alive()) {
      const L = ANIM_SETTINGS.turnLag, w = angDiff(ctx.yaw, r.lastYaw) / ctx.dt;
      r.spin.rotation.y -= clamp(w * L.spin, -L.max, L.max);
      if (r.chest) r.chest.rotation.y -= clamp(w * (L.chest - L.spin), -L.max, L.max);
    }
    if (r.anim) r.anim.update(this, tt, ctx, glint);   // a modelled body's secondary motion (js/animator.js), visual only
    r.applyLag(ctx.yaw, Math.hypot(this.vx, this.vz), ctx.dt);
    if (r.grip) {   // a two-handed haft (pass 53): held as the key poses say while she stands, walks and fights; let go to the old pose when thrown about
      r.haftW += ((HAFT_HELD[this.state] ? 1 : 0) - r.haftW) * (1 - Math.exp(-CONFIG.fx.haftBlendRate * ctx.dt));
      r.floorY = this.leaping ? -Infinity : r.root.position.y; r.holdHaft(r.haftW);   // (pass 239) the floor a `weaponFloor` head rests on (the drawn body's, Rig.place); none in a leap's air
    }
    r.setWarning(warn, canParryHit(a, this.hitIndex) ? late.WARN_COLOR : late.ROLL_ONLY_COLOR, warn > 0 && a.hits[this.hitIndex].tell || null);   // blue: a counter turns it; red: none does (this hit; its `signal`, pass 408); on the shield, claw or foot when that strikes
    if (r.edgeTell) r.warnGlow.scale.setScalar(r.edgeTell.size * (1 + heavy * CONFIG.VISUALS.heavyTell.edge));   // (pass 113) a heavy's tell grows on the edge instead of warming the body
    const told = r.tellsGrow && warn > 0 && r.tellGlows[a.hits[this.hitIndex].tell];   // (pass 133) ...or on the claw, hoof or antlers that strike
    if (told) told.scale.setScalar(told.userData.size * (1 + heavy * CONFIG.VISUALS.heavyTell.edge));
    // Held in a Finishing Blow (pass 103): dark in the stopped time, a red flash as the cuts open (js/finisher-fx.js).
    if (this.state === ES.EXECUTED && this.exec) r.setTint((finishColor || (finishColor = new THREE.Color())).setHex(ANIM_SETTINGS.finisherFx.burst.color), this.exec.impact ? this.crack * this.crack * ANIM_SETTINGS.finisherFx.burst.tint : 0);
    // A guard crack's own light is its cracks (js/finisher-fx.js). Pass 312: the body only warms, briefly (it was a gold
    // flood of 1.6 that hid the blow that cracked it, the judges' "dash strike hidden under flashes").
    else if (this.crack > 0) r.setTint(late.CRACK_COLOR, this.crack * this.crack * (this.cracks > 0 ? 0.3 : 0.7));
    else if (heavy > this.tint && !r.edgeTell && !told) r.setTint(heavyColor || (heavyColor = new THREE.Color(CONFIG.VISUALS.heavyTell.color)), heavy * heavy * CONFIG.VISUALS.heavyTell.tint);   // a heavy coming: it will stagger
    else r.setTint(late.HIT_COLOR, this.tint * 0.8 * late.styleLab.hitFlash, true);   // the style's share of it (js/data/styles.js)
    if (r.hum) { const R = this.def.resonance, f = R && this.alive() ? Math.min(1, this.resonance / R.max) : 0;   // pass 68: his bronze glows as the blows fill it
      r.hum.opacity = f * f * (0.75 + 0.25 * Math.sin(ctx.t * (6 + 10 * f))); }
  }
}

for (const k of ['idleLayer', 'creepTime', 'pose']) Enemy.prototype[k] = EnemyView.prototype[k];
