// The new camera (src/systems/camera) driving the legacy game's simulated camera (Game.cam: pos, look, yaw, pitch).
// The legacy input (mouse, stick, keys) still writes the player's look into cam.yaw / cam.pitch; this turns the game
// into a CameraFrame, asks the rig, and writes the shot back. The drawn camera interpolates it (Game.render).
import { late } from '../game/late.js';
import { CameraRig, type CamBody, type CameraFrame } from '../systems/camera/rig.ts';

interface V3 { x: number; y: number; z: number; copy(v: V3): V3; set(x: number, y: number, z: number): V3 }
interface Foe { x: number; y: number; z: number; radius: number; bodyRadius?: number; height: number; frameTop?: number; figure?: unknown;
  alive(): boolean; fightingPlayer(): boolean; awake(): boolean; isBoss(): boolean }
interface Way { x: number; z: number; t: number; toward: number; off: number; sight?: boolean }
interface Cam { wayOn?: Way | null; recenter?: unknown; pos: V3; look: V3; prevPos: V3; prevLook: V3; yaw: number; pitch: number; zoom: number; fovAdd?: number; fit?: number; boomLen?: number }
interface Zone { view?: { distance: number }; gate: { open: boolean }; trigger: number | unknown; floor?: number; actors: { home: { y: number } }[] }
interface World { solids: unknown; slabs: unknown[]; kit?: { base: Box }; minX: number; maxX: number; halfZ: number; gates: { open: boolean; x: number }[] }
interface Box { minX: number; maxX: number; halfZ: number }
interface LegacyView {
  cam: Cam; player: { x: number; y: number; z: number; vx: number; vz: number; yaw: number; grounded: boolean; radius: number; height: number; alive(): boolean };
  enemies: Foe[]; lock: Foe | null; zones: Zone[]; zoomTarget: number; mouseHold: number;
  keyLook(dt: number): void; frameBoss(): Foe | null; nearSight(speed: number, dt: number): void; weaponTop(e: Foe): number;
  boomFit(x: number, y: number, z: number, dx: number, dy: number, dz: number): number;
}

interface LegacyConfig {
  camera: { fov: number; ceilingMargin: number; wallMargin: number; gateMargin: number; fitRate: number; group: { range: number };
    follow: { minSpeed: number; way: WayTuning; sight: WayTuning } };
  lock: { top: { weapon: number } };
  zoom: { rate: number; heightRatio: number }; height: { reach: number }; level: { zoneFloorSlack: number };
}
interface WayTuning { along: number; release: number; away: number }
// the game's names this bridge reads (src/game/late.js)
const L = late as unknown as {
  CONFIG: LegacyConfig; world: World; camera: { aspect: number };
  segBox3(x: number, y: number, z: number, dx: number, dy: number, dz: number, box: unknown, margin: number): number; angDiff(a: number, b: number): number; inArea(area: unknown, x: number, z: number): boolean;
};

const rig = new CameraRig({ pitch: 0 });
const body = (e: Foe): CamBody => ({ x: e.x, y: e.y, z: e.z, radius: e.bodyRadius ?? e.radius ?? 0.5, height: e.frameTop ?? e.height });
// a boss kept whole counts his drawn weapon too (pass 450: Brann's glow, his only signal, was off the top of the frame)
function focusBody(g: LegacyView, e: Foe): CamBody {
  const b = body(e);
  if (e.isBoss()) { const w = g.weaponTop(e); if (w > -Infinity) b.height = Math.max(b.height, w + L.CONFIG.lock.top.weapon - e.y); }
  return b;
}
let lastYaw = NaN, lastPitch = NaN, sinceHand = 99;

