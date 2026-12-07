// Moved from js/abilities.js by tools/migrate/to-modules.mjs.
import { clamp } from './helpers.js';
import { CONFIG } from './config.js';
import { PLAYER_DEF } from './data/player.js';
import { ABILITY_BY_ID } from './data/abilities.js';
import { ES, PS } from './states.js';
import { events } from './events.js';
import { late } from './late.js';
import type { AbilityBody, AbilityDef, AbilityFoe, Ahead, AheadBlade, AheadSpot, AheadStance, Dome, FoeDef, Hold, Holder, Husk, Kit, Level, PerkState, PlayerAttack, Pool, Power, PowerBody, PowerCtx, PressedSlot, Running, ShadeClone, ShadeHost, Strike, Summon, SummonPlace, SummonTable } from './abilities-types.ts';
// ============================================================================
// Boss Rush's abilities, the engine half (v7.75.0). The data: js/data/abilities.js. The cards: js/ability-cards.js.
// The legendaries' effects: js/ability-fx.js.
// ============================================================================
// A body's abilities become its kit (abilityKit): the commons' numbers summed into `mods`, the rares' perks by their
// `when/then` and the legendaries' powers. The Player reads its kit where each number lives (js/player.js); the perks
// that touch the body itself (healing, a charged heavy) run on the body's owner: the browser for a person,
// the server for a bot. Whatever reaches the boss is settled by whoever owns the enemies: abilityStrike for a blow,
// abilityPowers for a legendary. Online that is the server, which knows every player's kit and checks each claim.

// The commons' numbers. `less` cuts its Player number by the fraction; the rest raise theirs.
const ABILITY_MODS = { damage: 'more', maxHp: 'more', counterWindow: 'more',
  parryWindow: 'more', dashRefill: 'more', rollIFrames: 'more', rally: 'more', chargeSpeed: 'more', riposte: 'more',
  finisher: 'more' };
// The rares' perks, as `when/then`, and the numbers each level of one gives:
//   dodge/flashBehind: a perfect dodge (a roll's i-frames take a blow) flash-steps its holder behind the attacker
//                     (Player.flashBehind, CONFIG.abilities.flashBehind) and opens the counter for `window` s; once every
//                     `cooldown` s (a dodge inside it opens the plain counter). No step to a wall or a drop, the window all the same
//                     (the server can't see the step: js/lobby-sim.js stepDodge).
//   hurt/empower:     losing health makes the next landed blow within `window` s do `damage` more.
//   streak/heal:      `hits` landed blows without losing health heal `heal` of the bar.
//   low/freeDash:     at or under `below` of the bar, dashes take no charge (pass 85: nothing else costs anything).
//   cracked/damage:   blows on an enemy whose guard shows a crack (`e.cracks` > 0) do `damage` more.
//   block/charge:     a blocked blow makes the next heavy within `window` s come out fully charged at once.
//   unhurt/empower:   `after` s without losing health make the next landed blow do `damage` more.
//   finisher/heal:    a Finishing Blow heals `heal` of the bar (a crate's).
//   parry/heal:       a parry heals `heal` of the bar, at most once every `cooldown` s (a crate's).
//   press/heal:       pressed (its key full: `charge` points): heals `heal` of the bar.
//   press/stance:     pressed: for `time` s every blow that can be deflected is, as if timed (canDeflectNow). A deflect
//                     made only by the stance (not blocking or tapping) gives the Guard key no points (abilityGain's `skip`).
// Guard I (design/abilities batch 8, on yourself), each pressed on key 2 and settled on its holder's own body; drawn by
// js/guard-fx.js:
//   press/root:       for `time` s no blow flinches, staggers or knocks its holder back, and each does `cut` less (a
//                     grab still takes it). Perk clocks `rooted`, `rootV`.
//   press/undying:    for `time` s no health loss takes its holder below CONFIG.abilities.undying.floor (Player.floorHp);
//                     a blow that would have killed kneels it instead (`saved`). A fall into a pit still kills.
//   press/vanish:     every dash charge refilled; for `time` s untouchable and hidden, never a target (a blow passing
//                     through is no perfect dodge); an attack or a flask ends it. Perk clock `vanish`.
//   press/armour:     `hits` plates take the next blows whole for `time` s (a grab breaks them all). Perk clocks `plates`, `mail`.
//   press/pool:       a pool at its holder's feet for `time` s, `radius` m across: standing in it heals `heal` of the bar
//                     over its time (anyone else CONFIG.abilities.shared.pool of that). abilityPools.
// The commons' perks (design/abilities batch 3, the guard and the run), each on its holder's own body:
//   parry/freeDash:      a deflect banks one free dash (the next dash costs no charge), at most once every `cooldown` s.
//   low/veil:            once a fight, at or under `below` of the bar: the next enemy blow does `cut` less.
//   hurt/ironSkin:       losing health: for `time` s enemy blows do `cut` less (not renewed while it holds).
//   parry/keys:          a deflect gives every key `charge` more points.
//   finisher/keys:       a Finishing Blow gives every key `charge` more points.
//   ready/empower:       a key filling makes the next landed blow do `damage` more (no time limit; never stacks).
//   fightStart/freeDash: the fight begins (the holder first moves or acts): dashes cost no charge for `time` s.
//   revive/reviveHeal:   a friend this holder revives rises with `heal` more of their bar (the server's, a party's only).
// Batch 5 (the rares' new triggers), drawn by js/rare-strike-fx.js:
//   finisher/unshaken: a Finishing Blow's cuts open: for `time` s no blow flinches, staggers or knocks back (its
//                     damage lands all the same). Perk clock `unshaken`.
//   summonHit/empower: a blow of the holder's summon that strikes on its own (SUMMON_STRIKERS) marks that enemy for
//                     CONFIG.abilities.mark.keep s: the holder's next landed blow on it does `damage` more. A new mark
//                     replaces the old; it never stacks. Perk clocks `mark` (the enemy) and `markT`.
//   ready/overcharge: a full key keeps filling past full, up to CONFIG.abilities.overcharge.most of its `charge` more
//                     (abilityGain); a press fires its technique raised by `damage` x the share filled past full
//                     (abilityOver): a power's `damage`, a Guard's `heal`. Times, reaches and radii stay.
const ABILITY_PERKS = {
  'dodge/flashBehind': ['window', 'cooldown'], 'hurt/empower': ['window', 'damage'], 'streak/heal': ['hits', 'heal'],
  'low/freeDash': ['below'], 'cracked/damage': ['damage'], 'block/charge': ['window'], 'unhurt/empower': ['after', 'damage'],
  'finisher/heal': ['heal'], 'parry/heal': ['heal', 'cooldown'], 'press/heal': ['charge', 'heal'], 'press/stance': ['charge', 'time'],
  'press/root': ['charge', 'time', 'cut'], 'press/undying': ['charge', 'time'], 'press/vanish': ['charge', 'time'],
  'press/armour': ['charge', 'hits', 'time'], 'press/pool': ['charge', 'time', 'heal', 'radius'],
  'press/ward': ['charge', 'time', 'share'], 'press/dome': ['charge', 'time', 'radius'], 'press/wait': ['charge', 'time', 'damage'],
  'press/rewind': ['charge', 'time'],
  'parry/freeDash': ['cooldown'], 'low/veil': ['below', 'cut'], 'hurt/ironSkin': ['cut', 'time'], 'parry/keys': ['charge'],
  'finisher/keys': ['charge'], 'ready/empower': ['damage'], 'fightStart/freeDash': ['time'], 'revive/reviveHeal': ['heal'],
  'finisher/unshaken': ['time'], 'summonHit/empower': ['damage'], 'ready/overcharge': ['damage'],
};
// The `abilityPerk` cues of the commons' perks: drawn in bone ink (js/common-fx.js), never a camera kick (camera-feel.js).
const COMMON_PERKS = new Set(['parry/freeDash', 'freeDash/spent', 'low/veil', 'veil/spent', 'hurt/ironSkin', 'ironSkin/glance',
  'parry/keys', 'finisher/keys', 'ready/empower', 'glint/spent', 'fightStart/freeDash']);
// The rares' state cues (batch 4: a mote, a lit blade, a breath), drawn by js/rare-fx.js but too frequent or too quiet
// for the rares' camera kick (camera-feel.js).
const RARE_QUIET_PERKS = new Set(['streak/step', 'streak/lost', 'hurt/armed', 'unhurt/ready', 'low/freeDash', 'block/armed', 'cracked/damage',
  'unshaken/glance', 'overcharge/step', 'root/bite', 'armour/crack', 'armour/broken', 'stance/deflect', 'vanish/end',
  'ward/bounce', 'wait/answer', 'wait/end', 'dome/stop', 'rewind/end']);
