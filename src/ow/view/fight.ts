// How a fight reads and lands, on the page: every figure's pose from what the sim says it is doing, the signs and the
// burning outlines that say who is about to strike, and what a landed blow does (hitstop, a short slow motion on an
// Execution, the victim's recoil and flash, sparks, a slash, a ring on the ground, the sound). The player's blade
// leaves a trail.
//
// View code: reads the snapshot and the sim's events, never writes the sim. Allocates nothing per frame.
import * as THREE from 'three';
import type { OwData, Moveset } from '../sim/data.ts';
import type { FoeBuild } from '../sim/foes.ts';
import { FS, PS, SIGN, HEAD, FOE_STRIDE, PROJ_STRIDE, MAX_PROJ, HERO_STRIDE, type WorldEvent } from '../sim/world.ts';
import { Figures, ACT, TELL, SWING, type Look } from './figures.ts';

/** the hero's strike library's poses (tuning strike.moves[].pose) as swings: forehand, backhand, thrust, leap, heavy, spin */
/** an angle into -π..π */
const wrapA = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** the strike library's blows' weight on the page (forehand, backhand, thrust, leap, heavy, spin) */
const STRIKE_WEIGHT = [1, 1, 1.1, 1.3, 1.7, 1.4];
const HERO_SWING = [SWING.SIDE, SWING.SIDE, SWING.THRUST, SWING.LEAP, SWING.OVER, SWING.SPIN];
import { Sparks, FX } from './sparks.ts';
import type { Sfx } from './sfx.ts';

/** A blow's weight on the page: hitstop (s), the victim's recoil, sparks (colour, count, speed), the slash's size. */
const BLOW: Record<string, { stop: number; power: number; spark: [number, number, number]; slash: number; ring: number; sound: Parameters<Sfx['play']>[0] }> = {
  strike: { stop: 0.07, power: 0.85, spark: [0xffb060, 16, 6], slash: 1.8, ring: 0, sound: 'hit' },
  flurry: { stop: 0.035, power: 0.45, spark: [0xffd080, 9, 5], slash: 1.4, ring: 0, sound: 'hit' },
  counter: { stop: 0.11, power: 1.2, spark: [0x6fc4ff, 24, 8], slash: 2.3, ring: 1.4, sound: 'counter' },
  execute: { stop: 0.16, power: 1.6, spark: [0xff4030, 36, 9], slash: 2.8, ring: 2.8, sound: 'execute' },
  ground: { stop: 0.12, power: 1.4, spark: [0xff5a40, 24, 7], slash: 2.2, ring: 2.4, sound: 'execute' },
  blast: { stop: 0.12, power: 1.3, spark: [0xffe0a0, 12, 10], slash: 0, ring: 4.2, sound: 'blast' },
  glance: { stop: 0.03, power: 0.25, spark: [0xffffff, 8, 6], slash: 0.9, ring: 0, sound: 'glance' },
  ally: { stop: 0, power: 0.6, spark: [0xffb060, 8, 4], slash: 1.0, ring: 0, sound: 'hit' },
};

export class FightView {
  private readonly figures: Figures;
  private readonly sparks: Sparks;
  private readonly sfx: Sfx;
  private readonly d: OwData;
  private readonly camera: THREE.Camera;
  readonly looks: (Look | null)[] = [];
  readonly builds: (FoeBuild | null)[] = [];
  readonly captainSlot: boolean[] = [];
  /** each slot's attacks (a boss's are his own draw from the library) */
  private readonly movesOf: (Moveset | null)[] = [];
  private readonly n: number;
  private readonly hero: number;   // the player's figure id; friends follow
  // per slot: where it stood (last snapshot), its run phase, hit flash, last state, last sign
  readonly slotX: Float32Array; readonly slotY: Float32Array; readonly slotZ: Float32Array;
  private readonly prevX: Float32Array; private readonly prevZ: Float32Array;
  private readonly phase: Float32Array; private readonly flashOf: Float32Array;
  private readonly lastSt: Int8Array;
  private readonly yawOf: Float32Array;
  private playerFlash = 0;
  private stopUntil = 0; private slowUntil = 0; private shakeSlot = -1;
  private tellAt = 0;
  /** the sign of a blow coming at the player now: 0 none, 1 blue (counter), 2 red (dodge); the touch buttons glow by it */
  signNear = 0;
  private px = 0; private pz = 0; private pyaw = 0;
  private lastPst = -1;
  private combo = 0;
  private readonly signs: THREE.Sprite[] = [];
  private readonly signMat: THREE.SpriteMaterial[];
  private readonly v3 = new THREE.Vector3(); private readonly v4 = new THREE.Vector3();
  private readonly playerPhase = { v: 0 };
  private readonly friendPhase = new Float32Array(4);
  private frameNo = 0;
  /** The hero's act's progress, set by heroAct. */
  private actP = 0;

