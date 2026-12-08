// The islands and the sea, drawn: each island's land is a mesh built from the same generator the sim uses (its
// coastline, heights, beaches, paths and places), its props one instanced mesh per kind. Islands stream in and out with
// the salvaged IslandStreamer (src/world/streaming.ts): built ahead of the ship's course, dropped well behind.
//
// View code: reads the generated island, never the sim's state.
import * as THREE from 'three';
import { IslandStreamer, type IslandEntry } from '../../world/streaming.ts';
import { generateIsland, heightAt, coastAt, type Island } from '../sim/island.ts';
import { reachOf, type OwData } from '../sim/data.ts';

/** m between the land mesh's vertices. */
const CELL = 4;
/** ms of island building before it yields to the next frame. */
const SLICE_MS = 3;

export interface IslandScene { group: THREE.Group; island: Island }

export class Islands {
  readonly streamer: IslandStreamer<IslandScene>;
  readonly loadMs: Record<string, number> = {};
  private readonly scene: THREE.Scene;
  private readonly geoms: Map<string, THREE.BufferGeometry>;
  private readonly d: OwData;
  private readonly land = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly props = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly plank = new THREE.MeshLambertMaterial({ color: 0x6a4a2c });
  readonly built = new Map<string, Island>();
  /** The longest piece of island building done in one go (ms): the build yields to frames between pieces. */
  longestSlice = 0;
  /** which build and piece that was (island id, piece number, ms since the build started): for the test's message */
  longestAt = '';
  /** set once the page is up: builds started before (the start island, under the loading screen) are not counted */
  counting = false;
  /** True while an island is being built. */
  building = false;