// A key's extra points from a commons' `<when>/keys` perk (Kindling's deflect, Tithe's Finishing Blow).
const abilityKeysFor = (kit: Kit, when: string) => (kit.perks[when + '/keys'] || {} as Level).charge || 0;
// A heal of `share` of the bar from a perk (Grave Feast, Iron Mercy), told as that perk (`target`: the enemy it came from).
function abilityHeal(p: AbilityBody, share: number, perk: string, target: AbilityFoe | null = null) {
  if (!p.alive()) return;
  p.hp = Math.min(p.hpCap(), p.hp + p.maxHp * share);
  events.emit('abilityPerk', { body: p, perk, target });
}
// The legendaries' powers, as `when/then`, and the numbers each level needs (abilityPowers runs them):
//   land/blast:          a jump attack (of the air attack `action` names) lands as a blast: `damage` to every
//                        enemy within `radius` m.
//   fullHeavy/boltCrown: a fully charged heavy that lands crowns that enemy: `strikes` bolts, the first `lead` s on, then
//                        one every `every` s, each on its own point of a ring CONFIG.abilities.crown.gap m round the
//                        enemy's body (evenly spaced, the first on the holder's side), `damage` to every enemy within
//                        CONFIG.abilities.crown.reach m of that point (the crowned one always). Its closing is drawing only.
//   dodge/freeze:        a perfect dodge stops time for every enemy within `radius` m for `time` s: no step, no blow.
//                        An enemy just freed rests CONFIG.abilities.holdRest s before it can be stopped again.
//   parry/blades:        a parry rains blades on the parried enemy for `time` s, one every `every` s.
//   low/bloodMoon:       at or under `below` of the bar, for `time` s the holder's blows do `damage` more and heal
//                        `drain` of what they deal.
//   parry/flare:         a parry bursts into fire on the parried enemy: `damage` (a rare's).
//   hits/spark:          every `hits`th blow the holder lands, a spark strikes that enemy (a rare's).
//   hits/bladeCage:      every `hits`th blow the holder lands, a cage of wind blades closes round that enemy and follows
//                        it: a cut every `every` s for `time` s, `damage` to every enemy within CONFIG.abilities.cage.reach
//                        m of its body's edge. A new cage on the same enemy starts afresh.
//   counter/pyre:        a counter of the holder's that lands (a riposte's blow) lights a pillar of fire under the enemy
//                        for `time` s, burning it every `every` s.
//   finisher/twin:       a summon. A Finishing Blow calls an ember twin of the holder for `time` s; every blow the
//                        holder lands in that time, the twin lands too, on the enemy's far side: `share` of its
//                        damage.
//   press/hound:         a summon (a rare's, key 3). Pressed, a grave hound comes out of the holder's shadow for `time`
//                        s: it runs round the enemy's flank and bites it every `every` s (`damage`).
//   low/guardian:        a summon (a rare's, once a fight). Dropping under `below` of its health raises a guardian of
//                        stone beside the nearest enemy for `time` s: it holds that enemy's eye `draw` s and bashes it
//                        every `every` s.
//   press/lancer:        a summon (a rare's, key 3). Pressed, a lancer of ash charges the enemy for `time` s, thrusting
//                        every `every` s. It starts `from` m off the enemy (CONFIG.abilities.summons.lancer) and runs in.
//   press/fox:           a summon (a rare's, key 3). Pressed, a fox of fire circles the enemy for `time` s (its `orbit`),
//                        slashing it every `every` s.
//   press/lantern:       a summon (a rare's, key 3). Pressed, a lantern floats at its holder's shoulder for `time` s (its
//                        `perch`) and shoots the enemy every `every` s: each shot lands distance / `shot` s later for
//                        `damage` and heals its holder `heal` of the bar. It never draws the enemy's eye.
//   press/crows:         a summon (a rare's, key 3, batch 11). Pressed, ink crows swarm the enemy's head for `time` s,
//                        pecking every `every` s (`damage`).
//   press/archer:        a summon (batch 11). Pressed, a bone archer rises `gap` m off the enemy's side and shoots it
//                        every `every` s: each arrow lands distance / `shot` s later (the lantern's rule) for `damage`.
//   press/hawk:          a summon (batch 11). Pressed, a thunder hawk circles high over the enemy for `time` s and
//                        stoops on it every `every` s: each dive lands its kind's `dive` s after it starts, for `damage`.
//   press/owl:           a summon (batch 11). Pressed, an owl circles over the enemy for `time` s and marks it every
//                        `every` s (`e.owlMark`, CONFIG.abilities.summons.owl.markLife s): the next weapon blow anyone
//                        lands on it does `mark` more and bursts it (abilityOwlStrike, abilityOwlLanded). It never
//                        strikes and never draws the enemy's eye.
//   press/ronin:         a summon (batch 12). Pressed, a ghost swordsman duels the enemy for `time` s, cutting every
//                        `every` s; the first blow the enemy aims at it while it draws is deflected (`parry`: drawing only).
//   press/serpent:       a summon (batch 12). Pressed, a serpent rises under the enemy and coils round it for `time` s,
//                        squeezing every `every` s; it rides with the enemy (its `coil`), so it is never left behind.
//   press/puppet:        a summon (batch 12). Pressed, a puppet knight drops beside the enemy and strikes every `every` s.
//   press/bear:          a summon (batch 12). Pressed, an ash bear rises beside the enemy and swipes every `every` s: each
//                        swipe lands its kind's `dive` s after it rears (the hawk's rule), for `damage`.
//   press/mantis:        a summon (batch 12). Pressed, a glass mantis rises beside the enemy and slices every `every` s.
// Legendaries II (design/abilities batch 14), drawn by js/legend-fx-2.js:
//   finisher/sunLines:   a Finishing Blow ends (its cuts open): `strikes` sheets of sun fire burst out of the finished enemy,
//                        two a cut (CONFIG.finisher.steps cuts, the first along the line to the holder, the rest turned
//                        evenly round), each CONFIG.abilities.suns.length m long and `suns.width` m either side: `damage`
//                        to the finished one for every sheet, and to every other enemy a sheet crosses.
//   dash/lightningDash:  every dash, as it ends: `damage` to every enemy whose body's edge came within
//                        CONFIG.abilities.commons.pastGap m of its path (through or beside). The line is told every dash;
//                        only a dash that cut something spends the `cooldown`.
//   castUltimate/refillKeys: the holder's Ultimate key fires: CONFIG.abilities.refill.delay s later each of its Strike,
//                        Guard and Summon keys stands at least `share` full (never lowered).
//   dodge/shadeClone:    a summon (kind `shadeClone`, a host of clones): a perfect dodge adds a shadow clone for `time` s, up to
//                        `most` at once (one more renews the oldest); each stands at its own `flanks` place round the enemy
//                        and lands `share` of every blow its holder lands, CONFIG.abilities.summons.shadeClone.delay s later.
//                        It draws no eye.
//   press/flare, press/gale, press/blades: pressed (key 1), the power of that name on the enemy.
// Ultimates I (design/abilities batch 15), key 4; drawn by js/legend-fx-3.js. A hold (`pin`) roots the enemy it falls on
// for `time` s (Enemy.pinned: it can't step, lunge, leap or be pushed, turns at half speed, swings in place), never one
// that can't be held (invulnerable, held by a Finishing Blow) nor one resting from another hold (holdRest); the damage
// lands all the same. CONFIG.abilities.ult holds each one's lead (s from the press to its first blow).
//   press/dragon:        Thunder Call. A lightning dragon: `strikes` bolts on the enemy, the first `lead` s on, then every
//                        `every` s. Its enemy gone, the bolts left go to the nearest live enemy within press.range.
//   press/quake:         Cataclysm. Cracks run out round where its holder pressed; `ult.quake` s later every enemy within
//                        `radius` m of that place takes `damage` (told as `strike` 1).
//   press/beam:          Heaven's Lance. A pillar lands on the enemy `ult.beam` s on and pins it `time` s, burning it
//                        every `every` s (`time` / `every` burns, the first as it lands).
//   press/iceLotus:      Frozen Lotus. `ult.lotus` s on, a petal spears the enemy every `every` s for `time` s; the
//                        first pins it for `time` s.
//   press/tempest:       Tempest. A storm round the enemy for `time` s, its middle easing after it at up to
//                        `ult.follow` m/s; `ult.tempest` s on, then every `every` s, every enemy within `radius` m of the
//                        middle takes `damage` (each told as a `strike` with the middle's place).
// Ultimates II (design/abilities batch 16), key 4; drawn by js/legend-fx-4.js.
//   press/greatWave:     Great Wave. A wave rises behind its holder and crashes `ult.wave` s on: every enemy in the box
//                        `width` m wide and `reach` m long from where it was pressed, aimed at the enemy pressed on (else
//                        along its holder's facing), takes `damage` once (told as `strike` 1, with the box's foot and aim).
//   press/skyBlade:      Sky Blade. A sword forms over the enemy, following it, and drops `ult.sky` s on: `damage` to it
//                        and to every enemy within `ult.skyRadius` m of the point (where it was, if it fell first).
//   press/phoenix:       Phoenix Dive. Its holder becomes a firebird (Player.diveStart: untouchable, its body driven by
//                        the browser that owns it) and dives through the enemy `strikes` times; each pass, timed from
//                        CONFIG.abilities.phoenix, lands `damage` on it and on every enemy within `ult.diveReach` m of it.
//   press/blackStar:     Black Star. A black star flies `ult.star` s to the enemy and holds every enemy within `radius` m
//                        of where it arrives for `time` s (Time Rift's `frozen`; one resting from a hold or pinned only
//                        takes the damage), drawing the small ones in at `ult.pull` m/s; then it implodes: `damage` to
//                        every enemy within `radius` m (told as `strike` 1 on arrival, 2 at the implosion).
// Ultimates III (design/abilities batch 17), key 4; drawn by js/legend-fx-5.js.
//   press/inkWorld:      World of Ink. For `time` s (its holder's perk clock `ink`) every blow its holder lands is struck
//                        again on the same enemy `ult.inkDelay` s later for `share` of its damage (a power's blow: it
//                        echoes nothing). Needs no enemy; told with the one pressed at (the ink circle's middle).
//   press/worldCut:      Severance. A line from its holder through the enemy, `ult.cutLength` m each way, fixed at the
//                        press; `ult.cut` s on every enemy within `ult.cutWidth` m of it takes `damage` (`strike` 1, with
//                        the line's aim).
//   press/colossus:      Colossus. A giant swings once `ult.giant` s on: `damage` to every enemy within `reach` m of where
//                        its holder pressed and within `ult.giantArc` degrees of the aim (the enemy pressed at, else the
//                        facing) (`strike` 1, with the aim).
//   press/legion:        Ash Legion. A lane from `ult.legionBack` m behind its holder along the aim, `ult.legionLength` m
//                        long and `ult.legionWidth` m wide: from `ult.legion` s on, every `every` s for `time` s, every
//                        enemy in it takes `damage` (each told as `strike` n, with the lane's foot and aim).
// Story's four (design/abilities batch 18, rarity `story`: given on Story's road, never offered); drawn by js/story-fx.js.
//   press/scarfBlade:    Scarlet Draw. A band `reach` m long and `story.scarfWidth` m wide from its holder toward the enemy
//                        (else along its facing), fixed at the press; `story.scarf` s on every enemy in it takes `damage`
//                        (`strike` 1, with the band's foot and aim).
//   press/oathShield:    Oath Guard. For `time` s (its holder's perk clock `oath`) every blow a deflect could turn is turned
//                        from any side, untimed (canDeflectNow, parryTiming), and each turned blow is answered with `damage`
//                        to its striker (told as `strike` n on that enemy).
//   press/seven:         The Seven. A summon (`seven`): seven founders in a ring round the enemy; from their arrival a beat
//                        every `every` s: beats 1 to `count` each one founder's blow of `damage`, then the gather (no blow),
//                        then all together, `damage` × `story.together`. Draws the enemy's eye for `draw` s.
//   press/bellToll:      Bell of Waking. `story.bell` s on, the first toll kneels the enemy for `time` s (abilityKneel: a
//                        hold, so a hold's rest spares it); at the kneel's end the second toll deals `damage`, never past
//                        a boss's phase line (`strike` 1 and 2, with the enemy).
// The effect commons (design/abilities, batch 2: the blade), each a small blow of `damage` (CONFIG.abilities.commons):
//   dashPast/spark:      a dash that went past an enemy (dashPastOf) sparks it, once every `cooldown` s.
//   stringEnd/lick:      the last blow of a full light string (an attack with `stringEnd`) licks that enemy with flame.
//   fullHeavy/molten:    a fully charged heavy that lands sprays molten sparks into that enemy.
//   dashStrike/lateCut:  a dash attack that lands: its cut opens again on that enemy `lateCut` s later.
//   dodge/afterimage:    a perfect dodge: `imageDelay` s later the afterimage left where the holder stood strikes the
//                        dodged enemy, if it is within `imageReach` m of that place.
//   jump/whirl:          a jump with an enemy close by: a dust whirl cuts every enemy within `whirlRadius` m of the
//                        take-off, once every `cooldown` s.
// Batch 3 (the guard and the run):
//   block/thorns:        an enemy's blow on the raised guard, from within `thornReach` m: thorns hit that enemy.
//   finisher/burnHits:   a Finishing Blow lights the holder's next `hits` landed blows (perk clocks `burn`, renewed, not added):
//                        each burns its enemy for `damage` more, told as a `strike`.
//   crack/shards:        a blow of the holder's cracks an enemy's guard: `shardDelay` s later its shards cut it.
// Batch 5 (the rares' new triggers), drawn in blue ink by js/rare-strike-fx.js:
//   counter/wave:        a counter that lands drives a wave from the holder through that enemy and on, `reach` m in all:
//                        `damage` to every enemy within `width` m of its path (gale's line). One a swing: its `cooldown`
//                        outlasts a counter's blow, which may land on several.
//   land/crescent:       a jump attack (of the air attack `action` names) lands: a crescent cuts the line ahead of the
//                        holder's facing, CONFIG.abilities.crescent's `reach` by `width` m: `damage` to each enemy in it.
//   comboHeavy/cyclone:  the heavy that ends a light string (isComboHeavy) reaches its blow, landed or not: a ring of
//                        steel cuts every enemy within `radius` m of the holder.
//   finisher/petals:     a Finishing Blow ends: petals cut every enemy within `radius` m of the finished one (it too,
//                        when it lives and can be hurt).
//   cast/ghostBlade:     any number key fires (a press, a power's or a Guard's): the holder's next `hits` landed blows
//                        within CONFIG.abilities.echo.keep s each land again CONFIG.abilities.echo.delay s later on that
//                        enemy, `damage` a blow. A new press re-arms it to `hits`. An echo is a power's strike: never a
//                        blow, never echoed, never another power's trigger.
// Batch 6 (Strike I: shapes on the ground), key 1, aimed at the press's enemy; drawn by js/strike-fx.js:
//   press/wave:          a wave from the holder through that enemy and on (Riptide's line): `reach` m, `width` either side.
//   press/spikes:        a line of ice from the holder toward that enemy, `reach` m long, CONFIG.abilities.spikes.width
//                        m either side; its front runs out at `spikes.speed` m/s and wounds each enemy once as it reaches
//                        it, if that enemy is still on the line.
//   press/fist, press/risingFire: the enemy's spot is marked; CONFIG.abilities.<then>.delay s later every enemy within
//                        its `radius` m of that spot is wounded (one that left the spot in that beat is missed).
//   press/clap:          the holder turns to that enemy, which must be within `reach` m (else the key keeps its charge:
//                        pressOpen): every enemy within `reach` m and CONFIG.abilities.clap.angle degrees round that
//                        way is wounded at once.
// Batch 7 (Strike II: the flashy ones), key 1, aimed at the press's enemy; drawn by js/strike-fx-2.js. A held strike
// (flurry, iai) roots its holder (Player.root); here it ends when the holder moves more than CONFIG.abilities.rootSlip
// m from where it pressed, or loses health: a dash out or a blow taken cuts it short (told as `end`).
//   press/flurry:        the enemy within CONFIG.abilities.flurry.reach m (pressOpen): `hits` thrusts spread over
//                        `flurry.time` s, each wounding it while it is still in reach (told as a `strike`).
//   press/drill:         CONFIG.abilities.drill.lead s on, it grinds the enemy `time` / `every` times, `every` s apart.
//   press/stitch:        `hits` stabs from the enemy's shadow, the first `stitch.lead` s on, then every `stitch.every`
//                        s (each told as a `strike`).
//   press/boomerang:     a blade flies from the holder through the enemy to `boomerang.past` m beyond it and back, in
//                        `boomerang.time` s: `hits` passes, each wounding every enemy within `boomerang.width` m of
//                        its path once as it goes by. It returns to where the holder pressed.
//   press/clones:        `clones.lead` s on, the enemy is wounded `hits` times at once (the clones are only drawn).
//   press/iai:           a stance of `iai.stance` s (cut short, the key gets its charge back: `end: 'cancel'`); then
//                        the draw (`strike` 1, with its `path`): every enemy within `iai.width` m of a line `reach` m
//                        from the holder toward the enemy is marked, and `iai.beat` s later each still alive is
//                        wounded (`strike` 2).
// A summon (CONFIG.abilities.summons) stands at its own place round the enemy, worked out here, where the enemies are
// owned. Once it has arrived it draws that enemy's eye for `draw` s: the enemy fights it instead of anyone (it can't be
// hurt), and an attack begun on it is finished on it. One summon a holder at a time: another kind's call waits until
// it has gone (no cooldown spent); the same kind's call renews it.
// A level's `cooldown` s spaces its triggers; `once: true` fires once a fight. Blows counted (`hits`) are the
// holder's own landed and unblocked; a power's own strikes never count, nor set off another power.
const ABILITY_POWERS = {
  'land/blast': ['radius', 'damage', 'cooldown'], 'fullHeavy/boltCrown': ['strikes', 'lead', 'every', 'damage', 'cooldown'],
  'dodge/freeze': ['time', 'radius', 'cooldown'], 'parry/blades': ['time', 'every', 'damage', 'cooldown'],
  'low/bloodMoon': ['below', 'time', 'damage', 'drain'], 'parry/flare': ['damage', 'cooldown'],
  'hits/spark': ['hits', 'damage'], 'hits/bladeCage': ['hits', 'time', 'every', 'damage'],
  'counter/pyre': ['time', 'every', 'damage', 'cooldown'], 'finisher/twin': ['time', 'share', 'draw', 'cooldown'],
  'press/hound': ['charge', 'time', 'every', 'damage', 'draw'], 'low/guardian': ['below', 'time', 'every', 'damage', 'draw'],
  'press/lancer': ['charge', 'time', 'every', 'damage', 'draw'], 'press/fox': ['charge', 'time', 'every', 'damage', 'draw'],
  'press/lantern': ['charge', 'time', 'every', 'damage', 'heal'],
  'press/crows': ['charge', 'time', 'every', 'damage', 'draw'], 'press/archer': ['charge', 'time', 'every', 'damage', 'draw'],
  'press/hawk': ['charge', 'time', 'every', 'damage', 'draw'], 'press/owl': ['charge', 'time', 'every', 'mark'],
  'press/ronin': ['charge', 'time', 'every', 'damage', 'draw'], 'press/serpent': ['charge', 'time', 'every', 'damage', 'draw'],
  'press/puppet': ['charge', 'time', 'every', 'damage', 'draw'], 'press/bear': ['charge', 'time', 'every', 'damage', 'draw'],
  'press/mantis': ['charge', 'time', 'every', 'damage', 'draw'],
  'press/flare': ['charge', 'damage'], 'press/gale': ['charge', 'damage', 'reach', 'width'],
  'press/blades': ['charge', 'time', 'every', 'damage'], 'press/dragon': ['charge', 'strikes', 'lead', 'every', 'damage'],
  'press/quake': ['charge', 'radius', 'damage'], 'press/beam': ['charge', 'time', 'every', 'damage'],
  'press/iceLotus': ['charge', 'time', 'every', 'damage'], 'press/tempest': ['charge', 'time', 'every', 'damage', 'radius'],
  'press/greatWave': ['charge', 'damage', 'width', 'reach'], 'press/skyBlade': ['charge', 'damage'], 'press/phoenix': ['charge', 'strikes', 'damage'],
  'press/blackStar': ['charge', 'time', 'damage', 'radius'],
  'press/inkWorld': ['charge', 'time', 'share'], 'press/worldCut': ['charge', 'damage'], 'press/colossus': ['charge', 'damage', 'reach'],
  'press/legion': ['charge', 'time', 'every', 'damage'],
  'press/scarfBlade': ['charge', 'damage', 'reach'], 'press/oathShield': ['charge', 'time', 'damage'], 'press/seven': ['charge', 'time', 'every', 'damage', 'draw'],
  'press/bellToll': ['charge', 'time', 'damage'],
  'dashPast/spark': ['damage', 'cooldown'], 'stringEnd/lick': ['damage'], 'fullHeavy/molten': ['damage'],
  'dashStrike/lateCut': ['damage'], 'dodge/afterimage': ['damage'], 'jump/whirl': ['damage', 'cooldown'],
  'block/thorns': ['damage', 'cooldown'], 'finisher/burnHits': ['hits', 'damage'], 'crack/shards': ['damage'],
  'parryShot/reflect': ['damage'], 'press/husk': ['charge', 'time', 'damage'], 'press/seal': ['charge', 'time'],
  'counter/wave': ['damage', 'reach', 'width', 'cooldown'], 'land/crescent': ['damage', 'cooldown'], 'comboHeavy/cyclone': ['damage', 'radius', 'cooldown'],
  'finisher/petals': ['damage', 'radius'], 'cast/ghostBlade': ['hits', 'damage'],
  'press/wave': ['charge', 'damage', 'reach', 'width'], 'press/spikes': ['charge', 'damage', 'reach'], 'press/fist': ['charge', 'damage'],
  'press/risingFire': ['charge', 'damage'], 'press/clap': ['charge', 'damage', 'reach'],
  'press/flurry': ['charge', 'hits', 'damage'], 'press/drill': ['charge', 'time', 'every', 'damage'], 'press/stitch': ['charge', 'hits', 'damage'],
  'press/boomerang': ['charge', 'damage', 'hits'], 'press/clones': ['charge', 'hits', 'damage'], 'press/iai': ['charge', 'damage', 'reach'],
  'finisher/sunLines': ['strikes', 'damage'], 'dash/lightningDash': ['damage', 'cooldown'], 'castUltimate/refillKeys': ['share'],
  'dodge/shadeClone': ['time', 'share', 'most', 'cooldown'],
};
// The heavies that end a light string: every attack some attack's `next.heavy` leads to (Iron Cyclone's `comboHeavy`).
let comboHeavies: Set<string> | null = null;
function isComboHeavy(a: { id: string } | null | undefined) {
  if (!comboHeavies) comboHeavies = new Set([...Object.values(PLAYER_DEF.moveset.attacks as Record<string, PlayerAttack>).map(x => x.next && x.next.heavy).filter(Boolean) as string[],
    ...Object.values(PLAYER_DEF.moveset.attacks as Record<string, PlayerAttack>).filter(x => x.combo && x.combo.finisher).map(x => x.id)]);   // (pass 420) the combo's own finishers too
  return !!a && comboHeavies.has(a.id);
}
const SUMMONS = new Set(['seven', 'twin', 'shadeClone', 'hound', 'guardian', 'lancer', 'fox', 'lantern', 'crows', 'archer', 'hawk', 'owl', 'ronin', 'serpent', 'puppet', 'bear', 'mantis']);
// The summons that strike on their own, every `every` s from `reach` m off their enemy's body (the twin echoes its holder).
const SUMMON_STRIKERS = new Set(['hound', 'guardian', 'lancer', 'fox', 'lantern', 'crows', 'archer', 'hawk', 'ronin', 'serpent', 'puppet', 'bear', 'mantis']);
// The summons whose blow flies before it lands (a fireball, an arrow, a hawk's dive), or is wound up first (a bear's rear):
// each tells every browser twice, as it leaves (`flight`: s until it lands) and as it lands (`land`).
const SUMMON_SHOTS = new Set(['lantern', 'archer', 'hawk', 'bear']);
// Where summon `s` (its `kind`, `x`, `z`, `age`: s since it was called) heads round enemy `e` with its holder at `body`:
// `gap` m off the enemy's body, `flank` rad round from its side away from the holder (CONFIG.abilities.summons), turning
// on at its kind's `orbit` rad/s of its own age (the fox circles); with no enemy, beside the holder. A `perch` kind stays
// beside its holder whatever the enemy. It runs there at up to `speed` m/s and faces the enemy. The engine moves the real
// one; js/summon-beasts.js, js/summon-lantern.js and js/summon-figures.js move the drawn one by the same rule. Returns the
// distance it still has to go.
function summonStep(s: SummonPlace, e: AbilityFoe | null, body: PowerBody | null, dt: number) {
  const K = CONFIG.abilities.summons as SummonTable, S = K[s.kind];
  let x: number, z: number;
  if (S.coil && e) { s.x = e.x; s.z = e.z; s.yaw = e.yaw || 0; return 0; }   // a serpent coiled round its enemy rides with it
  if (S.perch && body) { const yaw = body.yaw || 0, side = S.side ?? K.side; x = body.x - Math.cos(yaw) * side; z = body.z + Math.sin(yaw) * side; }   // at its holder's shoulder
  else if (e) {
    const dx = body ? e.x - body.x : Math.sin(e.yaw), dz = body ? e.z - body.z : Math.cos(e.yaw), l = Math.hypot(dx, dz) || 1;
    // a shade clone stands at its own place (`flanks`); another holder's of the same kind at its own `spread` (spreadFor)
    const turn = (s.flank ?? S.flank) + (Number.isFinite(s.spread) ? s.spread! : 0) + (S.orbit || 0) * (s.age || 0);
    const c = Math.cos(turn), sn = Math.sin(turn), fx = dx / l, fz = dz / l, r = (e.radius || 1) + S.gap;
    x = e.x + (fx * c - fz * sn) * r; z = e.z + (fx * sn + fz * c) * r;
  } else if (body) { x = body.x + Math.cos(body.yaw || 0) * K.side; z = body.z - Math.sin(body.yaw || 0) * K.side; }
  else return 0;
  const gx = x - s.x, gz = z - s.z, far = Math.hypot(gx, gz), go = Math.min(far, S.speed * dt);
  if (far > 1e-6) { s.x += gx / far * go; s.z += gz / far * go; }
  const tx = e ? e.x - s.x : gx, tz = e ? e.z - s.z : gz;
  if (Math.hypot(tx, tz) > 1e-4) s.yaw = Math.atan2(tx, tz);
  return far - go;
}
// How long summon `kind` takes to arrive: its own `arrive` (a lancer's charge), else every summon's.
const summonArrive = (kind: string) => (CONFIG.abilities.summons as SummonTable)[kind].arrive ?? CONFIG.abilities.summons.arrive;
// Where a summon with a `from` (the lancer) starts: `from` m off enemy `e` on its holder's side, `fromTurn` rad round
// from them, so it charges in across the arena. Others start at their holder (or where they rise).
function summonStart(s: SummonPlace, e: AbilityFoe | null, body: PowerBody | null) {
  const S = (CONFIG.abilities.summons as SummonTable)[s.kind];
  if (!S.from || !e) return;
  const dx = body ? body.x - e.x : Math.sin(e.yaw), dz = body ? body.z - e.z : Math.cos(e.yaw), l = Math.hypot(dx, dz) || 1;
  const c = Math.cos(S.fromTurn || 0), sn = Math.sin(S.fromTurn || 0), fx = dx / l, fz = dz / l;
  s.x = e.x + (fx * c - fz * sn) * S.from; s.z = e.z + (fx * sn + fz * c) * S.from;
  s.yaw = Math.atan2(e.x - s.x, e.z - s.z);
}
// The triggers a person's browser reports to the server (the rest it sees itself: a parry, a landed blow, a counter).
// A press is a key's power fired (below); the server checks it against its own count of that key's charge.
// `parryShot` (Mirror Shard): a bolt deflected; each browser flies the shots at its own player (js/projectiles.js).
// `comboHeavy` (Iron Cyclone): a string's heavy reached its blow, landed or not (a whiff the server can't see).
// `ward` (Mirror Ward): a blow bounced off the pane; `answer` (Waiting Blade): a blow met in the stance. Each names the
// enemy and its attack, checked as a dodge's is (struckNear), against the server's own clock of that press.
// `dash` (Thunder God Step): every dash, with its path, checked as Spark Step's is; the server finds what it crossed.
const ABILITY_CLAIMS = ['land', 'dodge', 'low', 'press', 'dashPast', 'jump', 'block', 'parryShot', 'comboHeavy', 'ward', 'answer', 'dash'];
// The enemy a dash from `from` to `to` (each { x, z }) went past (Spark Step's `dashPast`): the nearest live one whose
// body's edge came within `gap` m of the path at a point strictly between its ends (past it, not into it), else null.
function dashPastOf(from: { x: number; z: number }, to: { x: number; z: number }, enemies: AbilityFoe[], gap = CONFIG.abilities.commons.pastGap) {
  const dx = to.x - from.x, dz = to.z - from.z, len2 = dx * dx + dz * dz;
  if (len2 < 0.25) return null;   // under half a metre: no dash to speak of
  let best: AbilityFoe | null = null, near = Infinity;
  for (const e of enemies) {
    if (!e.alive() || e.invulnerable()) continue;
    const t = ((e.x - from.x) * dx + (e.z - from.z) * dz) / len2;
    if (!(t > 0.02 && t < 0.98)) continue;
    const d = Math.hypot(from.x + dx * t - e.x, from.z + dz * t - e.z) - (e.radius || 0);
    if (d <= gap && d < near) { near = d; best = e; }
  }
  return best;
}
// Every live enemy a dash from `from` to `to` crossed (Thunder God Step): its body's edge within `gap` m of the path,
// anywhere along it, through or beside.
function dashCrossed(from: { x: number; z: number }, to: { x: number; z: number }, enemies: AbilityFoe[], gap = CONFIG.abilities.commons.pastGap) {
  const dx = to.x - from.x, dz = to.z - from.z, len2 = dx * dx + dz * dz, out: AbilityFoe[] = [];
  for (const e of enemies) {
    if (!e.alive() || e.invulnerable() || e.netExec || e.state === ES.EXECUTED) continue;
    const t = len2 > 1e-6 ? clamp(((e.x - from.x) * dx + (e.z - from.z) * dz) / len2, 0, 1) : 0;
    if (Math.hypot(from.x + dx * t - e.x, from.z + dz * t - e.z) - (e.radius || 0) <= gap) out.push(e);
  }
  return out;
}
// The nearest live enemy whose body is within `r` m of (x, y, z) (Dust Devil's take-off), else null.
function enemyNear(enemies: AbilityFoe[], x: number, y: number, z: number, r: number) {
  let best: AbilityFoe | null = null, near = Infinity;
  for (const e of enemies) {
    if (!e.alive() || e.invulnerable() || Math.abs(e.y - y) > CONFIG.height.reach) continue;
    const d = Math.hypot(e.x - x, e.z - z) - (e.radius || 0);
    if (d <= r && d < near) { near = d; best = e; }
  }
  return best;
}
// An Ultimate's hold (Heaven's Lance, Frozen Lotus): enemy `e` pinned where it stands for `time` s (Enemy.pinned), unless
// it can't be held now (invulnerable, through a Finishing Blow, already stopped in time) or rests from a hold (holdRest).
// True if it holds.
// Black Star's hold: Time Rift's stop (`frozen`: no step, no blow, no hitbox) on enemy `e` for `time` s, unless it can't
// be held now, is pinned by another Ultimate or rests from a hold. True if it holds.
function abilityHold(e: AbilityFoe | null, time: number) {
  if (!e || !e.alive() || e.invulnerable() || e.netExec || e.state === ES.EXECUTED || e.pinned > 0 || e.holdRest > 0) return false;
  e.frozen = Math.max(e.frozen || 0, time); e.hitbox = null;
  return true;
}
// The Bell of Waking's kneel: Time Rift's stop on `e` for `time` s, drawn as a kneel (`kneel`, s left), with the same
// rules as a hold. True if it kneels.
function abilityKneel(e: AbilityFoe, time: number) {
  if (!abilityHold(e, time)) return false;
  e.kneel = e.kneelFor = time;
  return true;
}
function abilityPin(e: AbilityFoe | null, time: number) {
  if (!e || !e.alive() || e.invulnerable() || e.netExec || e.state === ES.EXECUTED || e.frozen > 0 || e.holdRest > 0) return false;
  e.pinned = Math.max(e.pinned || 0, time);
  return true;
}

