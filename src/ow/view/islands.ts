// The islands, drawn: each island's land is a mesh built from the same generator the sim uses (its coastline,
// heights, beaches, paths and places), its props one instanced mesh per kind. All of it is cel-shaded on the shared
// ramp (atmosphere.ts). The land's shader adds what a vertex colour cannot: a soft colour noise so no field is one
// flat tone, wet sand and a foam line that laps at the waterline, and the shallows' turquoise and caustics under the
// see-through sea. Bushes and flowers are scattered by the view alone (the sim never sees them). Islands stream in and
// out with the salvaged IslandStreamer (src/world/streaming.ts): built ahead of the ship's course, dropped well behind.
//
// View code: reads the generated island, never the sim's state.
import { Solids } from './solids.ts';
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { IslandStreamer, type IslandEntry } from '../../world/streaming.ts';
import { generateIsland, heightAt, coastAt, type Island } from '../sim/island.ts';
import { reachOf, type OwData, type IslandDef } from '../sim/data.ts';
import { toonRamp, type SeaColours } from './atmosphere.ts';
import * as P from './props.ts';

/** Shared by the land: value noise, two octaves. */
const NOISE = `float owHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float owNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(owHash(i), owHash(i + vec2(1.0, 0.0)), f.x), mix(owHash(i + vec2(0.0, 1.0)), owHash(i + vec2(1.0, 1.0)), f.x), f.y); }`;
/** Flower heads, picked per clump. */
const BLOOMS = [0xffe066, 0xff7aa8, 0xfff4e8, 0xff9a3c, 0xb79cff, 0xff5a5a];

/** m between the land mesh's vertices. */
const CELL = 4;
/** ms of island building before it yields to the next frame. */
const SLICE_MS = 3;
/** ms of building before a yield while the loading screen is up. */
const LOAD_SLICE_MS = 60;
/** ms of building before a yield while the player stands on the island still building: a dropped frame at most. */
const URGENT_SLICE_MS = 20;

export interface IslandScene { group: THREE.Group; island: Island }