  constructor(scene: THREE.Scene, figures: Figures, sparks: Sparks, sfx: Sfx, d: OwData, camera: THREE.Camera) {
    this.figures = figures; this.sparks = sparks; this.sfx = sfx; this.d = d; this.camera = camera;
    this.n = d.tuning.world.maxActive + 1;
    this.hero = this.n;
    const N = this.n;
    this.slotX = new Float32Array(N); this.slotY = new Float32Array(N); this.slotZ = new Float32Array(N);
    this.prevX = new Float32Array(N); this.prevZ = new Float32Array(N);
    this.phase = new Float32Array(N); this.flashOf = new Float32Array(N); this.lastSt = new Int8Array(N).fill(-1); this.yawOf = new Float32Array(N);
    // the signs over heads: a glowing blue lozenge (counter it) and a red spike (dodge it), drawn once to small textures
    const signTex = (rgb: string, spike: boolean) => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d')!, glow = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      glow.addColorStop(0, `rgba(${rgb},0.9)`); glow.addColorStop(0.45, `rgba(${rgb},0.35)`); glow.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = glow; g.fillRect(0, 0, 64, 64);
      g.beginPath();
      if (spike) { g.moveTo(32, 6); g.lineTo(42, 40); g.lineTo(32, 58); g.lineTo(22, 40); } else { g.moveTo(32, 12); g.lineTo(46, 32); g.lineTo(32, 52); g.lineTo(18, 32); }
      g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = `rgb(${rgb})`; g.stroke();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    this.signMat = [new THREE.SpriteMaterial({ map: signTex('80,180,255', false), depthTest: false, fog: false, toneMapped: false, transparent: true }),
      new THREE.SpriteMaterial({ map: signTex('255,70,40', true), depthTest: false, fog: false, toneMapped: false, transparent: true })];
    for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(this.signMat[0]); s.scale.set(0.35, 0.35, 1); s.visible = false; s.renderOrder = 10; scene.add(s); this.signs.push(s); }
  }

  /** How loud and how much a far blow matters: 1 at the camera, 0 at 60 m. */
  private near(slot: number): number { const dx = this.slotX[slot] - this.camera.position.x, dz = this.slotZ[slot] - this.camera.position.z; return Math.max(0, 1 - Math.hypot(dx, dz) / 60); }

  /** The sim's events this view answers (main.ts answers the rest). */
  onEvent(e: WorldEvent, now: number): void {
    switch (e.type) {
      case 'build':
        this.builds[e.slot] = e.build; this.looks[e.slot] = this.figures.look(e.build, e.captain ? 0.6 : 1, e.moves); this.captainSlot[e.slot] = !!e.captain;
        this.movesOf[e.slot] = e.moves || this.d.movesets.get(e.build.moveset)!;
        this.figures.reset(e.slot); this.lastSt[e.slot] = -1; this.flashOf[e.slot] = 0; this.prevX[e.slot] = NaN; break;
      case 'free': this.builds[e.slot] = null; this.looks[e.slot] = null; this.captainSlot[e.slot] = false; break;
      case 'hit': {
        const B = BLOW[e.kind] || BLOW.strike, s = e.slot, L = this.near(s);
        const fin = e.kind === 'strike' && this.strikePose >= 4;
        const x = this.slotX[s], y = this.slotY[s], z = this.slotZ[s];
        const dx = x - this.px, dz = z - this.pz, dl = Math.hypot(dx, dz) || 1;
        // the spot struck: the side of the body facing the player, chest high
        const hx = x - dx / dl * 0.3, hy = y + 1.15 * (this.builds[s]?.scale ?? 1), hz = z - dz / dl * 0.3;
        // each blow of the library lands with its own weight: sparks, recoil and the hitstop grow with it
        const w = e.kind === 'strike' ? STRIKE_WEIGHT[this.strikePose] ?? 1 : 1, k = fin ? 1.5 : w;
        this.sparks.burst(hx, hy, hz, B.spark[0], Math.round(B.spark[1] * k), B.spark[2] * k);
        // a landed blow throws dark grit with the sparks (the Story fights' debris: the hit reads as weight, not light)
        if (e.kind !== 'glance') this.sparks.burst(hx, hy - 0.2, hz, 0x2a1c14, Math.round(B.spark[1] * 0.5 * k), B.spark[2] * 0.6 * k);
        if (B.slash) this.sparks.flash(FX.SLASH, hx, hy, hz, e.kind === 'counter' ? 0xa8dcff : e.kind === 'execute' ? 0xff8060 : 0xfff0d0, B.slash * k, 0.26, (this.combo & 1 ? 0.5 : -0.5) + (e.kind === 'execute' || e.kind === 'ground' ? 1.2 : 0));
        // (the seventh review: "A lands harder: an orange slash arc ... smoke") a wide crescent across the blow, and smoke
        // kicked off the body and the ground
        if (B.slash) {
          const arcCol = e.kind === 'counter' ? 0x5fb4ff : e.kind === 'execute' || e.kind === 'ground' ? 0xff4a28 : e.kind === 'glance' ? 0xc8c8c8 : 0xff6a1c;
          this.sparks.flash(FX.ARC, hx, hy, hz, arcCol, B.slash * 1.35 * k, e.kind === 'execute' ? 0.34 : 0.22, (this.combo & 1 ? 0.7 : -0.7) + (this.combo % 3 === 2 ? Math.PI : 0));
        }
        if (e.kind !== 'glance') {
          const puffs = e.kind === 'flurry' || e.kind === 'ally' ? 1 : e.kind === 'strike' && !fin ? 2 : 4;
          for (let q = 0; q < puffs; q++) {
            // thrown clear of the hit, out past the foe away from the hero, so it marks the blow and never fogs the
            // fight (the eighth review: "grey fog over the knot, not a mark of impact")
            const out = 0.7 + q * 0.45, side = (q & 1 ? 1 : -1) * 0.35 * q;
            const ox = dx / dl * out - dz / dl * side, oz = dz / dl * out + dx / dl * side;
            this.sparks.flash(FX.SMOKE, x + ox, q === 0 ? hy - 0.1 : y + 0.3, z + oz, q === 0 ? 0x8a8278 : 0x9a8c74, (q === 0 ? 1.0 : 1.25) * k, 0.45 + q * 0.1, q * 1.7 + now * 0.001);
          }
        }
        if (B.ring) this.sparks.flash(FX.RING, x, y + 0.06, z, B.spark[0], B.ring, 0.35);
        if (fin) this.sparks.flash(FX.RING, x, y + 0.06, z, 0xffc070, 2.2, 0.28);
        this.flashOf[s] = e.kind === 'glance' ? 0.35 : 1;
        if (this.builds[s]) this.figures.hit(s, dx, dz, this.figYaw(s), B.power * k);
        this.stopUntil = Math.max(this.stopUntil, now + B.stop * (fin ? 1.7 : w) * 1000);
        this.shakeSlot = s;
        if (e.kind === 'execute') this.slowUntil = now + (B.stop * 1000) + 380;
        this.sfx.play(fin ? 'finisher' : e.kind === 'strike' && (this.builds[s]?.parts.armour ?? 'armour-none') !== 'armour-none' ? 'heavy' : B.sound, L);
        break;
      }
      case 'kill': {
        const s = e.slot;
        this.sfx.play('kill', this.near(s)); this.stopUntil = Math.max(this.stopUntil, now + 70);
        for (let q = 0; q < 3; q++) this.sparks.flash(FX.SMOKE, this.slotX[s] + Math.sin(q * 2.1) * 0.5, this.slotY[s] + 0.2, this.slotZ[s] + Math.cos(q * 2.1) * 0.5, 0xa09078, 1.4, 0.8, q * 2.3);
        this.sparks.flash(FX.RING, this.slotX[s], this.slotY[s] + 0.06, this.slotZ[s], 0xfff0d0, 1.8, 0.3);
        break;
      }
      case 'hurt': {
        this.playerFlash = 1; this.sfx.play('hurt');
        const s = e.slot;
        const dx = this.px - (s >= 0 ? this.slotX[s] : this.px - Math.sin(this.pyaw)), dz = this.pz - (s >= 0 ? this.slotZ[s] : this.pz - Math.cos(this.pyaw));
        this.figures.hit(this.hero, dx, dz, this.pyaw, 0.9);
        this.sparks.burst(this.px, 1.2 + (this.slotY[s] || 0), this.pz, 0xff6050, 10, 4);
        this.stopUntil = Math.max(this.stopUntil, now + 60);
        break;
      }
      case 'stun': if (e.outcome === 'reel' || e.outcome === 'down') {
        this.sfx.play('stun', this.near(e.slot)); this.sparks.burst(this.slotX[e.slot], this.slotY[e.slot] + 1.7, this.slotZ[e.slot], 0xfff3a0, 10, 3);
        this.sparks.flash(FX.GLINT, this.slotX[e.slot], this.slotY[e.slot] + 1.9, this.slotZ[e.slot], 0xfff3a0, 0.9, 0.35);
      } break;
      case 'deflect': this.sfx.play('counter', 0.7); break;
      case 'vault': this.sfx.play('whoosh'); break;
    }
  }

  private figYaw(slot: number): number { return this.yawOf[slot]; }

  /** The sim's clock this frame: held during hitstop, slowed for a beat after an Execution. */
  simDt(dt: number, now: number): number { return now < this.stopUntil ? 0 : now < this.slowUntil ? dt * 0.3 : dt; }

  /** Draws every foe in the snapshot and its sign; call between figures.begin and figures.end. */
  drawFoes(S: Float32Array, dt: number, now: number): void {
    this.signNear = 0;
    this.frameNo++;
    const F = this.figures, o = F.o, px = S[1], pz = S[3];
    this.px = px; this.pz = pz; this.pyaw = S[4]; this.combo = S[10];
    const held = now < this.stopUntil;
    let nSign = 0;
    const foes = S[26], cam = this.camera.position;
    for (let i = 0; i < foes; i++) {
      const k = HEAD + i * FOE_STRIDE, slot = S[k], L = this.looks[slot], b = this.builds[slot];
      if (!L || !b) continue;
      const x = S[k + 1], y = S[k + 2], z = S[k + 3], yaw = S[k + 4];
      // its velocity, from where it stood last frame: which way the legs step
      let vx = 0, vz = 0;
      if (dt > 0 && !Number.isNaN(this.prevX[slot])) { vx = (x - this.prevX[slot]) / dt; vz = (z - this.prevZ[slot]) / dt; }
      this.prevX[slot] = x; this.prevZ[slot] = z;
      this.slotX[slot] = x; this.slotY[slot] = y; this.slotZ[slot] = z; this.yawOf[slot] = yaw;
      if (this.flashOf[slot] > 0) this.flashOf[slot] = Math.max(0, this.flashOf[slot] - dt * 6);
      if (Math.abs(x - px) > 140 || Math.abs(z - pz) > 140) continue;
      const st = S[k + 5], t = S[k + 6], sp = S[k + 9], flags = S[k + 10];
      this.phase[slot] += sp * dt * 1.7;
      const ai = S[k + 12], atk = ai >= 0 ? this.movesOf[slot]?.attacks[ai] ?? null : null;
      let act: number = ACT.IDLE, p = 0;
      switch (st) {
        case FS.CIRCLE: case FS.FLEE: case FS.HOME: case FS.IDLE: act = ACT.RUN; break;
        case FS.WINDUP: act = ACT.WINDUP; p = S[k + 11]; break;
        case FS.ACTIVE: act = ACT.STRIKE; p = atk ? t / atk.hits[0].active : 1; break;
        case FS.FOLLOW: act = ACT.FOLLOW; p = atk ? t / Math.max(0.05, atk.hits[0].follow) : 1; break;
        case FS.RECOVER: act = ACT.RECOVER; p = atk ? t / atk.recovery : 1; break;
        case FS.STAGGER: act = ACT.STAGGER; p = t / 0.5; break;
        case FS.STUN: act = ACT.STUN; p = t; break;
        case FS.DOWN: act = ACT.DOWN; p = t; break;
        case FS.DEAD: act = ACT.DEAD; p = t; break;
      }
      const sign = S[k + 8], dCam = Math.hypot(x - cam.x, z - cam.z), dHero = Math.hypot(x - px, z - pz);
      // the tell: a sound as a near foe starts its blow, and a glint on its weapon
      if (st === FS.WINDUP && this.lastSt[slot] !== FS.WINDUP && sign !== SIGN.NONE && dHero < 9 && now - this.tellAt > 90) {
        this.tellAt = now; this.sfx.play(sign === SIGN.RED ? 'tellRed' : 'tell', 1 - dHero / 12);
      }
      if ((st === FS.WINDUP || st === FS.ACTIVE) && sign !== SIGN.NONE && dHero < 7 && (sign === SIGN.RED || this.signNear !== 2)) this.signNear = sign === SIGN.RED ? 2 : 1;
      const startGlint = st === FS.WINDUP && this.lastSt[slot] !== FS.WINDUP && sign !== SIGN.NONE && dCam < 40;
      this.lastSt[slot] = st;
      // draw
      const fwdX = Math.sin(yaw), fwdZ = Math.cos(yaw), spd = Math.hypot(vx, vz);
      o.run = this.phase[slot]; o.speed = Math.min(sp, spd + 0.5); o.strafe = spd > 0.3 ? (vx * fwdZ - vz * fwdX) / spd : 0;
      o.alt = slot; o.flash = this.flashOf[slot]; o.atk = ai;
      // an alerted foe keeps its eyes on the hero
      o.look = flags & 3 && dHero < 14 ? wrapA(Math.atan2(px - x, pz - z) - yaw) : NaN;
      o.sim = dCam < 30;
      o.combat = (flags & 3) !== 0; o.outline = dCam < 24 && st !== FS.DEAD && (o.combat || sign !== SIGN.NONE || this.captainSlot[slot]);
      o.tell = sign !== SIGN.NONE ? (st === FS.WINDUP ? 0.35 + 0.65 * Math.min(1, p) : 1) : 0;
      o.tellKind = sign === SIGN.RED ? TELL.RED : sign === SIGN.BLUE ? TELL.BLUE : this.captainSlot[slot] ? TELL.CAPTAIN : TELL.NONE;
      let sx = x, sz = z;
      if (held && slot === this.shakeSlot) { const j = (this.frameNo & 1 ? 0.035 : -0.035); sx += fwdZ * j; sz -= fwdX * j; }
      F.draw(L, slot, sx, y, sz, yaw, act, p);
      if (startGlint) {
        F.bonePoint('handR', 0, -0.45, 0, this.v3); this.sparks.flash(FX.GLINT, this.v3.x, this.v3.y, this.v3.z, sign === SIGN.RED ? 0xff6040 : 0x9ad8ff, 1.1, 0.3);
      }
      // (the seventh review: "A: a red glow on the wind-up") the body charges with light as the blow gathers, swelling to
      // the swing (short glows laid down every third frame, so it follows the foe)
      if (st === FS.WINDUP && sign !== SIGN.NONE && dCam < 30 && (this.frameNo + slot) % 3 === 0) {
        const sc = this.builds[slot]?.scale ?? 1, g = 0.55 + 0.6 * Math.min(1, p);
        this.sparks.flash(FX.GLOW, x, y + 1.05 * sc, z, sign === SIGN.RED ? 0xff2a10 : 0x3a8cff, (sign === SIGN.RED ? 2.3 : 1.6) * sc * g, 0.16);
      }
      if (sign !== SIGN.NONE && nSign < this.signs.length) {
        F.boneWorld('head', this.v3);
        const s = this.signs[nSign++];
        s.material = this.signMat[sign === SIGN.RED ? 1 : 0]; s.position.set(this.v3.x, this.v3.y + 0.55, this.v3.z); s.visible = true;
        // the sign swells as the blow nears
        const big = (this.captainSlot[slot] ? 0.75 : 0.55) * (st === FS.WINDUP ? 0.8 + 0.4 * Math.min(1, p) : 1.15);
        s.scale.set(big, big, 1);
      }
    }
    for (let i = nSign; i < this.signs.length; i++) this.signs[i].visible = false;
  }

  /** A hero's act from its state and time in it (the player's, and in co-op each friend's); its progress in actP. */
  private heroAct(pst: number, pt: number, dur = 0, hit = 0): number {
    let act: number = ACT.IDLE, p = 0;
    const T = this.d.tuning, sTime = dur > 0 ? dur : T.strike.time, sHit = hit > 0 ? hit : T.strike.hitAt;
    switch (pst) {
      case PS.FREE: case PS.ZIP: act = ACT.RUN; break;
      case PS.STRIKE:
        // the strike's own timing (each blow of the library has its own, quickened by the combo)
        if (pt < sHit) { act = ACT.WINDUP; p = pt / sHit; }
        else if (pt < sHit + 0.07) { act = ACT.STRIKE; p = (pt - sHit) / 0.07; }
        else { act = ACT.FOLLOW; p = Math.min(1, (pt - sHit - 0.07) / Math.max(0.05, sTime - sHit - 0.07)); }
        break;
      case PS.FLURRY:
        if (pt < T.flurry.hitAt) { act = ACT.WINDUP; p = pt / T.flurry.hitAt; } else { act = ACT.STRIKE; p = Math.min(1, (pt - T.flurry.hitAt) / 0.06); }
        break;
      case PS.COUNTER: act = ACT.COUNTER; p = Math.min(1, pt / T.counter.time); break;
      case PS.WHIFF: act = ACT.FOLLOW; p = Math.min(1, pt / 0.3); break;
      case PS.STUN: act = ACT.STRIKE; p = Math.min(1, pt / 0.15); break;
      case PS.GROUND: act = ACT.GROUND; p = pt / T.ground.time; break;
      case PS.DODGE: act = ACT.DODGE; p = pt / T.player.dodge.time; break;
      case PS.VAULT: act = ACT.VAULT; p = pt / T.player.vault.time; break;
      case PS.EXECUTE: act = ACT.EXECUTE; p = pt / T.execute.time; break;
      case PS.BLAST: act = ACT.BLAST; p = pt / 0.6; break;
      case PS.HURT: case PS.GLANCE: act = ACT.HURT; p = pt / 0.4; break;
      case PS.DEAD: act = ACT.DEAD; p = pt; break;
      case PS.SAIL: act = ACT.SAIL; break;
    }
    this.actP = p;
    return act;
  }

  private ghostT = 0;
  /** the hero's strike under way (its pose in the library), for the finisher's weight */
  private strikePose = 0;

  /** Draws the player (and co-op friends), aboard at the helm or ashore, and the blade's trail. */
  drawHeroes(S: Float32Array, dt: number, playerLook: Look, friendLooks: Look[], ship: { x: number; z: number; yaw: number; bob: number }): void {
    const F = this.figures, o = F.o, pst = S[5], pt = S[6], sailing = pst === PS.SAIL;
    const act = this.heroAct(pst, pt, S[25], S[37]), p = this.actP, pspeed = S[19];
    this.strikePose = S[36];
    this.playerPhase.v += pspeed * dt * 1.6;
    // in a fight when a foe that is after the player is near
    let combat = false;
    for (let i = 0, n = S[26]; i < n && !combat; i++) { const k = HEAD + i * FOE_STRIDE; if (S[k + 5] !== FS.DEAD && S[k + 10] & 2 && Math.abs(S[k + 1] - S[1]) < 12 && Math.abs(S[k + 3] - S[3]) < 12) combat = true; }
    o.run = this.playerPhase.v; o.speed = pspeed; o.strafe = 0; o.alt = S[10]; o.flash = this.playerFlash * 0.6;
    // the head finds his target, or the nearest foe after him
    {
      let tx = NaN, tz = NaN, best = 64;
      const ts = S[18];
      if (ts >= 0 && this.looks[ts]) { tx = this.slotX[ts]; tz = this.slotZ[ts]; }
      else if (combat) for (let i = 0, n = S[26]; i < n; i++) {
        const k = HEAD + i * FOE_STRIDE; if (S[k + 5] === FS.DEAD || !(S[k + 10] & 2)) continue;
        const d2 = (S[k + 1] - S[1]) ** 2 + (S[k + 3] - S[3]) ** 2; if (d2 < best) { best = d2; tx = S[k + 1]; tz = S[k + 3]; }
      }
      o.look = sailing || Number.isNaN(tx) ? NaN : wrapA(Math.atan2(tx - S[1], tz - S[3]) - S[4]);
    }
    // the strike library's blow: its swing, and forehand or backhand
    if (pst === PS.STRIKE) { const sp = S[36]; o.swing = HERO_SWING[sp] ?? SWING.SIDE; o.alt = sp === 1 ? 1 : 0; }
    o.tell = 0; o.tellKind = TELL.NONE; o.combat = combat; o.outline = true; o.sim = true;
    if (sailing) {
      const hx = ship.x - Math.sin(ship.yaw) * 4.2, hz = ship.z - Math.cos(ship.yaw) * 4.2;
      o.speed = 0; o.combat = false;
      F.draw(playerLook, this.hero, hx, 2.3 + ship.bob, hz, ship.yaw, act, p);
      o.swing = -1; o.look = NaN;
    } else {
      F.draw(playerLook, this.hero, S[1], S[2], S[3], S[4], act, p);
      o.swing = -1; o.look = NaN;
      F.ghostAnchor(S[1], S[3]);
      // afterimages on the moves that travel: a vault over a foe, an evade, a blow closing in, a counter, an Execution
      const travel = pst === PS.VAULT || pst === PS.DODGE || pst === PS.ZIP || ((pst === PS.STRIKE || pst === PS.FLURRY) && pspeed > 3) || pst === PS.COUNTER || pst === PS.EXECUTE;
      this.ghostT -= dt;
      if (travel && this.ghostT <= 0) {
        this.ghostT = 0.045;
        F.afterimage(playerLook, pst === PS.COUNTER ? 0x7fc8ff : pst === PS.EXECUTE ? 0xff7a50 : 0xffe6b8);
      }
    }
    // the blade's trail while it cuts
    // only the cut itself, not the wind-up or the return
    const cutting = act === ACT.STRIKE || act === ACT.FOLLOW && p < 0.6 || act === ACT.COUNTER && p > 0.3 && p < 0.85
      || (act === ACT.EXECUTE || act === ACT.GROUND) && p > 0.48 && p < 0.7;
    if (act === ACT.WINDUP || (act === ACT.COUNTER && p <= 0.3)) this.sparks.cut();
    if (cutting) {
      F.bonePoint('handR', 0, -0.15, 0, this.v3); F.bonePoint('handR', 0, -0.78, 0, this.v4);
      this.sparks.blade(true, this.v3.x, this.v3.y, this.v3.z, this.v4.x, this.v4.y, this.v4.z, pst === PS.COUNTER ? 0x8fd0ff : pst === PS.EXECUTE || pst === PS.GROUND ? 0xff7a50 : 0xffe2b0);
    } else this.sparks.blade(false, 0, 0, 0, 0, 0, 0);
    if (this.playerFlash > 0) this.playerFlash = Math.max(0, this.playerFlash - dt * 5);
    // the player's own sounds: a swing as a blow starts, a whoosh for a dodge
    if (pst !== this.lastPst) {
      if (pst === PS.STRIKE || pst === PS.FLURRY || pst === PS.GROUND || pst === PS.EXECUTE || pst === PS.COUNTER) this.sfx.play('swing');
      else if (pst === PS.DODGE) this.sfx.play('whoosh', 0.7);
      this.lastPst = pst;
    }
    // the other heroes (co-op): aboard, at the ship's rail; ashore, where they stand
    const hk = HEAD + this.d.tuning.world.maxActive * FOE_STRIDE + MAX_PROJ * PROJ_STRIDE;
    for (let i = 0; i < S[hk]; i++) {
      const k = hk + 1 + i * HERO_STRIDE, hi = S[k], hst = S[k + 5], fa = this.heroAct(hst, S[k + 6]), L = friendLooks[(hi - 1 + 3) % 3];
      this.friendPhase[i] += S[k + 8] * dt * 1.6;
      o.run = this.friendPhase[i]; o.speed = S[k + 8]; o.alt = 0; o.flash = 0; o.combat = false; o.outline = true;
      const id = this.hero + 1 + i;
      if (hst === PS.SAIL) { const side = i % 2 ? 1 : -1; o.speed = 0; F.draw(L, id, ship.x + Math.cos(ship.yaw) * side * 1.4, 2.3 + ship.bob, ship.z - Math.sin(ship.yaw) * side * 1.4, ship.yaw, fa, this.actP); }
      else F.draw(L, id, S[k + 1], S[k + 2], S[k + 3], S[k + 4], fa, this.actP);
    }
  }
}