// ---- The number keys (PLAN.md, the player rework's controls) --------------------------------------------------------
// A pressed ability (`key` in its data, `when: 'press'`) belongs to one of four keys, always the same one: 1 Strike, 2
// Guard, 3 Summon, 4 Ultimate (the `ability1`..`ability4` bindings, js/input.js). A body holds at most one per key.
// Each fills its own charge from playing well (CONFIG.abilities.press.gain: landed blows, more for a finisher, a full
// charge or a riposte; deflects, perfect dodges, Finishing Blows) up to its level's `charge`, and its key fires it when full.
// The charge lives in the perk clocks (`charge`, one count per key): on the body for its owner, and on the server for
// a person, counted from the claims it accepted, so a press is checked against it.
const ABILITY_KEYS = ['strike', 'guard', 'summon', 'ultimate'];
const ABILITY_KEY_NAMES = { strike: 'Strike', guard: 'Guard', summon: 'Summon', ultimate: 'Ultimate' };
// The points a landed blow of `strike` gives toward every key: more for a finisher, a full charge or a riposte.
function pressGain(strike: Strike) {
  const G = CONFIG.abilities.press.gain, a = (PLAYER_DEF.moveset.attacks as Record<string, PlayerAttack>)[strike.attackId];
  return G.hit + (strike.riposte || a && (a.charge && strike.charge >= 1 || a.feel === 'heavy') ? G.skill : 0);   // a charge counts only on a chargeable attack
}
// `n` points toward each key the kit holds, each up to its ability's `charge`.
// Returns true when a key filled just now woke Glint (`ready/empower`, not already waiting).
// Overcharge (`ready/overcharge`) lets a full key run on past full, up to CONFIG.abilities.overcharge.most of its charge more.
// `skip`: a key left out (Iron Stance's untimed deflects give the Guard key nothing).
function abilityGain(kit: Kit, st: PerkState, n: number, skip: string | null = null) {
  let filled = false;
  const most = kit.perks['ready/overcharge'] ? 1 + CONFIG.abilities.overcharge.most : 1;
  for (const key in kit.pressed) {
    if (key === skip) continue;
    const full = kit.pressed[key].v.charge, was = st.charge[key];
    st.charge[key] = Math.min(full * most, was + n);
    if (was < full && st.charge[key] >= full) filled = true;
  }
  if (!filled || !kit.perks['ready/empower'] || st.glint) return false;
  st.glint = 1; return true;
}
// Overcharge: the share (0 to 1) key `key` has filled past full, by `st`'s count (0 without the perk).
function abilityOver(kit: Kit, st: PerkState | null, key: string) {
  const slot = kit.pressed[key];
  if (!slot || !kit.perks['ready/overcharge'] || !st) return 0;
  return Math.max(0, Math.min(1, (st.charge[key] - slot.v.charge) / (slot.v.charge * CONFIG.abilities.overcharge.most)));
}
// What Overcharge raises a press by: 1 + its `damage` x the share past full.
const abilityOverBy = (kit: Kit, over: number) => 1 + (over > 0 && kit.perks['ready/overcharge'] ? kit.perks['ready/overcharge'].damage * over : 0);
// The enemy a press strikes: the locked one if alive and in reach, else the nearest live one in reach (null: none).
// One that can't be hurt now (between phases, held through a Finishing Blow) is passed over.
function pressTarget(body: { x: number; z: number }, enemies: AbilityFoe[], lock: AbilityFoe | null) {
  const R = CONFIG.abilities.press.range, dist = (e: AbilityFoe) => Math.hypot(e.x - body.x, e.z - body.z) - (e.radius || 0);
  const open = (e: AbilityFoe) => e.alive() && !e.netExec && e.state !== ES.EXECUTED && !e.invulnerable();
  if (lock && open(lock) && dist(lock) <= R) return lock;
  let best: AbilityFoe | null = null, near = R;
  for (const e of enemies) if (open(e) && dist(e) <= near) { near = dist(e); best = e; }
  return best;
}
// The pressed powers whose enemy must stand within reach of the holder: the level's `reach` m (Thunderclap's cone), else
// CONFIG.abilities.<then>.reach (Sparrow Flurry's). Their holder turns to that enemy as it presses, as Quick Draw's does.
const PRESS_NEAR = new Set(['clap', 'spikes', 'flurry']);
// The pressed powers that act in their holder's browser before the server answers (Player.pressAbilities): a husk left,
// a dive begun, an oath taken. Refused, they keep their charge spent (Player.pressRefused).
const PRESS_HERE = new Set(['husk', 'phoenix', 'oathShield']);
const PRESS_TURN = new Set([...PRESS_NEAR, 'iai']);
// The s a pressed power roots its holder in place (Player.root): its flurry, its stance; 0 for the rest.
const pressRoot = (then: string) => then === 'flurry' ? CONFIG.abilities.flurry.time : then === 'iai' ? CONFIG.abilities.iai.stance : 0;
// Whether key `slot` may fire now at enemy `e` (pressTarget's): a power needing an enemy has one, and one that needs it
// near has it within `reach` m. Else the key keeps its charge (the browser's press and the server's claim alike). The
// server passes `slack` m more: its pose of the player lags the browser's, and a press the browser spent must not be lost.
function pressOpen(slot: PressedSlot, body: { x: number; z: number }, e: AbilityFoe | null, slack = 0) {
  if (!slot.power) return true;
  if (ON_ENEMY.has(slot.then) && !e) return false;
  return !PRESS_NEAR.has(slot.then) || (!!e && Math.hypot(e.x - body.x, e.z - body.z) - (e.radius || 0) <= (slot.v.reach ?? (CONFIG.abilities as unknown as Record<string, { reach: number }>)[slot.then].reach) + slack);
}
// The input actions of the four keys, in ABILITY_KEYS order (js/input.js binds them).
const ABILITY_ACTIONS = ['ability1', 'ability2', 'ability3', 'ability4'];
// A pressed perk on its holder's body (Guard's): a heal, the deflecting stance, or batch 8's (ABILITY_PERKS above).
// `holder`: who it is, for a pool (the browser's own player is 'self').
function abilityPressPerk(p: AbilityBody, slot: PressedSlot, over = 0, holder: Holder = 'self') {
  const v = slot.v, st = p.perk, tell = (more: object = {}) => events.emit('abilityPerk', { body: p, perk: 'press/' + slot.then, ability: slot.id, v, ...more });
  switch (slot.then) {
    case 'heal': abilityHeal(p, Math.min(1, v.heal * abilityOverBy(p.kit, over)), 'press/heal'); return;
    case 'stance': st.stance = v.time; tell(); return;
    case 'root': st.rooted = v.time; st.rootV = v; tell(); return;
    case 'undying': st.undying = v.time; tell(); return;
    case 'vanish': st.vanish = v.time; p.dashes = CONFIG.player.dashCharges; tell(); return;
    case 'armour': st.plates = v.hits; st.mail = v.time; tell(); return;   // a new press sets both afresh: it never stacks
    case 'pool': {
      const heal = Math.min(1, v.heal * abilityOverBy(p.kit, over));
      tell({ pool: abilityPools.place(holder, p.x, p.y, p.z, v.radius, heal / v.time, v.time) }); return;
    }
    case 'ward': st.ward = v.time; tell(); return;   // Mirror Ward: the next blow from the front bounces (Player.takeHit)
    case 'wait':   // Waiting Blade: still on its feet (Player.root); any action, a dash or a blow it answers ends it
      st.wait = v.time;
      if (typeof p.setState === 'function') { p.root = v.time; p.rootKind = 'wait'; p.rootT = 0; p.vx = p.vz = 0; if (p.state === PS.WALK) p.setState(PS.IDLE); }
      tell(); return;
    case 'dome': tell({ dome: abilityDomes.place(holder, p.x, p.y, p.z, v.radius, v.time) }); return;
    case 'rewind': { const to = typeof p.startRewind === 'function' ? p.startRewind(v.time) : null; tell({ to }); return; }
  }
}
// Moon Dome's domes (press/dome): { holder, x, y, z, radius, left (s), time }, at most CONFIG.abilities.domes, one a holder.
// A dome is a half sphere fixed where it was raised. It stops a shot crossing its skin from outside (`crossing`) and a
// blast whose origin is outside it from reaching a body inside (`shelter`); a blow from inside still lands. Each realm
// keeps its own, as the pools: the browser its own and the server's word of others', the server every one.
const abilityDomes = (() => {
  const list: Dome[] = [];
  let last: Dome | null = null;   // the dome the last `crossing` met (read at once)
  function place(holder: Holder, x: number, y: number, z: number, radius: number, time: number) {
    let d = list.find(o => o.holder === holder);
    if (!d) { if (list.length >= CONFIG.abilities.domes) list.shift(); list.push(d = {} as Dome); }
    return Object.assign(d, { holder, x, y, z, radius, left: time, time });
  }
  function tick(dt: number) { for (let i = list.length - 1; i >= 0; i--) if ((list[i].left -= dt) <= 0) list.splice(i, 1); }
  const inside = (d: Dome, x: number, y: number, z: number) => (x - d.x) ** 2 + (z - d.z) ** 2 + Math.max(0, y - d.y) ** 2 < d.radius * d.radius && y > d.y - CONFIG.height.stepUp;
  // The dome that keeps a blast from (ox, oy, oz) off body `b`: b stands inside it and the origin is outside. Else null.
  function shelter(b: { x: number; y: number; z: number }, ox: number, oy: number, oz: number) {
    for (const d of list) if (inside(d, b.x, b.y + 0.1, b.z) && !inside(d, ox, oy, oz)) return d;
    return null;
  }
  // The fraction of the segment from (x, y, z) by (dx, dy, dz) where it enters a dome from outside, else Infinity.
  function crossing(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    let f = Infinity; last = null;
    for (const d of list) {
      if (inside(d, x, y, z) || !inside(d, x + dx, y + dy, z + dz)) continue;
      // where the line meets the skin: the smaller root of |p + t v - c|^2 = r^2
      const px = x - d.x, py = y - d.y, pz = z - d.z, a = dx * dx + dy * dy + dz * dz, b = px * dx + py * dy + pz * dz;
      const c = px * px + py * py + pz * pz - d.radius * d.radius, disc = b * b - a * c;
      const t = a > 1e-12 ? clamp((-b - Math.sqrt(Math.max(0, disc))) / a, 0, 1) : 0;
      if (t < f) { f = t; last = d; }
    }
    return f;
  }
  return { list, place, tick, shelter, crossing, get last() { return last; }, clear() { list.length = 0; } };
})();
// Still Water's pools (press/pool): { holder, x, y, z, radius, rate (share of the bar a s, its holder's), left (s), time },
// at most CONFIG.abilities.pools, one a holder (a new one replaces its old). Each realm keeps its own: the browser the
// ones it heard of (its own and the server's word of others'), the server every one (its bots heal in them).
const abilityPools = (() => {
  const list: Pool[] = [];
  function place(holder: Holder, x: number, y: number, z: number, radius: number, rate: number, time: number) {
    let q = list.find(o => o.holder === holder);
    if (!q) { if (list.length >= CONFIG.abilities.pools) list.shift(); list.push(q = {} as Pool); }
    return Object.assign(q, { holder, x, y, z, radius, rate, left: time, time });
  }
  function tick(dt: number) { for (let i = list.length - 1; i >= 0; i--) if ((list[i].left -= dt) <= 0) list.splice(i, 1); }
  // The share of the bar a s body `b` (holder `id`) heals now: the best pool it stands in (two never add). Its own at the
  // full rate, another's at CONFIG.abilities.shared.pool of it.
  function rate(b: { x: number; y: number; z: number }, id: Holder) {
    let best = 0;
    for (const q of list) {
      if (Math.hypot(b.x - q.x, b.z - q.z) > q.radius || Math.abs(b.y - q.y) > CONFIG.height.stepUp) continue;
      best = Math.max(best, q.rate * (q.holder === id ? 1 : CONFIG.abilities.shared.pool));
    }
    return best;
  }
  return { list, place, tick, rate, clear() { list.length = 0; } };
})();

