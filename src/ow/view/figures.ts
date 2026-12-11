// Every humanoid on screen (foes, the captain, the player) drawn from the one shared skeleton: each part's pieces hang
// on its bones, and every piece mesh is one InstancedMesh, so 300 foes cost a draw call per piece mesh, not per foe.
//
// How a figure reads in a crowd (2026-12-08 rewrite; the first figures were flat-lit, unlined and posed by snapping
// from one hard-coded pose to the next):
// - Toon shading (three steps of sun) with a rim light, creased normals (round where the mesh is round, hard at its
//   edges), and an inked outline (an inverted hull) on every figure near the camera. The outline is the tell: it burns
//   blue (counter it) or red (dodge it) while a foe winds up, brighter and thicker as the blow nears, so the one about
//   to hit you stands out of a crowd at a glance.
// - Poses are keyed: each act is a few key poses (ready, coil, contact, follow-through) eased between, and every change
//   of act blends from where the figure was over a short time, so nothing pops. On top: a spring that throws the body
//   back when a blow lands, a short visual recoil away from the blow, a combat stance, strafing legs, breathing, and
//   feet kept on the ground from the legs' angles.
//
// View code: reads the sim, never writes it. Allocates nothing per frame.
import * as THREE from 'three';
import { toCreasedNormals, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { OwData, Slot, ClothSpec } from '../sim/data.ts';
import { Cloth } from './cloth.ts';
import type { FoeBuild } from '../sim/foes.ts';

/** What a figure is doing, as the pose reads it. */
export const ACT = { IDLE: 0, RUN: 1, WINDUP: 2, STRIKE: 3, RECOVER: 4, STAGGER: 5, STUN: 6, DOWN: 7, DEAD: 8, COUNTER: 9, DODGE: 10, VAULT: 11, EXECUTE: 12, BLAST: 13, HURT: 14, SAIL: 15, WHIFF: 16, FOLLOW: 17, GROUND: 18 } as const;
/** A weapon's swing. */
export const SWING = { SIDE: 0, OVER: 1, THRUST: 2, THROW: 3, LEAP: 5, SPIN: 6, STOMP: 7, ROAR: 8 } as const;
/** A library attack's `pose` (bosses.json) as a swing. */
const POSE_SWING: Record<string, number> = { side: SWING.SIDE, over: SWING.OVER, thrust: SWING.THRUST, throw: SWING.THROW, leap: SWING.LEAP, spin: SWING.SPIN, stomp: SWING.STOMP, roar: SWING.ROAR };
/** The outline's colour: ink, a blue tell, a red tell, a captain's. */
export const TELL = { NONE: 0, BLUE: 1, RED: 2, CAPTAIN: 3 } as const;

export interface Look { pieces: Int32Array; bones: Int32Array; colors: Float32Array; scale: THREE.Vector3; swing: number;
  /** per attack (a boss's library attacks): its swing, or -1 for the weapon's */
  swings: Int8Array;
  /** its cloth: the kinds (Figures.cloth's), and each one's colour */
  cloth: Int16Array; clothCol: Float32Array }

/** What draw() reads besides where and what: set the fields, then call draw (one object, reused: no allocation). */
export interface DrawOpts {
  /** The run cycle's phase (radians), the speed (m/s) and how much of it is sideways (-1 left .. 1 right). */
  run: number; speed: number; strafe: number;
  /** Which swing of a combo (alternates forehand and backhand). */
  alt: number;
  /** A hit's white flash, 0..1. */
  flash: number;
  /** The outline's tell, 0..1, and its colour (TELL). */
  tell: number; tellKind: number;
  /** In a fight (the guard up), or walking about. */
  combat: boolean;
  /** Near enough the camera to ink. */
  outline: boolean;
  /** the attack under way (its index in the figure's moveset), or -1 */
  atk: number;
  /** Near enough the camera to simulate its cloth. */
  sim: boolean;
}

const SWING_OF: Record<string, number> = { blade: SWING.SIDE, heavy: SWING.OVER, reach: SWING.THRUST, thrown: SWING.THROW };
const WHITE_HOT = new THREE.Color(2.2, 2.0, 1.8);
const GHOSTS = 8, GHOST_LIFE = 0.28;

/** The baked cloth's own colour (tools/blender/ow_parts.py, CLOTH), under the region's tint. */
const CLOTH_RGB = [0.92, 0.9, 0.84];
const INK = new THREE.Color(0.045, 0.035, 0.03);
const TELL_COL = [INK, new THREE.Color(0.3, 0.72, 1.0), new THREE.Color(1.0, 0.18, 0.06), new THREE.Color(0.32, 0.22, 0.06)];

// ---- key poses ------------------------------------------------------------------------------------------------------
// A pose: bone → [x, y, z] (radians, Euler YXZ, from rest: arms hanging, standing). Signs: x < 0 swings a limb forward
// (an arm raised in front), x > 0 back; a shin's x > 0 bends the knee; spine x > 0 leans forward; y > 0 turns toward
// the figure's left; armR z < 0 lifts the right arm out to the side, z > 0 across the chest (armL mirrored). The hand
// carries the weapon along the forearm: handR x < 0 tips it up and forward.
// Root channels: lift (m), pitch (lean, +forward), roll, yaw (whole-body turn), fwd (a step along the facing, m).
type Bones = Record<string, [number, number, number]>;
interface KeyPose { b: Bones; lift?: number; pitch?: number; roll?: number; yaw?: number; fwd?: number }

const STAND: KeyPose = { b: { armL: [-0.05, 0, 0.1], armR: [-0.05, 0, -0.1], foreL: [-0.25, 0, 0], foreR: [-0.35, 0, 0], handR: [-0.4, 0, 0] } };
const GUARD: KeyPose = { b: {   // the fighting stance: knees bent, weapon up and forward, off hand guarding
  spine: [0.14, -0.3, 0], chest: [0.05, -0.1, 0], head: [-0.12, 0.38, 0],
  armR: [-0.5, 0, -0.35], foreR: [-1.0, 0, 0], handR: [-0.75, 0, 0],
  armL: [-0.45, 0, 0.35], foreL: [-1.25, 0, 0],
  legL: [-0.5, 0, 0.12], shinL: [0.55, 0, 0], legR: [0.25, 0, -0.14], shinR: [0.5, 0, 0] }, yaw: 0.25 };

// blade (and the player's cutlass): a forehand sweep from the right, a backhand from the left
const BLADE = {
  coil: { b: { spine: [-0.08, -0.65, 0.05], chest: [0, -0.3, 0], head: [-0.05, 0.8, 0],
    armR: [-2.0, 0, -1.2], foreR: [-0.7, 0, 0], handR: [-0.3, 0, 0], armL: [-1.1, 0, 0.45], foreL: [-0.5, 0, 0],
    legL: [-0.55, 0, 0.12], shinL: [0.5, 0, 0], legR: [0.4, 0, -0.15], shinR: [0.65, 0, 0] }, pitch: -0.1, yaw: -0.2 } as KeyPose,
  hit: { b: { spine: [0.28, 0.1, 0], chest: [0.05, 0.05, 0], head: [-0.2, -0.1, 0],
    armR: [-1.5, 0, 0.3], foreR: [-0.1, 0, 0], handR: [-1.0, 0, 0], armL: [-0.3, 0, 0.7], foreL: [-1.3, 0, 0],
    legL: [-0.9, 0, 0.1], shinL: [0.85, 0, 0], legR: [0.55, 0, -0.1], shinR: [0.25, 0, 0] }, pitch: 0.12, fwd: 0.3 } as KeyPose,
  through: { b: { spine: [0.24, 0.7, 0], chest: [0.05, 0.35, 0], head: [-0.15, -0.8, 0],
    armR: [-1.05, 0, 0.95], foreR: [-0.55, 0, 0], handR: [-0.7, 0, 0], armL: [-0.2, 0, 0.6], foreL: [-1.1, 0, 0],
    legL: [-0.85, 0, 0.1], shinL: [0.8, 0, 0], legR: [0.5, 0, -0.1], shinR: [0.3, 0, 0] }, pitch: 0.1, fwd: 0.3, yaw: 0.1 } as KeyPose,
  coilB: { b: { spine: [-0.05, 0.65, 0], chest: [0, 0.3, 0], head: [-0.05, -0.8, 0],
    armR: [-1.35, 0, 1.25], foreR: [-1.3, 0, 0], handR: [-0.2, 0, 0], armL: [-0.3, 0, 0.5], foreL: [-1.0, 0, 0],
    legL: [-0.4, 0, 0.12], shinL: [0.55, 0, 0], legR: [0.35, 0, -0.15], shinR: [0.6, 0, 0] }, pitch: -0.06, yaw: 0.2 } as KeyPose,
  hitB: { b: { spine: [0.26, -0.1, 0], chest: [0.05, -0.05, 0], head: [-0.2, 0.1, 0],
    armR: [-1.5, 0, -0.3], foreR: [-0.05, 0, 0], handR: [-1.0, 0, 0], armL: [-0.4, 0, 0.3], foreL: [-1.2, 0, 0],
    legL: [-0.85, 0, 0.1], shinL: [0.8, 0, 0], legR: [0.5, 0, -0.1], shinR: [0.25, 0, 0] }, pitch: 0.12, fwd: 0.3 } as KeyPose,
  throughB: { b: { spine: [0.22, -0.7, 0], chest: [0.05, -0.35, 0], head: [-0.15, 0.8, 0],
    armR: [-1.0, 0, -1.2], foreR: [-0.3, 0, 0], handR: [-0.6, 0, 0], armL: [-0.3, 0, 0.3], foreL: [-1.0, 0, 0],
    legL: [-0.8, 0, 0.1], shinL: [0.75, 0, 0], legR: [0.5, 0, -0.1], shinR: [0.3, 0, 0] }, pitch: 0.1, fwd: 0.3, yaw: -0.1 } as KeyPose,
};
// heavy (axe, club): both hands high behind the head, then down through the target into the ground
const OVER = {
  coil: { b: { spine: [-0.35, -0.2, 0], chest: [-0.25, 0, 0], head: [0.25, 0.2, 0],
    armR: [-3.0, 0, -0.25], foreR: [-0.9, 0, 0], handR: [-0.2, 0, 0], armL: [-2.9, 0, 0.35], foreL: [-1.0, 0, 0],
    legL: [-0.5, 0, 0.2], shinL: [0.4, 0, 0], legR: [0.35, 0, -0.2], shinR: [0.55, 0, 0] }, pitch: -0.18 } as KeyPose,
  hit: { b: { spine: [0.6, 0, 0], chest: [0.3, 0, 0], head: [-0.5, 0, 0],
    armR: [-1.35, 0, 0.15], foreR: [-0.1, 0, 0], handR: [-0.7, 0, 0], armL: [-1.35, 0, -0.15], foreL: [-0.1, 0, 0],
    legL: [-1.0, 0, 0.15], shinL: [1.0, 0, 0], legR: [0.6, 0, -0.15], shinR: [0.3, 0, 0] }, pitch: 0.2, fwd: 0.35 } as KeyPose,
  through: { b: { spine: [0.75, 0.1, 0], chest: [0.3, 0, 0], head: [-0.6, 0, 0],
    armR: [-0.7, 0, 0.1], foreR: [-0.15, 0, 0], handR: [-0.9, 0, 0], armL: [-0.75, 0, -0.1], foreL: [-0.15, 0, 0],
    legL: [-1.05, 0, 0.15], shinL: [1.05, 0, 0], legR: [0.6, 0, -0.15], shinR: [0.35, 0, 0] }, pitch: 0.22, fwd: 0.35 } as KeyPose,
};
// reach (spear): pulled back at the hip, then a full lunge
const THRUST = {
  coil: { b: { spine: [-0.05, -0.75, 0], chest: [0, -0.3, 0], head: [-0.05, 0.95, 0],
    armR: [0.1, 0, -0.35], foreR: [-1.65, 0, 0], handR: [0, 0, 0], armL: [-1.25, 0, 0.3], foreL: [-0.4, 0, 0],
    legL: [-0.55, 0, 0.15], shinL: [0.45, 0, 0], legR: [0.45, 0, -0.15], shinR: [0.7, 0, 0] }, pitch: -0.12, yaw: -0.15 } as KeyPose,
  hit: { b: { spine: [0.3, 0.35, 0], chest: [0.1, 0.15, 0], head: [-0.3, -0.45, 0],
    armR: [-1.5, 0, 0.1], foreR: [-0.05, 0, 0], handR: [0, 0, 0], armL: [-0.3, 0, 0.6], foreL: [-1.0, 0, 0],
    legL: [-1.0, 0, 0.1], shinL: [0.9, 0, 0], legR: [0.7, 0, -0.1], shinR: [0.15, 0, 0] }, pitch: 0.2, fwd: 0.55 } as KeyPose,
  through: { b: { spine: [0.32, 0.4, 0], chest: [0.1, 0.15, 0], head: [-0.3, -0.5, 0],
    armR: [-1.45, 0, 0.15], foreR: [-0.1, 0, 0], handR: [-0.1, 0, 0], armL: [-0.3, 0, 0.6], foreL: [-1.0, 0, 0],
    legL: [-1.0, 0, 0.1], shinL: [0.9, 0, 0], legR: [0.7, 0, -0.1], shinR: [0.15, 0, 0] }, pitch: 0.2, fwd: 0.55 } as KeyPose,
};
// thrown (javelins): cocked over the shoulder, the off hand aiming, then the throw
const THROW = {
  coil: { b: { spine: [-0.25, -0.8, 0], chest: [-0.1, -0.3, 0], head: [0, 1.0, 0],
    armR: [-2.6, 0, -0.6], foreR: [-0.3, 0, 0], handR: [1.9, 0, 0], armL: [-1.5, 0, 0.1], foreL: [-0.1, 0, 0],
    legL: [-0.45, 0, 0.2], shinL: [0.35, 0, 0], legR: [0.45, 0, -0.2], shinR: [0.6, 0, 0] }, pitch: -0.15, yaw: -0.3 } as KeyPose,
  hit: { b: { spine: [0.35, 0.5, 0], chest: [0.1, 0.2, 0], head: [-0.3, -0.6, 0],
    armR: [-1.6, 0, 0.3], foreR: [-0.1, 0, 0], handR: [0.4, 0, 0], armL: [-0.2, 0, 0.6], foreL: [-1.0, 0, 0],
    legL: [-0.85, 0, 0.15], shinL: [0.8, 0, 0], legR: [0.5, 0, -0.15], shinR: [0.25, 0, 0] }, pitch: 0.18, fwd: 0.25 } as KeyPose,
  through: { b: { spine: [0.45, 0.7, 0], chest: [0.15, 0.25, 0], head: [-0.35, -0.8, 0],
    armR: [-0.7, 0, 0.6], foreR: [-0.2, 0, 0], handR: [0.2, 0, 0], armL: [-0.1, 0, 0.5], foreL: [-0.9, 0, 0],
    legL: [-0.85, 0, 0.15], shinL: [0.8, 0, 0], legR: [0.5, 0, -0.15], shinR: [0.25, 0, 0] }, pitch: 0.2, fwd: 0.25 } as KeyPose,
};
const PARRY: KeyPose = { b: { spine: [-0.1, 0.45, 0], chest: [0, 0.2, 0], head: [-0.05, -0.5, 0],
  armR: [-1.9, 0, 0.75], foreR: [-0.9, 0, 0], handR: [-0.1, 0, 0.9], armL: [-0.4, 0, 0.5], foreL: [-1.3, 0, 0],
  legL: [-0.2, 0, 0.12], shinL: [0.6, 0, 0], legR: [0.55, 0, -0.15], shinR: [0.55, 0, 0] }, pitch: -0.12, fwd: -0.15 };
const RECOIL: KeyPose = { b: { spine: [-0.45, 0.35, 0.1], chest: [-0.3, 0.2, 0], head: [-0.55, -0.3, 0.2],
  armR: [-0.3, 0, -0.75], foreR: [-0.4, 0, 0], handR: [0.5, 0, 0], armL: [-0.4, 0, 0.75], foreL: [-0.5, 0, 0],
  legL: [-0.5, 0, 0.15], shinL: [0.4, 0, 0], legR: [0.45, 0, -0.1], shinR: [0.7, 0, 0] }, pitch: -0.2, fwd: -0.25 };
const DAZED: KeyPose = { b: { spine: [0.35, 0, 0], chest: [0.2, 0, 0], head: [0.6, 0, 0],
  armR: [0.15, 0, -0.15], foreR: [-0.15, 0, 0], handR: [0.3, 0, 0], armL: [0.15, 0, 0.15], foreL: [-0.1, 0, 0],
  legL: [-0.35, 0, 0.1], shinL: [0.75, 0, 0], legR: [0.05, 0, -0.12], shinR: [0.8, 0, 0] } };
const FALLEN: KeyPose = { b: { spine: [-0.2, 0, 0], chest: [-0.1, 0, 0], head: [-0.35, 0.5, 0],
  armR: [-2.4, 0, -0.9], foreR: [-0.4, 0, 0], armL: [-2.6, 0, 0.7], foreL: [-0.6, 0, 0],
  legL: [-0.5, 0, 0.12], shinL: [0.9, 0, 0], legR: [-0.15, 0, -0.1], shinR: [0.2, 0, 0] }, pitch: -1.5, lift: 0.08, fwd: -0.15 };
const LEAP: KeyPose = { b: { spine: [-0.35, 0, 0], chest: [-0.2, 0, 0], head: [0.2, 0, 0],
  armR: [-3.05, 0, -0.2], foreR: [-0.8, 0, 0], handR: [0.2, 0, 0], armL: [-3.0, 0, 0.3], foreL: [-0.9, 0, 0],
  legL: [-1.4, 0, 0.1], shinL: [1.9, 0, 0], legR: [-0.3, 0, -0.1], shinR: [1.6, 0, 0] }, pitch: -0.2, lift: 0.65, fwd: 0.4 };
const SLAM: KeyPose = { b: { spine: [0.85, 0, 0], chest: [0.35, 0, 0], head: [-0.6, 0, 0],
  armR: [-1.0, 0, 0.1], foreR: [-0.1, 0, 0], handR: [-1.35, 0, 0], armL: [-1.0, 0, -0.1], foreL: [-0.1, 0, 0],
  legL: [-1.4, 0, 0.1], shinL: [2.2, 0, 0], legR: [0.4, 0, -0.1], shinR: [1.9, 0, 0] }, pitch: 0.25, fwd: 0.9, lift: -0.1 };
const BLAST_P: KeyPose = { b: { spine: [-0.35, 0, 0], chest: [-0.25, 0, 0], head: [0.3, 0, 0],
  armR: [-1.2, 0, -1.4], foreR: [-0.2, 0, 0], handR: [-0.6, 0, 0], armL: [-1.2, 0, 1.4], foreL: [-0.2, 0, 0],
  legL: [-0.6, 0, 0.3], shinL: [0.9, 0, 0], legR: [0.4, 0, -0.3], shinR: [0.95, 0, 0] }, lift: -0.05 };
const TUCK: KeyPose = { b: { spine: [0.7, 0, 0], chest: [0.4, 0, 0], head: [0.6, 0, 0],
  armR: [-1.0, 0, 0.2], foreR: [-1.6, 0, 0], armL: [-1.0, 0, -0.2], foreL: [-1.6, 0, 0],
  legL: [-1.9, 0, 0.05], shinL: [2.3, 0, 0], legR: [-1.9, 0, -0.05], shinR: [2.3, 0, 0] } };
const HELM: KeyPose = { b: { armR: [-1.3, 0, -0.15], foreR: [-0.3, 0, 0], armL: [-1.3, 0, 0.15], foreL: [-0.3, 0, 0], legL: [-0.15, 0, 0.1], legR: [0.15, 0, -0.1], spine: [0.05, 0, 0] } };

const ROOT = 5;   // lift, pitch, roll, yaw, fwd
const easeOut = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
const easeIn = (t: number) => t * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const snapOut = (t: number) => 1 - Math.pow(1 - t, 5);   // a blow: there in a blink, then settles
const clamp01 = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t;

export class Figures {
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly inks: THREE.InstancedMesh[] = [];
  private readonly inkWidth: THREE.InstancedBufferAttribute[] = [];
  private readonly meshIndex = new Map<string, number>();
  private readonly counts: Int32Array;
  private readonly inkCounts: Int32Array;
  private readonly boneParent: Int32Array;
  private readonly boneAt: Float32Array;
  private readonly boneIndex = new Map<string, number>();
  private readonly nb: number;
  private readonly ch: number;
  /** The pose being built, the key poses (compiled), and per figure: the last pose drawn, the pose a blend starts
   *  from, the act, the blend's clock, the recoil spring and the knock-back. */
  private readonly out: Float32Array;
  private readonly K: Record<string, Float32Array> = {};
  private readonly swings: Float32Array[][];
  private readonly last: Float32Array;
  private readonly from: Float32Array;
  private readonly actOf: Int16Array;
  private readonly altOf: Int16Array;
  private readonly blendT: Float32Array;
  private readonly blendDur: Float32Array;
  private readonly seen: Uint8Array;
  private readonly recoil: Float32Array;
  private readonly recoilV: Float32Array;
  private readonly kick: Float32Array;   // x, z, t: a short knock-back, view only
  /** The body's give: squashed by a blow, it springs back past its shape and settles (an elastic body, as the cloth
   *  video's soft bodies: the volume kept, so a squash bulges it out). */
  private readonly squash: Float32Array; private readonly squashV: Float32Array;
  private readonly sv = new THREE.Vector3();
  private readonly world: THREE.Matrix4[];
  private readonly root = new THREE.Matrix4();
  private readonly m = new THREE.Matrix4();
  private readonly e = new THREE.Euler();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly c = new THREE.Color();
  private dt = 1 / 60;
  private time = 0;
  readonly d: OwData;
  readonly cap: number;
  /** draw()'s options: set its fields, then call draw. */
  // afterimages (the Story fights' dash ghosts, the sixth review: "B lands better: ... a player afterimage"): pale additive
  // copies of a figure's pieces left where it was, fading over GHOST_LIFE s
  private readonly ghosts: THREE.InstancedMesh[] = [];
  private ghostCounts = new Int32Array(0);
  private readonly ghostM: THREE.Matrix4[][] = [];   // per snapshot: matrices
  private readonly ghostP: Int32Array[] = [];   // per snapshot: mesh index per piece
  private readonly ghostAge = new Float32Array(GHOSTS).fill(9);
  private readonly ghostCol: THREE.Color[] = Array.from({ length: GHOSTS }, () => new THREE.Color());
  private ghostNext = 0;
  /** where the hero stands now: a ghost still on top of him dims, so he never turns to glass (the seventh review) */
  private ghostAx = 0; private ghostAz = 0;
  readonly o: DrawOpts = { run: 0, speed: 0, strafe: 0, alt: 0, flash: 0, tell: 0, tellKind: 0, combat: false, outline: true, atk: -1, sim: true };
  /** The cloth that hangs from parts (a coat's skirt, a cape, a robe), or null when drawn as baked. */
  readonly cloth: Cloth | null;
  private readonly clothKind = new Map<string, number>();   // part id → kind
  private readonly clothBones: { legL: number; shinL: number; legR: number; shinR: number; hips: number; chest: number };

  constructor(scene: THREE.Scene, geoms: Map<string, THREE.BufferGeometry>, d: OwData, capacity = 400, cloth = true) {
    this.d = d;
    this.cap = capacity;
    // the parts whose cloth moves: their baked mesh loses what the cloth replaces
    const specs: ClothSpec[] = [], cutOf = new Map<string, number>();
    if (cloth) for (const p of d.parts.values()) if (p.cloth) { this.clothKind.set(p.id, specs.length); specs.push(p.cloth); cutOf.set(p.cloth.mesh, p.cloth.cut); }
    const steps = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 255, 255, 255, 255]), 3, 1);
    steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
    const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps });
    mat.onBeforeCompile = sh => {
      // a rim of light round the silhouette: figures lift off the ground and each other
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
        'float rimK = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);\noutgoingLight += diffuseColor.rgb * smoothstep(0.6, 0.95, rimK) * 0.45;\n#include <opaque_fragment>');
    };
    const ink = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `attribute float aWidth;
        varying vec3 vCol;
        void main() {
          #ifdef USE_INSTANCING_COLOR
          vCol = instanceColor;
          #else
          vCol = vec3(0.0);
          #endif
          mat4 m = modelMatrix * instanceMatrix;
          vec4 wp = m * vec4(position, 1.0);
          vec3 n = normalize((m * vec4(normal, 0.0)).xyz);
          float d = distance(cameraPosition, wp.xyz);
          wp.xyz += n * aWidth * clamp(d * 0.0062, 0.02, 0.09);   // (the eighth review: "thin outlines next to the Story fight's heavy ink") about half again as thick
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: 'varying vec3 vCol;\nvoid main() { gl_FragColor = vec4(vCol, 1.0); }',
    });
    // a ghost lights where it faces away from the eye (a rim) and is faint across its middle, added onto the scene
    const ghostMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vCol; varying float vRim;
        void main() {
          #ifdef USE_INSTANCING_COLOR
          vCol = instanceColor;
          #else
          vCol = vec3(1.0);
          #endif
          mat4 m = modelMatrix * instanceMatrix;
          vec4 wp = m * vec4(position, 1.0);
          vec3 n = normalize((m * vec4(normal, 0.0)).xyz);
          vRim = 1.0 - abs(dot(n, normalize(cameraPosition - wp.xyz)));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: 'varying vec3 vCol; varying float vRim;\nvoid main() { gl_FragColor = vec4(vCol * (0.25 + 0.95 * smoothstep(0.35, 0.95, vRim)), 1.0); }',
    });
    const names = new Set<string>();
    for (const p of d.parts.values()) for (const [mesh] of p.pieces) names.add(mesh);
    for (const name of [...names].sort()) {
      const baked = geoms.get(name);
      const g0 = baked && cutOf.has(name) ? cutBelow(baked, cutOf.get(name)!) : baked;
      if (!g0) throw new Error(`open world: part mesh ${name} is not in assets/ow/parts.bin (run tools/blender/ow_parts.py and tools/ow-pack.cjs)`);
      const per = [...d.parts.values()].reduce((n, p) => Math.max(n, p.pieces.filter(x => x[0] === name).length), 1);
      // round where the mesh is round, hard at its edges
      const g = mergeVertices(toCreasedNormals(g0, 0.9), 1e-4);
      const im = new THREE.InstancedMesh(g, mat, capacity * per);
      im.castShadow = true; im.receiveShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.setColorAt(0, new THREE.Color(1, 1, 1));
      im.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      im.count = 0; im.frustumCulled = false;
      this.meshIndex.set(name, this.meshes.length); this.meshes.push(im); scene.add(im);
      // the ink: the same mesh, welded and pushed out along its smoothed normals, back faces only
      const hull = new THREE.BufferGeometry(); hull.setAttribute('position', g0.getAttribute('position').clone()); if (g0.index) hull.setIndex(g0.index.clone());
      const welded = mergeVertices(hull, 1e-4); welded.computeVertexNormals();
      const inkN = Math.min(capacity, 160) * per;
      const w = new THREE.InstancedBufferAttribute(new Float32Array(inkN), 1); w.setUsage(THREE.DynamicDrawUsage);
      welded.setAttribute('aWidth', w);
      const om = new THREE.InstancedMesh(welded, ink, inkN);
      om.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      om.setColorAt(0, INK); om.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      om.count = 0; om.frustumCulled = false; om.castShadow = false; om.receiveShadow = false;
      this.inks.push(om); this.inkWidth.push(w); scene.add(om);
      const gm = new THREE.InstancedMesh(g, ghostMat, GHOSTS * per * 2);
      gm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); gm.setColorAt(0, new THREE.Color()); gm.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      gm.count = 0; gm.frustumCulled = false; gm.castShadow = gm.receiveShadow = false; gm.renderOrder = 3;
      this.ghosts.push(gm); scene.add(gm);
    }
    this.ghostCounts = new Int32Array(this.meshes.length);
    for (let i = 0; i < GHOSTS; i++) { this.ghostM.push(Array.from({ length: 48 }, () => new THREE.Matrix4())); this.ghostP.push(new Int32Array(48).fill(-1)); }
    this.counts = new Int32Array(this.meshes.length);
    this.inkCounts = new Int32Array(this.meshes.length);
    const B = d.skeleton.bones;
    this.nb = B.length;
    this.boneParent = new Int32Array(B.length); this.boneAt = new Float32Array(B.length * 3);
    B.forEach((b, i) => { this.boneIndex.set(b.id, i); });
    B.forEach((b, i) => { this.boneParent[i] = b.parent ? this.boneIndex.get(b.parent)! : -1; this.boneAt.set(b.at, i * 3); });
    this.world = B.map(() => new THREE.Matrix4());
    this.ch = this.nb * 3 + ROOT;
    this.out = new Float32Array(this.ch);
    const compile = (k: KeyPose) => {
      const a = new Float32Array(this.ch);
      for (const [bone, r] of Object.entries(k.b)) { const i = this.boneIndex.get(bone); if (i === undefined) throw new Error(`pose: no bone ${bone}`); a.set(r, i * 3); }
      const r = this.nb * 3; a[r] = k.lift ?? 0; a[r + 1] = k.pitch ?? 0; a[r + 2] = k.roll ?? 0; a[r + 3] = k.yaw ?? 0; a[r + 4] = k.fwd ?? 0;
      return a;
    };
    const all: Record<string, KeyPose> = { STAND, GUARD, PARRY, RECOIL, DAZED, FALLEN, LEAP, SLAM, BLAST_P, TUCK, HELM };
    for (const [set, keys] of [['B', BLADE], ['O', OVER], ['T', THRUST], ['W', THROW]] as const) for (const [k, v] of Object.entries(keys)) all[set + '.' + k] = v;
    for (const [k, v] of Object.entries(all)) this.K[k] = compile(v);
    // by SWING, then the blade's backhand
    // then the library's: a leap onto the target, a full turn, a stamp that shakes the ground, a war cry
    this.swings = [['B.coil', 'B.hit', 'B.through'], ['O.coil', 'O.hit', 'O.through'], ['T.coil', 'T.hit', 'T.through'], ['W.coil', 'W.hit', 'W.through'], ['B.coilB', 'B.hitB', 'B.throughB'],
      ['LEAP', 'SLAM', 'SLAM'], ['B.coil', 'B.hit', 'B.through'], ['O.coil', 'SLAM', 'SLAM'], ['TUCK', 'BLAST_P', 'BLAST_P']]
      .map(ks => ks.map(k => this.K[k]));
    const n = capacity + 8;
    this.last = new Float32Array(n * this.ch); this.from = new Float32Array(n * this.ch);
    this.actOf = new Int16Array(n).fill(-1); this.altOf = new Int16Array(n); this.blendT = new Float32Array(n); this.blendDur = new Float32Array(n);
    this.seen = new Uint8Array(n);
    this.recoil = new Float32Array(n * 2); this.recoilV = new Float32Array(n * 2); this.kick = new Float32Array(n * 3);
    this.squash = new Float32Array(n); this.squashV = new Float32Array(n);
    const bi = (b: string) => this.boneIndex.get(b)!;
    this.clothBones = { legL: bi('legL'), shinL: bi('shinL'), legR: bi('legR'), shinR: bi('shinR'), hips: bi('hips'), chest: bi('chest') };
    this.cloth = specs.length ? new Cloth(scene, specs, this.boneIndex) : null;
  }

  /** A figure's look: its parts' pieces on their bones, coloured (skin, the region's tint, armour and weapons as made). */
  look(b: FoeBuild, extraTint = 1, moves?: { attacks: { pose?: string }[] }): Look {
    const pieces: number[] = [], bones: number[] = [], colors: number[] = [], cloth: number[] = [], clothCol: number[] = [];
    const scale = new THREE.Vector3(1, 1, 1);
    // headwear only where no helm already sits on the head
    const helmed = this.d.parts.get(b.parts.armour)?.pieces.some(([, bone]) => bone === 'head');
    for (const s of ['body', 'outfit', 'armour', 'weapon', 'head'] as (Slot | 'head')[]) {
      const id = s === 'head' ? (helmed ? undefined : b.parts.head) : b.parts[s];
      const P = id ? this.d.parts.get(id) : undefined;
      if (!P) continue;
      if (P.scale) scale.set(P.scale[0], P.scale[1], P.scale[2]);
      const col = s === 'body' ? b.skin : s === 'outfit' || P.tint ? b.tint : 0xffffff;
      this.c.setHex(col);
      if (s === 'outfit') this.c.multiplyScalar(extraTint);
      for (const [mesh, bone] of P.pieces) { pieces.push(this.meshIndex.get(mesh)!); bones.push(this.boneIndex.get(bone)!); colors.push(this.c.r, this.c.g, this.c.b); }
      const ck = this.clothKind.get(P.id);
      if (ck !== undefined) { cloth.push(ck); clothCol.push(this.c.r * CLOTH_RGB[0], this.c.g * CLOTH_RGB[1], this.c.b * CLOTH_RGB[2]); }
    }
    scale.multiplyScalar(b.scale);
    const swings = Int8Array.from((moves?.attacks || []).map(a => a.pose && POSE_SWING[a.pose] !== undefined ? POSE_SWING[a.pose] : -1));
    return { pieces: Int32Array.from(pieces), bones: Int32Array.from(bones), colors: Float32Array.from(colors), scale, swing: SWING_OF[b.moveset] ?? SWING.SIDE, swings,
      cloth: Int16Array.from(cloth), clothCol: Float32Array.from(clothCol) };
  }

  /** A new figure in slot `id`: it starts from its pose, with no blend or recoil left from the last one there. */
  reset(id: number): void {
    this.actOf[id] = -1; this.seen[id] = 0;
    this.recoil[id * 2] = this.recoil[id * 2 + 1] = this.recoilV[id * 2] = this.recoilV[id * 2 + 1] = 0; this.kick[id * 3 + 2] = 0;
    this.squash[id] = this.squashV[id] = 0;
    this.cloth?.reset(id);
  }

  /** A blow landed on figure `id`, from the direction (dx, dz) (world, toward the figure), `power` 0..1.5. */
  hit(id: number, dx: number, dz: number, yaw: number, power: number): void {
    const l = Math.hypot(dx, dz) || 1, fx = Math.sin(yaw), fz = Math.cos(yaw);
    // into the figure's frame: how much the blow pushes it back, and how much it turns it
    const back = -(dx * fx + dz * fz) / l, side = (dx * fz - dz * fx) / l;
    this.recoilV[id * 2] -= (0.6 + 0.4 * Math.abs(back)) * 9 * power;
    this.recoilV[id * 2 + 1] += side * 7 * power;
    const k = id * 3; this.kick[k] = dx / l * 0.22 * power; this.kick[k + 1] = dz / l * 0.22 * power; this.kick[k + 2] = 1;
    this.squashV[id] -= 1.8 * power;
  }

  begin(dt = 1 / 60): void {
    this.counts.fill(0); this.inkCounts.fill(0); this.dt = dt; this.time += dt;
    for (let i = 0; i < GHOSTS; i++) this.ghostAge[i] += dt;
    this.cloth?.begin(dt);
  }

  private key(name: string): Float32Array { return this.K[name]; }
  private mix(out: Float32Array, a: Float32Array, b: Float32Array, t: number): void { for (let i = 0; i < this.ch; i++) out[i] = a[i] + (b[i] - a[i]) * t; }
  private add(out: Float32Array, bone: string, x: number, y: number, z: number): void { const i = this.boneIndex.get(bone)! * 3; out[i] += x; out[i + 1] += y; out[i + 2] += z; }

  /** A swing's pose at phase `ph`: 0..1 winding up (coil), 1..2 the blow (contact), 2..3 its follow-through, 3..4
   *  back to the guard. */
  private swingPose(out: Float32Array, swing: number, back: boolean, ph: number, guard: Float32Array): void {
    const keys = this.swings[swing === SWING.SIDE && back ? 4 : swing], coil = keys[0], hit = keys[1], thr = keys[2];
    if (ph < 1) this.mix(out, guard, coil, easeOut(clamp01(ph)));
    else if (ph < 2) this.mix(out, coil, hit, snapOut(ph - 1));
    else if (ph < 3) this.mix(out, hit, thr, easeOut(ph - 2));
    else this.mix(out, thr, guard, smooth(clamp01(ph - 3)));
    // a spin turns the whole body once through the blow; a leap rises in the wind-up and drops on the blow
    if (swing === SWING.SPIN && ph >= 1 && ph < 3) out[this.nb * 3 + 3] += smooth(clamp01((ph - 1) / 1.6)) * Math.PI * 2;
    if (swing === SWING.LEAP && ph < 1) out[this.nb * 3] += Math.sin(clamp01(ph) * Math.PI * 0.9) * 0.6;
  }

  /** Poses and draws one figure, `id` its slot (keeps its blend and recoil). `p`: 0..1 through the action (seconds,
   *  for the timed ones: stun, down, dead). Options in `this.o`. */
  draw(L: Look, id: number, x: number, y: number, z: number, yaw: number, act: number, p: number): void {
    const o = this.o, out = this.out, nb3 = this.nb * 3, dt = this.dt, ch = this.ch;
    const stride = Math.min(1, o.speed / 6), run = o.run;
    const guard = o.combat ? this.key('GUARD') : this.key('STAND');
    const alt = o.alt & 1;
    const swing = o.atk >= 0 && o.atk < L.swings.length && L.swings[o.atk] >= 0 ? L.swings[o.atk] : L.swing;
    let blendIn = 0.14;
    // ---- the act's pose ----
    switch (act) {
      case ACT.WINDUP: {
        this.swingPose(out, swing, alt === 1, p, this.key('GUARD'));
        // the last fifth of a wind-up trembles: the blow is coming
        if (p > 0.75) { const s = Math.sin(this.time * 70) * 0.035 * (p - 0.75) * 4; this.add(out, 'armR', s, 0, s); this.add(out, 'spine', 0, s, 0); }
        blendIn = 0.1; break;
      }
      case ACT.STRIKE: case ACT.WHIFF: this.swingPose(out, swing, alt === 1, 1 + clamp01(p), this.key('GUARD')); blendIn = 0.03; break;
      case ACT.FOLLOW: this.swingPose(out, swing, alt === 1, 2 + clamp01(p), this.key('GUARD')); blendIn = 0.05; break;
      case ACT.RECOVER: this.swingPose(out, swing, alt === 1, 3 + clamp01(p), this.key('GUARD')); blendIn = 0.08; break;
      case ACT.COUNTER: {
        // the parry, then the riposte
        if (p < 0.35) this.mix(out, this.key('GUARD'), this.key('PARRY'), easeOut(p / 0.35));
        else this.swingPose(out, SWING.SIDE, alt === 1, 1 + clamp01((p - 0.35) / 0.4) + Math.max(0, p - 0.75) * 4, this.key('PARRY'));
        blendIn = 0.03; break;
      }
      case ACT.STAGGER: case ACT.HURT: {
        const t = clamp01(p), k = t < 0.15 ? snapOut(t / 0.15) : 1 - smooth((t - 0.15) / 0.85);
        this.mix(out, o.combat ? this.key('GUARD') : this.key('STAND'), this.key('RECOIL'), k);
        blendIn = 0.03; break;
      }
      case ACT.STUN: {
        out.set(this.key('DAZED'));
        const w = Math.sin(p * 4.5), w2 = Math.sin(p * 2.3 + 1);
        out[nb3 + 2] = w * 0.1; out[nb3 + 1] = 0.05 + w2 * 0.05;
        this.add(out, 'head', w2 * 0.2, w * 0.35, 0); this.add(out, 'spine', 0, w * 0.15, 0);
        blendIn = 0.12; break;
      }
      case ACT.DOWN: case ACT.DEAD: {
        // a fall: slow off the feet, fast to the ground, one small bounce
        const t = clamp01(p / 0.45), f = easeIn(t), bounce = t >= 1 ? Math.max(0, Math.sin(Math.min(1, (p - 0.45) / 0.22) * Math.PI)) * 0.06 : 0;
        this.mix(out, this.key('RECOIL'), this.key('FALLEN'), f);
        out[nb3] += bounce - (act === ACT.DEAD ? Math.max(0, p - 2.5) * 0.25 : 0);
        if (act === ACT.DOWN && p > 1.2) { const s = Math.sin(p * 3) * 0.12; this.add(out, 'legL', s, 0, 0); this.add(out, 'armR', -s, 0, 0); }
        blendIn = 0.06; break;
      }
      case ACT.DODGE: {
        const t = clamp01(p);
        this.mix(out, this.key('GUARD'), this.key('TUCK'), Math.sin(t * Math.PI));
        out[nb3 + 1] = t * Math.PI * 2; out[nb3] = -0.45 * Math.sin(t * Math.PI);
        blendIn = 0.04; break;
      }
      case ACT.VAULT: {
        const t = clamp01(p);
        this.mix(out, this.key('GUARD'), this.key('TUCK'), Math.sin(t * Math.PI));
        out[nb3 + 1] = smooth(t) * Math.PI * 2; out[nb3] += 1.7 * Math.sin(t * Math.PI);
        blendIn = 0.04; break;
      }
      case ACT.EXECUTE: case ACT.GROUND: {
        // up into a leap with the weapon high, a hang at the top, then the slam
        const t = clamp01(p);
        if (t < 0.5) this.mix(out, this.key('GUARD'), this.key('LEAP'), easeOut(t / 0.5));
        else if (t < 0.62) this.mix(out, this.key('LEAP'), this.key('SLAM'), easeIn((t - 0.5) / 0.12));
        else out.set(this.key('SLAM'));
        if (t > 0.85) this.mix(out, out, this.key('GUARD'), smooth((t - 0.85) / 0.15));
        blendIn = 0.05; break;
      }
      case ACT.BLAST: { const t = clamp01(p); this.mix(out, this.key('TUCK'), this.key('BLAST_P'), t < 0.25 ? 0.4 * t / 0.25 : snapOut((t - 0.25) / 0.75)); blendIn = 0.05; break; }
      case ACT.SAIL: out.set(this.key('HELM')); break;
      default: {   // idle and running: the stance, the run cycle, breathing
        out.set(guard);
        const br = Math.sin(this.time * 2.1 + id) * (1 - stride);
        this.add(out, 'chest', br * 0.03, 0, 0); this.add(out, 'head', -br * 0.02, 0, 0);
        if (o.speed > 0.2) {
          // the run: the stance gives way to the stride as speed comes; strafing steps sideways
          const s = clamp01(o.speed / 3), side = o.strafe, fwdK = 1 - Math.abs(side);
          this.mix(out, out, o.combat && o.speed < 5 ? this.key('GUARD') : this.key('STAND'), s * (o.combat ? 0.35 : 1));
          const sw = Math.sin(run) * 0.8 * stride, cw = Math.cos(run);
          this.add(out, 'legL', sw * fwdK, 0, sw * side * 0.5); this.add(out, 'legR', -sw * fwdK, 0, sw * side * 0.5);
          this.add(out, 'shinL', Math.max(0, -cw) * 1.2 * stride + 0.15 * stride, 0, 0); this.add(out, 'shinR', Math.max(0, cw) * 1.2 * stride + 0.15 * stride, 0, 0);
          if (!o.combat || o.speed >= 5) { this.add(out, 'armL', -sw * 0.9, 0, 0); this.add(out, 'armR', sw * 0.9 - 0.15 * stride, 0, 0); this.add(out, 'foreL', -0.5 * stride, 0, 0); this.add(out, 'foreR', -0.5 * stride, 0, 0); }
          this.add(out, 'chest', 0, Math.sin(run) * 0.2 * stride, 0); this.add(out, 'spine', 0.18 * stride * fwdK, 0, 0);
          out[nb3] += Math.abs(cw) * 0.07 * stride; out[nb3 + 1] += 0.12 * stride * fwdK; out[nb3 + 2] += -side * 0.12 * stride;
        }
      }
    }
    // ---- blend from where the figure was ----
    const base = id * ch;
    if (!this.seen[id]) { this.seen[id] = 1; this.actOf[id] = act; this.blendT[id] = this.blendDur[id] = 1; }
    else if (this.actOf[id] !== act || (this.altOf[id] !== alt && act === ACT.WINDUP)) {
      for (let i = 0; i < ch; i++) this.from[base + i] = this.last[base + i];
      this.actOf[id] = act; this.blendT[id] = 0; this.blendDur[id] = blendIn;
    }
    this.altOf[id] = alt;
    if (this.blendT[id] < this.blendDur[id]) {
      this.blendT[id] += dt;
      const t = smooth(clamp01(this.blendT[id] / this.blendDur[id]));
      for (let i = 0; i < ch; i++) out[i] = this.from[base + i] + (out[i] - this.from[base + i]) * t;
    }
    for (let i = 0; i < ch; i++) this.last[base + i] = out[i];
    // ---- the recoil spring: thrown back (and turned) by a blow, then back to the pose ----
    const r = id * 2;
    // A stiff spring: stepped at 1/120 s or finer, or a slow frame (10 fps) blows it up to NaN and the upper body,
    // which it bends, vanishes for good (the second fresh review: a hero drawn as legs only after his first hurt).
    const sd = Math.min(dt, 0.1), steps = Math.max(1, Math.ceil(sd * 120)), h = sd / steps;
    for (let j = 0; j < 2; j++) {
      let x = this.recoil[r + j], v = this.recoilV[r + j];
      for (let s = 0; s < steps; s++) { v += (-170 * x - 15 * v) * h; x += v * h; }
      if (!Number.isFinite(x) || !Number.isFinite(v)) x = v = 0;
      this.recoil[r + j] = x; this.recoilV[r + j] = v;
    }
    const rb = this.recoil[r], rt = this.recoil[r + 1];
    if (rb !== 0 || rt !== 0) {
      this.add(out, 'spine', rb * 0.6, rt * 0.6, 0); this.add(out, 'chest', rb * 0.4, rt * 0.3, 0); this.add(out, 'head', rb * 0.7, rt * 0.4, 0);
      this.add(out, 'armL', rb * 0.5, 0, 0); this.add(out, 'armR', rb * 0.5, 0, 0);
    }
    const kk = id * 3;
    let kx = 0, kz = 0;
    if (this.kick[kk + 2] > 0) {
      this.kick[kk + 2] = Math.max(0, this.kick[kk + 2] - dt / 0.28);
      const f = Math.sin(this.kick[kk + 2] * Math.PI * 0.5);   // out fast, back slowly
      kx = this.kick[kk] * f; kz = this.kick[kk + 1] * f;
    }
    // ---- feet on the ground: the hips drop as far as the bent legs shorten ----
    const R = out, li = this.boneIndex.get('legL')! * 3, si = this.boneIndex.get('shinL')! * 3, lr = this.boneIndex.get('legR')! * 3, sr = this.boneIndex.get('shinR')! * 3;
    const hL = 0.44 * Math.cos(R[li]) * Math.cos(R[li + 2]) + 0.44 * Math.cos(R[li] + R[si]), hR = 0.44 * Math.cos(R[lr]) * Math.cos(R[lr + 2]) + 0.44 * Math.cos(R[lr] + R[sr]);
    const plant = act === ACT.DODGE || act === ACT.VAULT || act === ACT.DOWN || act === ACT.DEAD ? 0 : Math.max(hL, hR) - 0.88;
    // ---- the bones' world matrices, root first ----
    const S = L.scale, fy = yaw + R[nb3 + 3];
    const fw = R[nb3 + 4] * S.z;
    this.e.set(R[nb3 + 1], fy, R[nb3 + 2], 'YXZ'); this.q.setFromEuler(this.e);
    this.v.set(x + Math.sin(yaw) * fw + kx, y + (R[nb3] + plant) * S.y, z + Math.cos(yaw) * fw + kz);
    // the give: an underdamped spring (it wobbles once or twice), stepped finely like the recoil's
    let sq = this.squash[id], sqv = this.squashV[id];
    if (sq !== 0 || sqv !== 0) {
      for (let s = 0; s < steps; s++) { sqv += (-260 * sq - 9 * sqv) * h; sq += sqv * h; }
      if (!Number.isFinite(sq) || Math.abs(sq) + Math.abs(sqv) < 1e-4) sq = sqv = 0;
      sq = Math.max(-0.22, Math.min(0.22, sq));
      this.squash[id] = sq; this.squashV[id] = sqv;
    }
    const wide = 1 / Math.sqrt(1 + sq);
    this.root.compose(this.v, this.q, this.sv.set(S.x * wide, S.y * (1 + sq), S.z * wide));
    const A = this.boneAt;
    for (let i = 0; i < this.nb; i++) {
      this.e.set(R[i * 3], R[i * 3 + 1], R[i * 3 + 2], 'YXZ'); this.q.setFromEuler(this.e);
      this.v.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]);
      this.m.compose(this.v, this.q, this.one);
      const par = this.boneParent[i];
      this.world[i].multiplyMatrices(par < 0 ? this.root : this.world[par], this.m);
    }
    // ---- its cloth, on the bones just posed ----
    if (this.cloth) for (let k = 0; k < L.cloth.length; k++) {
      let r = L.clothCol[k * 3], g = L.clothCol[k * 3 + 1], b = L.clothCol[k * 3 + 2];
      if (o.flash > 0) { r += (WHITE_HOT.r - r) * o.flash; g += (WHITE_HOT.g - g) * o.flash; b += (WHITE_HOT.b - b) * o.flash; }
      this.cloth.draw(L.cloth[k], id, this.world, this.clothBones, o.sim, y, (S.x + S.y + S.z) / 3, r, g, b);
    }
    // ---- the pieces, and their ink ----
    const tc = TELL_COL[o.tellKind] || INK, tell = o.tellKind === TELL.CAPTAIN ? 1 : o.tell;
    const inkW = 1 + (o.tellKind === TELL.BLUE || o.tellKind === TELL.RED ? 1.6 * o.tell : o.tellKind === TELL.CAPTAIN ? 0.4 : 0);
    for (let k = 0; k < L.pieces.length; k++) {
      const mi = L.pieces[k], im = this.meshes[mi], n = this.counts[mi]++;
      if (n >= im.instanceMatrix.count) { this.counts[mi]--; continue; }
      const wm = this.world[L.bones[k]];
      im.setMatrixAt(n, wm);
      this.c.setRGB(L.colors[k * 3], L.colors[k * 3 + 1], L.colors[k * 3 + 2]);
      if (o.flash > 0) this.c.lerp(WHITE_HOT, o.flash);
      im.setColorAt(n, this.c);
      if (o.outline) {
        const om = this.inks[mi], j = this.inkCounts[mi]++;
        if (j >= om.instanceMatrix.count) { this.inkCounts[mi]--; continue; }
        om.setMatrixAt(j, wm);
        this.c.copy(INK).lerp(tc, tell);
        if (o.tellKind === TELL.BLUE || o.tellKind === TELL.RED) this.c.multiplyScalar(1 + o.tell * 0.8);
        om.setColorAt(j, this.c);
        this.inkWidth[mi].setX(j, inkW);
      }
    }
  }

  /** Leaves an afterimage of the figure just drawn with `L` (call right after its draw): `color` its light. */
  afterimage(L: Look, color: number): void {
    const i = this.ghostNext; this.ghostNext = (this.ghostNext + 1) % GHOSTS;
    const M = this.ghostM[i], P = this.ghostP[i];
    P.fill(-1);
    for (let k = 0; k < L.pieces.length && k < M.length; k++) { M[k].copy(this.world[L.bones[k]]); P[k] = L.pieces[k]; }
    this.ghostAge[i] = 0; this.ghostCol[i].setHex(color);
  }

  /** The hero's place this frame (the afterimages dim where they still overlap him). */
  ghostAnchor(x: number, z: number): void { this.ghostAx = x; this.ghostAz = z; }

  end(): void {
    this.cloth?.end();
    this.ghostCounts.fill(0);
    for (let i = 0; i < GHOSTS; i++) {
      const t = this.ghostAge[i] / GHOST_LIFE;
      if (t >= 1) continue;
      const M = this.ghostM[i], P = this.ghostP[i];
      const d = Math.hypot(M[0].elements[12] - this.ghostAx, M[0].elements[14] - this.ghostAz);
      const f = (1 - t) * (1 - t) * 0.6 * (0.12 + 0.88 * Math.min(1, Math.max(0, (d - 0.25) / 0.55)));
      this.c.copy(this.ghostCol[i]).multiplyScalar(f);
      for (let k = 0; k < P.length && P[k] >= 0; k++) {
        const gm = this.ghosts[P[k]], n = this.ghostCounts[P[k]]++;
        if (n >= gm.instanceMatrix.count) { this.ghostCounts[P[k]]--; continue; }
        gm.setMatrixAt(n, M[k]); gm.setColorAt(n, this.c);
      }
    }
    for (let i = 0; i < this.ghosts.length; i++) {
      const gm = this.ghosts[i]; gm.count = this.ghostCounts[i];
      gm.instanceMatrix.needsUpdate = true; if (gm.instanceColor) gm.instanceColor.needsUpdate = true;
    }
    for (let i = 0; i < this.meshes.length; i++) {
      const im = this.meshes[i];
      im.count = this.counts[i];
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      const om = this.inks[i];
      om.count = this.inkCounts[i];
      om.instanceMatrix.needsUpdate = true;
      if (om.instanceColor) om.instanceColor.needsUpdate = true;
      this.inkWidth[i].needsUpdate = true;
    }
  }

  /** Draws one figure of every piece off to the side and compiles the materials (and their shadow passes), so the
   *  first fight does not stall on shader compiles. Call once after the scene is set up. */
  warm(renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): void {
    this.begin(0);
    for (let i = 0; i < this.meshes.length; i++) {
      this.counts[i] = this.inkCounts[i] = 1;
      this.meshes[i].setMatrixAt(0, this.m.makeTranslation(0, -1000, 0)); this.inks[i].setMatrixAt(0, this.m);
    }
    this.end();
    // and the afterimages' material
    for (let i = 0; i < this.ghosts.length; i++) { this.ghosts[i].setMatrixAt(0, this.m); this.ghosts[i].count = 1; }
    renderer.compile(scene, camera);
    this.begin(0); this.end();
  }

  /** Where a bone is right now on the last figure drawn (for the sign over a head). */
  boneWorld(id: string, out: THREE.Vector3): THREE.Vector3 { return out.setFromMatrixPosition(this.world[this.boneIndex.get(id)!]); }
  /** A point in a bone's frame, in the world, on the last figure drawn (a weapon's tip: handR, (0, -0.75, 0)). */
  bonePoint(id: string, x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 { return out.set(x, y, z).applyMatrix4(this.world[this.boneIndex.get(id)!]); }
}

/** A copy of a baked mesh without its triangles whose middle lies below `y` (the cloth that moves takes their place). */
function cutBelow(g: THREE.BufferGeometry, y: number): THREE.BufferGeometry {
  const out = g.clone(), P = g.getAttribute('position'), I = g.getIndex()!, keep: number[] = [];
  for (let t = 0; t < I.count; t += 3) {
    const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2);
    if ((P.getY(a) + P.getY(b) + P.getY(c)) / 3 >= y) keep.push(a, b, c);
  }
  out.setIndex(keep);
  return out;
}
