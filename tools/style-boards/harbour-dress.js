'use strict';
// In the page the style boards drive (tools/style-boards.cjs), never in the game: the harbour's sea, moored ship and
// rowboat, the pier's piles and planks, the quay's sea wall, the far islands and the clouds, all block-outs around
// js/levels/style-harbour.js's rooms and houses; a direction's hit marks (sprites at the struck point); and the poses
// for each shot. Drawing only: nothing here changes the game's state but where the tool puts its bodies.
// window.harbour.use(D) takes the direction (tools/style-boards/directions.cjs) before the level starts.
window.harbour = (() => {
  let D = null;
  const SEA_Y = -1.05;
  const col = h => new THREE.Color(h);
  const lit = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, ...o });

  // ---- geometry helpers ---------------------------------------------------------------------------------------------
  // Many small pieces as one mesh: each geometry's attributes copied into one indexed geometry (position, normal, uv,
  // and a vertex colour per piece when `tint` is given).
  function merge(parts) {
    const pos = [], nor = [], uv = [], colr = [], idx = [];
    let base = 0;
    for (const { geo, tint } of parts) {
      const g = geo.index ? geo : geo.toNonIndexed();
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      const c = tint ? col(tint) : new THREE.Color(1, 1, 1);
      for (let i = 0; i < P.count; i++) {
        pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i));
        uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); colr.push(c.r, c.g, c.b);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
      else for (let i = 0; i < P.count; i++) idx.push(base + i);
      base += P.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    out.setIndex(idx);
    return out;
  }
  const box = (x, y, z, w, h, d, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
  const cyl = (x, y, z, r, h, seg = 8, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, h, seg); g.translate(x, y, z); return g; };
  const rod = (a, b, r, seg = 6) => {   // a cylinder from point a to point b
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    g.applyQuaternion(q); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    return g;
  };
  const mesh = (G, geo, material) => { const m = new THREE.Mesh(geo, material); G.add(m); return m; };

  // ---- the sea ------------------------------------------------------------------------------------------------------
  // Unlit flat colour, as a cel sea is drawn: shallow, mid and deep bands by distance from the quay, the pier and the
  // hulls (wobbled by noise), foam hugging them and a broken second ring, and the direction's wave marks: `marks`
  // (short crescents), `lines` (long broken ripple lines) or `zigzag` (pop zigzags). It fades to the fog's colour far out.
  const SEA_VERT = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const SEA_FRAG = `uniform vec3 uShallow, uMid, uDeep, uFoam, uMark, uHorizon;
uniform vec4 uBoxes[4]; uniform vec4 uHulls[2];
uniform vec2 uFade, uBands; uniform float uMarks, uFoamW, uMode, uMarkScale;
varying vec3 vW;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
float sdBox(vec2 p, vec4 b) { vec2 d = abs(p - b.xy) - b.zw; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdHull(vec2 p, vec4 s) { vec2 q = (p - s.xy) / s.zw; return (length(q) - 1.0) * min(s.z, s.w); }
float under(float x, float e) { float w = fwidth(x) * 0.75; return 1.0 - smoothstep(e - w, e + w, x); }
void main() {
  vec2 p = vW.xz;
  float d = 1e3;
  for (int i = 0; i < 4; i++) d = min(d, sdBox(p, uBoxes[i]));
  for (int i = 0; i < 2; i++) d = min(d, sdHull(p, uHulls[i]));
  float dd = d + (n2(p * 0.16) - 0.5) * 2.2 + (n2(p * 0.6) - 0.5) * 0.6;
  vec3 c = mix(uDeep, uMid, under(dd, uBands.y));
  c = mix(c, uShallow, under(dd, uBands.x));
  float foam = under(dd - (n2(p * 1.3) - 0.5) * 0.5, uFoamW);
  float ring = under(abs(dd - uFoamW * 2.8), uFoamW * 0.32) * under(0.55, n2(p * 0.8 + 3.1));
  float mark = 0.0;
  vec2 g = p / uMarkScale, id = floor(g), f = fract(g) - 0.5;
  float r = h21(id), keep = under(r, uMarks) * (1.0 - under(dd, uFoamW * 3.2));
  vec2 o = (vec2(h21(id + 7.1), h21(id + 3.3)) - 0.5) * 0.45;
  if (uMode < 0.5) {   // crescents
    vec2 q = (f - o) * vec2(1.0, 2.8);
    mark = under(abs(length(q) - 0.2), 0.04) * step(0.04, q.y) * keep;
  } else if (uMode < 1.5) {   // long broken ripple lines
    float y = p.y + sin(p.x * 0.21 + n2(p * 0.05) * 6.0) * 0.9;
    float a = abs(fract(y / (uMarkScale * 0.42)) - 0.5);
    mark = under(a, 0.045) * under(0.42, n2(vec2(p.x * 0.09, y * 0.5))) * (1.0 - under(dd, uFoamW * 3.2));
  } else {   // zigzags
    vec2 q = f - o;
    float z = abs(abs(fract(q.x * 3.0) - 0.5) * 0.5 - (q.y + 0.1) * 0.9);
    mark = under(z, 0.035) * under(abs(q.x), 0.3) * under(abs(q.y), 0.2) * keep;
  }
  c = mix(c, uMark, mark);
  c = mix(c, uFoam, max(foam, ring));
  c = mix(c, uHorizon, smoothstep(uFade.x, uFade.y, distance(p, cameraPosition.xz)));
  gl_FragColor = vec4(c, 1.0);
  ${COLOR_OUT}
}`;
  function sea(G, S) {
    const v4 = a => new THREE.Vector4(...a);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.ShaderMaterial({
      uniforms: {
        uShallow: { value: col(S.shallow) }, uMid: { value: col(S.mid) }, uDeep: { value: col(S.deep) }, uFoam: { value: col(S.foam) },
        uMark: { value: col(S.mark) }, uHorizon: { value: scene.fog.color.clone() },
        // the quay's front, the pier, the ship and the rowboat (centre x, z and half sizes)
        uBoxes: { value: [v4([15, 4.5, 49, 4.5]), v4([17, -12, 5, 12]), v4([15, 40, 1, 1]), v4([15, 40, 1, 1])] },
        uHulls: { value: [v4([30.2, -12.5, 3.9, 13]), v4([8.2, -11, 1.1, 2.6])] },
        uFade: { value: new THREE.Vector2(S.fade?.[0] ?? 70, S.fade?.[1] ?? 190) }, uBands: { value: new THREE.Vector2(...(S.bands || [3.5, 13])) },
        uMarks: { value: S.marks ?? 0.35 }, uFoamW: { value: S.foamW ?? 0.55 }, uMode: { value: { marks: 0, lines: 1, zigzag: 2 }[S.mode || 'marks'] },
        uMarkScale: { value: S.markScale ?? 5 },
      },
      vertexShader: SEA_VERT, fragmentShader: SEA_FRAG }));
    m.rotation.x = -Math.PI / 2; m.position.set(15, SEA_Y, -40);
    G.add(m);
    return m;
  }

  // ---- the pier and the quay's sea wall -----------------------------------------------------------------------------
  function pier(G, P) {
    const planks = [], frame = [];
    const [x0, x1, z0, z1] = [12, 22, -24, 0];
    for (let x = x0 + 0.03, i = 0; x < x1 - 0.1; x += 0.56, i++) {   // planks along z, 0.5 m wide, a dark gap between
      const tint = [P.plank, P.plank2, P.plank, P.plank3][i % 4];
      planks.push({ geo: box(x + 0.25, 0.035, (z0 + z1) / 2 - 0.02, 0.5, 0.07, z1 - z0 - 0.04), tint });
    }
    // Under the planks a dark board 1 cm below their tops shows in the gaps: a line of colour, not a step deep enough
    // for every direction's ink to outline each plank.
    frame.push({ geo: box((x0 + x1) / 2, 0.03, (z0 + z1) / 2, x1 - x0, 0.06, z1 - z0), tint: P.dark });
    const deck = mesh(G, merge(planks), lit(0xffffff, { vertexColors: true }));
    mesh(G, merge(frame), lit(0xffffff, { vertexColors: true }));
    // Piles down into the sea, edge beams, bollards on the corners and a coil of rope.
    const wood = [];
    for (let z = z0 + 0.4; z <= z1 - 0.4; z += 3.2) for (const x of [x0 + 0.25, x1 - 0.25]) wood.push({ geo: cyl(x, -1.4, z, 0.24, 2.6, 8), tint: P.pile });
    for (const x of [x0 + 0.25, (x0 + x1) / 2, x1 - 0.25]) wood.push({ geo: cyl(x, -1.4, z0 + 0.25, 0.26, 2.6, 8), tint: P.pile });
    wood.push({ geo: box(x0 + 0.15, -0.3, (z0 + z1) / 2, 0.3, 0.42, z1 - z0), tint: P.beam }, { geo: box(x1 - 0.15, -0.3, (z0 + z1) / 2, 0.3, 0.42, z1 - z0), tint: P.beam },
              { geo: box((x0 + x1) / 2, -0.3, z0 + 0.15, x1 - x0, 0.42, 0.3), tint: P.beam });
    for (const [x, z] of [[x0 + 0.45, z0 + 0.45], [x1 - 0.45, z0 + 0.45], [x1 - 0.45, -8], [x1 - 0.45, -17], [x0 + 0.45, -9]])
      wood.push({ geo: cyl(x, 0.45, z, 0.22, 0.9, 10, 0.26), tint: P.bollard }, { geo: cyl(x, 0.92, z, 0.28, 0.08, 10), tint: P.bollard });
    mesh(G, merge(wood), lit(0xffffff, { vertexColors: true }));
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 6, 14), lit(P.rope));
    coil.rotation.x = Math.PI / 2; coil.position.set(x1 - 1.3, 0.12, -16.4); G.add(coil);
    // The quay's sea wall from its floor down into the water, either side of the pier.
    mesh(G, merge([{ geo: box(-11, -1.0, -0.3, 46, 1.6, 0.6) }, { geo: box(43, -1.0, -0.3, 42, 1.6, 0.6) }]), lit(P.wall));
    return deck;
  }

  // ---- hulls --------------------------------------------------------------------------------------------------------
  // A lofted hull, bow toward -z: `len` long, `beam` wide, `depth` from the gunwale to the keel, its gunwale rising at
  // bow and stern (`sheer`). One indexed grid, so its normals are smooth; stern closed by a fan.
  const halfBeam = (t, beam) => { const b = beam / 2; return t > 0.62 ? b * Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2)) : b * (0.86 + 0.14 * Math.sin(t / 0.62 * Math.PI / 2)); };
  // The deck: the hull's outline at `y`, a little inside it.
  function deckGeo(len, beam, inset = 0.25) {
    const shape = new THREE.Shape(), N = 26, zAt = t => len / 2 - t * len + (t === 1 ? inset : 0);
    for (let i = 0; i <= N; i++) { const t = i / N; shape[i ? 'lineTo' : 'moveTo'](Math.max(halfBeam(t, beam) - inset, 0.01), -zAt(t)); }
    for (let i = N; i >= 0; i--) { const t = i / N; shape.lineTo(-Math.max(halfBeam(t, beam) - inset, 0.01), -zAt(t)); }
    const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2);   // facing up; the shape's -y becomes +z
    return g;
  }
  function hullGeo(len, beam, depth, sheer, flare = 1) {
    const N = 26, M = 16, pos = [], idx = [];
    const half = t => halfBeam(t, beam);
    for (let i = 0; i <= N; i++) {
      const t = i / N, z = len / 2 - t * len, b = Math.max(half(t), 0.02), top = sheer * ((2 * t - 1) ** 2), deep = depth * (t > 0.8 ? 1 - (t - 0.8) * 1.6 : 1);
      for (let j = 0; j <= M; j++) {
        const a = -Math.PI / 2 + j / M * Math.PI, s = Math.sin(a), c = Math.cos(a);
        pos.push(s * b * (1 + (flare - 1) * c), top - deep * Math.pow(c, 0.55), z);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j, b = a + M + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const c0 = pos.length / 3; pos.push(0, sheer * 0.6 - depth * 0.3, len / 2);   // the stern's fan
    for (let j = 0; j < M; j++) idx.push(c0, j, j + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
    return g;
  }
  // The moored ship along the pier: hull, a painted wale, the deck and its stern castle, gun ports, one mast with a yard
  // and a bellied sail, the bowsprit, stays, and a plain flag (no emblem).
  function ship(G, S) {
    const g = new THREE.Group(); g.position.set(30.2, SEA_Y, -12.5); G.add(g);
    const L = 25, B = 7.6, H = 4.2, sheer = 0.9;
    const hull = new THREE.Mesh(hullGeo(L, B, H, sheer), lit(S.hull, { side: THREE.DoubleSide })); hull.position.y = 3.1; g.add(hull);
    const wale = new THREE.Mesh(hullGeo(L * 1.002, B * 1.03, 0.55, sheer), lit(S.wale)); wale.position.y = 2.55; g.add(wale);
    const deck = new THREE.Mesh(deckGeo(L, B), lit(S.deck)); deck.position.y = 2.62; g.add(deck);
    const parts = [];
    parts.push({ geo: box(0, 3.65, 9.6, B * 0.86, 2.0, 5.2), tint: S.castle });      // the stern castle
    parts.push({ geo: box(0, 4.75, 9.6, B * 0.92, 0.2, 5.6), tint: S.rail });
    for (let z = -8; z <= 6; z += 2.8) for (const sx of [-1, 1]) parts.push({ geo: box(sx * (B / 2 - 0.02), 1.85, z, 0.12, 0.6, 0.7), tint: S.port });   // gun ports
    for (let z = 7.5; z <= 11.5; z += 1.6) for (const sx of [-1, 1]) parts.push({ geo: box(sx * (B * 0.43), 4.0, z, 0.1, 0.55, 0.8), tint: S.window });
    mesh(g, merge(parts), lit(0xffffff, { vertexColors: true }));
    const spars = [
      { geo: cyl(0, 12.6, -1.5, 0.28, 20, 10, 0.18), tint: S.mast },                 // the mast
      { geo: rod([-6.4, 18.6, -1.5], [6.4, 18.6, -1.5], 0.14), tint: S.mast },        // the yards
      { geo: rod([-5.2, 9.6, -1.5], [5.2, 9.6, -1.5], 0.14), tint: S.mast },
      { geo: rod([0, 3.8, -13.4], [0, 7.4, -20.5], 0.16), tint: S.mast },             // the bowsprit
      { geo: cyl(0, 6.4, 7.4, 0.18, 7.6, 8, 0.12), tint: S.mast },                   // the mizzen
    ];
    const stays = [[[0, 22.4, -1.5], [0, 7.2, -20.2]], [[0, 22.4, -1.5], [0, 4.9, 11.8]], [[-6.3, 18.6, -1.5], [-3.6, 3.3, -1.0]],
                   [[6.3, 18.6, -1.5], [3.6, 3.3, -1.0]], [[0, 10.1, 7.4], [0, 4.9, 12.0]]];
    for (const [a, b] of stays) spars.push({ geo: rod(a, b, 0.045, 4), tint: S.rope });
    mesh(g, merge(spars), lit(0xffffff, { vertexColors: true }));
    // The sail: a plane bellied forward (toward the bow), its lower edge on the lower yard.
    const sail = new THREE.PlaneGeometry(12, 8.6, 12, 8), P = sail.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), u = x / 6, v = y / 4.3;
      P.setZ(i, -(1 - u * u) * (1 - 0.35 * v * v) * 1.5 - (v + 1) * 0.15);
      P.setX(i, x * (0.86 + 0.14 * (v + 1) / 2));
    }
    sail.computeVertexNormals();
    const sm = new THREE.Mesh(sail, lit(S.sail, { side: THREE.DoubleSide })); sm.position.set(0, 14.1, -1.65); g.add(sm);
    if (S.sailStripe) {   // one broad band across the sail
      const band = new THREE.PlaneGeometry(12.06, 1.8, 12, 1), Q = band.attributes.position;
      for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i), u = x / 6, v = y / 4.3;
        Q.setZ(i, -(1 - u * u) * (1 - 0.35 * v * v) * 1.5 - (v + 1) * 0.15 - 0.03); Q.setX(i, x * (0.86 + 0.14 * (v + 1) / 2)); }
      band.computeVertexNormals();
      const bm = new THREE.Mesh(band, lit(S.sailStripe, { side: THREE.DoubleSide })); bm.position.set(0, 14.1, -1.65); g.add(bm);
    }
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5, 6, 1), lit(S.flag, { side: THREE.DoubleSide }));
    const F = flag.geometry.attributes.position; for (let i = 0; i < F.count; i++) F.setZ(i, Math.sin(F.getX(i) * 1.6) * 0.18);
    flag.geometry.computeVertexNormals(); flag.position.set(0, 23.2, -0.25); flag.rotation.y = Math.PI / 2; g.add(flag);
    return g;
  }
  function rowboat(G, S) {
    const g = new THREE.Group(); g.position.set(8.2, SEA_Y, -11); g.rotation.y = 0.08; G.add(g);
    mesh(g, hullGeo(5, 2.0, 0.9, 0.25), lit(S.boat, { side: THREE.DoubleSide })).position.y = 0.55;
    mesh(g, merge([{ geo: box(0, 0.42, 0.4, 1.7, 0.08, 0.35), tint: S.boatSeat }, { geo: box(0, 0.42, -0.9, 1.5, 0.08, 0.35), tint: S.boatSeat },
                   { geo: rod([-0.6, 0.5, 0.4], [-1.9, 0.0, 1.6], 0.04), tint: S.boatSeat }]), lit(0xffffff, { vertexColors: true }));
  }

  // ---- far islands and clouds ---------------------------------------------------------------------------------------
  function islands(G, I) {
    const haze = scene.fog.color.clone();
    for (const [x, z, w, h, d, k] of [[-120, -150, 70, 22, 30, 0.35], [-40, -175, 40, 13, 20, 0.5], [70, -165, 90, 30, 34, 0.42], [150, -120, 50, 16, 24, 0.55]]) {
      const geo = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(w / 2, h, d / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col(I.land).lerp(haze, k * (I.haze ?? 1)), fog: false }));
      m.position.set(x, SEA_Y - 0.5, z); G.add(m);
      if (I.top) {   // a lighter crown (the lit side of the land)
        const top = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 3.2).scale(w / 2.25, h * 0.98, d / 2.25),
          new THREE.MeshBasicMaterial({ color: col(I.top).lerp(haze, k * (I.haze ?? 1)), fog: false }));
        top.position.set(x - w * 0.06, SEA_Y - 0.5, z + 1.5); G.add(top);
      }
    }
  }
  // A cloud drawn on a canvas in the direction's manner: `fill` with a `shade` underside, an optional `line` round it
  // (`lineW` px) and `hatch` lines in the shade.
  function cloudTex(C, seed) {
    const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const puffs = [];
    const n = C.long ? 9 : 7;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = 70 + t * (W - 140) + (rnd() - 0.5) * 30;
      const r = (C.long ? 34 : 52) + Math.sin(t * Math.PI) * (C.long ? 30 : 58) + rnd() * 18;
      puffs.push([x, H - 46 - r * (C.long ? 0.55 : 0.8) + (rnd() - 0.5) * 10, r]);
    }
    const shape = (dy = 0, grow = 0) => { g.beginPath(); for (const [x, y, r] of puffs) { g.moveTo(x + r + grow, y + dy); g.arc(x, y + dy, r + grow, 0, Math.PI * 2); }
      g.rect(puffs[0][0], H - 70 + dy - grow, puffs[n - 1][0] - puffs[0][0], 26 + grow * 2); };
    if (C.line) { g.fillStyle = C.line; shape(0, C.lineW / 2); g.fill(); }
    g.fillStyle = C.shade; shape(); g.fill();
    g.save(); shape(); g.clip();
    g.fillStyle = C.fill; shape(-(C.lift ?? 22)); g.fill();
    if (C.hatch) { g.strokeStyle = C.hatch; g.lineWidth = 3; for (let x = -H; x < W; x += 11) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H * 0.5, H - 70); g.stroke(); } }
    g.restore();
    if (C.hatch) { g.save(); shape(-(C.lift ?? 22)); g.clip(); g.fillStyle = C.fill; shape(-(C.lift ?? 22)); g.fill(); g.restore(); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function clouds(G, C) {
    const list = C.at || [[-60, 70, -170, 130, 0], [55, 82, -178, 160, 1], [150, 60, -120, 110, 2], [-150, 55, -60, 120, 3], [20, 95, 160, 170, 4], [-80, 85, 150, 140, 5]];
    for (const [x, y, z, w, seed] of list) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex(C, seed + 1), fog: false, depthWrite: false, transparent: true, color: col(C.tint ?? 0xffffff) }));
      m.position.set(x, y, z); m.scale.set(w, w / 2, 1); m.renderOrder = -1; G.add(m);
    }
  }

  // ---- the stage hook -----------------------------------------------------------------------------------------------
  const built = { sea: null };
  visuals.hooks.stage.push((def, b) => {
    if (def.id !== 'style-harbour' || !D) return;
    const G = b.group;
    built.sea = sea(G, D.sea);
    pier(G, D.pier);
    ship(G, D.ship); rowboat(G, D.ship);
    islands(G, D.islands);
    if (D.clouds) clouds(G, D.clouds);
    camera.far = Math.max(camera.far, 230); camera.updateProjectionMatrix();
  });

  // ---- hit marks ----------------------------------------------------------------------------------------------------
  // A direction's mark where a blow lands, a sprite facing the camera: `burst` (a jagged star, `fill` inside a `line`,
  // halftone dots), `puff` (a white star and round smoke puffs), `word` (hand-lettered sound: `text` in `fill` with a
  // `line` outline, slanted), `slash` (a white crescent).
  const marks = [];
  function markTex(M) {
    const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'), c = S / 2;
    let s = (M.seed || 3) * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const star = (n, r0, r1, jitter) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 - Math.PI / 2,
      r = (i % 2 ? r0 : r1) * (1 + (rnd() - 0.5) * jitter); g[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * r, c + Math.sin(a) * r); } g.closePath(); };
    if (M.kind === 'burst') {
      star(M.points || 12, S * 0.2, S * 0.46, 0.35); g.fillStyle = M.line; g.fill();
      star(M.points || 12, S * 0.16, S * 0.4, 0.3); g.fillStyle = M.fill; g.fill();
      if (M.dots) { g.save(); g.clip(); g.fillStyle = M.dots; for (let y = 0; y < S; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < S; x += 16) {
        const r = 2.2 + 3.6 * Math.hypot(x - c, y - c) / S; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); } g.restore(); }
    } else if (M.kind === 'puff') {
      g.fillStyle = M.line; for (const [x, y, r] of [[-0.22, 0.18, 0.13], [0.24, 0.2, 0.11], [0.02, 0.3, 0.1], [-0.3, -0.05, 0.08], [0.31, -0.08, 0.09]])
        { g.beginPath(); g.arc(c + x * S, c + y * S, r * S + 6, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = M.smoke; for (const [x, y, r] of [[-0.22, 0.18, 0.13], [0.24, 0.2, 0.11], [0.02, 0.3, 0.1], [-0.3, -0.05, 0.08], [0.31, -0.08, 0.09]])
        { g.beginPath(); g.arc(c + x * S, c + y * S, r * S, 0, Math.PI * 2); g.fill(); }
      star(8, S * 0.09, S * 0.33, 0.2); g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = M.line; g.stroke(); g.fillStyle = M.fill; g.fill();
    } else if (M.kind === 'slash') {
      g.lineCap = 'round';
      for (const [w, st] of [[38, M.line], [22, M.fill]]) { g.strokeStyle = st; g.lineWidth = w; g.beginPath(); g.arc(c - S * 0.1, c + S * 0.12, S * 0.36, -Math.PI * 0.95, -Math.PI * 0.18); g.stroke(); }
    }
    if (M.text) {
      g.save(); g.translate(c, c + (M.kind === 'word' ? 0 : S * 0.02)); g.rotate(M.tilt ?? -0.18);
      g.font = M.font || `900 ${S * 0.2}px Impact, 'Arial Black', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const letters = [...M.text], widths = letters.map(l => g.measureText(l).width), total = widths.reduce((a, b) => a + b, 0) * 0.92;
      let x = -total / 2;
      letters.forEach((l, i) => {
        const jy = (rnd() - 0.5) * S * 0.04, rot = (rnd() - 0.5) * 0.22, sc = 1 + (i === 0 ? 0.25 : (rnd() - 0.4) * 0.16);
        g.save(); g.translate(x + widths[i] * 0.46, jy); g.rotate(rot); g.scale(sc, sc);
        if (M.shadow) { g.fillStyle = M.shadow; g.fillText(l, S * 0.022, S * 0.022); }
        g.lineJoin = 'round'; g.lineWidth = M.textLineW || 18; g.strokeStyle = M.textLine || M.line; g.strokeText(l, 0, 0);
        g.fillStyle = M.textFill || M.fill; g.fillText(l, 0, 0);
        g.restore(); x += widths[i] * 0.92;
      });
      g.restore();
    }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function mark(M, at) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex(M), depthTest: false, depthWrite: false, transparent: true, fog: false, color: col(M.tint ?? 0xffffff) }));
    m.position.set(at.x + (M.dx || 0), at.y + (M.dy || 0), at.z + (M.dz || 0)); m.scale.setScalar(M.size || 2); m.renderOrder = 999;
    scene.add(m); marks.push(m);
    return m;
  }
  function clearMarks() { for (const m of marks) { scene.remove(m); m.material.map.dispose(); m.material.dispose(); } marks.length = 0; }
  // The style pass's hit uniforms (tools/style-boards/style-lab-patch.cjs): speed lines toward `focus` (0..1 of the
  // screen), the impact frame's two tones, a print shift in px.
  function hitPost(u) {
    for (const M of [styleLab.materials?.scene, styleLab.materials?.prepass]) {
      if (!M || !M.uniforms.uSpeed) continue;
      const U = M.uniforms;
      if (u.focus) U.uFocus.value.set(...u.focus);
      U.uSpeed.value = u.speed || 0; U.uImpact.value = u.impact || 0; U.uShift.value = u.shift || 0;
    }
  }

  return { use(d) { D = d; }, built, mark, clearMarks, hitPost, SEA_Y };
})();