// An ability's level for a list of held ids (one id per pick, repeated by its upgrades), at most its last level.
function abilityLevel(b: AbilityDef, held: readonly string[] | null | undefined) {
  let n = 0;
  for (const id of held || []) if (id === b.id) n++;
  return Math.min(n, b.levels.length);
}
// The numbers of ability `b` at `level` (1 = the first).
const abilityAt = (b: AbilityDef, level: number) => b.levels[clamp(level, 1, b.levels.length) - 1];

// The Guard presses the server is told of (a perk is its holder's own, but these reach others): a vanish (no target),
// a pool (a teammate heals in it), a dome (a teammate stands in it), and the ward and the stance (the server's own clock
// of each, against which their claims are checked).
const GUARD_CLAIMED = new Set(['vanish', 'pool', 'ward', 'wait', 'dome']);
const NO_MODS = Object.freeze(Object.fromEntries(Object.keys(ABILITY_MODS).map(k => [k, 0])));
const NO_KIT: Kit = Object.freeze({ ids: Object.freeze([]), mods: NO_MODS, perks: Object.freeze({}), powers: Object.freeze([]), whens: new Set<string>(), pressed: Object.freeze({}) });
// A body's kit from the ids it holds: { ids, mods: { key: fraction }, perks: { 'when/then': level numbers },
// powers: [{ id, when, then, once, action, key, v: level numbers }], whens: the triggers it must hear (abilityReport),
// pressed: { key: { id, then, power (true: settled where the enemies are), v } }, one a key: the first held }.
function abilityKit(held: readonly string[] | null | undefined): Kit {
  const ids = (held || []).filter(id => Object.hasOwn(ABILITY_BY_ID, id));
  if (!ids.length) return NO_KIT;
  const mods: Record<string, number> = { ...NO_MODS }, perks: Record<string, Level> = {}, powers: Power[] = [], whens = new Set<string>(), pressed: Record<string, PressedSlot> = {};
  for (const id of new Set(ids)) {
    const b = ABILITY_BY_ID[id] as AbilityDef, v = abilityAt(b, abilityLevel(b, ids));
    if (b.key) {   // a key's ability: fired by its key only (a second one for the same key, never offered, is idle)
      if (!pressed[b.key]) pressed[b.key] = Object.freeze({ id: b.id, then: (b.perk || b.power)!.then, power: !!b.power, v });
      if (b.perk && pressed[b.key].id === b.id && GUARD_CLAIMED.has(b.perk.then)) whens.add('press');   // the server must hear of a vanish or a pool
      if (b.perk && pressed[b.key].id === b.id && b.perk.then === 'ward') whens.add('ward');   // the bounce, settled where the enemies are
      if (b.perk && pressed[b.key].id === b.id && b.perk.then === 'wait') whens.add('answer');   // the answering cut
      if (b.perk || pressed[b.key].id !== b.id) continue;
    }
    if (b.mods) for (const [key, x] of Object.entries(v)) mods[key] += x;
    if (b.perk) { perks[b.perk.when + '/' + b.perk.then] = v; if (b.perk.when === 'dodge') whens.add('dodge'); }
    if (b.power) {
      powers.push({ id: b.id, when: b.power.when, then: b.power.then, once: !!b.power.once, action: b.power.action || null, key: b.key || null, v });
      whens.add(b.power.when);
      if (b.power.then === 'twin' || b.power.then === 'burnHits' || b.power.then === 'shadeClone' || b.power.then === 'inkWorld') whens.add('hits');   // the twin and the clones strike, the burn burns, as its holder lands a blow
      if (b.power.then === 'oathShield') whens.add('parry');   // Oath Guard answers each blow it turns
      if (b.power.when === 'cast') { whens.add('press'); whens.add('hits'); }   // Echoing Blade: armed by any press, spent by landed blows
      if (b.power.when === 'castUltimate') whens.add('press');   // Fourfold: heard as the Ultimate's press
    }
  }
  for (const key of Object.keys(mods)) if ((ABILITY_MODS as Record<string, string>)[key] === 'less') mods[key] = Math.min(mods[key], 1);
  return Object.freeze({ ids: Object.freeze(ids), mods: Object.freeze(mods), perks: Object.freeze(perks), powers: Object.freeze(powers), whens, pressed: Object.freeze(pressed) });
}
// How much a kit of `held` ids weighs on a fight (CONFIG.swift.might): each pick (a level) of an ability adds its rarity's
// might. Boss Rush's par is divided by 1 + the party's.
function kitMight(held: readonly string[] | null | undefined) {
  let n = 0;
  for (const id of held || []) { const b = Object.hasOwn(ABILITY_BY_ID, id) && ABILITY_BY_ID[id]; if (b) n += (CONFIG.swift.might as Record<string, number>)[b.rarity] || 0; }
  return n;
}
// A body's perk clocks (on the Player; the server keeps one per person): s since it last lost health (`calm`, reset
// when Patience is spent), Vengeance's and Bastion's s left, the landed blows since it last lost health, and the
// Blood Moon's s left with its level's numbers, Iron Mercy's s until it heals again, the deflecting stance's s left,
// each number key's charge (points), and the commons': Ringing Steel's banked dash (`bank`, 0 or 1) and s until it may
// bank again (`ring`), Ash Veil's state (`veil`: 0 idle, 1 on, 2 spent), Grit's s left (`iron`), Hunter's Pace's s
// left (`hunt`), Glint's waiting blow (`glint`, 0 or 1), Bitter Draught's burning blows left with its level (`burn`, `burnV`),
// Counterstep's s until it may step again (`step`), Ironclad's s left (`unshaken`), Hunting Call's marked enemy and s left
// (`mark`, `markT`).
// Batch 8's: Iron Root's s left with its level (`rooted`, `rootV`), Unbroken's (`undying`), Vanishing Step's (`vanish`),
// Ember Mail's plates and s left (`plates`, `mail`). Batch 9's: Mirror Ward's s left (`ward`), Waiting Blade's (`wait`).
const abilityPerkState = (): PerkState => ({ calm: 0, vengeance: 0, bastion: 0, streak: 0, moon: 0, moonV: null, mercy: 0, stance: 0,
  charge: { strike: 0, guard: 0, summon: 0, ultimate: 0 }, bank: 0, ring: 0, veil: 0, iron: 0, hunt: 0, glint: 0, burn: 0, burnV: null, step: 0,
  unshaken: 0, mark: null, markT: 0, rooted: 0, rootV: null, undying: 0, vanish: 0, plates: 0, mail: 0, ward: 0, wait: 0, ink: 0, oath: 0 });
// Losing health (any blow, a burn, a fall): the perks that wait for it. With the `body` (its owner's), the rares' cues:
// Vengeance's blade lit (`hurt/armed`), Bloodthirst's motes scattered (`streak/lost`).
function abilityHurt(kit: Kit, st: PerkState, body?: AbilityBody | null) {
  if (body && st.streak > 0 && kit.perks['streak/heal']) events.emit('abilityPerk', { body, perk: 'streak/lost' });
  st.calm = 0; st.streak = 0;
  const v = kit.perks['hurt/empower'];
  if (v) { st.vengeance = v.window; if (body) events.emit('abilityPerk', { body, perk: 'hurt/armed' }); }
}
function abilityClocks(st: PerkState, dt: number) {
  st.step = Math.max(0, st.step - dt); st.calm += dt; st.vengeance = Math.max(0, st.vengeance - dt); st.bastion = Math.max(0, st.bastion - dt); st.moon = Math.max(0, st.moon - dt); st.mercy = Math.max(0, st.mercy - dt);
  st.stance = Math.max(0, st.stance - dt); st.ring = Math.max(0, st.ring - dt); st.iron = Math.max(0, st.iron - dt); st.hunt = Math.max(0, st.hunt - dt);
  st.unshaken = Math.max(0, st.unshaken - dt); st.rooted = Math.max(0, st.rooted - dt); st.undying = Math.max(0, st.undying - dt);
  st.vanish = Math.max(0, st.vanish - dt); st.mail = Math.max(0, st.mail - dt); if (st.mail <= 0) st.plates = 0;
  st.ward = Math.max(0, st.ward - dt); st.wait = Math.max(0, st.wait - dt); st.ink = Math.max(0, (st.ink || 0) - dt); st.oath = Math.max(0, (st.oath || 0) - dt);
  if (st.mark && (st.markT -= dt) <= 0) { st.mark = null; st.markT = 0; }
}
// A deflect, on the deflecting body (js/combat.js; a bot's on the server): Iron Mercy's heal, Ringing Steel's bank,
// Kindling's cue. (Kindling's points go with the deflect's own: abilityKeysFor.)
function abilityParried(p: AbilityBody, target: AbilityFoe | null) {
  const P = p.kit.perks, st = p.perk;
  const mercy = P['parry/heal'];   // Iron Mercy (a crate's)
  if (mercy && st.mercy <= 0) { st.mercy = mercy.cooldown; abilityHeal(p, mercy.heal, 'parry/heal', target); }
  const ring = P['parry/freeDash'];   // Ringing Steel
  if (ring && st.ring <= 0) { st.ring = ring.cooldown; st.bank = 1; events.emit('abilityPerk', { body: p, perk: 'parry/freeDash', target }); }
  if (P['parry/keys'] && Object.keys(p.kit.pressed).length) events.emit('abilityPerk', { body: p, perk: 'parry/keys', target });
}
// The blow a body lands on `e`, with its kit: damage raised, and the one-shot perks it carries spent.
// Returns `strike` itself when nothing changes it. `strike.riposte` (a counter) adds Cold Riposte. The raised blow says
// which rares raised it, for their cues: `venge` (Vengeance), `calm` (Patience), `cracked` (Opportunist), `marked` (Hunting Call).
function abilityStrike(kit: Kit, st: PerkState | null, e: AbilityFoe, strike: Strike): Strike {
  if (kit === NO_KIT && !(st && st.moon > 0)) return strike;
  const m = kit.mods, P = kit.perks;
  let more = m.damage + (strike.riposte ? m.riposte : 0), spent = 0, glint = false, venge = false, calmed = false, cracked = false, marked: number | false = false;
  if (P['cracked/damage'] && e.cracks > 0) { more += P['cracked/damage'].damage; cracked = true; }
  if (st) {
    const hurt = P['hurt/empower'], calm = P['unhurt/empower'];
    if (hurt && st.vengeance > 0) { more += hurt.damage; st.vengeance = 0; spent++; venge = true; }
    if (calm && st.calm >= calm.after) { more += calm.damage; st.calm = 0; spent++; calmed = true; }
    if (st.moon > 0 && st.moonV) more += st.moonV.damage;
    const g = P['ready/empower'];   // Glint: a key filled since the last blow
    if (g && st.glint) { more += g.damage; st.glint = 0; spent++; glint = true; }
    const hunt = P['summonHit/empower'];   // Hunting Call: the summon's mark on this enemy
    if (hunt && st.mark === e && st.markT > 0) { more += hunt.damage; marked = st.markT; st.mark = null; st.markT = 0; }
  }
  if (!more) return strike;
  // Glint's own spend is told as its own cue (common-fx), not as the rares' empower.
  const out: Strike = { ...strike, damage: strike.damage * (1 + more), empowered: spent > (glint ? 1 : 0) };
  if (glint) out.glint = true;
  if (venge) out.venge = true;
  if (calmed) out.calm = true;
  if (cracked) out.cracked = true;
  if (marked) out.marked = marked;   // the mark's time left: a blocked blow gives it back (abilityBlocked)
  return out;
}
// A raised blow that was blocked never landed: Hunting Call's mark it spent is the enemy's again.
function abilityBlocked(st: PerkState | null, e: AbilityFoe, strike: Strike) { if (strike.marked && st) { st.mark = e; st.markT = strike.marked; } }
// Night Owl: a weapon blow (a light, a heavy, a counter, a plunge: not a power's or a summon's) on an enemy an owl marked
// does the mark's `mul` more, whoever lands it (`owl`: the mark it bursts). Settled where the enemies are owned.
function abilityOwlStrike(e: AbilityFoe | null, strike: Strike): Strike {
  const m = e && e.owlMark;
  return m && !strike.power ? { ...strike, damage: strike.damage * (1 + m.mul), owl: m } : strike;
}
// That blow landed (`res`: its takeHit's): the mark bursts, told to every browser (`owlBurst`). A blocked blow keeps it.
function abilityOwlLanded(e: AbilityFoe, strike: Strike, res: { blocked?: boolean } | null) {
  if (!strike.owl || (res && res.blocked) || e.owlMark !== strike.owl) return;
  e.owlMark = null;
  const m = strike.owl;
  events.emit('abilityPower', { power: m.power, then: 'owlBurst', holder: m.holder, body: null, enemy: e, x: e.x, y: e.y, z: e.z, v: m.v });
}
// A blow this body landed (not blocked): Bloodthirst's count, and the Blood Moon's drink. Returns the health it healed.
function abilityLanded(p: AbilityBody, strike: Strike) {
  const kit = p.kit, st = p.perk, v = kit.perks['streak/heal'];
  let heal = 0;
  if (st.moon > 0 && st.moonV) heal += strike.damage * st.moonV.drain;
  if (v && ++st.streak >= v.hits) { st.streak = 0; heal += p.maxHp * v.heal; events.emit('abilityPerk', { body: p, perk: 'streak/heal' }); }
  else if (v) events.emit('abilityPerk', { body: p, perk: 'streak/step', n: st.streak });   // a mote for each blow of the streak
  if (heal > 0 && p.alive()) p.hp = Math.min(p.hpCap(), p.hp + heal);
  return heal;
}
// A trigger on a body (`when`, an ABILITY_POWERS when or a perk's dodge): told to whoever settles it. A server bot
// sets `onAbility` (its powers run at once); online, the browser claims it from the server (multiplayer.js); alone,
// it runs here.
function abilityReport(body: AbilityBody, when: string, ctx: PowerCtx) {
  if (!body.kit || !body.kit.whens.has(when)) return;
  if (body.onAbility) body.onAbility(when, ctx);
  else if (typeof late.multiplayer !== 'undefined' && late.multiplayer.active()) late.multiplayer.abilityClaim(when, ctx);
  else abilityPowers.trigger('self', body, body.kit, when, ctx);
}

// ---- The legendaries' powers ----------------------------------------------------------------------------------------
// Run where the enemies are owned: the server (every player's and bot's), or the game alone. Each power fired emits
// `abilityPower` { power: the ability id, then, holder, body?, enemy?, x, y, z, v: its level's numbers, strike? }:
// the server sends it to every browser and js/ability-fx.js draws it. Lightning emits once more per bolt (`strike`:
// its number), the first `lead` s after it fires (the time its dragon takes to reach the boss), then every `every` s; damage goes through Enemy.takeHit like any blow and `credit` (the server's) counts it to the holder.
const ECHO_DELAY = 0.06;   // s from its holder's blow to the twin's: the two land as one
// The powers that need a live enemy to strike (the one parried, struck, broken or dodged).
const ON_ENEMY = new Set(['seven', 'bellToll', 'worldCut', 'skyBlade', 'phoenix', 'blackStar', 'dragon','beam', 'iceLotus', 'tempest', 'boltCrown', 'bladeCage', 'blades', 'flare', 'spark', 'gale', 'pyre', 'hound', 'lancer', 'fox', 'lantern', 'crows', 'archer', 'hawk', 'owl', 'ronin', 'serpent', 'puppet', 'bear', 'mantis', 'lick', 'molten', 'lateCut', 'afterimage',
  'thorns', 'shards', 'reflect', 'wave', 'spikes', 'fist', 'risingFire', 'clap',
  'flurry', 'drill', 'stitch', 'boomerang', 'clones', 'iai', 'seal']);
