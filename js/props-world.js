'use strict';
// ============================================================================
// The pirate world's props, by id (PLAN S2b): one look per id in PROP_LOOKS (js/town.js), built by `propModel(id)`.
// ============================================================================
// Whatever draws a prop asks for it by id: the menus' scenes (js/data/menu-scenes.js, js/lobby-scene.js), the arena
// kit's barrels (js/arena-kit-view.js) and a room level's props. So a new model for an id (a Blender barrel, S4's ship)
// replaces this look everywhere at once, with no work on the menus (Aleix: "a new player model or a new barrel model
// instantly works in the menu without the agent needing to do anything").
// These are stand-ins in plain colours until the look Aleix picks (PLAN, "The look is Aleix's pick"): a ship, a dock,
// harbour houses, islands, palms, barrels and crates. Each builds in its own space: x across, z forward (a ship's bow),
// y up from the floor it stands on (a ship's deck, a dock's planks). `P` is the piece placing it (its `color`, if any).
// Shared geometry and materials (`userData.shared`): a stage that goes takes none of them with it.
const propModel = (id, P = {}) => { const g = new THREE.Group(); PROP_LOOKS[id](g, P); g.userData.prop = id; return g; };
(() => {
  const mats = new Map(), geos = new Map();
  const mat = (color, extra) => {   // plain and unweathered: the stand-ins' flat colours
    const key = color + JSON.stringify(extra || {});
    if (!mats.has(key)) { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }); m.userData.weathered = 'none'; m.userData.shared = true; mats.set(key, m); }
    return mats.get(key);
  };
  const geo = (key, make) => { if (!geos.has(key)) { const g = make(); g.userData.shared = true; geos.set(key, g); } return geos.get(key); };
  const box = () => geo('box', () => new THREE.BoxGeometry(1, 1, 1));
  const cyl = n => geo(`cyl${n}`, () => new THREE.CylinderGeometry(1, 1, 1, n));
  const cone = n => geo(`cone${n}`, () => new THREE.ConeGeometry(1, 1, n));
  const ball = () => geo('ball', () => new THREE.SphereGeometry(1, 16, 10));
  const put = (g, geometry, material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); g.add(m); return m;
  };
  const C = {   // the stand-ins' colours
    plank: 0xc79a62, seam: 0x6b4a2c, hull: 0x7a4a2a, stripe: 0xc8402c, rail: 0x9a6436, cap: 0xd8b07a, mast: 0x6b4a2c,
    sail: 0xf2ead6, rope: 0x4a3a28, iron: 0x2c2c30, sea: 0x2b9cc4, foam: 0xf4fbff, sand: 0xeed493, grass: 0x5fae4a,
    hill: 0x4e9a40, trunk: 0x8a6440, leaf: 0x3f9a3a, roof: 0xc4573a, wall: 0xf1e6d2, crate: 0xb5834c, crateEdge: 0x6b4a2c,
  };
  // The ship's outline from above, half of it (x >= 0) from the stern (z -9) to the bow (z +10).
  const HULL = [[0, -9], [2.4, -9], [3, -6], [3.1, 0], [2.8, 4], [2, 7.5], [0.9, 9.4], [0, 10]];
  const outline = s => { const sh = new THREE.Shape(), pts = [...HULL.map(([x, z]) => [x * s, z]), ...HULL.slice(1, -1).reverse().map(([x, z]) => [-x * s, z])];
    sh.moveTo(pts[0][0], -pts[0][1]); for (const [x, z] of pts.slice(1)) sh.lineTo(x, -z); return sh; };
  // A slab of the outline from y0 to y1 (its shape's y is -z: the extrusion turned to stand on the deck).
  const slab = (key, s, y0, y1) => geo(key, () => { const g = new THREE.ExtrudeGeometry(outline(s), { depth: y1 - y0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g; });
  // A sail bellied forward: `w` x `h`, its foot at y 0.
  const sail = (w, h) => geo(`sail${w}x${h}`, () => {
    const g = new THREE.PlaneGeometry(w, h, 8, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (w / 2), v = p.getY(i) / (h / 2); p.setZ(i, 0.9 * (1 - u * u) * (1 - 0.5 * v * v)); }
    g.translate(0, h / 2, 0); g.computeVertexNormals(); return g;
  });
  Object.assign(PROP_LOOKS, {
    // A barrel, 0.8 m tall and 0.4 m round: the arena kit's orange with two dark bands (CONFIG.arenaKit.view).
    barrel(g) {
      const V = CONFIG.arenaKit.view;
      put(g, cyl(14), mat(V.prop), 0, 0.4, 0, 0.4, 0.8, 0.4);
      for (const y of [0.18, 0.6]) put(g, cyl(14), mat(V.band), 0, y, 0, 0.415, 0.1, 0.415);
    },
    crate(g) {   // a 0.9 m crate, its edges framed
      put(g, box(), mat(C.crate), 0, 0.45, 0, 0.9, 0.9, 0.9);
      for (const [x, z, sx, sz] of [[0, 0.455, 0.92, 0.08], [0, -0.455, 0.92, 0.08], [0.455, 0, 0.08, 0.92], [-0.455, 0, 0.08, 0.92]])
        for (const y of [0.04, 0.86]) put(g, box(), mat(C.crateEdge), x, y, z, sx, 0.08, sz);
    },
    // Your ship, 19 m from stern to bow, its deck at y 0 and its waterline 1.4 m below.
    ship(g) {
      put(g, slab('hullLow', 1, -2.6, -0.55), mat(C.hull), 0, 0, 0, 1, 1, 1);
      put(g, slab('hullStripe', 1.01, -0.55, -0.25), mat(C.stripe), 0, 0, 0, 1, 1, 1);
      put(g, slab('hullHigh', 1, -0.25, 0), mat(C.hull), 0, 0, 0, 1, 1, 1);
      put(g, slab('deck', 0.94, 0, 0.02), mat(C.plank), 0, 0, 0, 1, 1, 1);
      for (let x = -2.4; x <= 2.4; x += 0.6) put(g, box(), mat(C.seam), x, 0.025, 0, 0.04, 0.01, 17);
      for (let i = 0; i < HULL.length - 1; i++) {   // the bulwarks along the outline, both sides, and their cap rail
        const [ax, az] = HULL[i], [bx, bz] = HULL[i + 1], len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
        for (const s of i ? [1, -1] : [1]) {
          const cx = s * (ax + bx) / 2, cz = (az + bz) / 2, ry = s * yaw;
          put(g, box(), mat(C.rail), cx, 0.45, cz, 0.16, 0.9, len + 0.12, 0, ry);
          put(g, box(), mat(C.cap), cx, 0.93, cz, 0.26, 0.07, len + 0.16, 0, ry);
        }
      }
      put(g, box(), mat(C.rail), 0, 0.7, -6, 6.1, 1.4, 6.0);   // the quarterdeck at the stern, the helm on it
      put(g, box(), mat(C.plank), 0, 1.41, -6, 5.9, 0.02, 5.8);
      put(g, box(), mat(C.cap), 0, 1.9, -3.05, 6.1, 0.08, 0.2);
      for (let x = -2.7; x <= 2.7; x += 0.6) put(g, box(), mat(C.rail), x, 1.65, -3.05, 0.1, 0.5, 0.1);
      const helm = new THREE.Group(); helm.position.set(0, 2.5, -4.2); g.add(helm);
      put(helm, geo('wheel', () => new THREE.TorusGeometry(0.55, 0.06, 6, 16)), mat(C.cap), 0, 0, 0, 1, 1, 1);
      for (let k = 0; k < 4; k++) put(helm, box(), mat(C.mast), 0, 0, 0, 1.4, 0.07, 0.07, 0, 0, k * Math.PI / 4);
      put(g, box(), mat(C.mast), 0, 1.95, -4.25, 0.25, 1.1, 0.2);
      for (const [z, h, w] of [[1, 15, 8.5], [-3.6, 12, 6.5]]) {   // the masts, each with its sail on a yard
        put(g, cyl(10), mat(C.mast), 0, h / 2, z, 0.26, h, 0.26);
        put(g, cyl(8), mat(C.mast), 0, h - 4.6, z + 0.35, 0.12, w + 0.6, 0.12, 0, 0, Math.PI / 2);
        put(g, sail(w, h - 8.4), mat(C.sail, { side: THREE.DoubleSide }), 0, 3.9, z + 0.4, 1, 1, 1);
        put(g, box(), mat(C.stripe), 0, h - 6.4, z + 0.95, w * 0.98, 0.7, 0.05);
        put(g, box(), mat(C.stripe), 0.5, h + 0.4, z, 1.0, 0.5, 0.03);   // a pennant at the top
        for (const s of [1, -1]) put(g, cyl(4), mat(C.rope), s * 1.55, h / 2 + 0.2, z - 0.6, 0.025, Math.hypot(h - 0.4, 2.9), 0.025, 0, 0, s * Math.atan2(2.9, h - 0.4));
      }
      put(g, cyl(8), mat(C.mast), 0, 1.3, 11.2, 0.16, 4, 0.16, 1.15);   // the bowsprit
    },
    // A dock 4 m wide and 18 m long, its planks at y 0 on posts down into the sea.
    dock(g) {
      put(g, box(), mat(C.plank), 0, -0.15, 0, 4, 0.3, 18);
      for (let z = -8.6; z <= 8.6; z += 0.9) put(g, box(), mat(C.seam), 0, 0.005, z, 3.98, 0.01, 0.04);
      for (let z = -8.5; z <= 8.6; z += 2.83) for (const x of [-1.85, 1.85]) put(g, cyl(8), mat(C.mast), x, -1.2, z, 0.16, 2.6, 0.16);
      for (const z of [-5, 3]) put(g, cyl(8), mat(C.iron), -1.7, 0.25, z, 0.14, 0.5, 0.14);   // bollards
    },
    // A harbour house, 4 x 4 m: bright walls (`color`), a pitched roof and a dark door and windows facing +z.
    house(g, P) {
      const h = P.height || 4.2;
      put(g, box(), mat(P.color || C.wall), 0, h / 2, 0, 4, h, 4);
      for (const s of [1, -1]) put(g, box(), mat(C.roof), 0, h + 0.62, s * 1.08, 4.5, 0.14, 2.6, s * 0.52);   // two roof slopes meeting over the middle
      put(g, box(), mat(P.color || C.wall), 0, h + 0.3, 0, 3.98, 0.6, 2.2);
      put(g, box(), mat(C.seam), 0, 0.9, 2.01, 0.9, 1.8, 0.04);
      for (const x of [-1.2, 1.2]) put(g, box(), mat(C.seam), x, h - 1.3, 2.01, 0.6, 0.7, 0.04);
    },
    // An island: a sandy shore round a green hill, `size` m across (default 30).
    island(g, P) {
      const s = (P.size || 30) / 30;
      put(g, cyl(20), mat(C.sand), 0, 0, 0, 15 * s, 1.2, 15 * s);
      put(g, ball(), mat(C.hill), 0, 0.4, 0, 12 * s, 7 * s, 12 * s);
      put(g, ball(), mat(C.grass), 4 * s, 0.4, 3 * s, 7 * s, 4.5 * s, 7 * s);
    },
    palm(g) {   // a palm 6 m tall, leaning
      for (let i = 0; i < 4; i++) put(g, cyl(6), mat(C.trunk), 0.25 * i, 0.75 + 1.5 * i, 0, 0.2 - i * 0.025, 1.6, 0.2 - i * 0.025, 0, 0, -0.16);
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; put(g, cone(4), mat(C.leaf), 1.1 + Math.sin(a) * 1.1, 5.9, Math.cos(a) * 1.1, 0.5, 2.6, 0.12, Math.cos(a) * 1.3, a, Math.sin(a) * -1.3); }
    },
    // The sea: a disc `size` m across (default 400) at the piece's y, with a ring of foam round a ship or a dock.
    sea(g, P) {
      const r = (P.size || 400) / 2;
      put(g, geo('seaDisc', () => { const d = new THREE.CircleGeometry(1, 48); d.rotateX(-Math.PI / 2); return d; }), mat(C.sea, { roughness: 0.4 }), 0, 0, 0, r, 1, r);
    },
    foam(g) {   // the foam where a ship's hull meets the sea
      put(g, slab('foam', 1.12, -0.02, 0.02), mat(C.foam), 0, 0, 0, 1, 1, 1);
    },
  });
})();
// A quay: a flat block of ground `w` x `d` m, its top at y 0 (a harbour's street, a town's waterfront).
PROP_LOOKS.quay = (g, P) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(P.w || 40, 2, P.d || 12), PROP_LOOKS.quay.mat || (PROP_LOOKS.quay.mat = Object.assign(new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.9 }), { userData: { weathered: 'none', shared: true } })));
  m.position.y = -1; g.add(m);
};
