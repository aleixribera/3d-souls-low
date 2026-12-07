// Moved from js/airline.js by tools/migrate/to-modules.mjs.
import { events } from './events.js';
import { late } from './late.js';
// ============================================================================
// The air line (pass 446, PLAN S5; docs/story/brassdeep-progress.md "The one big idea"): foes on one line keep each other
// breathing. A wound on one is pumped back out of him unless one of his partners is struck before the air comes back;
// when all his partners have fallen, the last one pulls on the whole suit. Nothing here names a level or a foe; content
// opts in:
//   - a level's  airline: { hold, pump, suit: { pace, damage, poise } }
//       hold   s a wound waits, loose, for a blow on a partner (a blow on a partner seals it for good);
//       pump   the share of the loose wound a second that pumps back once `hold` runs out (the whole wound back in
//              1/pump s, however big the body: a boss's wound as slow as a mudlark's);
//       suit   what the last of a line gains when its partners have all fallen: its pace times `pace` (sooner blows),
//              its blows' damage times `damage`, its poise at least `poise` times its own (a boss keeps its own phases);
//   - a gated zone member's  line: '<word>'   the bodies of one zone with the same word share a line (two, or more: a
//       pump master and his crew);
//   - an attack hit's  pump: true   (a foe's) as it lands (struck or blocked; a counter, a dodge or a miss stops it),
//       every loose wound on its owner's line pumps back at once.
// The rule, as the player meets it:
//   - any loss of a line body's health (a blow, a zip's, a counter's, a burn) is loose for `hold` s from the first loss;
//   - any loss on another body of the same line seals it (and a blow landing on two partners at once seals both);
//   - once `hold` runs out the loose wound pumps back at `pump` a second, until a partner is struck or it is all back;
//   - a body that falls while its wound is loose stays down (the line pumps wounds back, never a death);
//   - the last of a line left standing suits up, once, and from then on its wounds stick (no partner left to strike).
// Events: airLoose { body, loose }, airSeal { body, by, sealed }, airPumping { body }, airBack { body, amount },
// airSuit { body }, airPump { body, partners }.
// Alone in the page (Game.update) and wherever Game.update runs. Online play is Boss Rush and the Weekly Run (AGENTS.md
// rule 7): the lobby's simulation does not step it.
const airline = (() => {
  const stateOf = e => e.air || (e.air = { last: e.hp, loose: 0, clock: 0, pumping: false, suited: false, crank: false });
  // A pump hit that lands (Game's 'strike': struck or blocked, never a parried, dodged or missed one) cranks the pump.
  events.on('strike', d => { const e = d.attacker, a = e && e.line && e.attack, h = a && a.hits && a.hits[e.hitIndex]; if (h && h.pump) stateOf(e).crank = true; });
  // A zone's lines: { word: [bodies] }, kept on the zone and rebuilt when its actors change.
  function linesOf(z) {
    if (z.airLines && z.airLinesOf === z.actors && z.airLinesN === z.actors.length) return z.airLines;
    const L = {};
    for (const e of z.actors) if (e.line) (L[e.line] || (L[e.line] = [])).push(e);
    z.airLines = L; z.airLinesOf = z.actors; z.airLinesN = z.actors.length;
    return L;
  }
  function seal(e, by) {
    const A = stateOf(e);
    if (A.loose <= 0) return;
    const sealed = A.loose;
    A.loose = 0; A.clock = 0; A.pumping = false;
    events.emit('airSeal', { body: e, by, sealed });
  }
  function suit(e, S) {
    const A = stateOf(e);
    if (A.suited) return;
    A.suited = true;
    if (!e.isBoss()) {   // a boss's own phases are its suit (the castellans' `alone`)
      e.pace *= S.pace; e.damageMul *= S.damage;
      const poise = Math.round(e.def.poise * S.poise);
      if (poise > e.def.poise) { if (e.def === e.baseDef) e.def = { ...e.baseDef }; e.def.poise = e.poise = poise; }
    }
    events.emit('airSuit', { body: e });
  }
  return {
    // Whether level `game` has any line to keep (Game.update steps it then).
    on(game) { return game.kind === 'level' && !!game.level && !!game.level.airline && !!game.zones; },
    update(game, dt) {
      const L = game.level.airline;
      for (const z of game.zones) {
        if (!z.actors || !z.actors.length || !z.members.some(m => m.line)) continue;
        const lines = linesOf(z);
        for (const word in lines) {
          const list = lines[word];
          let alive = 0;
          for (const e of list) if (e.alive()) alive++;
          // 1. who lost health since the last step: their loss is loose; then each such loss seals its partners
          let struck = 0;
          for (const e of list) {
            const A = stateOf(e);
            if (!e.alive()) { A.loose = 0; A.pumping = false; A.last = e.hp; continue; }
            const drop = A.last - e.hp;
            A.hit = drop > 0.01 ? drop : 0;
            if (A.hit) struck++;
          }
          if (struck) {
            for (const e of list) {
              const A = e.air;
              if (!A || !A.hit || !e.alive()) continue;
              for (const P of list) if (P !== e && P.alive()) seal(P, e);
            }
            for (const e of list) {
              const A = e.air;
              if (!A || !A.hit || !e.alive()) continue;
              if (struck > 1 || alive < 2) { A.loose = 0; A.clock = 0; A.pumping = false; }   // partners struck together seal each other; the last's wounds stick
              else {
                if (A.loose <= 0 && !A.pumping) A.clock = L.hold;
                A.loose += A.hit;
                events.emit('airLoose', { body: e, loose: A.loose });
              }
              A.hit = 0;
            }
          }
          // 2. a pump master's crank: every loose wound on his line back at once
          for (const e of list) {
            const A = e.air; if (!A) continue;
            if (!A.crank) continue;
            A.crank = false;
            if (!e.alive()) continue;
            const partners = list.filter(P => P !== e && P.alive() && P.air && P.air.loose > 0);
            for (const P of partners) { const B = P.air, back = Math.min(B.loose, P.def.hp - P.hp); P.hp += back; events.emit('airBack', { body: P, amount: back }); B.loose = 0; B.clock = 0; B.pumping = false; B.last = P.hp; }
            events.emit('airPump', { body: e, partners });
          }
          // 3. the clocks: a loose wound waits `hold`, then pumps back
          for (const e of list) {
            const A = e.air; if (!A) continue;
            if (!e.alive()) { A.last = e.hp; continue; }
            if (alive < 2 && A.loose > 0) { A.loose = 0; A.clock = 0; A.pumping = false; }   // its partners fell while it waited
            if (A.loose > 0 && !A.pumping) {
              A.clock -= dt;
              if (A.clock <= 0) { A.pumping = true; A.rate = L.pump * A.loose; events.emit('airPumping', { body: e }); }
            }
            if (A.pumping) {
              A.rate = Math.max(A.rate || 0, L.pump * A.loose);   // struck again while pumping: the bigger wound pumps faster
              const back = Math.min(A.loose, A.rate * dt, Math.max(0, e.def.hp - e.hp));
              e.hp += back; A.loose -= back;
              if (A.loose <= 0.01 || e.hp >= e.def.hp) { e.hp = Math.min(e.def.hp, Math.round((e.hp + Math.max(0, A.loose)) * 1e6) / 1e6); if (back > 0 || A.loose > 0) events.emit('airBack', { body: e, amount: back }); A.loose = 0; A.pumping = false; A.rate = 0; }
            }
            A.last = e.hp;
          }
          // 4. the last of a line suits up
          if (alive === 1) for (const e of list) if (e.alive()) suit(e, L.suit);
        }
      }
    },
    // A view's and a test's: the body's loose wound (hp), whether it is pumping back, its clock (s), whether it is suited.
    loose(e) { return e && e.air ? e.air.loose : 0; },
    pumping(e) { return !!(e && e.air && e.air.pumping); },
    clock(e) { return e && e.air ? Math.max(0, e.air.clock) : 0; },
    suited(e) { return !!(e && e.air && e.air.suited); },
  };
})();

late.register({ get airline() { return airline; } });
export { airline };