// The powers whose blow lands a beat after they fire: each tells every browser again as it lands (`strike`).
const DELAYED = new Set(['inkWorld', 'phoenix', 'dragon','beam', 'iceLotus', 'boltCrown', 'bladeCage', 'lateCut', 'afterimage', 'shards', 'reflect', 'ghostBlade', 'flurry', 'stitch']);
const abilityPowers = (() => {
  // The powers still striking (lightning, blades, a pyre, a twin's echo): { pw, holder, enemy, left, next, n }, an echo
  // with its own `damage` and `twin`.
  const running: Running[] = [];
  // Batch 6's strikes still on their way to the ground: a line of spikes running out { pw, holder, x, y, z, ux, uz,
  // reach, width, speed, front, damage, hit (the enemies it has wounded) }, or a marked spot { pw, holder, x, y, z,
  // radius, next, damage }. Batch 7's: a thrown blade { pw, holder, x, y, z, ux, uz, len, t, time, width, passes, damage,
  // hit (a set a pass) }, or a stance { pw, holder, body, enemy, key, hold, stance, damage, reach, beat, marked (once drawn) }.
  const ahead: Ahead[] = [];
  // A held strike's holder still standing where it pressed, unhurt (`hold`: its { x, z, hp } then).
  function holding(holder: Holder, body: PowerBody | null | undefined, hold: Hold) {
    const b = (api.bodyOf && api.bodyOf(holder)) || body;
    if (!b || (b.alive && !b.alive()) || (b.hp ?? hold.hp) < hold.hp - 1e-6) return false;
    return Math.hypot(b.x - hold.x, b.z - hold.z) <= CONFIG.abilities.rootSlip;
  }
  const ready = new Map<string, number>();   // holder + '/' + ability id -> the clock time it may fire again (Infinity: once, spent)
  const waiting = new Map<string, { holder: Holder; pw: Power; body: PowerBody; kit: Kit }>();   // holder + '/' + ability id -> { holder, pw, body }: a low-health summon kept out by another
  const counts = new Map<string, number>();   // holder + '/' + ability id -> blows landed toward a `hits` power
  const ghosts = new Map<Holder, { pw: Power; left: number; until: number }>();   // holder -> Echoing Blade's armed echoes: { pw, left, until }
  // holder -> a summon still out: { kind, pw, body, until, n (its blows so far), x, y, z, yaw, enemy, wait (s until it
  // has arrived), bite (s to its next bite), drew (it has drawn its enemy's eye), lure (the enemy it draws now),
  // lureUntil, decoy (what that enemy fights: its place, never hurt) }.
  const summons = new Map<Holder, Summon>();
  let clock = 0;
  // holder -> Ash Husk's husk: { pw, holder, x, y, z, yaw, until, lure (the enemy it draws), drawing, began (that enemy's
  // attack on it has started: one attack only), decoy (what that enemy fights, and what its blows must meet to burst it) }.
  const husks = new Map<Holder, Husk>();
  const summonOf = (holder: Holder) => { const s = summons.get(holder); return s && s.until > clock ? s : null; };
  const twinOf = (holder: Holder) => { const s = summonOf(holder); return s && s.kind === 'twin' ? s : null; };
  // The decoy enemy `e` fights instead of a player while a summon draws it (null: none).
  function decoy(e: AbilityFoe) {
    for (const h of husks.values()) if (h.lure === e && h.drawing) return h.decoy;
    for (const s of summons.values()) if (s.lure === e) return s.decoy;
    return null;
  }
  // `bodyOf(holder)`: the holder's body now (the server's, whose bodies are remade each pose); else the one it was called with.
  // `perkOf(holder)`: the holder's perk clocks where its body carries none (the server's persons: Hunting Call's mark).
  const api = { trigger, tick, reset, twinOf, summonOf, decoy, credit: null as ((holder: Holder, e: AbilityFoe, amount: number) => void) | null,
    bodyOf: null as ((holder: Holder) => PowerBody | null) | null, perkOf: null as ((holder: Holder) => PerkState | null) | null, running, ahead, husks };
  function reset() { for (const o of late.Game.enemies || []) o.owlMark = null; abilityPools.clear(); abilityDomes.clear(); husks.clear(); running.length = 0; ahead.length = 0; ready.clear(); counts.clear(); summons.clear(); waiting.clear(); ghosts.clear(); clock = 0; }
  // A power's blow: magic, so it comes from behind the enemy's facing (a shield never takes it). Never a counter: the
  // Finishing Blow is the holder's to earn.
  function wound(e: AbilityFoe, damage: number, holder: Holder, power: string) {
    if (!e.alive() || e.invulnerable() || e.netExec || e.state === ES.EXECUTED) return;
    const strike = { attackId: power, air: false, riposte: false, rollOnly: false, shove: false, charge: 0, damage, poise: damage,
      knock: 0, destined: false, hitstop: 0, power: true };
    const from = { x: e.x - Math.sin(e.yaw), y: e.y, z: e.z - Math.cos(e.yaw) };
    // @ts-expect-error -- `res` is never read; kept as it was (typing changes nothing that runs)
    const hp = e.hp, res = e.takeHit(strike, from);
    if (!Number.isFinite(e.hp)) e.hp = hp;
    if (api.credit) api.credit(holder, e, hp - e.hp);
  }
  const near = (e: AbilityFoe, x: number, y: number, z: number, r: number) => e.alive() && Math.hypot(e.x - x, e.z - z) - e.radius <= r && Math.abs(e.y - y) <= CONFIG.height.reach;
  // `ctx`: { enemy } (the one parried, struck, broken or dodged), { x, y, z } (where), { action } (a jump attack's
  // input), { strike } (a landed blow's, for `hits`: what a twin echoes), { key } (a press: that key's power only),
  // { yaw } (the holder's facing, where its body carries none: the server's), { over } (a press: Overcharge's share past full).
  function trigger(holder: Holder, body: PowerBody | null, kit: Kit, when: string, ctx: PowerCtx = {}) {
    if (when === 'ward' || when === 'answer') { guardAnswer(holder, body, kit, when, ctx); return; }
    if (when === 'hits') { echo(holder, body, ctx.enemy, ctx.strike); shadeEcho(holder, body, ctx.enemy, ctx.strike); burn(holder, body, kit, ctx.enemy); ghost(holder, body, kit, ctx.enemy); ink(holder, body, kit, ctx.enemy, ctx.strike); }
    if (when === 'parry') oathTurn(holder, body, kit, ctx.enemy);
    if (when === 'press' && ctx.key === 'ultimate' && kit.pressed && kit.pressed.ultimate) trigger(holder, body, kit, 'castUltimate', {});   // Fourfold
    // A press arms Echoing Blade at once; Quick Draw's only at its draw (a stance cut short gives its charge back, so
    // arming at the press would re-arm the echoes for free).
    if (when === 'press') { const s = kit.pressed && kit.pressed[ctx.key!]; if (!(s && s.power && s.then === 'iai')) cast(holder, body, kit, ctx); }
    for (let pw of kit.powers) {
      if (pw.when !== when || (pw.action && pw.action !== ctx.action) || (pw.key && pw.key !== ctx.key)) continue;
      const key = holder + '/' + pw.id;
      if ((ready.get(key) ?? -Infinity) > clock) {
        if (pw.then === 'lightningDash') fire(pw, holder, body, { ...ctx, idle: true }, kit);   // the line all the same, cutting nothing
        continue;
      }
      const hits = pw.when === 'hits';
      if (hits) {   // every `hits`th blow; one that finds nothing to strike leaves the next blow due
        const n = Math.min(pw.v.hits, (counts.get(key) || 0) + 1);
        counts.set(key, n);
        if (n < pw.v.hits) continue;
      }
      if (pw.when === 'low' && !(body && body.hp > 0 && body.hp <= body.maxHp * pw.v.below)) continue;
      if (pw.when === 'press' && ctx.over! > 0) pw = overcharged(pw, kit, ctx.over!);
      if (fire(pw, holder, body, ctx, kit)) { ready.set(key, pw.once ? Infinity : clock + (pw.v.cooldown || 0)); if (hits) counts.set(key, 0); }
      else if (pw.when === 'low' && SUMMONS.has(pw.then) && body) waiting.set(key, { holder, pw, body, kit });   // low is told once: it waits its turn
    }
  }
  // A summon of another kind holds the field: this one may not come yet. A pressed one is its holder's choice: it
  // sends the other away (and the enemy that one drew is free).
  function blocked(holder: Holder, pw: Power) {
    const s = summons.get(holder);
    if (pw.when === 'press') { if (s && (s.kind !== pw.then || s.until <= clock)) summons.delete(holder); return false; }
    return !!s && (s.until > clock ? s.kind !== pw.then : !!s.lure);
  }
  // Two holders' summons of one kind stand apart (PLAN R3): a new one takes the first turn of
  // CONFIG.abilities.summons.spread (rad, added to its flank) that no other holder's live summon of that kind has; a
  // renewed one keeps its own. The Seven stand in their ring. The call's event carries it to every browser's drawing.
  function spreadFor(holder: Holder, kind: string) {
    const own = summons.get(holder), turns = CONFIG.abilities.summons.spread;
    if (own && own.kind === kind && own.until > clock) return own.spread || 0;
    if (kind === 'seven') return 0;
    const taken = new Set<number>();
    for (const [h, o] of summons) if (h !== holder && o.kind === kind && o.until > clock) taken.add(o.spread || 0);
    for (let round = 0; round < 16; round++) for (const t of turns) if (!taken.has(t + round * 0.8)) return t + round * 0.8;   // a fifth holder's: between them
    return 0;
  }
  // Every enemy within `width` m of the line from (fx, fz) along (ux, uz) for `reach` m, near height `fy` (`also`: struck anyway).
  function line(fx: number, fy: number, fz: number, ux: number, uz: number, reach: number, width: number, damage: number, holder: Holder, id: string, also: AbilityFoe | null = null) {
    for (const o of late.Game.enemies) {
      if (!o.alive() || Math.abs(o.y - fy) > CONFIG.height.reach) continue;
      const along = (o.x - fx) * ux + (o.z - fz) * uz, off = Math.abs((o.x - fx) * uz - (o.z - fz) * ux);
      if (o === also || along >= -o.radius && along <= reach + o.radius && off <= width + o.radius) wound(o, damage, holder, id);
    }
  }
  function fire(pw: Power, holder: Holder, body: PowerBody | null, ctx: PowerCtx, kit: Kit | null = null) {
    const v = pw.v, at = body || ctx.enemy;
    if (!at) return false;
    const x = ctx.x ?? at.x, y = ctx.y ?? at.y, z = ctx.z ?? at.z, e = (ctx.enemy || null)!, enemies = late.Game.enemies;   // e: every power that reads it needs one (ON_ENEMY, below)
    if (ON_ENEMY.has(pw.then) && !(e && e.alive())) return false;
    if (SUMMONS.has(pw.then) && blocked(holder, pw)) return false;
    if (pw.then === 'afterimage' && Math.hypot(e.x - x, e.z - z) - (e.radius || 0) > CONFIG.abilities.commons.imageReach) return false;   // out of the copy's reach
    // A spark along a dash carries its path (drawn as a line on the ground).
    const path = ctx.from && ctx.to ? { from: { x: ctx.from.x, z: ctx.from.z }, to: { x: ctx.to.x, z: ctx.to.z } } : undefined;
    // A reflected bolt flies back for `flight` s (its way back at its own speed) before it strikes.
    const flight = pw.then === 'reflect' ? clamp(ctx.flight ?? 0.3, 0.05, CONFIG.abilities.commons.reflectMax) : undefined;
    // Thunder God Step's line says how many it cut (`crossed`), or that it is cooling (`idle`): drawn the same either way.
    const cut = pw.then === 'lightningDash' && path && !ctx.idle ? dashCrossed(path.from, path.to, enemies) : null;
    const spread = SUMMONS.has(pw.then) ? spreadFor(holder, pw.then) : undefined;
    events.emit('abilityPower', { power: pw.id, then: pw.then, holder, body, enemy: e, x, y, z, v, path, flight, yaw: ctx.yaw, over: ctx.over! > 0 ? ctx.over : undefined, spread,
      idle: ctx.idle || undefined, crossed: cut ? cut.length : undefined, boss: cut ? cut.some(o => o.isBoss()) || undefined : undefined,
      first: pw.then === 'shadeClone' && !hostOut(holder) || undefined });   // a shade host's first clone (its camera kick, its impact frame)
    switch (pw.then) {
      case 'blast': for (const o of enemies) if (near(o, x, y, z, v.radius)) wound(o, v.damage, holder, pw.id); break;
      case 'flare': case 'spark': case 'lick': case 'molten': case 'thorns': wound(e, v.damage, holder, pw.id); break;
      case 'burnHits': if (body && body.perk) { body.perk.burn = v.hits; body.perk.burnV = v; } break;   // a new Finishing Blow renews the count
      case 'shards': running.push({ pw, holder, body, enemy: e, left: 1, next: CONFIG.abilities.commons.shardDelay, n: 0 }); break;
      case 'reflect': running.push({ pw, holder, body, enemy: e, left: 1, next: flight!, n: 0 }); break;
      case 'whirl': for (const o of enemies) if (near(o, x, y, z, CONFIG.abilities.commons.whirlRadius)) wound(o, v.damage, holder, pw.id); break;
      case 'lateCut': running.push({ pw, holder, body, enemy: e, left: 1, next: CONFIG.abilities.commons.lateCut, n: 0 }); break;
      case 'afterimage': running.push({ pw, holder, body, enemy: e, left: 1, next: CONFIG.abilities.commons.imageDelay, n: 0, x, y, z }); break;
      case 'gale': case 'wave': {   // from the holder through the enemy and on: everything within `width` m of the path
        const from = body || e, dx = e.x - from.x, dz = e.z - from.z, len = Math.hypot(dx, dz) || 1;
        line(from.x, from.y, from.z, dx / len, dz / len, v.reach, v.width, v.damage, holder, pw.id, e);
        break;
      }
      case 'crescent': {   // the line ahead of the holder's facing
        const C = CONFIG.abilities.crescent, yaw = ctx.yaw ?? (body && body.yaw) ?? 0;
        line(x, y, z, Math.sin(yaw), Math.cos(yaw), C.reach, C.width, v.damage, holder, pw.id);
        break;
      }
      case 'spikes': {   // toward the enemy, from the holder; the front runs out in tick, at least as far as the enemy (a press
        // the server took within its reach slack still gets there)
        const from = body || e, dx = e.x - from.x, dz = e.z - from.z, len = Math.hypot(dx, dz) || 1, S = CONFIG.abilities.spikes;
        ahead.push({ pw, holder, x: from.x, y: from.y, z: from.z, ux: dx / len, uz: dz / len, reach: Math.max(v.reach, len + (e.radius || 0)), width: S.width, speed: S.speed,
          front: 0, damage: v.damage, hit: new Set() });
        break;
      }
      case 'fist': case 'risingFire': {   // where the enemy stands now, a beat later
        const S = CONFIG.abilities[pw.then as 'fist' | 'risingFire'];
        ahead.push({ pw, holder, x: e.x, y: e.y, z: e.z, radius: S.radius, next: S.delay, damage: v.damage });
        break;
      }
      case 'clap': {   // a cone from the holder toward the enemy, at once
        const from = body || e, dx = e.x - from.x, dz = e.z - from.z, len = Math.hypot(dx, dz) || 1, half = CONFIG.abilities.clap.angle * Math.PI / 360;
        for (const o of enemies) {
          if (!o.alive()) continue;
          if (o === e) { wound(o, v.damage, holder, pw.id); continue; }   // its enemy always: pressOpen spent the key on it
          const ox = o.x - from.x, oz = o.z - from.z, d = Math.hypot(ox, oz), r = o.radius || 0;
          if (Math.abs(o.y - from.y) > CONFIG.height.reach || d - r > v.reach) continue;
          const off = d > 1e-6 ? Math.acos(clamp((ox * dx + oz * dz) / (d * len), -1, 1)) : 0;
          if (off <= half + Math.atan2(r, Math.max(d, 1e-6))) wound(o, v.damage, holder, pw.id);
        }
        break;
      }
      case 'flurry': {   // `hits` thrusts over the flurry's time, while the holder stands
        const T = CONFIG.abilities.flurry.time / v.hits, from = body || e;
        running.push({ pw, holder, body, enemy: e, left: v.hits, next: T, every: T, n: 0, hold: { x: from.x, z: from.z, hp: from.hp }, reach: CONFIG.abilities.flurry.reach });
        break;
      }
      case 'drill': running.push({ pw, holder, body, enemy: e, left: Math.round(v.time / v.every), next: CONFIG.abilities.drill.lead, n: 0 }); break;
      case 'stitch': { const S = CONFIG.abilities.stitch; running.push({ pw, holder, body, enemy: e, left: v.hits, next: S.lead, every: S.every, n: 0 }); break; }
      case 'clones': running.push({ pw, holder, body, enemy: e, left: 1, next: CONFIG.abilities.clones.lead, n: 0, times: v.hits }); break;
      case 'boomerang': {   // out through the enemy and past it, then back to where it was thrown
        const from = body || e, dx = e.x - from.x, dz = e.z - from.z, l = Math.hypot(dx, dz) || 1, B = CONFIG.abilities.boomerang;
        ahead.push({ pw, holder, x: from.x, y: from.y, z: from.z, ux: dx / l, uz: dz / l, len: l + B.past, t: 0, time: B.time, width: B.width,
          passes: v.hits, damage: v.damage, hit: Array.from({ length: v.hits }, () => new Set()) });
        break;
      }
      case 'iai': {   // the stance now; the draw and the cut in tick
        const from = body || e;
        ahead.push({ pw, holder, body, kit, enemy: e, key: ctx.key || 'strike', hold: { x: from.x, y: from.y, z: from.z, hp: from.hp, yaw: ctx.yaw ?? from.yaw ?? 0 },
          stance: CONFIG.abilities.iai.stance, damage: v.damage, reach: v.reach, beat: 0, marked: null });
        break;
      }
      case 'cyclone': case 'petals': for (const o of enemies) if (near(o, x, y, z, v.radius)) wound(o, v.damage, holder, pw.id); break;
      case 'pyre':   // one pillar an enemy: a second break lights it afresh
        for (let i = running.length - 1; i >= 0; i--) if (running[i].pw === pw && running[i].holder === holder && running[i].enemy === e) running.splice(i, 1);
        running.push({ pw, holder, enemy: e, left: Math.round(v.time / v.every), next: v.every, n: 0 }); break;
      case 'shadeClone': return shade(pw, holder, body, e, x, y, z);
      case 'sunLines': suns(pw, holder, body, e, x, y, z); break;
      case 'lightningDash':   // what the path crossed, each cut as its holder lands (`strike`); crossing nothing spends no cooldown
        if (!cut) return false;
        cut.forEach((o, i) => {
          events.emit('abilityPower', { power: pw.id, then: pw.then, holder, body, enemy: o, x: o.x, y: o.y, z: o.z, v, strike: i + 1 });
          wound(o, v.damage, holder, pw.id);
        });
        return cut.length > 0;
      case 'refillKeys': running.push({ pw, holder, body, kit, enemy: null, left: 1, next: CONFIG.abilities.refill.delay, n: 0, refill: true }); break;
      case 'twin': case 'hound': case 'guardian': case 'lancer': case 'fox': case 'lantern': case 'crows': case 'archer': case 'hawk': case 'owl':
      case 'ronin': case 'serpent': case 'puppet': case 'bear': case 'mantis': case 'seven': {
        const out = pw.then === 'seven' ? null : summonOf(holder), from = out || at, K = CONFIG.abilities.summons as SummonTable;   // the Seven always rise afresh
        const s: Summon = { kind: pw.then, pw, body, until: clock + v.time, n: out ? out.n : 0, x: from.x, y: from.y, z: from.z, yaw: from.yaw || 0,
          enemy: e, wait: out ? 0 : summonArrive(pw.then), bite: 0, drew: out ? out.drew : false, parried: !!(out && out.parried), lure: out ? out.lure : null, lureUntil: out ? out.lureUntil : 0, decoy: null,
          age: out ? out.age : 0, shots: (out && out.shots) || [], spread: spreadFor(holder, pw.then) };
        if (K[pw.then as string].rises && !out) summonStep(s, foeOf(s), body, 60);   // a twin or a guardian rises where it stands; a hound or a lancer runs there
        else if (!out) summonStart(s, foeOf(s), body);   // a lancer from the arena's edge
        s.mark = !!(kit && kit.perks['summonHit/empower']);   // Hunting Call: its blows mark the enemy
        s.decoy = { decoy: true, holder, x: s.x, y: s.y, z: s.z, radius: K.radius, height: K[pw.then].height, state: null, alive: () => true, isAttacking: () => false };
        if (pw.then === 'seven') s.until = clock + summonArrive('seven') + v.time;   // the last beat falls `time` - `every` after they arrive, then they fade
        summons.set(holder, s); break;
      }
      case 'freeze':   // an enemy still resting from a hold (`holdRest`), or pinned by an Ultimate, sees the rift but isn't stopped again
        for (const o of enemies) if (near(o, x, y, z, v.radius) && !(o.holdRest > 0) && !(o.pinned > 0)) { o.frozen = Math.max(o.frozen || 0, v.time); o.hitbox = null; }
        break;
      case 'dragon': running.push({ pw, holder, enemy: e, left: v.strikes, next: v.lead, n: 0, chase: true }); break;
      case 'quake': running.push({ pw, holder, body, enemy: null, left: 1, next: CONFIG.abilities.ult.quake, n: 0, x, y, z, quake: true }); break;
      case 'beam': running.push({ pw, holder, enemy: e, left: Math.round(v.time / v.every), next: CONFIG.abilities.ult.beam, n: 0, pin: true }); break;
      case 'iceLotus': running.push({ pw, holder, enemy: e, left: Math.round(v.time / v.every), next: CONFIG.abilities.ult.lotus, n: 0, pin: true }); break;
      case 'tempest': running.push({ pw, holder, enemy: e, left: Math.round(v.time / v.every), next: CONFIG.abilities.ult.tempest, n: 0, x: e.x, y: e.y, z: e.z, storm: true }); break;
      case 'greatWave': {   // the box's foot where it was pressed, aimed at the enemy pressed on, else along the holder's facing
        const from = (body || ctx) as { x: number; z: number }, yaw = ctx.yaw ?? (body && body.yaw) ?? 0;   // no body: the press tells its place
        let ux = Math.sin(yaw), uz = Math.cos(yaw);
        if (e && e.alive()) { const dx = e.x - from.x, dz = e.z - from.z, l = Math.hypot(dx, dz); if (l > 1e-6) { ux = dx / l; uz = dz / l; } }
        running.push({ pw, holder, body, enemy: null, left: 1, next: CONFIG.abilities.ult.wave, n: 0, x, y, z, ux, uz, wave: true });
        break;
      }
      case 'skyBlade': running.push({ pw, holder, body, enemy: e, left: 1, next: CONFIG.abilities.ult.sky, n: 0, x: e.x, y: e.y, z: e.z, sky: true }); break;
      case 'phoenix': {   // each pass through the body, timed as the holder's own dives (Player.diveStart)
        const P = CONFIG.abilities.phoenix;
        running.push({ pw, holder, body, enemy: e, left: v.strikes, next: P.burst + P.up + P.dive / 2, every: P.dive + P.gap, n: 0, dive: true });
        break;
      }
      case 'blackStar': running.push({ pw, holder, body, enemy: e, left: 2, next: CONFIG.abilities.ult.star, n: 0, star: true }); break;
      case 'inkWorld': {   // a clock on its holder; the echoes come from `hits` (ink)
        const st = (api.perkOf && api.perkOf(holder)) || (body && body.perk);
        if (st) st.ink = v.time;
        break;
      }
      case 'oathShield': {   // a clock on its holder (the server's with a claim's slack); the answers come from `parry` (oathTurn)
        const st = (api.perkOf && api.perkOf(holder)) || (body && body.perk);
        if (st) { st.oath = v.time + (api.perkOf ? CONFIG.abilities.guardSlack : 0); st.oathN = 0; }
        break;
      }
      case 'bellToll': running.push({ pw, holder, body, enemy: e, left: 2, next: CONFIG.abilities.story.bell, n: 0, bell: true }); break;
      case 'scarfBlade': case 'worldCut': case 'colossus': case 'legion': {   // aimed at the enemy pressed at, else along the holder's facing; fixed now
        const from = (body || ctx) as { x: number; z: number }, yaw = ctx.yaw ?? (body && body.yaw) ?? 0;   // no body: the press tells its place
        let ux = Math.sin(yaw), uz = Math.cos(yaw);
        if (e && e.alive()) { const dx = e.x - from.x, dz = e.z - from.z, l = Math.hypot(dx, dz); if (l > 1e-6) { ux = dx / l; uz = dz / l; } }
        const U = CONFIG.abilities.ult;
        if (pw.then === 'scarfBlade') running.push({ pw, holder, body, enemy: null, left: 1, next: CONFIG.abilities.story.scarf, n: 0, x, y, z, ux, uz, scarf: true });
        else if (pw.then === 'worldCut') running.push({ pw, holder, body, enemy: null, left: 1, next: U.cut, n: 0, x, y, z, ux, uz, sever: true });
        else if (pw.then === 'colossus') running.push({ pw, holder, body, enemy: null, left: 1, next: U.giant, n: 0, x, y, z, ux, uz, giant: true });
        else running.push({ pw, holder, body, enemy: null, left: Math.round(v.time / v.every), next: U.legion, every: v.every, n: 0, x, y, z, ux, uz, legion: true });
        break;
      }
      case 'boltCrown': {   // the ring's first point faces the holder (`a0`, round the enemy from +x)
        const from = body || ctx, a0 = Math.atan2((from.z ?? e.z) - e.z, (from.x ?? e.x) - e.x);
        running.push({ pw, holder, body, enemy: e, left: v.strikes, next: v.lead, every: v.every, n: 0, crown: a0 || 0 });
        break;
      }
      case 'bladeCage':   // one cage an enemy: a new one starts it afresh
        for (let i = running.length - 1; i >= 0; i--) if (running[i].pw === pw && running[i].holder === holder && running[i].enemy === e) running.splice(i, 1);
        running.push({ pw, holder, body, enemy: e, left: Math.round(v.time / v.every), next: CONFIG.abilities.cage.lead, every: v.every, n: 0, cage: true });
        break;
      case 'blades': running.push({ pw, holder, enemy: e, left: Math.round(v.time / v.every), next: v.every, n: 0 }); break;
      case 'bloodMoon': if (body && body.perk) { body.perk.moon = v.time; body.perk.moonV = v; } break;
      case 'husk': {   // where its holder stood as it stepped back; it draws the enemy pressed at (else the nearest) once
        const H = CONFIG.abilities.husk, yaw = ctx.yaw ?? (body && body.yaw) ?? 0;
        const lure = e && e.alive() ? e : enemyNear(enemies, x, y, z, CONFIG.abilities.summons.near);
        husks.set(holder, { pw, holder, x, y, z, yaw, until: clock + v.time, lure, drawing: false, began: false,
          decoy: { decoy: true, holder, x, y, z, radius: H.body, height: H.height, grounded: true, state: null, alive: () => true, isAttacking: () => false } });
        break;
      }
      case 'seal': e.sealed = v.time; e.sealBy = { power: pw.id, holder, v }; break;   // one seal at a time: a new press renews it
    }
    return true;
  }
  // The heaviest blow enemy `e` can deal (its attacks' hits, raised by its damage): what a claimed bounce is held to.
  const HEAVIEST = new WeakMap<FoeDef, number>();
  function heaviest(e: AbilityFoe) {
    const def = e.baseDef || e.def;
    if (!HEAVIEST.has(def)) {
      let most = 0;
      for (const a of def.attacks || []) for (const h of (a && a.hits) || []) most = Math.max(most, h.damage || a.damage || 0);   // (phases name these by id)
      HEAVIEST.set(def, most);
    }
    return HEAVIEST.get(def)! * (e.damageMul || 1);
  }
  // Mirror Ward's bounce (`ward`: `ctx.damage`, the blow it took, held to the enemy's heaviest) or Waiting Blade's
  // answering cut (`answer`), on the enemy whose blow it was. Each a Guard perk's: its numbers are the pressed slot's.
  function guardAnswer(holder: Holder, body: PowerBody | null, kit: Kit, when: string, ctx: PowerCtx) {
    const then = when === 'ward' ? 'ward' : 'wait', e = ctx.enemy;
    const slot = kit.pressed && Object.values(kit.pressed).find(q => !q.power && q.then === then);
    if (!slot || !e || !e.alive()) return;
    const v = slot.v, top = heaviest(e);
    const damage = when === 'ward' ? clamp(Number.isFinite(ctx.damage) ? ctx.damage : top, 0, top) * v.share * CONFIG.abilities.reflect.mul : v.damage;
    const from = body || e;
    events.emit('abilityPower', { power: slot.id, then: when, holder, body, enemy: e, x: from.x, y: from.y, z: from.z, v, yaw: ctx.yaw });
    if (damage > 0) wound(e, damage, holder, slot.id);
  }
  // Ash Husk's husks: each draws its enemy's next attack (once it is between attacks, never a swing under way), bursts
  // as any enemy's blow meets it (every enemy within CONFIG.abilities.husk.radius m), else crumbles at its time.
  function huskTick() {
    for (const [holder, h] of husks) {
      const e = h.lure;
      if (e && (!e.alive() || !late.Game.enemies.includes(e))) { h.lure = null; h.drawing = false; }
      else if (e && !h.began) {
        if (!h.drawing && !e.in('attacking') && !(e.frozen > 0)) h.drawing = true;
        else if (h.drawing && e.in('attacking')) h.began = true;
      } else if (e && h.began && !e.in('attacking')) { h.lure = null; h.drawing = false; }   // its one attack is over
      let struck = null;
      for (const o of late.Game.enemies) if (o.alive() && o.hitbox && !o.hitbox.lines && o.hitbox.overlaps(h.decoy)) { struck = o; break; }
      if (struck) {
        husks.delete(holder);
        events.emit('abilityPower', { power: h.pw.id, then: 'husk', holder, body: null, enemy: struck, x: h.x, y: h.y, z: h.z, v: h.pw.v, yaw: h.yaw, burst: true });
        const R = CONFIG.abilities.husk.radius;
        for (const o of late.Game.enemies) if (near(o, h.x, h.y, h.z, R)) wound(o, h.pw.v.damage, holder, h.pw.id);
      } else if (h.until <= clock && !(h.drawing && h.began && h.lure)) {   // never gone from under a swing begun on it
        husks.delete(holder);
        events.emit('abilityPower', { power: h.pw.id, then: 'husk', holder, body: null, enemy: null, x: h.x, y: h.y, z: h.z, v: h.pw.v, yaw: h.yaw, end: 'crumble' });
      }
    }
  }
  // Hundred Suns: the sheets round finished enemy `e` (or the place it fell), the first cut along the line to the holder.
  function suns(pw: Power, holder: Holder, body: PowerBody | null, e: AbilityFoe | null, x: number, y: number, z: number) {
    const S = CONFIG.abilities.suns, cuts = CONFIG.finisher.steps, v = pw.v, at = e || { x, y, z, radius: 1 };
    const a0 = body ? Math.atan2(body.z - at.z, body.x - at.x) : 0, r0 = at.radius || 1;
    for (let k = 0; k < v.strikes; k++) {
      const a = a0 + Math.floor(k / 2) % cuts * Math.PI / cuts + (k % 2 ? Math.PI : 0), ux = Math.cos(a), uz = Math.sin(a);
      if (e) wound(e, v.damage, holder, pw.id);   // every sheet lands on the finished one
      for (const o of late.Game.enemies) {
        if (o === e || !o.alive() || Math.abs(o.y - at.y) > CONFIG.height.reach) continue;
        const along = (o.x - at.x) * ux + (o.z - at.z) * uz, off = Math.abs((o.x - at.x) * uz - (o.z - at.z) * ux), r = o.radius || 0;
        if (along >= r0 - r && along <= r0 + S.length + r && off <= S.width + r) wound(o, v.damage, holder, pw.id);
      }
    }
  }
  // Shade Host: a perfect dodge adds a clone to its holder's host (a summon slot of kind `shadeClone`) where the holder stood,
  // at the first free place of `flanks`; with `most` out, the oldest is renewed instead. A host is one summon.
  function shade(pw: Power, holder: Holder, body: PowerBody | null, e: AbilityFoe | null, x: number, y: number, z: number) {
    const v = pw.v, K = CONFIG.abilities.summons;
    let s = summonOf(holder) as ShadeHost | null;   // replaced below unless it is a host
    if (!s || s.kind !== 'shadeClone') {
      s = { kind: 'shadeClone', pw, body, until: 0, n: 0, x, y, z, yaw: (body && body.yaw) || 0, enemy: e, wait: 0, bite: 0, drew: true, parried: false,
        lure: null, lureUntil: 0, decoy: null, age: 0, shots: [], clones: [], spread: spreadFor(holder, 'shadeClone') };
      s.decoy = { decoy: true, holder, x, y, z, radius: K.radius, height: K.shadeClone.height, state: null, alive: () => true, isAttacking: () => false };
      summons.set(holder, s);
    }
    s.pw = pw; s.body = body || s.body; if (e) s.enemy = e;
    let c: ShadeClone;
    if (s.clones.length >= v.most) c = s.clones.reduce((a, b) => (a.until <= b.until ? a : b));
    else {
      const used = new Set(s.clones.map(q => q.slot));
      let slot = 0; while (used.has(slot)) slot++;
      c = { kind: 'shadeClone', slot, flank: K.shadeClone.flanks[slot % K.shadeClone.flanks.length], spread: s.spread, x, z, yaw: (body && body.yaw) || 0 } as ShadeClone;   // its `until` follows
      s.clones.push(c);
    }
    c.until = clock + v.time;
    s.until = Math.max(...s.clones.map(q => q.until));
    return true;
  }
  function hostOut(holder: Holder) { const s = summonOf(holder); return !!s && s.kind === 'shadeClone' && s.clones!.some(c => c.until > clock); }
  // Every clone of a host out for `holder` strikes `e` as they did, a beat later: `share` of the blow each (`clone`: its place).
  function shadeEcho(holder: Holder, body: PowerBody | null, e: AbilityFoe | null | undefined, strike: Strike | undefined) {
    const s = summonOf(holder);
    if (!s || s.kind !== 'shadeClone' || !e || !strike || !e.alive()) return;
    for (const c of s.clones!) if (c.until > clock)
      running.push({ pw: s.pw, holder, body, enemy: e, left: 1, next: CONFIG.abilities.summons.shadeClone.delay, n: 0, damage: strike.damage * s.pw.v.share, twin: s, clone: c.slot });
  }
  // Bitter Draught: a landed blow of a holder whose blade burns burns `e` too, one flame spent (`strike`: its number).
  function burn(holder: Holder, body: PowerBody | null, kit: Kit, e: AbilityFoe | null | undefined) {
    const st = body && body.perk;
    if (!st || !(st.burn > 0) || !st.burnV || !e || !e.alive()) return;
    const pw = kit.powers.find(q => q.then === 'burnHits'), v = st.burnV;
    if (!pw) { st.burn = 0; return; }
    st.burn--;
    events.emit('abilityPower', { power: pw.id, then: 'burnHits', holder, body, enemy: e, x: e.x, y: e.y, z: e.z, v, strike: v.hits - st.burn });
    wound(e, v.damage, holder, pw.id);
  }
  // Overcharge: a copy of pressed power `pw` with its `damage` raised by the share `over` past full (made once a press).
  function overcharged(pw: Power, kit: Kit, over: number): Power {
    const by = abilityOverBy(kit, over);
    return by > 1 && pw.v.damage ? { ...pw, v: Object.freeze({ ...pw.v, damage: pw.v.damage * by }) } : pw;
  }
  // Echoing Blade: a key fired arms the holder's echoes (`hits` of them, for CONFIG.abilities.echo.keep s; a new press
  // re-arms, never adds). Told with no enemy: every browser draws the glints round its holder's hand.
  function cast(holder: Holder, body: PowerBody | null, kit: Kit, ctx: PowerCtx) {
    const pw = kit.powers.find(q => q.when === 'cast' && q.then === 'ghostBlade');
    if (!pw) return;
    ghosts.set(holder, { pw, left: pw.v.hits, until: clock + CONFIG.abilities.echo.keep });
    const at = body || ctx.enemy || { x: 0, y: 0, z: 0 };
    events.emit('abilityPower', { power: pw.id, then: 'ghostBlade', holder, body, enemy: null, x: at.x, y: at.y, z: at.z, v: pw.v });
  }
  // A landed blow of a holder with echoes armed spends one: the same enemy is cut again `delay` s later (`strike`: its number).
  function ghost(holder: Holder, body: PowerBody | null, kit: Kit, e: AbilityFoe | null | undefined) {
    const g = ghosts.get(holder);
    if (!g || !e || !e.alive()) return;
    // Spent past its time, or the holder no longer has it: gone. Its numbers are the kit's now (a level-up counts).
    const pw = kit.powers.find(q => q.when === 'cast' && q.then === 'ghostBlade');
    if (g.until <= clock || !pw) { ghosts.delete(holder); return; }
    g.pw = pw;
    const n = g.pw.v.hits - g.left;   // this echo's number, from 0 (the tick counts it up)
    if (--g.left <= 0) ghosts.delete(holder);
    running.push({ pw: g.pw, holder, body, enemy: e, left: 1, next: CONFIG.abilities.echo.delay, n, damage: g.pw.v.damage });
  }
  // Oath Guard: while its holder's `oath` clock runs, each blow it turned (a deflect) is answered with `damage` to `e`.
  function oathTurn(holder: Holder, body: PowerBody | null, kit: Kit, e: AbilityFoe | null | undefined) {
    const st = (api.perkOf && api.perkOf(holder)) || (body && body.perk), pw = kit.powers.find(q => q.then === 'oathShield');
    if (!st || !(st.oath > 0) || !pw || !e || !e.alive()) return;
    st.oathN = (st.oathN || 0) + 1;
    events.emit('abilityPower', { power: pw.id, then: pw.then, holder, body, enemy: e, x: e.x, y: e.y, z: e.z, v: pw.v, strike: st.oathN });
    wound(e, pw.v.damage, holder, pw.id);
  }
  // The Bell's second toll on `e`: `damage`, but a boss with a phase after this one keeps every point past its phase line
  // (a mid-bar phase's `at`, else the empty bar its next phase refills): it reaches the line, never crosses it.
  function bellBlow(e: AbilityFoe, damage: number) {
    if (!e.isBoss || !e.isBoss() || !e.phaseIds || e.lastPhase()) return damage;
    const next = e.baseDef.phases![e.phaseIds[e.phase + 1]], line = next && next.at ? e.def.hp * next.at : 0;
    return Math.max(0, Math.min(damage, e.hp - line));
  }
  // World of Ink: while its holder's `ink` clock runs, a landed blow is painted again on `e` a beat later, `share` of it.
  function ink(holder: Holder, body: PowerBody | null, kit: Kit, e: AbilityFoe | null | undefined, strike: Strike | undefined) {
    const st = (api.perkOf && api.perkOf(holder)) || (body && body.perk), pw = kit.powers.find(q => q.then === 'inkWorld');
    if (!st || !(st.ink > 0) || !pw || !e || !strike || !e.alive() || !(strike.damage > 0)) return;
    running.push({ pw, holder, body, enemy: e, left: 1, next: CONFIG.abilities.ult.inkDelay, n: 0, damage: strike.damage * pw.v.share });
  }
  // A twin out for `holder` strikes `e` as they did, a beat later: `share` of the blow, with its own event.
  function echo(holder: Holder, body: PowerBody | null, e: AbilityFoe | null | undefined, strike: Strike | undefined) {
    const t = twinOf(holder);
    if (!t || !e || !strike || !e.alive()) return;
    const v = t.pw.v;
    running.push({ pw: t.pw, holder, body, enemy: e, left: 1, next: ECHO_DELAY, n: 0, damage: strike.damage * v.share, twin: t });
  }
  // The enemy a summon fights: the one it was called on while it lives, else the nearest live one to its holder.
  function foeOf(s: Summon) {
    if (s.enemy && s.enemy.alive() && late.Game.enemies.includes(s.enemy)) return s.enemy;
    const from = s.body || s;
    let best: AbilityFoe | null = null, near = CONFIG.abilities.summons.near;
    for (const e of late.Game.enemies) if (e.alive()) { const d = Math.hypot(e.x - from.x, e.z - from.z); if (d < near) { near = d; best = e; } }
    return (s.enemy = best);
  }
  function summonTick(holder: Holder, s: Summon, dt: number) {
    const v = s.pw.v, K = CONFIG.abilities.summons as SummonTable;
    const body = (api.bodyOf && api.bodyOf(holder)) || s.body;
    if (!body || (body.alive && !body.alive())) s.until = Math.min(s.until, clock);   // it goes with its holder
    else s.body = body;
    // Its time up, it goes, but not out of an attack begun on it: that one ends on it, where it stood.
    const held = s.lure && s.lure.alive() && late.Game.enemies.includes(s.lure);
    if (s.lure && (clock >= s.lureUntil || s.until <= clock || !held) && !(held && s.lure.in('attacking'))) s.lure = null;
    if (s.clones) {   // a host: its clones go one by one, the host with the last
      for (let i = s.clones.length - 1; i >= 0; i--) if (s.clones[i].until <= clock) s.clones.splice(i, 1);
      s.until = s.clones.length ? Math.min(s.until, Math.max(...s.clones.map(q => q.until))) : Math.min(s.until, clock);
    }
    if (s.until <= clock) { if (!s.lure && !s.shots.length) summons.delete(holder); return; }   // a lantern's last fireballs still land
    const e = foeOf(s);
    if (s.clones) {   // each clone to its own place round the enemy; it strikes only as its holder does (shadeEcho)
      for (const c of s.clones) summonStep(c, e, body, dt);
      s.x = s.clones[0].x; s.z = s.clones[0].z; if (e) s.y = e.y;
      return;
    }
    s.age += dt;
    if (s.age > (K[s.kind].hold || 0)) summonStep(s, e, body, dt);   // a lancer forms where it starts before it charges
    if (e) s.y = e.y;
    s.decoy!.x = s.x; s.decoy!.y = s.y; s.decoy!.z = s.z;
    if (K[s.kind].coil && e) {   // a serpent is round its enemy: what it draws the eye to is its coil on its holder's side, never the enemy's own middle
      const dx = body ? body.x - e.x : Math.sin(e.yaw), dz = body ? body.z - e.z : Math.cos(e.yaw), l = Math.hypot(dx, dz) || 1, r = (e.radius || 1) + K[s.kind].gap;
      s.decoy!.x = e.x + dx / l * r; s.decoy!.z = e.z + dz / l * r;
    }
    if ((s.wait -= dt) > 0 || !e) return;
    // Arrived: it draws its enemy's eye once, when that enemy is between attacks and no other summon has it.
    if (!s.drew && v.draw > 0 && !e.in('attacking') && !(e.frozen > 0) && !decoy(e)) {
      s.drew = true; s.lure = e; s.lureUntil = clock + v.draw;
      events.emit('abilityPower', { power: s.pw.id, then: s.kind, holder, body: s.body, enemy: e, x: s.x, y: s.y, z: s.z, v, draw: true });
    }
    // The Seven: a beat every `every` s from their arrival: each founder in turn, the gather, then all together.
    if (s.kind === 'seven') {
      const n7 = K.seven.count;
      if (s.n < n7 + 2 && (s.bite -= dt) <= 0) {
        s.bite = v.every; s.n++;
        events.emit('abilityPower', { power: s.pw.id, then: s.kind, holder, body: s.body, enemy: e, x: s.x, y: s.y, z: s.z, v, strike: s.n });
        if (s.n <= n7) wound(e, v.damage, holder, s.pw.id);
        else if (s.n === n7 + 2) wound(e, v.damage * CONFIG.abilities.story.together, holder, s.pw.id);
      }
      return;
    }
    // A ronin meets the first blow its drawn enemy aims at it with a deflect (drawing only: the decoy is never hurt).
    if (s.kind === 'ronin' && !s.parried && s.lure === e && e.hitbox) {
      s.parried = true;
      events.emit('abilityPower', { power: s.pw.id, then: s.kind, holder, body: s.body, enemy: e, x: s.x, y: s.y, z: s.z, v, parry: true });
    }
    // An owl marks its enemy every `every` s (one mark an enemy, whoever's owl: a new one renews it).
    if (s.kind === 'owl' && (s.bite -= dt) <= 0) {
      s.bite = v.every; s.n++;
      // Two owls on one boss: the stronger mark holds (a weaker one only renews its time).
      if (e.owlMark && e.owlMark.mul > v.mark) e.owlMark.t = K.owl.markLife;
      else e.owlMark = { mul: v.mark, holder, power: s.pw.id, v, t: K.owl.markLife };
      events.emit('abilityPower', { power: s.pw.id, then: s.kind, holder, body: s.body, enemy: e, x: s.x, y: s.y, z: s.z, v, strike: s.n });
      return;
    }
    // A hound bites, a guardian bashes, a lancer thrusts: whatever it is beside, every `every` s.
    if (SUMMON_STRIKERS.has(s.kind) && (s.bite -= dt) <= 0 && Math.hypot(e.x - s.x, e.z - s.z) - (e.radius || 1) <= K[s.kind].reach!) {
      s.bite = v.every; s.n++;
      if (SUMMON_SHOTS.has(s.kind)) {   // a fireball or an arrow lands distance / `shot` s on, a dive its `dive` s (shotTick); its flight told now
        const flight = K[s.kind].dive ?? Math.max(0.05, Math.hypot(e.x - s.x, e.z - s.z) / K[s.kind].shot!);
        s.shots.push({ e, t: flight, n: s.n });
        events.emit('abilityPower', { power: s.pw.id, then: s.kind, holder, body: s.body, enemy: e, x: s.x, y: s.y, z: s.z, v, strike: s.n, flight });
        return;
      }
      events.emit('abilityPower', { power: s.pw.id, then: s.kind, holder, body: s.body, enemy: e, x: s.x, y: s.y, z: s.z, v, strike: s.n, mark: s.mark || undefined });
      wound(e, v.damage, holder, s.pw.id);
      const st = (api.perkOf && api.perkOf(holder)) || (s.body && s.body.perk);   // Hunting Call: the holder's next blow on it does more
      if (s.mark && st && e.alive()) { st.mark = e; st.markT = CONFIG.abilities.mark.keep; }
    }
  }
  // A lantern's fireballs, an archer's arrows and a hawk's dives in flight: each lands on its enemy (still there and open
  // to a blow), told with the landing (`land`); a lantern's heals its holder `heal` of the bar (`heal`). A body the engine owns (the page's player, a bot) heals here; a
  // person's browser heals its own on that word (js/net-view.js). A shot that finds its enemy gone heals nothing.
  function shotTick(holder: Holder, s: Summon, dt: number) {
    for (let i = s.shots.length - 1; i >= 0; i--) {
      const q = s.shots[i];
      if ((q.t -= dt) > 0) continue;
      s.shots.splice(i, 1);
      const e = q.e;
      if (!e.alive() || e.invulnerable() || e.netExec || !late.Game.enemies.includes(e)) continue;
      const hp = e.hp; wound(e, s.pw.v.damage, holder, s.pw.id);
      if (!(e.hp < hp)) continue;
      const b = (api.bodyOf && api.bodyOf(holder)) || s.body;
      const heal = s.pw.v.heal || undefined;
      events.emit('abilityPower', { power: s.pw.id, then: s.kind, holder, body: b, enemy: e, x: e.x, y: e.y, z: e.z, v: s.pw.v, strike: q.n, land: true, heal, mark: s.mark || undefined });
      if (heal && b && b.hpCap && b.alive && b.alive()) b.hp = Math.min(b.hpCap(), b.hp + b.maxHp * heal);
      const st = (api.perkOf && api.perkOf(holder)) || (b && b.perk);   // Hunting Call: a landed shot marks the enemy too
      if (s.mark && st && e.alive()) { st.mark = e; st.markT = CONFIG.abilities.mark.keep; }
    }
  }
  function tick(dt: number) {
    clock += dt;
    for (const o of late.Game.enemies) if (o.owlMark && ((o.owlMark.t -= dt) <= 0 || !o.alive())) o.owlMark = null;   // an owl's mark lapses unburst
    if (husks.size) huskTick();
    for (const [holder, s] of summons) { if (s.shots.length) shotTick(holder, s, dt); summonTick(holder, s, dt); }
    // A low-health summon kept out by another comes when that one is gone, while its holder lives and is still low.
    if (waiting.size) for (const [key, w] of waiting) {
      const b = (api.bodyOf && api.bodyOf(w.holder)) || w.body;
      if (!b || !(b.hp > 0) || (ready.get(key) ?? -Infinity) > clock) { waiting.delete(key); continue; }
      if (blocked(w.holder, w.pw) || b.hp > b.maxHp * w.pw.v.below) continue;
      waiting.delete(key);
      if (fire(w.pw, w.holder, b, {}, w.kit)) ready.set(key, w.pw.once ? Infinity : clock + (w.pw.v.cooldown || 0));
    }
    for (let i = ahead.length - 1; i >= 0; i--) {
      const a = ahead[i];
      if (a.passes) { if (bladeTick(a, dt)) ahead.splice(i, 1); continue; }
      if (a.stance !== undefined) { if (stanceTick(a, dt)) ahead.splice(i, 1); continue; }
      if (a.speed) {   // the spikes' front: each enemy on the line it has reached, once
        a.front = Math.min(a.reach, a.front + a.speed * dt);
        for (const o of late.Game.enemies) {
          if (a.hit.has(o) || !o.alive() || Math.abs(o.y - a.y) > CONFIG.height.reach) continue;
          const along = (o.x - a.x) * a.ux + (o.z - a.z) * a.uz, off = Math.abs((o.x - a.x) * a.uz - (o.z - a.z) * a.ux);
          if (along - o.radius <= a.front && along >= -o.radius && off <= a.width + o.radius) { a.hit.add(o); wound(o, a.damage, a.holder, a.pw.id); }
        }
        if (a.front >= a.reach) ahead.splice(i, 1);
      } else if (((a as AheadSpot).next -= dt) <= 0) {   // the marked spot erupts
        for (const o of late.Game.enemies) if (near(o, a.x, a.y, a.z, (a as AheadSpot).radius)) wound(o, a.damage, a.holder, a.pw.id);
        ahead.splice(i, 1);
      }
    }
    for (const r of running) {
      if (r.sky && r.enemy.alive() && late.Game.enemies.includes(r.enemy)) { r.x = r.enemy.x; r.y = r.enemy.y; r.z = r.enemy.z; }   // the sword follows its enemy until it drops
      if (r.star && r.n === 1) for (const o of late.Game.enemies) {   // the star draws the small ones in (a boss is held where it is)
        if (o.isBoss() || !(o.frozen > 0) || !near(o, r.x!, r.y!, r.z!, r.pw.v.radius)) continue;   // its place: set as it arrived (n 1)
        const dx = r.x! - o.x, dz = r.z! - o.z, d = Math.hypot(dx, dz), go = Math.min(Math.max(0, d - (o.radius || 0.5)), CONFIG.abilities.ult.pull * dt);
        if (d > 1e-6 && go > 0) { o.x += dx / d * go; o.z += dz / d * go; }
      }
    }
    for (const r of running) if (r.storm && r.enemy.alive()) {   // Tempest's middle eases after its enemy
      const dx = r.enemy.x - r.x, dz = r.enemy.z - r.z, d = Math.hypot(dx, dz), go = Math.min(d, CONFIG.abilities.ult.follow * dt);
      if (d > 1e-6) { r.x += dx / d * go; r.z += dz / d * go; }
      r.y = r.enemy.y;
    }
    for (let i = running.length - 1; i >= 0; i--) {
      const r = running[i];
      let e = r.enemy!;   // read only by the kinds that were given one
      if (r.hold && !holding(r.holder, r.body, r.hold)) {   // a flurry cut short: the thrusts left are dropped
        events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: e, x: e.x, y: e.y, z: e.z, v: r.pw.v, end: 'cut' });
        running.splice(i, 1); continue;
      }
      if ((r.next -= dt) > 0) continue;
      if (r.refill) { refill(r); running.splice(i, 1); continue; }
      if (r.wave) {   // Great Wave's crash: the whole box at once
        events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: null, x: r.x, y: r.y, z: r.z, v: r.pw.v, strike: 1, yaw: Math.atan2(r.ux, r.uz) });
        line(r.x, r.y, r.z, r.ux, r.uz, r.pw.v.reach, r.pw.v.width / 2, r.pw.v.damage, r.holder, r.pw.id);
        running.splice(i, 1); continue;
      }
      if (r.sever || r.giant || r.legion || r.scarf) {   // Ultimates III: a line, an arc, a lane, each fixed at the press; Scarlet Draw's band
        const U = CONFIG.abilities.ult, v = r.pw.v;
        r.n++; r.left--; r.next += r.every || 0;
        events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: null, x: r.x, y: r.y, z: r.z, v, strike: r.n, yaw: Math.atan2(r.ux, r.uz) });
        if (r.scarf) line(r.x, r.y, r.z, r.ux, r.uz, v.reach, CONFIG.abilities.story.scarfWidth / 2, v.damage, r.holder, r.pw.id);
        else if (r.sever) line(r.x - r.ux * U.cutLength, r.y, r.z - r.uz * U.cutLength, r.ux, r.uz, 2 * U.cutLength, U.cutWidth, v.damage, r.holder, r.pw.id);
        else if (r.legion) line(r.x - r.ux * U.legionBack, r.y, r.z - r.uz * U.legionBack, r.ux, r.uz, U.legionLength, U.legionWidth / 2, v.damage, r.holder, r.pw.id);
        else {
          const half = U.giantArc * Math.PI / 360;
          for (const o of late.Game.enemies) {
            if (!near(o, r.x, r.y, r.z, v.reach)) continue;
            const ox = o.x - r.x, oz = o.z - r.z, d = Math.hypot(ox, oz), rad = o.radius || 0;
            const off = d > 1e-6 ? Math.acos(clamp((ox * r.ux + oz * r.uz) / d, -1, 1)) : 0;
            if (off <= half + Math.atan2(rad, Math.max(d, 1e-6))) wound(o, v.damage, r.holder, r.pw.id);
          }
        }
        if (r.left <= 0) running.splice(i, 1);
        continue;
      }
      if (r.bell) {   // the Bell of Waking: the first toll kneels its enemy, the second strikes it (never past a phase line)
        const v = r.pw.v, live = e.alive() && late.Game.enemies.includes(e);
        r.n++; r.left--;
        if (!live) { events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: null, x: r.x ?? e.x, y: e.y, z: e.z, v, strike: r.n, end: true }); running.splice(i, 1); continue; }
        if (r.n === 1) {
          const knelt = abilityKneel(e, v.time);
          r.next += v.time;
          events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: e, x: e.x, y: e.y, z: e.z, v, strike: 1, knelt });
          continue;
        }
        events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: e, x: e.x, y: e.y, z: e.z, v, strike: 2 });
        wound(e, bellBlow(e, v.damage), r.holder, r.pw.id);
        running.splice(i, 1); continue;
      }
      if (r.sky) {   // Sky Blade lands: its enemy (if still there) and every enemy round the point
        const live = e.alive() && late.Game.enemies.includes(e);
        events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: live ? e : null, x: r.x, y: r.y, z: r.z, v: r.pw.v, strike: 1 });
        if (live) wound(e, r.pw.v.damage, r.holder, r.pw.id);
        for (const o of late.Game.enemies) if (o !== e && near(o, r.x, r.y, r.z, CONFIG.abilities.ult.skyRadius)) wound(o, r.pw.v.damage, r.holder, r.pw.id);
        running.splice(i, 1); continue;
      }
      if (r.star) {   // Black Star: it arrives and holds (1), then implodes (2), where it arrived
        if (r.n === 0) {
          if (!e.alive()) { running.splice(i, 1); continue; }
          r.x = e.x; r.y = e.y; r.z = e.z; r.n = 1; r.next += r.pw.v.time;
          for (const o of late.Game.enemies) if (near(o, r.x, r.y, r.z, r.pw.v.radius)) abilityHold(o, r.pw.v.time);
          events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: e, x: r.x, y: r.y, z: r.z, v: r.pw.v, strike: 1 });
          continue;
        }
        events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: e.alive() ? e : null, x: r.x, y: r.y, z: r.z, v: r.pw.v, strike: 2 });
        for (const o of late.Game.enemies) if (near(o, r.x!, r.y!, r.z!, r.pw.v.radius)) wound(o, r.pw.v.damage, r.holder, r.pw.id);   // where it arrived (n 1)
        running.splice(i, 1); continue;
      }
      if (r.dive) {   // its holder fell mid-flight: no more passes
        const b = (api.bodyOf && api.bodyOf(r.holder)) || r.body;
        if (b && b.alive && !b.alive()) { running.splice(i, 1); continue; }
      }
      if (r.dive && e.alive()) for (const o of late.Game.enemies) if (o !== e && near(o, e.x, e.y, e.z, (e.radius || 1) + CONFIG.abilities.ult.diveReach)) wound(o, r.pw.v.damage, r.holder, r.pw.id);   // the bird's path through the body burns those beside it
      if (r.quake) {   // Cataclysm's burst, where its holder pressed
        events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: null, x: r.x, y: r.y, z: r.z, v: r.pw.v, strike: 1 });
        for (const o of late.Game.enemies) if (near(o, r.x, r.y, r.z, r.pw.v.radius)) wound(o, r.pw.v.damage, r.holder, r.pw.id);
        running.splice(i, 1); continue;
      }
      if (r.chase && !e.alive()) {   // the dragon's bolts left go on to the nearest live enemy, else end
        const o = enemyNear(late.Game.enemies, e.x, e.y, e.z, CONFIG.abilities.press.range);
        if (o) e = r.enemy = o;
      }
      if (!e.alive()) { running.splice(i, 1); continue; }
      if (r.storm) {   // the storm's tick: everything within its radius of the middle
        r.next += r.pw.v.every; r.left--; r.n++;
        events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: null, enemy: e, x: r.x, y: r.y, z: r.z, v: r.pw.v, strike: r.n });
        for (const o of late.Game.enemies) if (near(o, r.x, r.y, r.z, r.pw.v.radius)) wound(o, r.pw.v.damage, r.holder, r.pw.id);
        if (r.left <= 0) running.splice(i, 1);
        continue;
      }
      if (r.pin && r.n === 0) abilityPin(e, r.pw.v.time);   // the first burn or petal holds it
      r.next += r.every ?? r.pw.v.every ?? 0; r.left--; r.n++;
      if (r.reach !== undefined) {   // a thrust lands only while its enemy is in reach (the server's pose of the holder lags)
        const b = (api.bodyOf && api.bodyOf(r.holder)) || r.body;
        if (b && Math.hypot(e.x - b.x, e.z - b.z) - (e.radius || 0) > r.reach + CONFIG.abilities.press.reachSlack) { if (r.left <= 0) running.splice(i, 1); continue; }
      }
      if (r.crown !== undefined || r.cage) {   // Storm King's bolt on its point of the ring; Gale Crescent's cage cutting all inside it
        const C = CONFIG.abilities, a = r.crown! + (r.n - 1) / r.pw.v.strikes * Math.PI * 2, ring = (e.radius || 1) + C.crown.gap;
        const px = r.cage ? e.x : e.x + Math.cos(a) * ring, pz = r.cage ? e.z : e.z + Math.sin(a) * ring, reach = r.cage ? (e.radius || 1) + C.cage.reach : C.crown.reach;
        events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: e, x: px, y: e.y, z: pz, v: r.pw.v, strike: r.n });
        wound(e, r.pw.v.damage, r.holder, r.pw.id);
        for (const o of late.Game.enemies) if (o !== e && near(o, px, e.y, pz, reach)) wound(o, r.pw.v.damage, r.holder, r.pw.id);
        if (r.left <= 0) running.splice(i, 1);
        continue;
      }
      // A bolt, and a twin's blow, each tell every browser (`strike`: its number): drawn and heard as it lands.
      if (DELAYED.has(r.pw.then) || r.twin) events.emit('abilityPower', { power: r.pw.id, then: r.pw.then, holder: r.holder, body: r.body, enemy: e,
        x: r.x ?? e.x, y: r.y ?? e.y, z: r.z ?? e.z, v: r.pw.v, strike: r.twin ? ++r.twin.n : r.n, clone: r.clone });
      for (let k = r.times || 1; k > 0; k--) wound(e, r.damage ?? r.pw.v.damage, r.holder, r.pw.id);
      if (r.left <= 0) running.splice(i, 1);
    }
  }
  // Fourfold's threads arrive: the holder's other keys stand at least `share` full (the server's count, or the body's own).
  function refill(r: Extract<Running, { refill: true }>) {
    const st = (api.perkOf && api.perkOf(r.holder)) || (r.body && r.body.perk), b = (api.bodyOf && api.bodyOf(r.holder)) || r.body;
    if (!st || !st.charge || !r.kit || (b && b.alive && !b.alive())) return;
    const keys = [];
    for (const key of ['strike', 'guard', 'summon']) {
      const slot = r.kit.pressed[key];
      if (!slot) continue;
      st.charge[key] = Math.max(st.charge[key] || 0, slot.v.charge * r.pw.v.share); keys.push(key);
    }
    events.emit('abilityPower', { power: r.pw.id, then: 'refillKeys', holder: r.holder, body: b, enemy: null, x: b ? b.x : 0, y: b ? b.y : 0, z: b ? b.z : 0, v: r.pw.v, strike: 1, keys });
  }
  // Spinning Blade's flight: its point `s` m along the way (out on even passes, back on odd); each enemy it goes by in a
  // pass is wounded once. True once it is back.
  function bladeAt(a: AheadBlade, t: number): [number, number] {
    const k = Math.min(a.passes, t / (a.time / a.passes)), p = Math.min(Math.floor(k), a.passes - 1), f = k - p;
    return [p, a.len * (p % 2 ? 1 - f : f)];
  }
  function bladeTick(a: AheadBlade, dt: number) {
    const [p0, s0] = bladeAt(a, a.t); a.t = Math.min(a.time, a.t + dt); const [p1, s1] = bladeAt(a, a.t);
    for (let p = p0; p <= p1; p++) {
      const from = p === p0 ? s0 : (p % 2 ? a.len : 0), to = p === p1 ? s1 : (p % 2 ? 0 : a.len), lo = Math.min(from, to), hi = Math.max(from, to);
      for (const o of late.Game.enemies) {
        if (a.hit[p].has(o) || !o.alive() || Math.abs(o.y - a.y) > CONFIG.height.reach) continue;
        const along = (o.x - a.x) * a.ux + (o.z - a.z) * a.uz, off = Math.abs((o.x - a.x) * a.uz - (o.z - a.z) * a.ux), r = o.radius || 0;
        if (along >= lo - r && along <= hi + r && off <= a.width + r) { a.hit[p].add(o); wound(o, a.damage, a.holder, a.pw.id); }
      }
    }
    return a.t >= a.time;
  }
  // Quick Draw: the stance holds (cut short, the key gets its charge back); the draw marks the line; the beat cuts it.
  function stanceTick(a: AheadStance, dt: number) {
    const tell = (extra: object) =>
 events.emit('abilityPower', { power: a.pw.id, then: 'iai', holder: a.holder, body: a.body, enemy: a.enemy,
      x: a.hold.x, y: a.hold.y, z: a.hold.z, v: a.pw.v, ...extra });
    if (!a.marked) {
      if (!holding(a.holder, a.body, a.hold)) {
        const st = (api.perkOf && api.perkOf(a.holder)) || (a.body && a.body.perk);
        if (st && st.charge) st.charge[a.key] = Math.max(st.charge[a.key] || 0, a.pw.v.charge);
        tell({ end: 'cancel' });
        return true;
      }
      if ((a.stance -= dt) > 0) return false;
      const b = (api.bodyOf && api.bodyOf(a.holder)) || a.body || a.hold, e = a.enemy, live = e && e.alive();
      const face = b.yaw ?? a.hold.yaw;   // its enemy gone in the stance: along the holder's facing
      const dx = live ? e.x - b.x : Math.sin(face), dz = live ? e.z - b.z : Math.cos(face), l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
      const reach = a.reach, W = CONFIG.abilities.iai.width;
      a.marked = late.Game.enemies.filter((o: AbilityFoe) => {
        if (!o.alive() || Math.abs(o.y - b.y) > CONFIG.height.reach) return false;
        const along = (o.x - b.x) * ux + (o.z - b.z) * uz, off = Math.abs((o.x - b.x) * uz - (o.z - b.z) * ux), r = o.radius || 0;
        return along >= -r && along <= reach + r && off <= W + r;
      });
      a.beat = CONFIG.abilities.iai.beat;
      if (a.kit) cast(a.holder, a.body, a.kit, { enemy: a.enemy });   // the draw arms Echoing Blade, as a press does
      tell({ strike: 1, path: { from: { x: b.x, z: b.z }, to: { x: b.x + ux * reach, z: b.z + uz * reach } } });
      return false;
    }
    if ((a.beat -= dt) > 0) return false;
    tell({ strike: 2 });
    for (const o of a.marked) wound(o, a.damage, a.holder, a.pw.id);
    return true;
  }
  return api;
})();