export class Islands {
  readonly streamer: IslandStreamer<IslandScene>;
  readonly loadMs: Record<string, number> = {};
  private readonly scene: THREE.Scene;
  private readonly geoms: Map<string, THREE.BufferGeometry>;
  private readonly d: OwData;
  private readonly land: THREE.MeshToonMaterial;
  private readonly props = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() });
  /**
   * (the tenth review: "the props have no outlines" next to the inked fighters) the islands' made things and stones wear
   * the same ink as the figures: an inverted hull, the prop's own mesh welded and pushed out along its normals, drawn on
   * the prop's own instance matrices; it thins out with distance and is gone past about 90 m. Trees, grass, bushes and
   * flowers stay soft (they are many, and leaves are not inked in the Story's look either).
   */
  private readonly ink = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `void main() {
        mat4 m = modelMatrix * instanceMatrix;
        vec4 wp = m * vec4(position, 1.0);
        vec3 n = normalize((m * vec4(normal, 0.0)).xyz);
        float d = distance(cameraPosition, wp.xyz);
        wp.xyz += n * clamp(d * 0.0055, 0.025, 0.08) * (1.0 - smoothstep(60.0, 90.0, d));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.07, 0.05, 0.04, 1.0); }',
  });
  private readonly hulls = new Map<string, THREE.BufferGeometry | null>();
  private hull(kind: string): THREE.BufferGeometry | null {
    if (this.hulls.has(kind)) return this.hulls.get(kind)!;
    let h: THREE.BufferGeometry | null = null;
    const g = this.geoms.get(kind);
    if (g && !/^prop-(palm|pine|broadleaf)$|^deco-(bush|flowers|grass)$/.test(kind)) {
      const b = new THREE.BufferGeometry(); b.setAttribute('position', g.getAttribute('position').clone()); if (g.index) b.setIndex(g.index.clone());
      h = mergeVertices(b, 1e-3); h.computeVertexNormals(); h.computeBoundingSphere();
    }
    this.hulls.set(kind, h);
    return h;
  }
  /** The ink round an instanced prop, sharing its matrices. */
  private inked(kind: string, im: THREE.InstancedMesh): THREE.InstancedMesh | null {
    const h = this.hull(kind);
    if (!h) return null;
    const om = new THREE.InstancedMesh(h, this.ink, im.count);
    om.instanceMatrix = im.instanceMatrix; om.boundingSphere = im.boundingSphere;
    om.castShadow = om.receiveShadow = false;
    return om;
  }
  private readonly time = { value: 0 };
  readonly built = new Map<string, Island>();
  /** what the camera may not pass through on each built island (solids.ts) */
  readonly solids = new Map<string, Solids>();
  /** where the camera and the player are this frame: bushes fade near both */
  readonly near = { cam: { value: new THREE.Vector3() }, player: { value: new THREE.Vector3() } };
  private readonly bush: THREE.MeshToonMaterial;
  /** each built island's farthest coast from its centre (m) */
  private readonly reach = new Map<string, number>();
  /** The longest piece of island building done in one go (ms): the build yields to frames between pieces. */
  longestSlice = 0;
  /** which build and piece that was (island id, piece number, ms since the build started): for the test's message */
  longestAt = '';
  /** set once the page is up: builds started before (the start island, under the loading screen) are not counted */
  counting = false;
  /** set by the page while the player stands on an island not built yet (a teleport, a slow machine): build it in big pieces */
  urgent = false;
  /** True while an island is being built. */
  building = false;

  constructor(scene: THREE.Scene, geoms: Map<string, THREE.BufferGeometry>, d: OwData, sea: SeaColours) {
    this.scene = scene; this.d = d;
    // the plants and rocks are built here (props.ts); the places (camps, forts, towers) still come from the pack
    this.geoms = new Map(geoms);
    this.geoms.set('prop-palm', P.palm()); this.geoms.set('prop-pine', P.pine()); this.geoms.set('prop-broadleaf', P.broadleaf()); this.geoms.set('prop-rock', P.rock());
    this.geoms.set('deco-bush', P.bush()); this.geoms.set('deco-flowers', P.flowers());
    this.geoms.set('deco-grass', P.grass()); this.geoms.set('deco-stones', P.stones()); this.geoms.set('deco-log', P.log());
    // a bush near the camera or the player dissolves (a screen-door fade), so neither is ever inside one
    this.bush = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() });
    this.bush.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uCamAt: this.near.cam, uPlayerAt: this.near.player });
      sh.vertexShader = 'varying vec3 vBushW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 bw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        bw = instanceMatrix * bw;
        #endif
        vBushW = (modelMatrix * bw).xyz;`);
      sh.fragmentShader = 'varying vec3 vBushW; uniform vec3 uCamAt; uniform vec3 uPlayerAt;\n' + sh.fragmentShader.replace('void main() {', `void main() {
        float fadeC = smoothstep(1.6, 3.4, distance(vBushW, uCamAt));
        float fadeP = smoothstep(0.9, 2.0, distance(vBushW.xz, uPlayerAt.xz));
        float keep = min(fadeC, fadeP);
        if (keep < 0.999 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > keep) discard;`);
    };
    this.land = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() });
    this.land.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uTime: this.time, uShallow: { value: sea.shallow }, uDeep: { value: sea.deep }, uFoam: { value: sea.foam } });
      sh.vertexShader = 'varying vec3 vWp; varying float vSlope;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vWp = (modelMatrix * vec4(position, 1.0)).xyz;
        vSlope = length(normal.xz) / max(normal.y, 0.05);`);
      sh.fragmentShader = 'uniform float uTime; uniform vec3 uShallow, uDeep, uFoam; varying vec3 vWp; varying float vSlope;\n' + NOISE + '\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 q = vWp.xz;
          // two noises break every field into patches, lighter and darker
          float n = owNoise(q * 0.09) * 0.6 + owNoise(q * 0.37) * 0.4;
          diffuseColor.rgb *= 0.88 + n * 0.24;
          if (vWp.y < 1.6) {   // the shore's work only near the waterline
          // the tide: the waterline creeps up and down the sand, a little out of step along the shore
          float tide = sin(uTime * 0.7 + owNoise(q * 0.05) * 9.0) * 0.14;
          float y = vWp.y - tide;
          diffuseColor.rgb *= 1.0 - 0.28 * smoothstep(0.7, 0.1, y) * step(-0.1, y);
          // under the sea: turquoise over sand, deepening to the open water's colour, with caustics in the shallows
          float under = smoothstep(0.0, -0.4, y);
          vec3 lagoon = mix(diffuseColor.rgb * uShallow * 2.2, uDeep * 0.8, smoothstep(-1.0, -7.0, y));
          float c1 = owNoise(q * 0.45 + uTime * 0.25), c2 = owNoise(q * 0.45 - uTime * 0.21 + 3.1);
          float cd = c1 - c2, cm = abs(cd) / max(fwidth(cd), 1e-4) * length(fwidth(q));   // metres off the caustic's line
          lagoon += uFoam * (1.0 - smoothstep(0.1, 0.25, cm)) * 0.3 * smoothstep(-4.0, -0.5, y);
          diffuseColor.rgb = mix(diffuseColor.rgb, lagoon, under);
          // the foam line where the wave breaks on the sand, about a metre wide however flat the shore (the slope
          // turns the height off the waterline into metres), broken up along the shore
          float band = 1.0 - smoothstep(0.6, 1.2, abs(y + 0.02) / max(vSlope, 0.02));
          float br = step(0.35, owNoise(q * 0.6 + vec2(uTime * 0.3, 0.0)));
          diffuseColor.rgb = mix(diffuseColor.rgb, uFoam, band * br * 0.9);
          }
        }`);
    };
    const entries: IslandEntry[] = d.islands.map(i => ({ id: i.id, x: i.x, z: i.z, radius: i.placeholder ? 16 : reachOf(d, i) * 1.3 }));
    this.streamer = new IslandStreamer<IslandScene>(entries, {
      load: e => this.build(e.id),
      unload: (_e, s) => { this.scene.remove(s.group); s.group.traverse(o => { if (o instanceof THREE.Mesh && o.userData.own) o.geometry.dispose(); }); },
    }, { loadAt: 900, lookAhead: 30, dropAt: 1600, parallel: 1 });
  }

  /**
   * The island's scene, built over several frames: the work yields once a piece passes SLICE_MS, so a ship sailing
   * toward an island never drops a frame for it (laptop, 2026-12-07: a 150 ms build in one go made the sailing hitch).
   */
  /** A long-tail island the sim generated past the last ring (its `tail` event): streamed like the rest. */
  add(def: IslandDef): void { this.streamer.add({ id: def.id, x: def.x, z: def.z, radius: reachOf(this.d, def) * 1.3 }); }

  async build(id: string): Promise<IslandScene> {
    this.building = true;
    try { return await this.buildSliced(id); } finally { this.building = false; }
  }

  private async buildSliced(id: string): Promise<IslandScene> {
    // start in a task of its own: the streamer asks from inside a frame, and the build's first piece would otherwise run
    // on into the rest of that frame (its render included) before its first yield
    await new Promise(r => setTimeout(r, 0));
    const t0 = performance.now(), count = this.counting;
    let t = performance.now(), piece = 0;
    const note = (now: number) => { if (count && now - t > this.longestSlice) { this.longestSlice = now - t; this.longestAt = `${id} piece ${piece} at ${(t - t0).toFixed(0)} ms`; } };
    // under the loading screen nobody is sailing: bigger pieces, so the first island is not spread over dozens of frames
    // each drawn in between (row 15: the open world loaded in 3.1 s, 2 s of it the first island's build)
    const step = async () => {
      const now = performance.now();
      if (now - t < (!count ? LOAD_SLICE_MS : this.urgent ? URGENT_SLICE_MS : SLICE_MS)) return;
      note(now); piece++;
      await new Promise(r => setTimeout(r, 0));
      t = performance.now();
    };
    const def = this.d.islands.find(i => i.id === id)!, I = generateIsland(this.d, def);
    this.built.set(id, I);
    this.solids.set(id, new Solids(I));
    const group = new THREE.Group();
    if (I.placeholder) {
      const raft = new THREE.Mesh(this.geoms.get('raft')!, this.props);
      raft.position.set(I.x, 0.05, I.z);
      group.add(raft);
    } else {
      const g = await this.landMesh(I, step), m = new THREE.Mesh(g, this.land);
      m.userData.own = true; m.receiveShadow = true; group.add(m);
      // props: one instanced mesh per kind
      const kinds = new Map<string, typeof I.props>();
      for (const p of I.props) { if (!kinds.has(p.kind)) kinds.set(p.kind, []); kinds.get(p.kind)!.push(p); }
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
      for (const [kind, list] of kinds) {
        const geo = this.geoms.get(kind);
        if (!geo) continue;
        const im = new THREE.InstancedMesh(geo, this.props, list.length);
        list.forEach((p, i) => {
          q.setFromAxisAngle(up, p.yaw); v.set(p.x, heightAt(I, p.x, p.z) - 0.1, p.z); s.setScalar(p.s);
          mtx.compose(v, q, s); im.setMatrixAt(i, mtx);
        });
        im.computeBoundingSphere();
        im.castShadow = true; im.receiveShadow = true;
        group.add(im);
        const om = this.inked(kind, im); if (om) group.add(om);
        await step();
      }
      if (I.blocks.length) {
        const town = new THREE.Mesh(P.houses(I.blocks, (x, z) => heightAt(I, x, z)), this.props);
        town.castShadow = town.receiveShadow = true; town.userData.own = true; group.add(town);
        await step();
      }
      const deco = await this.decorate(I, step); for (const m of deco) group.add(m);
      const dock = this.pier(I); group.add(dock);
    }
    this.scene.add(group);
    note(performance.now());
    this.loadMs[id] = performance.now() - t0;
    return { group, island: I };
  }

  /** A grid over the island out past its coast, coloured by height, slope and the paths. */
  private async landMesh(I: Island, step: () => Promise<void>): Promise<THREE.BufferGeometry> {
    let reach = 0;
    for (let a = 0; a < 64; a++) reach = Math.max(reach, coastAt(I, a / 64 * Math.PI * 2));
    this.reach.set(I.id, reach);
    reach = reach * 1.25 + 24;
    const N = Math.ceil(reach * 2 / CELL), x0 = I.x - N * CELL / 2, z0 = I.z - N * CELL / 2;
    const n = (N + 1) * (N + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const grass = new THREE.Color(I.look.grass), sand = new THREE.Color(I.look.sand), rock = new THREE.Color(I.look.rock), dirt = new THREE.Color('#8a6e4a');
    // (the fifth review: "flat olive ground with no colour bands") wider swings: sun-dried straw, deep lush green, and
    // a warm clover tint in between, so a slope reads in bands from far off. (The ninth review: "golden light washes it
    // out") the straw is kept to a tint, so under a warm sun a green island still reads green, not olive.
    const dry = grass.clone().lerp(new THREE.Color('#b9b45c'), 0.36), lush = grass.clone().lerp(new THREE.Color('#2a6630'), 0.6), warm = grass.clone().lerp(new THREE.Color('#8a9a3a'), 0.5), tone = new THREE.Color();
    const c = new THREE.Color();
    const segs: number[] = [];
    for (const p of I.paths) for (let k = 2; k < p.pts.length; k += 2) segs.push(p.pts[k - 2], p.pts[k - 1], p.pts[k], p.pts[k + 1]);
    for (const T of I.towns) for (const st of T.streets) for (let k = 2; k < st.length; k += 2) segs.push(st[k - 2], st[k - 1], st[k], st[k + 1]);
    const cobble = new THREE.Color('#b9a98a');
    const inPlaza = (x: number, z: number) => {
      for (const T of I.towns) {
        const dx = x - T.x, dz = z - T.z, c = Math.cos(T.yaw), s = Math.sin(T.yaw);
        if (Math.abs(dx * c - dz * s) < T.pw + 1 && Math.abs(dx * s + dz * c) < T.pd + 1) return true;
      }
      return false;
    };
    const pathD = (x: number, z: number) => {
      let best = Infinity;
      for (let k = 0; k < segs.length; k += 4) {
        const ax = segs[k], az = segs[k + 1], bx = segs[k + 2], bz = segs[k + 3], dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
      }
      return best;
    };
    const put = (i: number, x: number, z: number) => {
      const y = heightAt(I, x, z);
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      const slope = Math.abs(heightAt(I, x + 1.5, z) - y) + Math.abs(heightAt(I, x, z + 1.5) - y);
      if (y < 0) c.copy(sand);
      else if (y < 0.9) c.copy(sand).lerp(grass, Math.max(0, (y - 0.6) / 0.3));
      else {
        // meadow patches: two slow noises shift the grass between lush, dark and dry, so a field is never one flat tone
        const n1 = Math.sin(x * 0.021 + Math.sin(z * 0.017) * 2.1) * Math.cos(z * 0.019 - Math.sin(x * 0.013) * 1.7);
        const n2 = Math.sin(x * 0.083 + z * 0.061) * Math.sin(z * 0.077 - x * 0.049);
        const n3 = Math.sin(x * 0.047 - z * 0.031 + Math.sin(z * 0.029) * 1.5);
        tone.copy(grass).lerp(n1 > 0 ? dry : lush, Math.min(1, Math.abs(n1) * 1.6 + n2 * 0.2));
        if (n3 > 0.35) tone.lerp(warm, (n3 - 0.35) * 0.9);
        c.copy(tone).lerp(rock, Math.min(1, Math.max(0, (slope - 0.9) * 0.9) + Math.max(0, (y - I.height * 0.85) / (I.height * 0.3))));
        const pd = pathD(x, z);
        if (pd < 3) c.lerp(dirt, Math.min(1, (3 - pd) / 1.5) * 0.85);
        if (I.towns.length && inPlaza(x, z)) c.copy(cobble);
      }
      // a little colour noise, so a field is not one flat tone
      const jit = 0.94 + ((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1 + 1) % 1 * 0.1;
      col[i * 3] = c.r * jit; col[i * 3 + 1] = c.g * jit; col[i * 3 + 2] = c.b * jit;
    };
    // a square grid, CELL m apart, over the island and out under the sea (cells wholly past it are left out)
    let k = 0;
    for (let j = 0; j <= N; j++) { for (let i = 0; i <= N; i++) put(k++, x0 + i * CELL, z0 + j * CELL); await step(); }
    const idx: number[] = [];
    const under = (i: number, j: number) => {
      const x = x0 + i * CELL - I.x, z = z0 + j * CELL - I.z;
      return Math.hypot(x, z) > coastAt(I, Math.atan2(x, z)) * 1.25 + 20;
    };
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        if (under(i, j) && under(i + 1, j) && under(i, j + 1) && under(i + 1, j + 1)) continue;
        const a = j * (N + 1) + i, b = a + 1, c2 = a + N + 1, d = c2 + 1;
        idx.push(a, c2, b, b, c2, d);
      }
      await step();
    }
    // normals from the grid's own neighbours, a row at a time (computeVertexNormals took up to 19 ms in one go)
    const nor = new Float32Array(n * 3), H = (i: number, j: number) => pos[(Math.min(N, Math.max(0, j)) * (N + 1) + Math.min(N, Math.max(0, i))) * 3 + 1];
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const nx = H(i - 1, j) - H(i + 1, j), nz = H(i, j - 1) - H(i, j + 1), ny = 2 * CELL, l = Math.hypot(nx, ny, nz), o = (j * (N + 1) + i) * 3;
        nor[o] = nx / l; nor[o + 1] = ny / l; nor[o + 2] = nz / l;
      }
      await step();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(I.x, 0, I.z), reach * Math.SQRT2 + I.height);
    return g;
  }

  /** Every material an island uses, drawn once so its shader is compiled before the first island streams in. */
  warm(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
    const land = new THREE.Mesh(g, this.land), im = new THREE.InstancedMesh(g, this.props, 1);
    const pier = new THREE.Mesh(g, this.props), deco = new THREE.InstancedMesh(g, this.props, 1), ink = new THREE.InstancedMesh(g, this.ink, 1);
    deco.setColorAt(0, new THREE.Color(1, 1, 1));
    land.receiveShadow = im.receiveShadow = im.castShadow = pier.receiveShadow = pier.castShadow = deco.receiveShadow = deco.castShadow = true;
    const tmp = new THREE.Scene(); tmp.add(land, im, pier, deco, ink);
    for (const l of this.scene.children) if (l instanceof THREE.Light) tmp.add(l.clone());
    tmp.fog = this.scene.fog;
    renderer.compile(tmp, camera);
    g.dispose(); im.dispose(); deco.dispose(); ink.dispose();
  }

  /** A plank pier on posts from the shore out to where the ship moors (props.ts). */
  private pier(I: Island): THREE.Mesh {
    const dock = I.pois.find(p => p.kind === 'dock')!, len = Math.hypot(I.dock.x - dock.x, I.dock.z - dock.z) + 4;
    const yaw = Math.atan2(I.dock.x - dock.x, I.dock.z - dock.z);
    const m = new THREE.Mesh(P.pier(len, I.seed), this.props);
    m.position.set(dock.x - Math.sin(yaw) * 2, 0.73, dock.z - Math.cos(yaw) * 2);
    m.rotation.y = yaw;
    m.castShadow = m.receiveShadow = true;
    m.userData.own = true;
    return m;
  }

  /**
   * Bushes round the trees' feet and in the open, and flowers in patches on green land: the view's own dressing,
   * seeded by the island so it is the same every visit. Kept off the beach, steep ground, the places and the fort.
   */
  private async decorate(I: Island, step: () => Promise<void>): Promise<THREE.InstancedMesh[]> {
    const g = new THREE.Color(I.look.grass), green = g.g > g.r * 1.12;
    let s = (I.seed ^ 0x9e3779b9) >>> 0;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const ok = (x: number, z: number) => {
      const y = heightAt(I, x, z);
      if (y < 1.2 || Math.abs(heightAt(I, x + 1, z) - y) + Math.abs(heightAt(I, x, z + 1) - y) > 0.8) return false;
      if (I.fort && Math.hypot(x - I.fort.x, z - I.fort.z) < I.fort.r + 4) return false;
      for (const T of I.towns) if (Math.hypot(x - T.x, z - T.z) < T.reach + 2) return false;
      for (const q of I.pois) if (Math.abs(q.x - x) < 8 && Math.abs(q.z - z) < 8) return false;
      for (const p of I.paths) for (let k = 0; k < p.pts.length; k += 6) if (Math.abs(p.pts[k] - x) < 3 && Math.abs(p.pts[k + 1] - z) < 3) return false;
      return true;
    };
    type Spot = { x: number; z: number; s: number; c: number };
    const bushes: Spot[] = [], blooms: Spot[] = [], tufts: Spot[] = [], stones: Spot[] = [], logs: Spot[] = [];
    const tint = new THREE.Color(), leaf = g.clone().lerp(new THREE.Color(0x3f8a36), green ? 0.5 : 0.15);
    for (const p of I.props) if (p.kind !== 'prop-rock' && !p.kind.startsWith('poi-') && rnd() < 0.45) {
      const a = rnd() * 6.283, r = 1.8 + rnd() * 2;
      const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      if (ok(x, z)) bushes.push({ x, z, s: 0.7 + rnd() * 0.7, c: tint.copy(leaf).multiplyScalar(0.85 + rnd() * 0.35).getHex() });
      await step();
    }
    const area = Math.PI * I.radius * I.radius;
    // (the fifth review: "an empty slope") thickets: a bush with one or two more round it, so the open ground breaks up
    for (let k = 0, n = Math.min(420, area / 1100); k < n; k++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * I.radius * 0.85, cx = I.x + Math.sin(a) * r, cz = I.z + Math.cos(a) * r;
      for (let j = 0, m = 1 + Math.floor(rnd() * 3); j < m; j++) {
        const x = cx + (j ? (rnd() - 0.5) * 3.2 : 0), z = cz + (j ? (rnd() - 0.5) * 3.2 : 0);
        if (ok(x, z)) bushes.push({ x, z, s: (j ? 0.5 : 0.7) + rnd() * 0.8, c: tint.copy(leaf).multiplyScalar(0.82 + rnd() * 0.4).getHex() });
      }
      await step();
    }
    if (green) for (let k = 0, n = Math.min(170, area / 2200); k < n; k++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * I.radius * 0.85, cx = I.x + Math.sin(a) * r, cz = I.z + Math.cos(a) * r;
      const c = BLOOMS[Math.floor(rnd() * BLOOMS.length)];
      for (let j = 0, m = 4 + Math.floor(rnd() * 7); j < m; j++) {
        const x = cx + (rnd() - 0.5) * 7, z = cz + (rnd() - 0.5) * 7;
        if (ok(x, z)) blooms.push({ x, z, s: 0.8 + rnd() * 0.6, c });
      }
      await step();
    }
    // (the seventh review: "long empty runs over bare grass") the ground between camps: drifts of tall grass, stone
    // clusters and now and then a fallen log, so a run across the island passes things, never one flat green sheet
    const blade = g.clone().lerp(new THREE.Color(0x8fae4a), green ? 0.35 : 0.1);
    for (let k = 0, n = Math.min(180, area / 2000); k < n; k++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * I.radius * 0.88, cx = I.x + Math.sin(a) * r, cz = I.z + Math.cos(a) * r;
      for (let j = 0, m = 5 + Math.floor(rnd() * 6); j < m; j++) {
        const d = Math.sqrt(rnd()) * 3, b = rnd() * 6.283, x = cx + Math.sin(b) * d * 1.4, z = cz + Math.cos(b) * d;
        if (ok(x, z)) tufts.push({ x, z, s: 1.1 - d * 0.12 + rnd() * 0.5, c: tint.copy(blade).multiplyScalar(0.9 + rnd() * 0.35).getHex() });
      }
      if (rnd() < 0.35) { const x = cx + (rnd() - 0.5) * 4, z = cz + (rnd() - 0.5) * 4; if (ok(x, z)) stones.push({ x, z, s: 0.8 + rnd() * 0.9, c: 0xffffff }); }
      else if (rnd() < 0.1) { const x = cx + (rnd() - 0.5) * 4, z = cz + (rnd() - 0.5) * 4; if (ok(x, z) && ok(x + 2.6, z + 1.1) && ok(x - 1.8, z)) logs.push({ x, z, s: 0.85 + rnd() * 0.3, c: 0xffffff }); }
      await step();
    }
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const out: THREE.InstancedMesh[] = [];
    for (const [kind, list, shadow] of [['deco-bush', bushes, false], ['deco-flowers', blooms, false], ['deco-grass', tufts, false], ['deco-stones', stones, true], ['deco-log', logs, true]] as const) {
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(this.geoms.get(kind)!, kind === 'deco-bush' ? this.bush : this.props, list.length);
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        q.setFromAxisAngle(up, (p.x * 7.13 + p.z * 3.7) % 6.283); v.set(p.x, heightAt(I, p.x, p.z) - 0.05, p.z); sc.setScalar(p.s);
        mtx.compose(v, q, sc); im.setMatrixAt(i, mtx); im.setColorAt(i, col.setHex(p.c));
        if ((i & 127) === 127) await step();
      }
      im.computeBoundingSphere();
      im.castShadow = shadow; im.receiveShadow = true;
      out.push(im);
      const om = this.inked(kind, im); if (om) out.push(om);
      await step();
    }
    return out;
  }

  /** Writes the built island nearest (x, z) into `out` as (x, z, its farthest coast); w = 0 when none is built. */
  nearest(x: number, z: number, out: THREE.Vector4): void {
    out.set(0, 0, 0, 0);
    let best = Infinity;
    for (const I of this.built.values()) {
      if (I.placeholder || this.streamer.state(I.id) !== 'ready') continue;
      const r = this.reach.get(I.id)!, d = Math.hypot(I.x - x, I.z - z) - r;
      if (d < best) { best = d; out.set(I.x, I.z, r, 1); }
    }
  }

  /** Once a frame: the clock the shore's tide and caustics run on. */
  tick(t: number): void { this.time.value = t; }

}
