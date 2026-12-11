// The sea: one big grid that follows the camera, dense under it and sparse toward the horizon, its swell in the
// vertex shader. Cel-shaded: a deep body that lightens to turquoise on the crests, a hard sun glint, wind-drawn foam
// lines and white caps, the sky's colours on the far water. It is a little see-through, so the sand and lagoons
// round an island show under the shallows; a dark seabed under it all keeps open water deep.
// The storm that walls off the rings the ship may not sail yet is here too.
//
// View code: reads only what the page hands it each frame.
import * as THREE from 'three';
import { SUN_DIR, type SeaColours } from './atmosphere.ts';

const SIZE = 6000, SEGS = 160, SNAP = 6;

/** A square grid whose rows bunch up under the camera: about 6 m apart near it, 70 m at the edge. */
function seaGrid(): THREE.BufferGeometry {
  const n = SEGS + 1, pos = new Float32Array(n * n * 3), idx: number[] = [];
  const at = (k: number) => { const u = k / SEGS * 2 - 1; return SIZE / 2 * (0.15 * u + 0.85 * u * Math.abs(u)); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 3; pos[o] = at(i); pos[o + 2] = at(j); }
  for (let j = 0; j < SEGS; j++) for (let i = 0; i < SEGS; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export interface Sea { mesh: THREE.Group; update(x: number, z: number, t: number): void }

/** Something that knows where the islands are: the swell calms in the shallows round the nearest one. */
export interface Shores { nearest(x: number, z: number, out: THREE.Vector4): void }

export function makeSea(colours: SeaColours, shores?: Shores): Sea {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uOff: { value: new THREE.Vector2() }, uSun: { value: colours.sunDir ?? SUN_DIR.clone() }, uIsle: { value: new THREE.Vector4() },
  }]);
  // the colours are shared with the air (eased there), not copied
  Object.assign(uniforms, { uDeep: { value: colours.deep }, uShallow: { value: colours.shallow }, uFoam: { value: colours.foam },
    uHorizon: { value: colours.horizon }, uTop: { value: colours.top }, uSunCol: { value: colours.sun } });
  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true,
    vertexShader: `uniform float uTime; uniform vec2 uOff; uniform vec4 uIsle; varying vec3 vW; varying vec3 vN; varying float vH;
      #include <fog_pars_vertex>
      // a swell of four long waves, each pushing the water toward its crest a little (Gerstner) so crests sharpen
      void wave(vec2 p, vec2 dir, float k, float a, float sp, inout vec3 d, inout vec3 n){
        float f = dot(dir, p) * k + uTime * sp, s = sin(f), c = cos(f);
        d.y += a * s; d.xz += dir * a * 0.6 * c;
        n.xz -= dir * k * a * c;
      }
      void main(){
        vec2 w = position.xz + uOff;
        vec3 d = vec3(0.0), n = vec3(0.0, 1.0, 0.0);
        wave(w, normalize(vec2(1.0, 0.3)), 0.045, 0.42, 0.85, d, n);
        wave(w, normalize(vec2(-0.4, 1.0)), 0.067, 0.28, 1.05, d, n);
        wave(w, normalize(vec2(0.7, -0.7)), 0.13, 0.11, 1.6, d, n);
        wave(w, normalize(vec2(-0.9, -0.2)), 0.21, 0.05, 2.2, d, n);
        // the swell dies away under the far fog, so the horizon stays a clean line
        float far = 1.0 - smoothstep(600.0, 2000.0, length(position.xz));
        // the shallows round an island lie calm (a full swell over a flat beach left blotches of sand poking through)
        float calm = uIsle.w > 0.0 ? mix(0.12, 1.0, smoothstep(uIsle.z * 0.95, uIsle.z * 1.5 + 40.0, distance(w, uIsle.xy))) : 1.0;
        d *= far * calm; n = normalize(vec3(n.x * calm, n.y, n.z * calm)); n = normalize(mix(vec3(0.0, 1.0, 0.0), n, far));
        vec3 p = position + d;
        vH = d.y; vN = n;
        vec4 wp = modelMatrix * vec4(p, 1.0); vW = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform vec3 uSun, uDeep, uShallow, uFoam, uHorizon, uTop, uSunCol;
      varying vec3 vW; varying vec3 vN; varying float vH;
      #include <fog_pars_fragment>
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        float dist = length(cameraPosition.xz - vW.xz), near = 1.0 - smoothstep(80.0, 500.0, dist);
        // ripples: two drifting noises bend the normal near the camera
        // (the detail below, ripples, glitter and foam, is only worked out within 500 m: past that it would not show and
        // the noise costs the laptop's GPU on most of the screen)
        vec3 N = normalize(vN);
        if (near > 0.0) {
          vec2 q = vW.xz * 0.18;
          float r1 = noise(q + vec2(uTime * 0.35, uTime * 0.12)), r2 = noise(q * 1.7 - vec2(uTime * 0.2, uTime * 0.31));
          N = normalize(vN + vec3(r1 - 0.5, 0.0, r2 - 0.5) * 0.16 * near);
        }
        // the sky's reflection follows the swell alone (rippled, it broke into pale blotches); the ripples only catch the sun
        float facing = max(dot(normalize(vN), V), 0.0), fres = pow(1.0 - facing, 5.0);
        // body: deep water, turquoise where the crest is thin enough for light to pass
        float crest = clamp(vH * 0.9 + 0.4, 0.0, 1.0);
        vec3 c = mix(uDeep, uShallow, crest * crest * 0.6);
        c *= dot(N, uSun) > 0.55 ? 1.0 : 0.88;
        // the sky in the water, stronger toward the horizon
        vec3 R = reflect(-V, N), Rs = reflect(-V, normalize(vN));
        vec3 sky = mix(uHorizon, uTop, pow(clamp(Rs.y, 0.0, 1.0), 0.6)) * 0.9;
        c = mix(c, sky, clamp(fres * 0.7, 0.0, 0.6));
        // the sun's glint: hard-edged, as a cel highlight
        float sp = pow(max(dot(R, uSun), 0.0), 300.0);
        float glint = smoothstep(0.3, 0.4, sp);
        if (glint > 0.0) glint *= mix(0.25, 1.1, step(0.62, noise(vW.xz * 1.1 + vec2(uTime * 0.9, -uTime * 0.6))));
        c += uSunCol * glint;
        // foam: white caps on the highest crests and thin wind lines drifting across the swell
        // caps: small flecks of foam on the highest crests only
        float caps = 0.0, lines = 0.0;
        if (near > 0.0) {
        caps = vH > 0.5 ? smoothstep(0.55, 0.6, noise(vW.xz * 0.6 - uTime * 0.2)) * smoothstep(0.5, 0.7, vH) * near * 0.8 : 0.0;
        // the wind lines: where a slow noise crosses its middle, drawn a constant width in metres (the noise's slope
        // sets how far from the crossing a point is), so a flat stretch of noise never floods into a white blob
        vec2 lp = vW.xz * vec2(0.035, 0.07) + vec2(uTime * 0.03, 0.0);
        float lv = noise(lp) - 0.5, ge = 0.05;
        vec2 lg = vec2(noise(lp + vec2(ge, 0.0)) - 0.5 - lv, noise(lp + vec2(0.0, ge)) - 0.5 - lv) / ge * vec2(0.035, 0.07);
        lines = (1.0 - smoothstep(0.07, 0.18, abs(lv) / max(length(lg), 1e-4))) * near * 0.65;
        }
        c = mix(c, uFoam, max(caps, lines) * (1.0 - smoothstep(300.0, 900.0, dist)));
        // see-through where the view is steep (the shallows show), opaque toward the horizon
        float a = mix(0.7, 1.0, max(fres, smoothstep(150.0, 600.0, dist)));
        gl_FragColor = vec4(c, max(a, max(caps, lines)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const water = new THREE.Mesh(seaGrid(), mat);
  water.frustumCulled = false;
  // the seabed: open water's dark floor seen through the surface
  const bedMat = new THREE.MeshBasicMaterial({ color: colours.deep.clone() });
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), bedMat);
  bed.position.y = -14; bed.frustumCulled = false;
  const mesh = new THREE.Group(); mesh.add(bed, water);
  return {
    mesh,
    update(x, z, t) {
      // snapped to the grid's finest cell so the waves never swim under the camera
      const sx = Math.round(x / SNAP) * SNAP, sz = Math.round(z / SNAP) * SNAP;
      water.position.set(sx, 0, sz); bed.position.set(sx, -14, sz);
      uniforms.uOff.value.set(sx, sz); uniforms.uTime.value = t;
      shores?.nearest(x, z, uniforms.uIsle.value);
      bedMat.color.copy(colours.deep).multiplyScalar(0.45);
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
        float fade = 1.0 - smoothstep(320.0, 1100.0, d);   // seen as you sail up to it, not as a wall across every sky
        vec3 c = mix(vec3(0.13, 0.15, 0.19), vec3(0.32, 0.35, 0.42), cloud * y) + rain * 0.08 + uFlash * vec3(0.55, 0.6, 0.75) * y;
        float alpha = (0.35 + 0.5 * cloud * cloud) * smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.3, 1.0, y)) * fade;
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
