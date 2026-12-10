'use strict';
// The camera rig (src/systems/camera/rig.ts, Aleix 2026-12-07: "smooth Shadow of War orbit/crowd camera, no screen
// shake, no tight-wall boom collapse"), driven headless frame by frame:
//   - smooth: across a run, a crowd joining and leaving, a wall and a boss, the camera never jumps (its frame-to-frame
//     acceleration stays small) and a still player holds a still camera;
//   - no boom collapse: a wall right behind the player never folds the boom under its floor share: it cranes up;
//   - a crowd fighting him widens and raises the view; a big boss is kept whole (its top inside the frame).
// node tests/camera-rig.cjs
const assert = require('node:assert/strict');

(async () => {
  const { CameraRig, CAMERA_TUNING: T } = await import('../src/systems/camera/rig.ts');
  const dt = 1 / 60;
  const body = (x, z, extra = {}) => ({ x, y: 0, z, radius: 0.5, height: 1.8, ...extra });
  const frame = (o = {}) => ({
    dt, snap: false, aspect: 16 / 9, yaw: 0, pitch: 0.42, sinceHand: 99, fighting: [], focus: null,
    player: { ...body(0, 0), vx: 0, vz: 0, grounded: true, alive: true }, boomFit: () => 1, ...o,
  });
  const dist = (s) => Math.hypot(s.x - s.lx, s.y - s.ly, s.z - s.lz);

  // A still player: the camera settles and then never moves (no shake, no drift).
  {
    const rig = new CameraRig(); let s = rig.update(frame({ snap: true }));
    for (let i = 0; i < 120; i++) s = rig.update(frame());
    const a = { ...s };
    for (let i = 0; i < 300; i++) s = rig.update(frame());
    assert.ok(Math.hypot(s.x - a.x, s.y - a.y, s.z - a.z) < 1e-6, 'a still player holds a still camera');
  }

  // A long run through everything: the camera's path stays smooth (no frame jumps), and never stands inside the wall.
  {
    const rig = new CameraRig();
    let yaw = 0, prev = null, prev2 = null, maxAcc = 0, maxStep = 0;
    let s = rig.update(frame({ snap: true, player: { ...body(0, 12), vx: 0, vz: 0, grounded: true, alive: true } }));
    const foes = [body(3, 4), body(-3, 5), body(1, -4), body(5, 1)];
    for (let i = 0; i < 60 * 30; i++) {
      const t = i * dt, px = Math.sin(t * 0.4) * 12, pz = Math.cos(t * 0.3) * 12;
      const vx = Math.cos(t * 0.4) * 4.8, vz = -Math.sin(t * 0.3) * 3.6;
      const n = Math.floor((t % 10) / 2.5);   // foes join one by one, then all leave
      const fighting = foes.slice(0, n).map(f => ({ ...f, x: f.x + px, z: f.z + pz }));
      // a wall behind him for a while: it closes in as he backs up to it, and falls away as he leaves
      const wall = t < 18 || t > 22.5 ? 1 : t < 18.5 ? 1 - (t - 18) * 1.4 : t < 22 ? 0.3 : 0.3 + (t - 22) * 1.4;
      const boss = t > 24 ? { ...body(px + 6, pz + 6), height: 7, radius: 2 } : null;
      s = rig.update(frame({ yaw, sinceHand: t % 7 < 1 ? 0 : 5, fighting, focus: boss, boomFit: () => wall,
        player: { ...body(px, pz), vx, vz, grounded: true, alive: true } }));
      yaw = s.yaw;
      const p = { x: s.x, y: s.y, z: s.z };
      if (prev) { const st = Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z); if (st > maxStep && process.env.DEBUG) console.log(t.toFixed(2), st.toFixed(3), n, wall, !!boss); maxStep = Math.max(maxStep, st); }
      if (prev2) { const ac = Math.hypot(p.x - 2 * prev.x + prev2.x, p.y - 2 * prev.y + prev2.y, p.z - 2 * prev.z + prev2.z) / (dt * dt); if (ac > maxAcc && process.env.DEBUG) console.log('acc', t.toFixed(2), ac.toFixed(0), n, wall, !!boss); } if (prev2) maxAcc = Math.max(maxAcc, Math.hypot(p.x - 2 * prev.x + prev2.x, p.y - 2 * prev.y + prev2.y, p.z - 2 * prev.z + prev2.z) / (dt * dt));
      prev2 = prev; prev = p;
    }
    // The player runs ~6 m/s; a camera at that speed moves ~0.1 m a frame. A cut would be metres in one frame.
    assert.ok(maxStep < 0.5, `no jump: the largest step between frames is ${maxStep.toFixed(3)} m`);
    assert.ok(maxAcc < 1500, `no snap: the camera's acceleration peaks at ${maxAcc.toFixed(0)} m/s² (a cut would be ~10^4)`);
  }

  // No tight-wall boom collapse: a wall right behind the player keeps the boom at its floor share and cranes up.
  {
    const rig = new CameraRig(); let s = rig.update(frame({ snap: true }));
    for (let i = 0; i < 120; i++) s = rig.update(frame());
    const open = dist(s), openY = s.y;
    // The wall: anything below ~39° up is blocked at 10% of the boom; above, clear.
    const wall = (x, y, z, ox, oy, oz) => oy / Math.hypot(ox, oz) > Math.tan(0.68) ? 1 : 0.1;
    for (let i = 0; i < 240; i++) s = rig.update(frame({ boomFit: wall }));
    assert.ok(dist(s) >= open * T.minBoom - 1e-3, `the boom never folds under ${T.minBoom} of its length (${(dist(s) / open).toFixed(2)})`);
    assert.ok(s.y > openY + 0.3, `it cranes up over the wall instead (${openY.toFixed(2)} -> ${s.y.toFixed(2)} m)`);
    // A wall too tall to crane over (it would mean looking straight down): the boom shortens, never under hardMin.
    for (let i = 0; i < 240; i++) s = rig.update(frame({ boomFit: () => 0.05 }));
    assert.ok(dist(s) <= open * 0.05 + 1e-3 || dist(s) <= T.nearest + 1e-3, `a wall it can't crane over: the camera stays in front of it (${dist(s).toFixed(2)} m)`);
    const pitchDown = Math.asin((s.y - s.ly) / dist(s));
    assert.ok(pitchDown <= T.maxDown + 1e-3, `and never looks down steeper than maxDown (${pitchDown.toFixed(2)} rad)`);
  }

  // A crowd fighting him widens the view; a big boss is kept whole.
  {
    const rig = new CameraRig(); let s = rig.update(frame({ snap: true }));
    for (let i = 0; i < 120; i++) s = rig.update(frame());
    const alone = dist(s);
    const crowd = [body(2, 2), body(-2, 2), body(2, -2), body(-3, -1)];
    for (let i = 0; i < 300; i++) s = rig.update(frame({ fighting: crowd }));
    assert.ok(dist(s) > alone + 1.5, `a crowd widens the view (${alone.toFixed(1)} -> ${dist(s).toFixed(1)} m)`);
    const rig2 = new CameraRig(); const boss = { ...body(0, 4), height: 8, radius: 2 };
    let b = rig2.update(frame({ snap: true, focus: boss, fighting: [boss] }));
    for (let i = 0; i < 300; i++) b = rig2.update(frame({ focus: boss, fighting: [boss] }));
    // the boss's top as the camera sees it, against the top of the frame
    const fx = b.lx - b.x, fy = b.ly - b.y, fz = b.lz - b.z, fl = Math.hypot(fx, fy, fz);
    const tx = boss.x - b.x, ty = boss.y + boss.height - b.y, tz = boss.z - b.z, tl = Math.hypot(tx, ty, tz);
    const pitchView = Math.asin(fy / fl), pitchTop = Math.asin(ty / tl);
    const ndc = Math.tan(pitchTop - pitchView) / Math.tan(T.fov * Math.PI / 360);
    assert.ok(ndc <= T.bossTop + 0.03, `the boss's top sits under the boss bar's line (${ndc.toFixed(2)}, at most ${T.bossTop})`);
    const fe = Math.tan(Math.asin(-b.y / Math.hypot(-b.x, -b.y, -b.z)) - pitchView) / Math.tan(T.fov * Math.PI / 360);
    assert.ok(fe >= -T.feetLow - 0.03, `and the player's feet stay in the frame (${fe.toFixed(2)})`);
  }
  // The way on / a sight: turned to and held; standing still, the view settles behind where he faces.
  {
    const rig = new CameraRig(); let s = rig.update(frame({ snap: true }));
    for (let i = 0; i < 240; i++) s = rig.update(frame({ yaw: s.yaw, hold: { x: 10, z: 0 } }));
    assert.ok(Math.abs(s.yaw - Math.PI / 2) < 0.05, `it turns to the way on and holds there (${s.yaw.toFixed(2)})`);
    const still = new CameraRig(); let t = still.update(frame({ snap: true }));
    const facing = -1.2, pl = { ...body(0, 0), vx: 0, vz: 0, grounded: true, alive: true, facing };
    let past = 0;
    for (let i = 0; i < 120; i++) { t = still.update(frame({ yaw: t.yaw, player: pl })); past = Math.max(past, facing - t.yaw); }
    assert.ok(past < 0.09, `settling, it never passes his facing (${past.toFixed(3)} rad)`);
    assert.ok(Math.abs(t.yaw - facing) < 0.05, `stood a while, it settles behind his facing (${t.yaw.toFixed(2)})`);
  }

  // A break-away (Shadow of War: the camera follows the run, it never holds on the foes behind): he runs from two foes
  // chasing 8 m behind, starting with the camera facing him; within 2.5 s the camera is round behind the run (the open
  // world's tuning, src/ow/main.ts).
  {
    const rig = new CameraRig({ followAfter: 0.8, followRate: 1.8, followMax: 2.6 }); let yaw = Math.PI, s = rig.update(frame({ snap: true, yaw }));
    let off = Math.PI;
    for (let i = 0; i < 150; i++) {
      const pz = i * dt * 6, fighting = [body(0.8, pz - 8), body(-0.8, pz - 8.5)];
      s = rig.update(frame({ yaw, fighting, player: { ...body(0, pz), vx: 0, vz: 6, grounded: true, alive: true, facing: 0 } }));
      yaw = s.yaw; off = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw)));
    }
    assert.ok(off < 0.6, `running from a chase, the camera comes round behind the run (still ${off.toFixed(2)} rad off)`);
  }

  // A foe on the boom (closing in from behind him): the camera cranes up over its head instead of filling the frame
  // with its back; a foe at his side leaves the shot alone.
  {
    const run = (foe) => { const rig = new CameraRig(); let s = rig.update(frame({ snap: true })); for (let i = 0; i < 120; i++) s = rig.update(frame({ fighting: [foe] })); return s; };
    const clear = run(body(2.5, 0)), behind = run(body(0, -2.5));
    assert.ok(behind.y - behind.ly > clear.y - clear.ly + 0.8, `a foe behind him: the camera rises over it (${(behind.y - behind.ly).toFixed(2)} m over the aim, ${(clear.y - clear.ly).toFixed(2)} without)`);
  }
  console.log('Camera rig: still, smooth through a run, crowd and wall, no boom collapse (cranes up), crowd widens, boss kept whole, the way on held, settles behind his facing, follows a break-away run, cranes over a foe on the boom passed.');
})().catch(e => { console.error(e); process.exit(1); });