  constructor(scene: THREE.Scene, geoms: Map<string, THREE.BufferGeometry>, d: OwData) {
    this.scene = scene; this.geoms = geoms; this.d = d;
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
    const step = async () => {
      const now = performance.now();
      if (now - t < SLICE_MS) return;
      note(now); piece++;
      await new Promise(r => setTimeout(r, 0));
      t = performance.now();
    };
    const def = this.d.islands.find(i => i.id === id)!, I = generateIsland(this.d, def);
    this.built.set(id, I);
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
        await step();
      }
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
    reach = reach * 1.25 + 24;
    const N = Math.ceil(reach * 2 / CELL), x0 = I.x - N * CELL / 2, z0 = I.z - N * CELL / 2;
    const n = (N + 1) * (N + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const grass = new THREE.Color(I.look.grass), sand = new THREE.Color(I.look.sand), rock = new THREE.Color(I.look.rock), dirt = new THREE.Color('#8a6e4a'), wet = new THREE.Color('#5e6a5a');
    const dry = grass.clone().lerp(new THREE.Color('#b8a65a'), 0.45), lush = grass.clone().multiplyScalar(0.72), tone = new THREE.Color();
    const c = new THREE.Color();
    const segs: number[] = [];
    for (const p of I.paths) for (let k = 2; k < p.pts.length; k += 2) segs.push(p.pts[k - 2], p.pts[k - 1], p.pts[k], p.pts[k + 1]);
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
      if (y < 0) c.copy(wet).lerp(sand, Math.max(0, 1 + y / 3));
      else if (y < 0.9) c.copy(sand).lerp(grass, Math.max(0, (y - 0.6) / 0.3));
      else {
        // meadow patches: two slow noises shift the grass between lush, dark and dry, so a field is never one flat tone
        const n1 = Math.sin(x * 0.021 + Math.sin(z * 0.017) * 2.1) * Math.cos(z * 0.019 - Math.sin(x * 0.013) * 1.7);
        const n2 = Math.sin(x * 0.083 + z * 0.061) * Math.sin(z * 0.077 - x * 0.049);
        tone.copy(grass).lerp(n1 > 0 ? dry : lush, Math.min(1, Math.abs(n1) * 1.3 + n2 * 0.15));
        c.copy(tone).lerp(rock, Math.min(1, Math.max(0, (slope - 0.9) * 0.9) + Math.max(0, (y - I.height * 0.85) / (I.height * 0.3))));
        const pd = pathD(x, z);
        if (pd < 3) c.lerp(dirt, Math.min(1, (3 - pd) / 1.5) * 0.85);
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
    const pier = new THREE.Mesh(g, this.plank);
    land.receiveShadow = im.receiveShadow = im.castShadow = pier.receiveShadow = pier.castShadow = true;
    const tmp = new THREE.Scene(); tmp.add(land, im, pier);
    for (const l of this.scene.children) if (l instanceof THREE.Light) tmp.add(l.clone());
    tmp.fog = this.scene.fog;
    renderer.compile(tmp, camera);
    g.dispose(); im.dispose();
  }

  /** A plank pier from the dock out to where the ship moors. */
  private pier(I: Island): THREE.Mesh {
    const dock = I.pois.find(p => p.kind === 'dock')!, len = Math.hypot(I.dock.x - dock.x, I.dock.z - dock.z) + 4;
    const g = new THREE.BoxGeometry(3, 0.3, len), m = new THREE.Mesh(g, this.plank);
    m.position.set((I.dock.x + dock.x) / 2, 0.7, (I.dock.z + dock.z) / 2);
    m.rotation.y = Math.atan2(I.dock.x - dock.x, I.dock.z - dock.z);
    m.userData.own = true;
    return m;
  }
}

/** The sky: a dome with a gradient from the haze at the horizon to deep blue overhead, and a warm glow round the sun. */
export function makeSky(haze: THREE.Color): THREE.Mesh {
  const g = new THREE.SphereGeometry(3500, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uHaze: { value: haze }, uTop: { value: new THREE.Color(0x3f7fc0) }, uSun: { value: new THREE.Vector3(-0.55, 0.75, 0.38).normalize() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 uHaze; uniform vec3 uTop; uniform vec3 uSun; varying vec3 vDir;
      void main(){ float h = max(vDir.y, 0.0); vec3 c = mix(uHaze, uTop, pow(h, 0.55));
        float s = max(dot(normalize(vDir), uSun), 0.0); c += vec3(1.0, 0.85, 0.6) * (pow(s, 8.0) * 0.25 + pow(s, 400.0) * 1.5);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1;
  mesh.onBeforeRender = (_r, _s, cam) => { mesh.position.copy(cam.position); };
  return mesh;
}

/** The sea: one big plane that follows the camera, its waves in the vertex shader, fogged into the sky. */
export function makeSea(): { mesh: THREE.Mesh; update(x: number, z: number, t: number): void; tint(c: number): void } {
  const g = new THREE.PlaneGeometry(6000, 6000, 120, 120);
  g.rotateX(-Math.PI / 2);
  // Phong for the sun's glint on the swell (Lambert's sea read as flat paint)
  const mat = new THREE.MeshPhongMaterial({ color: 0x1f6286, specular: 0x3a5866, shininess: 160 });
  const uniforms = { uTime: { value: 0 }, uOff: { value: new THREE.Vector2() } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'uniform float uTime; uniform vec2 uOff;\nvarying float vH;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position);
      vec2 w = position.xz + uOff;
      float h = sin(w.x * 0.05 + uTime * 0.9) * 0.35 + sin(w.y * 0.07 - uTime * 1.1) * 0.3 + sin((w.x + w.y) * 0.13 + uTime * 1.7) * 0.12;
      transformed.y += h; vH = h;`).replace('#include <beginnormal_vertex>', `
      vec2 wn = position.xz + uOff;
      float dx = cos(wn.x * 0.05 + uTime * 0.9) * 0.0175 + cos((wn.x + wn.y) * 0.13 + uTime * 1.7) * 0.0156;
      float dz = cos(wn.y * 0.07 - uTime * 1.1) * 0.021 + cos((wn.x + wn.y) * 0.13 + uTime * 1.7) * 0.0156;
      vec3 objectNormal = normalize(vec3(-dx, 1.0, -dz));`);
    sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `
      gl_FragColor.rgb += vec3(0.6, 0.7, 0.75) * smoothstep(0.4, 0.75, vH) * 0.45;
      #include <dithering_fragment>`);
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  const want = new THREE.Color(0x1f6286);
  return {
    mesh,
    /** the water's colour eases toward `c` (each ring of the sea has its own) */
    tint(c) { want.setHex(c); mat.color.lerp(want, 0.02); },
    update(x, z, t) {
      // snapped to the grid's cell so the waves never swim under the camera
      const cell = 6000 / 120, sx = Math.round(x / cell) * cell, sz = Math.round(z / cell) * cell;
      mesh.position.set(sx, 0, sz); uniforms.uOff.value.set(sx, sz); uniforms.uTime.value = t;
    },
  };
}

/** The storm at the edge of the sea the ship may sail: a ring of dark squalls at `radius` from the start, rain streaking
 *  down it, lightning now and then. Drawn without the scene's fog so it shows from far off, fading in by its own. */
export function makeStorm(): { mesh: THREE.Mesh; update(radius: number, t: number): void } {
  const g = new THREE.CylinderGeometry(1, 1, 1, 256, 1, true);
  g.translate(0, 0.5, 0);
  const uniforms = { uTime: { value: 0 }, uFlash: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; uniform float uFlash; varying vec3 vW; varying vec2 vUv;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        float a = vUv.x * 900.0, y = vUv.y;
        float rain = smoothstep(0.55, 1.0, sin(a * 7.0 + h(floor(a * 2.0)) * 6.28) * 0.5 + 0.5) * smoothstep(0.2, 0.9, fract(y * 3.0 + uTime * 1.6 + h(floor(a * 7.0)))) ;
        float cloud = 0.6 + 0.4 * sin(a * 0.9 + uTime * 0.2) * sin(a * 0.37 - uTime * 0.13 + y * 3.0);
        float d = length(vW.xz - cameraPosition.xz);
        float fade = 1.0 - smoothstep(900.0, 2600.0, d);
        vec3 c = mix(vec3(0.13, 0.15, 0.19), vec3(0.32, 0.35, 0.42), cloud * y) + rain * 0.08 + uFlash * vec3(0.55, 0.6, 0.75) * y;
        float alpha = (0.55 + 0.3 * cloud) * smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.75, 1.0, y) * 0.6) * fade;
        gl_FragColor = vec4(c, clamp(alpha + rain * 0.15 * fade, 0.0, 0.92));
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.position.y = -5;
  let flash = 0, next = 3;
  return {
    mesh,
    update(radius, t) {
      mesh.visible = radius > 0;
      mesh.scale.set(radius, 300, radius);
      if (t > next) { flash = 1; next = t + 2 + ((t * 7.13) % 5); }
      flash = Math.max(0, flash - 0.08);
      uniforms.uTime.value = t; uniforms.uFlash.value = flash > 0.5 ? flash : flash * 0.3;
    },
  };
}