// @ts-expect-error -- its setters assign to function declarations (as tests swap them), which TS forbids and JS allows
late.register({ get ABILITY_MODS() { return ABILITY_MODS; }, get ABILITY_PERKS() { return ABILITY_PERKS; }, get COMMON_PERKS() { return COMMON_PERKS; }, get RARE_QUIET_PERKS() { return RARE_QUIET_PERKS; }, get abilityKeysFor() { return abilityKeysFor; }, get abilityHeal() { return abilityHeal; }, set abilityHeal(v) { abilityHeal = v; }, get ABILITY_POWERS() { return ABILITY_POWERS; }, get comboHeavies() { return comboHeavies; }, set comboHeavies(v) { comboHeavies = v; }, get isComboHeavy() { return isComboHeavy; }, set isComboHeavy(v) { isComboHeavy = v; }, get SUMMONS() { return SUMMONS; }, get SUMMON_STRIKERS() { return SUMMON_STRIKERS; }, get SUMMON_SHOTS() { return SUMMON_SHOTS; }, get summonStep() { return summonStep; }, set summonStep(v) { summonStep = v; }, get summonArrive() { return summonArrive; }, get summonStart() { return summonStart; }, set summonStart(v) { summonStart = v; }, get ABILITY_CLAIMS() { return ABILITY_CLAIMS; }, get dashPastOf() { return dashPastOf; }, set dashPastOf(v) { dashPastOf = v; }, get dashCrossed() { return dashCrossed; }, set dashCrossed(v) { dashCrossed = v; }, get enemyNear() { return enemyNear; }, set enemyNear(v) { enemyNear = v; }, get abilityHold() { return abilityHold; }, set abilityHold(v) { abilityHold = v; }, get abilityKneel() { return abilityKneel; }, set abilityKneel(v) { abilityKneel = v; }, get abilityPin() { return abilityPin; }, set abilityPin(v) { abilityPin = v; }, get ABILITY_KEYS() { return ABILITY_KEYS; }, get ABILITY_KEY_NAMES() { return ABILITY_KEY_NAMES; }, get pressGain() { return pressGain; }, set pressGain(v) { pressGain = v; }, get abilityGain() { return abilityGain; }, set abilityGain(v) { abilityGain = v; }, get abilityOver() { return abilityOver; }, set abilityOver(v) { abilityOver = v; }, get abilityOverBy() { return abilityOverBy; }, get pressTarget() { return pressTarget; }, set pressTarget(v) { pressTarget = v; }, get PRESS_NEAR() { return PRESS_NEAR; }, get PRESS_HERE() { return PRESS_HERE; }, get PRESS_TURN() { return PRESS_TURN; }, get pressRoot() { return pressRoot; }, get pressOpen() { return pressOpen; }, set pressOpen(v) { pressOpen = v; }, get ABILITY_ACTIONS() { return ABILITY_ACTIONS; }, get abilityPressPerk() { return abilityPressPerk; }, set abilityPressPerk(v) { abilityPressPerk = v; }, get abilityDomes() { return abilityDomes; }, get abilityPools() { return abilityPools; }, get abilityLevel() { return abilityLevel; }, set abilityLevel(v) { abilityLevel = v; }, get abilityAt() { return abilityAt; }, get GUARD_CLAIMED() { return GUARD_CLAIMED; }, get NO_MODS() { return NO_MODS; }, get NO_KIT() { return NO_KIT; }, get abilityKit() { return abilityKit; }, set abilityKit(v) { abilityKit = v; }, get kitMight() { return kitMight; }, set kitMight(v) { kitMight = v; }, get abilityPerkState() { return abilityPerkState; }, get abilityHurt() { return abilityHurt; }, set abilityHurt(v) { abilityHurt = v; }, get abilityClocks() { return abilityClocks; }, set abilityClocks(v) { abilityClocks = v; }, get abilityParried() { return abilityParried; }, set abilityParried(v) { abilityParried = v; }, get abilityStrike() { return abilityStrike; }, set abilityStrike(v) { abilityStrike = v; }, get abilityBlocked() { return abilityBlocked; }, set abilityBlocked(v) { abilityBlocked = v; }, get abilityOwlStrike() { return abilityOwlStrike; }, set abilityOwlStrike(v) { abilityOwlStrike = v; }, get abilityOwlLanded() { return abilityOwlLanded; }, set abilityOwlLanded(v) { abilityOwlLanded = v; }, get abilityLanded() { return abilityLanded; }, set abilityLanded(v) { abilityLanded = v; }, get abilityReport() { return abilityReport; }, set abilityReport(v) { abilityReport = v; }, get ECHO_DELAY() { return ECHO_DELAY; }, get ON_ENEMY() { return ON_ENEMY; }, get DELAYED() { return DELAYED; }, get abilityPowers() { return abilityPowers; } });
export { ABILITY_MODS, ABILITY_PERKS, COMMON_PERKS, RARE_QUIET_PERKS, abilityKeysFor, abilityHeal, ABILITY_POWERS, comboHeavies, isComboHeavy, SUMMONS, SUMMON_STRIKERS, SUMMON_SHOTS, summonStep, summonArrive, summonStart, ABILITY_CLAIMS, dashPastOf, dashCrossed, enemyNear, abilityHold, abilityKneel, abilityPin, ABILITY_KEYS, ABILITY_KEY_NAMES, pressGain, abilityGain, abilityOver, abilityOverBy, pressTarget, PRESS_NEAR, PRESS_HERE, PRESS_TURN, pressRoot, pressOpen, ABILITY_ACTIONS, abilityPressPerk, abilityDomes, abilityPools, abilityLevel, abilityAt, GUARD_CLAIMED, NO_MODS, NO_KIT, abilityKit, kitMight, abilityPerkState, abilityHurt, abilityClocks, abilityParried, abilityStrike, abilityBlocked, abilityOwlStrike, abilityOwlLanded, abilityLanded, abilityReport, ECHO_DELAY, ON_ENEMY, DELAYED, abilityPowers };
