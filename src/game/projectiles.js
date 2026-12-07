// Moved from js/projectiles.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp, isInFront, lerp, segBox3 } from './helpers.js';
import { CONFIG } from './config.js';
import { PS } from './states.js';
import { events } from './events.js';
import { world } from './world.js';
import { scene } from './scene.js';
import { riot } from './riot.js';
import { applyEnemyStrike, canDeflectNow, makeStrike } from './combat.js';
import { abilityDomes, abilityReport } from './abilities.js';
import { late } from './late.js';
// ============================================================================
// 7b. Projectiles
// ============================================================================
// An enemy attack with `projectile: { speed, gravity, size }` fires a bolt as its strike goes active, instead
// of opening a hitbox. A bolt flies along the archer's facing with a slight arc solved to meet the player's
// chest at the distance they were when it left the string, so a late sidestep or a roll still beats it.
// Walls, ledges, floors, roofs and closed gates stop it (rails don't: what can be seen over can be shot over).
// It hits the player through Player.takeHit like any strike: a block from the front takes it at block rates,
// the roll's invulnerability lets it pass, and it can never be parried, except by a holder of Mirror Shard (a
// `parryShot` power, pass 117): a deflect armed as it arrives, facing it, turns it back (reflect, below), and the power
// strikes the shooter as it gets there. A fixed pool, oldest reused first.
const projectiles = (() => {
  const P = CONFIG.projectile, pool = [];
  const shaftGeo = new THREE.BoxGeometry(0.035, 0.035, P.length), headGeo = new THREE.ConeGeometry(0.045, 0.14, 6).rotateX(Math.PI / 2);
  const shaftMat = new THREE.MeshStandardMaterial({ color: P.color, roughness: 0.8 });
  const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(P.glow).multiplyScalar(2) });   // a glint, readable at range
  for (let i = 0; i < P.max; i++) {
    const mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(shaftGeo, shaftMat));
    const head = new THREE.Mesh(headGeo, headMat); head.position.z = P.length / 2 + 0.06; mesh.add(head);
    mesh.visible = false; scene.add(mesh);
    pool.push({ mesh, live: false, x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, g: 0, size: 0, age: 0, owner: null, strike: null, passed: new Set() });
  }
  let cursor = 0;
  const v = new THREE.Vector3();
  // Scratch, so a step and a frame allocate nothing: the bolts in flight, a step's actors and its hits (records reused).
  const flyingNow = [], stepActors = [], hits = [], hitSlots = [], byT = (a, b) => a.t - b.t;

  // Is the segment from (x, y, z) by (dx, dy, dz) stopped by the world? Returns the fraction where, or Infinity.
  function stop(x, y, z, dx, dy, dz) {
    let f = Infinity;
    if (world.solids) {
      for (const s of world.solids) if (!s.low) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, s));
      for (const s of world.slabs) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, s));
      for (const g of world.gates) if (!g.open) f = Math.min(f, segBox3(x, y, z, dx, dy, dz, g.box));
      return f;
    }
    // Flat layouts: the floor, the outer walls and closed gate planes.
    const W = world, ex = x + dx, ez = z + dz;
    if (y + dy < 0) f = Math.min(f, y / -dy);
    if (ex < W.minX || ex > W.maxX || Math.abs(ez) > W.halfZ + (W.alcoves.length ? 3 : 0)) f = Math.min(f, 1);
    for (const g of W.gates) if (!g.open && (x - g.x) * (ex - g.x) < 0) f = Math.min(f, (g.x - x) / dx);
    return f;
  }
  // Fraction along the segment where it passes within `reach` of body b's upright axis (inside its height), or null.
  function meets(b, x, y, z, dx, dy, dz, reach) {
    const l2 = dx * dx + dz * dz;
    const t = l2 > 1e-9 ? clamp(((b.x - x) * dx + (b.z - z) * dz) / l2, 0, 1) : 0;
    const cx = x + dx * t - b.x, cz = z + dz * t - b.z, cy = y + dy * t;
    return cx * cx + cz * cz <= reach * reach && cy >= b.y && cy <= b.y + b.height ? t : null;
  }

  // A deflect turns this bolt (Mirror Shard): its holder's deflect armed now (canDeflectNow), facing where it comes from.
  const reflects = (p, b) => !!(p.kit && p.kit.whens.has('parryShot') && p.perk && typeof p.isFree === 'function' && canDeflectNow(p)
    && isInFront(p, b.x, b.z) && b.owner && b.owner.alive && b.owner.alive());

  // Build the complete visual pool during loading as well as configuring a fired bolt.
  function prepareLook(b, A) {
    // `look: 'slash'` (v4.3.1): a crescent of cutting light flung from a blade instead of an arrow (Aldric's Ash Wave).
    // `look: 'dagger'` (v5.3): a spinning golden dagger (js/spectral.js).
    // `look: 'rock'` (v5.8): a tumbling stone of `size` (pebbles, a boulder).
    // `look: 'coal'` (v7.58.0): a live coal flung from a lantern, lit from inside, its glint kept (Old Ostrey's).
    // `look: 'thorn'` (pass 50): a long thorn of the Kindling Tree's wood, its point lit like a coal, `size` thick.
    const slash = A.look === 'slash', dagger = A.look === 'dagger', rock = A.look === 'rock', coal = A.look === 'coal', thorn = A.look === 'thorn';
    if (thorn && !b.thorn) {
      const geo = new THREE.ConeGeometry(0.5, 1, 6, 1); geo.rotateX(Math.PI / 2);   // the point along +z, the way it flies
      const col = new Float32Array(geo.attributes.position.count * 3), pos = geo.attributes.position.array;
      for (let i = 0; i < col.length; i += 3) { const t = clamp(pos[i + 2] + 0.5, 0, 1); col[i] = 0.35 + 0.65 * t; col[i + 1] = 0.16 + 0.34 * t; col[i + 2] = 0.08 + 0.06 * t; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));   // dark wood at the root, ember-red at the point
      b.thorn = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x5a1a06, roughness: 0.85, flatShading: true }));
      b.mesh.add(b.thorn);
    }
    if (b.thorn) { b.thorn.visible = thorn; if (thorn) b.thorn.scale.set(A.size, A.size, A.size * 8); }
    if (coal && !b.coal) {
      b.coal = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x2a140a, emissive: 0xff5a14, emissiveIntensity: 1.5, roughness: 0.9, flatShading: true }));
      b.mesh.add(b.coal);
    }
    if (b.coal) { b.coal.visible = coal; if (coal) b.coal.scale.set(A.size, A.size * 0.85, A.size); }
    if (rock && !b.rock) {
      b.rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x5a5048, roughness: 0.95, flatShading: true }));
      b.mesh.add(b.rock);
    }
    if (b.rock) { b.rock.visible = rock; if (rock) b.rock.scale.set(A.size, A.size * 0.8, A.size * 1.1); }
    if (dagger && !b.dagger) { b.dagger = late.spectral.thrownDagger(); b.mesh.add(b.dagger); }
    if (b.dagger) b.dagger.visible = dagger;
    if (slash && !b.slash) {
      const geo = new THREE.RingGeometry(0.75, 1, 24, 1, 0, Math.PI);
      b.slash = new THREE.Group();
      for (const [r, op, col] of [[1, 0.95, 0xffd8a0], [1.15, 0.5, 0xff6a20]]) {
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
        m.scale.setScalar(r); b.slash.add(m);
      }
      b.mesh.add(b.slash);
    }
    if (b.slash) {
      b.slash.visible = slash;
      // `colors: [core, rim]` (v5.8): a slash of another light (crimson waves).
      if (slash) { b.slash.scale.setScalar(A.size * 2.4); const [core, rim] = A.colors || [0xffd8a0, 0xff6a20]; b.slash.children[0].material.color.set(core); b.slash.children[1].material.color.set(rim); }
    }
    for (const c of b.mesh.children) if (c !== b.slash && c !== b.dagger && c !== b.rock && c !== b.coal && c !== b.thorn) c.visible = (!slash && !dagger && !rock && !coal && !thorn) || ((coal || thorn) && c === b.glow);
    if (!b.glow) {   // a soft glint on the head so a bolt reads in the dark (made on first use: glowSprite lives in visuals)
      b.glow = late.glowSprite(P.glow, 1.4, P.glowSize, 0.7, 0.6); b.mesh.add(b.glow);
    }
    b.glow.position.z = coal ? 0 : thorn ? A.size * 4 : P.length / 2 + 0.06;   // a coal glows from its heart, an arrow and a thorn from the point
    b.mesh.userData.warmUp = true;
    for (const child of b.mesh.children) if (child.isGroup) child.userData.warmUp = true;
  }

  return {
    prepare(enemies) {
      const looks = new Map();
      for (const e of enemies) for (const a of e.baseDef.attacks) if (a.projectile) looks.set(a.projectile.look || 'arrow', a.projectile);
      // Every slot may be used in a barrage. Prepare all looks for this level, including later phases.
      for (const b of pool) for (const A of looks.values()) prepareLook(b, A);
    },
    // Loose a bolt from `owner` (an enemy mid-attack) at the target body.
    // `spread: [rad, ...]` (v5.8): one bolt per angle, fanned off the facing (a sling of stones).
    fire(owner, attack, target) {
      const A = attack.projectile;
      if (!A.spread) return this.fireOne(owner, attack, target, 0);
      let b = null;
      for (const off of A.spread) b = this.fireOne(owner, attack, target, off);
      return b;
    },
    fireOne(owner, attack, target, off) {
      const A = attack.projectile, b = pool[cursor++ % pool.length], s = Math.sin(owner.yaw + off), c = Math.cos(owner.yaw + off);
      b.x = b.px = owner.x + s * owner.radius * 1.2; b.z = b.pz = owner.z + c * owner.radius * 1.2;
      b.y = b.py = owner.y + owner.height * P.muzzle;
      // Distance along the facing to the target, and the vertical speed that meets its chest there.
      const along = Math.max(1, (target.x - b.x) * s + (target.z - b.z) * c), t = along / A.speed;
      const dy = target.y + target.height * P.aimAt - b.y;
      b.vx = s * A.speed; b.vz = c * A.speed; b.vy = dy / t + 0.5 * A.gravity * t;
      b.g = A.gravity; b.size = A.size; b.age = 0; b.owner = owner; b.strike = makeStrike(attack); b.strike.damage = owner.blow ? owner.blow(b.strike.damage) : b.strike.damage * (owner.damageMul || 1); b.passed.clear(); b.live = true;
      prepareLook(b, A);
      b.mesh.visible = true;
      events.emit('shot', { enemy: owner, bolt: b });
      return b;
    },
    // One fixed step: fly, then stop at the world or strike the player (whichever comes first along the step).
    update(game, dt) {
      const p = game.player;
      for (const b of pool) {
        if (!b.live) continue;
        b.px = b.x; b.py = b.y; b.pz = b.z;
        b.vy -= b.g * dt;
        const dx = b.vx * dt, dy = b.vy * dt, dz = b.vz * dt;
        b.age += dt;
        let wall = stop(b.x, b.y, b.z, dx, dy, dz), dome = null;
        if (abilityDomes.list.length) { const f = abilityDomes.crossing(b.x, b.y, b.z, dx, dy, dz); if (f < wall) { wall = f; dome = abilityDomes.last; } }   // Moon Dome's skin
        // The first opposing body stops the bolt; rolling/executing bodies let it pass on.
        const team = game.kind === 'bossBattle';
        let actors;
        if (team) { stepActors.length = 0; for (const e of game.enemies) if (e.team !== b.owner.team && !e.invulnerable()) stepActors.push(e); actors = stepActors; }
        else if (game.allies) actors = game.allies();
        else { stepActors.length = 0; stepActors.push(p); actors = stepActors; }
        // (pass 387) a rioter's shot meets the other side too (js/riot.js); alone only (online the server owns the foes)
        const rioting = !team && !!b.owner.side && typeof riot !== 'undefined' && riot.on(game) && !(typeof late.multiplayer !== 'undefined' && late.multiplayer.active());
        if (rioting) actors = riot.shotActors(game, b.owner, actors);
        hits.length = 0;
        for (const actor of actors) if (actor.alive() && !b.passed.has(actor)) {
          if (!team && abilityDomes.list.length && abilityDomes.shelter(actor, b.x, b.y, b.z)) continue;   // inside a dome it flies at: its skin stops it first
          const t = meets(actor, b.x, b.y, b.z, dx, dy, dz, actor.radius + b.size);
          if (t !== null && t <= wall) {
            const h = hitSlots[hits.length] || (hitSlots[hits.length] = { actor: null, t: 0 });
            h.actor = actor; h.t = t; hits.push(h);
          }
        }
        hits.sort(byT);
        for (const { actor, t } of hits) {
          if (!team && actor.invulnerable()) {
            b.passed.add(actor);
            if (actor.state === PS.ROLL) events.emit('dodge', { attacker: b.owner, strike: b.strike, projectile: true, player: actor });
            continue;
          }
          const at = { x: b.x + dx * t, y: b.y + dy * t, z: b.z + dz * t };
          if (rioting && riot.isFoe(actor)) { riot.land(game, b.strike, b.owner, actor, at, { x: b.x, z: b.z }, true); this.kill(b); break; }
          if (!team && reflects(actor, b)) { this.reflect(game, b, actor, at); break; }
          if (team) applyEnemyStrike(game, b.strike, b.owner, actor, at, true, { x: b.x, z: b.z });
          else {
            const res = actor.takeHit(b.strike, { x: b.x, z: b.z }, { enemy: b.owner, shot: true, area: false });
            game.hitstop = Math.max(game.hitstop, res.blocked ? CONFIG.block.hitstop : b.strike.hitstop);
            events.emit('strike', { strike: b.strike, attacker: b.owner, target: actor, at, blocked: res.blocked, plated: res.plated, rooted: res.rooted, projectile: true });
          }
          this.kill(b); break;
        }
        if (!b.live) continue;
        if (wall <= 1) {
          b.x += dx * wall; b.y += dy * wall; b.z += dz * wall; events.emit('boltStopped', { bolt: b });
          if (dome) events.emit('abilityPerk', { body: p, perk: 'dome/stop', dome, at: { x: b.x, y: b.y, z: b.z } });
          this.kill(b); continue;
        }
        b.x += dx; b.y += dy; b.z += dz;
        if (b.age > P.life || b.y < world.killY) this.kill(b);
      }
    },
    // A bolt deflected by Mirror Shard's holder `p` at `at`: it takes nothing and opens no counter (not a parry), but
    // the deflect is spent and its spam lock cleared. Its way back is drawn from here (js/common-fx.js, `shotDeflected`)
    // and its blow is the power's (js/abilities.js `reflect`, the server's online): this bolt is gone.
    reflect(game, b, p, at) {
      const e = b.owner, speed = Math.hypot(b.vx, b.vy, b.vz) || 1;
      const flight = Math.max(0, Math.hypot(e.x - at.x, e.z - at.z) - (e.radius || 0)) / speed;
      p.deflect = 0; p.deflectLock = 0;
      game.hitstop = Math.max(game.hitstop, CONFIG.block.hitstop);
      this.kill(b);
      events.emit('shotDeflected', { player: p, enemy: e, x: at.x, y: at.y, z: at.z, flight });
      abilityReport(p, 'parryShot', { enemy: e, flight, x: at.x, y: at.y, z: at.z });
    },
    kill(b) { b.live = false; b.mesh.visible = false; },
    // Draw each bolt between its last two positions, pointing along its flight.
    render(alpha) {
      for (const b of pool) {
        if (!b.live) continue;
        b.mesh.position.set(lerp(b.px, b.x, alpha), lerp(b.py, b.y, alpha), lerp(b.pz, b.z, alpha));
        b.mesh.lookAt(v.set(b.mesh.position.x + b.vx, b.mesh.position.y + b.vy, b.mesh.position.z + b.vz));
      }
    },
    clear() { for (const b of pool) this.kill(b); },
    live() { return pool.filter(b => b.live); },
    // The bolts in flight, in one reused list (for per-frame drawing: read it at once, never keep it).
    flying() { flyingNow.length = 0; for (const b of pool) if (b.live) flyingNow.push(b); return flyingNow; },
  };
})();

late.register({ get projectiles() { return projectiles; } });
export { projectiles };