/** Game.updateCamera for the levels and arenas (not the boss battle's own view). */
export function updateCamera(g: LegacyView, dt: number, snap: boolean): void {
  const c = g.cam, p = g.player;
  if (!p) return;
  // The player's hand: anything that turned the view since our last shot (mouse, stick, keys, a recenter).
  g.mouseHold = Math.max(0, g.mouseHold - dt);
  if (!snap) g.keyLook(dt);
  const handMoved = !Number.isNaN(lastYaw) && (Math.abs(c.yaw - lastYaw) > 1e-6 || Math.abs(c.pitch - lastPitch) > 1e-6);
  sinceHand = snap ? 99 : handMoved || g.mouseHold > 0 ? 0 : sinceHand + dt;

  // The zoom (the player's), and a zone's own fit while its fight goes on (a cramped alley in, a wide square out).
  const Z = L.CONFIG.zoom;
  c.zoom += (g.zoomTarget - c.zoom) * (snap ? 1 : 1 - Math.exp(-Z.rate * dt));
  let fitTo = 1;
  for (const z of g.zones) {
    if (!z.view || z.gate.open || !(typeof z.trigger === 'number' ? p.x > z.trigger : L.inArea(z.trigger, p.x, p.z))) continue;
    const floor = z.floor ?? (z.actors.length ? z.actors[0].home.y : p.y);
    if (Math.abs(p.y - floor) <= L.CONFIG.height.reach + L.CONFIG.level.zoneFloorSlack) { fitTo = z.view.distance; break; }
  }
  c.fit = snap || c.fit === undefined ? fitTo : c.fit + (fitTo - c.fit) * (1 - Math.exp(-L.CONFIG.camera.fitRate * dt));

  const range = L.CONFIG.camera.group.range, fighting: CamBody[] = [];
  const focusFoe = g.lock && g.lock.alive() ? g.lock : g.frameBoss();
  const focus: CamBody | null = focusFoe ? focusBody(g, focusFoe) : null;
  for (const e of g.enemies) {
    if (!e.alive() || e.figure || !e.fightingPlayer()) continue;
    if (Math.hypot(e.x - p.x, e.z - p.z) <= range) fighting.push(e === focusFoe && focus ? focus : body(e));
  }
  // a cut (a level start, a respawn) drops a way-on hold left from before it
  if (snap) c.wayOn = null;
  const hold = snap ? null : wayOn(g, dt, fighting.length > 0, handMoved);

  const frame: CameraFrame = {
    // the zoom is the camera's distance behind him along the ground (as the player tuned it), the boom its hypotenuse
    dt, snap, aspect: L.camera.aspect, distance: c.zoom * c.fit * Math.hypot(1, Z.heightRatio + c.pitch),
    player: { x: p.x, y: p.y, z: p.z, vx: p.vx, vz: p.vz, grounded: p.grounded, alive: p.alive(), radius: p.radius, height: p.height, facing: p.yaw },
    hold,
    yaw: c.yaw, pitch: Math.atan(Z.heightRatio + c.pitch), sinceHand, fighting,
    focus, lockOn: !!(g.lock && g.lock.alive()),
    boomFit: (x, y, z, ox, oy, oz) => boomFit(g, x, y, z, ox, oy, oz),
  };
  const s = rig.update(frame);
  c.yaw = s.yaw;
  c.pos.set(s.x, s.y, s.z); c.look.set(s.lx, s.ly, s.lz);
  c.fovAdd = s.fov - L.CONFIG.camera.fov;
  c.boomLen = undefined;
  lastYaw = c.yaw; lastPitch = c.pitch;
  if (snap) { c.prevPos.copy(c.pos); c.prevLook.copy(c.look); }
}

// The way on (Game.faceWay: a won fight's gate, a scene's goal) and a level's sights (Game.nearSight): a point the camera
// turns to and holds (pass 361/392, Aleix: "once the player moves that way, unlock its subtle lock"). It lets go once he
// has walked toward it, or his own way, a while; at once on a fight, a lock or a look by hand.
function wayOn(g: LegacyView, dt: number, fight: boolean, hand: boolean): { x: number; z: number } | null {
  const c = g.cam, p = g.player, F = L.CONFIG.camera.follow, speed = Math.hypot(p.vx, p.vz);
  g.nearSight(speed, dt);
  const way = c.wayOn;
  if (!way) return null;
  if (fight || hand || g.lock || c.recenter || !p.alive() || (way.t -= dt) <= 0) { c.wayOn = null; return null; }
  const W = way.sight ? F.sight : F.way;
  if (speed > F.minSpeed) {
    if (Math.abs(L.angDiff(Math.atan2(p.vx, p.vz), Math.atan2(way.x - p.x, way.z - p.z))) < W.along) { way.toward += dt; way.off = 0; }
    else { way.off += dt; way.toward = 0; }
  } else way.toward = way.off = 0;
  if (way.toward > W.release || way.off > W.away) { c.wayOn = null; return null; }
  return way;
}

// The level's walls: room levels test every solid in 3D (Game.boomFit); open arenas keep inside their box and on the
// player's side of closed gates.
function boomFit(g: LegacyView, x: number, y: number, z: number, ox: number, oy: number, oz: number): number {
  const W = L.world, K = L.CONFIG.camera;
  if (W.solids) {
    // walkways and slabs overhead keep the camera a little further off (their underside fills the view otherwise)
    let f = g.boomFit(x, y, z, ox, oy, oz);
    for (const s of W.slabs) f = Math.min(f, L.segBox3(x, y, z, ox, oy, oz, s, K.ceilingMargin));
    return Math.max(0, Math.min(1, f));
  }
  const B = W.kit ? W.kit.base : W, loX = B.minX + K.wallMargin, hiX = B.maxX - K.wallMargin, limZ = B.halfZ - K.wallMargin;
  let t = 1;
  const fit = (from: number, off: number, lim: number, above: boolean) => { if (above ? from + off > lim : from + off < lim) t = Math.min(t, (lim - from) / off); };
  fit(x, ox, hiX, true); fit(x, ox, loX, false); fit(z, oz, limZ, true); fit(z, oz, -limZ, false);
  for (const gate of W.gates) {
    if (gate.open) continue;
    if (x < gate.x) fit(x, ox, gate.x - K.gateMargin, true); else fit(x, ox, gate.x + K.gateMargin, false);
  }
  return Math.max(0, t);
}

export function installCamera(): void {
  (window as unknown as { ArenaCamera: unknown }).ArenaCamera = { updateCamera, rig };
}
