// Moved from js/game-menus.js by tools/migrate/to-modules.mjs.
import { clamp } from './helpers.js';
import { CONFIG, VERSION } from './config.js';
import { TEST_DEFS } from './data/test-enemies.js';
import { ENEMY_BY_ID, ENEMY_DEFS, isBossDef } from './data/enemies.js';
import { duelArena } from './data/rush.js';
import { TEST_ABILITIES } from './levels/test-abilities.js';
import { STORY_LEVELS } from './levels/story-greybox.js';
import { ALL_LEVELS, DEV, TEST_LEVELS } from './data/levels.js';
import { CHANGELOG } from './data/changelog.js';
import { events } from './events.js';
import { rushPace } from './enemy.ts';
import { Game } from './game.js';
import { late } from './late.js';
import { bakedLoad, bakedReady } from './baked/packs.js';
// ============================================================================
// 11a. Game: menus and play flow
// ============================================================================
// The title, pause and options menus, and starting, loading and leaving duels and levels. Methods of `Game`
// (js/game.js), kept in their own file; they read and write Game's state through `this`.
Object.assign(Game, {
  // ---- menus -----------------------------------------------------------------------------------
  screens() {
    const online = typeof late.multiplayer !== 'undefined' && late.multiplayer.active();
    const controlsRow = { name: 'Controls', desc: '', go: () => { this.controlsFrom = 'pause'; this.showMenu('controls'); } };
    const pauseItems = online && late.multiplayer.alone ? [   // Boss Rush alone (js/alone.js): the run holds while this is open
        { name: 'Resume', desc: '', go: () => this.resume() },
        { name: 'Start over', desc: '', go: () => late.multiplayer.restart() },
        { name: 'Options', desc: '', go: () => { this.optionsFrom = 'pause'; this.showMenu('options'); } },
        controlsRow,
        { name: 'Quit to title', desc: '', cue: 'menuBack', go: () => late.multiplayer.leave() },
      ] : online ? [
        { name: 'Resume', desc: '', go: () => this.resume() },
        { name: 'Lobby', desc: 'The players, and the leader\'s controls.', go: () => late.multiplayer.show() },
        { name: 'Options', desc: '', go: () => { this.optionsFrom = 'pause'; this.showMenu('options'); } },
        controlsRow,
        { name: 'Leave lobby', desc: 'Return to solo play.', go: () => late.multiplayer.leave() },
      ] : this.level && this.level.sparring && typeof late.sparring !== 'undefined' && late.sparring.active() ? [   // the sparring scene: skipped at any moment (js/sparring.js)
        { name: 'Resume', desc: '', go: () => this.resume() },
        { name: 'Skip the tutorial', desc: '', cue: 'menuBack', go: () => late.sparring.skip() },
        { name: 'Options', desc: '', go: () => { this.optionsFrom = 'pause'; this.showMenu('options'); } },
        controlsRow,
      ] : typeof late.storyRun !== 'undefined' && late.storyRun.active() ? [   // the Story frame (js/story-run.js)
        { name: 'Resume', desc: '', go: () => this.resume() },
        ...(late.storyRun.skipTo ? [{ name: `Skip to ${late.storyRun.skipTo.name.split(',')[0]}`, desc: 'Straight into the first island.', go: () => late.storyRun.skip() }] : []),   // level 0 (PLAN S4c)
        { name: 'Options', desc: '', go: () => { this.optionsFrom = 'pause'; this.showMenu('options'); } },
        controlsRow,
        { name: 'Quit to title', desc: 'Continue returns you to your last cleared room.', cue: 'menuBack', go: () => late.storyRun.quit() },
      ] : [
        { name: 'Resume', desc: '', go: () => this.resume() },
        { name: 'Options', desc: '', go: () => { this.optionsFrom = 'pause'; this.showMenu('options'); } },
        controlsRow,
        { name: this.kind === 'level' ? 'Leave the level' : this.kind === 'bossBattle' ? 'Leave the battle' : 'Leave the fight', desc: '', cue: 'menuBack', go: () => {
          // Back to the Practice list the fight was started from.
          const back = this.kind === 'bossBattle' ? 'bossBattle' : this.kind === 'arena' ? this.practiceFromGroup ? 'practiceGroup'
            : isBossDef(ENEMY_BY_ID[this.duelId]) ? 'practiceBosses' : 'practiceEnemies' : this.kind === 'level' ? this.level.abilityLab ? 'practice' : 'practiceLevels' : 'main';
          if (this.kind !== 'bossBattle') this.reset(); this.showMenu(back); } },
      ];
    // A newer version on the server (js/version-check.js): a reload button last in pause and on the title.
    const update = where => typeof late.versionCheck !== 'undefined' && late.versionCheck.item(where);
    const pauseUpdate = update(online ? 'online' : 'fight');
    if (pauseUpdate) pauseItems.push(pauseUpdate);
    const P = CONFIG.practice, group = this.practiceGroup, adding = this.practiceAdding;
    // Practice's opponent lists: a pick starts the fight at once, or, while building a group, joins the group.
    const duelItem = d => ({ name: d.name, desc: d.description, go: () => {
      if (!adding) { this.practiceFromGroup = false; this.loadingFirst(`Duel: ${d.name}`, d.description, () => this.startFight(d.id, [], late.settings.practiceFight - 1)); return; }
      if (group.length < P.maxGroup) group.push(d.id);
      this.practiceAdding = false; this.showMenu('practiceGroup');
    } });
    const options = this.optionsItems();
    const pickBack = { name: 'Back', desc: '', cue: 'menuBack', go: () => { this.practiceAdding = false; this.showMenu(adding ? 'practiceGroup' : 'practice'); } };
    // Practice's Speed (PLAN.md track B item 10): a boss at the pace of a later Boss Rush fight, kept with the settings.
    const fight = late.settings.practiceFight, fights = P.fights;
    const speed = { name: 'Speed', size: 'setting', kind: 'cycle', value: `Fight ${fight}`,
      desc: fight === 1 ? 'Each boss at its own pace, as in the first fight of a Boss Rush.'
        : `As in a Boss Rush at fight ${fight}: ${rushPace(fight - 1).toFixed(2)} times the pace. Health and damage stay the same.`,
      adjust: d => { const i = Math.max(0, fights.indexOf(late.settings.practiceFight)); late.settings.practiceFight = fights[(i + (d || 1) + fights.length) % fights.length]; } };
    return {
      ...late.bossBattle.screens(this), ...(typeof late.storyRun !== 'undefined' ? late.storyRun.screens(this) : {}),
      // The title (PLAN S2b, direction A, "verbs over the world": Sekiro's title menu, Hades' main
      // menu): the game's name top-left, the lobby's scene behind (js/lobby-scene.js), and four big words low on the
      // left. Each mode opens its own menu; the rest lives behind More. Boss Rush leads and always tries the public
      // lobby: playing in private is offered only when the lobby cannot be reached (js/multiplayer.js). Boss Rush's line
      // says who is in the lobby right now (multiplayer.lobby, asked while the title shows).
      main: { title: 'Combat Arena 3D', sub: '', layout: 'title', focus: 0, items: [
        { ...this.titleLobby(), size: 'mode', lead: true, online: true, name: 'Boss Rush', go: () => late.multiplayer.join() },   // never through a tutorial (pass 233): the lobby offers it
        // Story's own menu (js/story-run.js), as Boss Rush has its lobby: the pirate story from Gull Rock (PLAN S4; the old
        // Ashmere road left the title in pass 262 and lives on in Practice's levels and the Test Grounds' jumps).
        { name: 'Story', size: 'mode', line: '', go: () => late.storyRun.open(this, 'main') },
        // The Open World (docs/open-world/PLAN.md): its own page and code (src/ow), built from scratch; nothing here
        // reaches into it, the title only opens it. It took Practice's place on the title (four choices at most, PLAN
        // S2b): Practice, a test bed now (open world PLAN decision 1), leads the title's More.
        { name: 'Open World', size: 'mode', line: '', go: () => location.assign(new URL('open-world.html', location.href).href) },
        { name: 'More', size: 'mode', line: '', go: () => this.showMenu('more') },
        ...(DEV ? [{ name: 'Test Grounds', size: 'foot', go: () => this.showMenu('tests') }] : []),
        ...(update('title') ? [update('title')] : []),
      ] },
      // The title's More: everything that is not a mode. Options and Controls come back here.
      more: { title: 'More', layout: 'mode', back: 'main', items: [
        { name: 'Practice', desc: 'Any boss or foe, a level, or Boss vs Boss.', go: () => this.showMenu('practice') },
        { name: 'Tutorial', desc: 'Watch a fight, then learn the moves against a sparring partner.', go: () => this.playTutorial() },
        // Abilities (js/crate-screen.js): your level, the crates to open, the abilities you own and which are on.
        ...(typeof late.crateScreen !== 'undefined' ? [{ name: 'Abilities', desc: late.crateScreen.titleLine(), info: true, collection: true,
          go: () => late.crateScreen.collection(() => this.showMenu('more', true)) }] : []),
        { name: 'Options', desc: '', go: () => { this.optionsFrom = 'main'; this.menuHome = 'more'; this.showMenu('options'); } },
        { name: 'Controls', desc: '', go: () => { this.controlsFrom = 'main'; this.menuHome = 'more'; this.showMenu('controls'); } },
        { name: 'Changelog', desc: '', go: () => this.showMenu('changelog') },
        { name: 'Back', desc: '', cue: 'menuBack', go: () => this.showMenu('main') }] },
      tests: { title: 'Test grounds', back: 'main',
        items: [{ name: 'Story (new frame)', desc: 'The Story frame on its greybox: checkpoints, the result, the doors, cutscenes.', go: () => late.storyRun.open(this, 'tests') },
                ...late.finale.devItems(),
                // (pass 370) the islands being blocked out (PLAN S5), each played in Story's frame before the campaign reaches it
                ...STORY_LEVELS.filter(l => l.blockout).map(l => ({ name: l.name, desc: l.description, go: () => late.storyRun.draft(l.id) })),
                ...TEST_LEVELS.map(l => ({ name: l.name, desc: l.description, go: () => this.loadingFirst(l.name, l.description, () => this.startLevel(l.id)) })),
                ...TEST_DEFS.map(d => ({ name: `Duel: ${d.name}`, desc: d.description, go: () => this.loadingFirst(`Duel: ${d.name}`, d.description, () => this.startFight(d.id)) })),
                { name: 'Back', desc: '', cue: 'menuBack', go: () => this.showMenu('main') }] },
      // A player from before the sparring scene, at launch (js/sparring.js offerAtLaunch), up to three times.
      sparOffer: { title: 'The new combat', back: 'main', items: [
        { name: 'Spar', desc: 'About a minute. Skip it from the pause menu at any time.', go: () => late.sparring.start({ back: 'main' }) },
        { name: 'Not now', desc: '', cue: 'menuBack', go: () => this.showMenu('main') }] },
      changelog: { title: 'Changelog', back: 'more', items: [   // js/data/changelog.js, newest first
        ...CHANGELOG.map(c => ({ name: `${c.version}  ·  ${c.title}`, desc: c.text })),
        { name: 'Back', desc: '', cue: 'menuBack', go: () => this.showMenu('more') }] },
      // Practice: any enemy, boss or level, fighting within two picks. It replaced the 1v1 Arena and the Levels menu.
      practice: { title: 'Practice', back: 'more', items: [
        { name: 'Tutorial', desc: 'The moves, one at a time, against a sparring partner.', go: () => late.sparring.start({ back: 'practice' }) },
        { name: 'Fight a boss', desc: 'Any boss of the story, alone against you.', go: () => { this.practiceAdding = false; this.showMenu('practiceBosses'); } },
        { name: 'Fight an enemy', desc: 'Any common foe of the story, alone against you.', go: () => { this.practiceAdding = false; this.showMenu('practiceEnemies'); } },
        { name: 'Fight several at once', desc: `Up to ${P.maxGroup} enemies and bosses, all against you together.`, go: () => this.showMenu('practiceGroup') },
        { name: 'Boss vs Boss', desc: 'Two teams of up to six bosses fight each other while you watch.', go: () => this.showMenu('bossBattle') },
        { name: 'Play a level', desc: 'Any level of the story, on its own.', go: () => this.showMenu('practiceLevels') },
        { name: 'Try abilities', desc: TEST_ABILITIES.description, go: () => this.loadingFirst(TEST_ABILITIES.name, TEST_ABILITIES.description, () => this.startLevel(TEST_ABILITIES.id)) },
        { name: 'Back', desc: '', cue: 'menuBack', go: () => this.showMenu('main') }] },
      // Each list is titled by what it does; the only line under a title is the group's live count.
      // Speed heads the bosses, and the list opens on the first of them.
      practiceBosses: { title: adding ? 'Add a boss' : 'Fight a boss', sub: adding ? `${group.length} / ${P.maxGroup} in the group` : '', back: adding ? 'practiceGroup' : 'practice',
        focus: 1, items: [speed, ...ENEMY_DEFS.filter(isBossDef).map(duelItem), pickBack] },
      practiceEnemies: { title: adding ? 'Add an enemy' : 'Fight an enemy', sub: adding ? `${group.length} / ${P.maxGroup} in the group` : '', back: adding ? 'practiceGroup' : 'practice',
        items: [...ENEMY_DEFS.filter(d => !isBossDef(d)).map(duelItem), pickBack] },
      // Opens on Fight once the group has someone in it, else on adding a boss.
      practiceGroup: { title: 'Several at once', sub: `${group.length} / ${P.maxGroup}`, back: 'practice', focus: group.length ? group.length + 3 : 0, items: [
        ...group.map((id, i) => ({ name: `${ENEMY_BY_ID[id].name}  ×`, label: `Remove ${ENEMY_BY_ID[id].name}`, desc: 'Remove from the group.',
          go: () => { group.splice(i, 1); this.showMenu('practiceGroup', true); } })),
        ...[['Add a boss', 'practiceBosses'], ['Add an enemy', 'practiceEnemies']].map(([name, screen]) => ({ name: `+ ${name}`, disabled: group.length >= P.maxGroup,
          desc: group.length >= P.maxGroup ? 'The group is full. Remove one to add another.' : 'The same one may be added more than once.',
          go: () => { this.practiceAdding = true; this.showMenu(screen); } })),
        speed,
        { name: 'Fight', disabled: !group.length, desc: group.length > 1 ? `Fight all ${group.length} at once.` : group.length ? 'Fight it alone, or add more first.' : 'Add at least one enemy or boss.',
          go: () => { const [first, ...rest] = group; this.practiceFromGroup = true; this.loadingFirst(...this.duelCard(first, rest), () => this.startFight(first, rest, late.settings.practiceFight - 1)); } },
        { name: 'Back', desc: '', cue: 'menuBack', go: () => this.showMenu('practice') }] },
      // S4's island, while it is built (PLAN S4): the draft of Corvel, the harbour town, played end to end in Story's frame.
      practiceLevels: { title: 'Play a level', back: 'practice', items: [
        ...(typeof late.storyRun !== 'undefined' && ALL_LEVELS.some(l => l.id === 'gull-rock') ? [{ name: 'Gull Rock, draft',
          desc: 'Level 0, the tutorial island, as it is being built: home, the moves, old Hob, your boat.',
          go: () => late.storyRun.draft('gull-rock') }] : []),
        ...(typeof late.storyRun !== 'undefined' && ALL_LEVELS.some(l => l.id === 'corvel') ? [{ name: 'Corvel, draft',
          desc: "The Captain's island as it is being built: the quay, the town, the Captain, your ship.",
          go: () => late.storyRun.draft('corvel') }] : []),
        // (pass 371) the tier 2 islands' block-outs, while they are built (PLAN S5): developers only
        ...(typeof late.storyRun !== 'undefined' && DEV && ALL_LEVELS.some(l => l.id === 'hushfall') ? [{ name: 'Hushfall, block-out',
          desc: "The Bell Warden's island as it is being built: pillar to pillar out to sea, then up the bell stair.",
          go: () => late.storyRun.draft('hushfall') }] : []),
        ...(typeof late.storyRun !== 'undefined' && DEV && ALL_LEVELS.some(l => l.id === 'confettikey') ? [{ name: 'Confetti Key',
          desc: "Oswin's island: the carnival town where the parade never ends. Stop its paraders before they reach his stage.",
          go: () => late.storyRun.draft('confettikey') }] : []),
        ...(typeof late.storyRun !== 'undefined' && DEV && ALL_LEVELS.some(l => l.id === 'frostgate') ? [{ name: 'Frostgate',
          desc: "The King's Blade's island: across the frozen harbour into the navy's fort. Its marines fight in step.",
          go: () => late.storyRun.draft('frostgate') }] : []),
        // (pass 437) Ember Isle, the Kindling Tree's volcano
        ...(typeof late.storyRun !== 'undefined' && DEV && ALL_LEVELS.some(l => l.id === 'emberisle') ? [{ name: 'Ember Isle',
          desc: "The Kindling Tree's volcano: round and up the cone to the caldera. Stand still in a fight and the ground burns.",
          go: () => late.storyRun.draft('emberisle') }] : []),
        ...(typeof late.storyRun !== 'undefined' && DEV && ALL_LEVELS.some(l => l.id === 'guststrait') ? [{ name: 'Gust Strait',
          desc: "Old Ostrey's toll town: quays, mills and locks across the strait to his great lock gate. The wind decides.",
          go: () => late.storyRun.draft('guststrait') }] : []),
        // (pass 433) tier 3 while it is built
        ...(typeof late.storyRun !== 'undefined' && DEV && ALL_LEVELS.some(l => l.id === 'aurel') ? [{ name: 'Aurel, as built',
          desc: "Hollis's golden port as it is being built: up through the city to his courtyard of fountains.",
          go: () => late.storyRun.draft('aurel') }] : []),
        { name: 'Back', desc: '', cue: 'menuBack', go: () => this.showMenu('practice') }] },
      // Pause (the mockups' "Pause"): its rows on the left, what the run or the fight stands at on the right
      // (pauseFacts). Online the world goes on, so the screen is named for the run instead of "Paused".
      pause: { title: online ? 'Boss Rush' : 'Paused', layout: 'pause', overlay: true, items: pauseItems },
      // The browser took the GPU away (a driver reset, a crashed GPU process): nothing can be drawn until it gives it
      // back (js/boot.js returns to Pause then). Reload is the way out when it never does.
      graphicsLost: { title: 'Graphics stopped', layout: 'pause', overlay: true, items: [{ name: 'Reload', desc: '', go: () => location.reload() }] },
      // Options (the mockups' "Options"): categories on the left, the chosen one's settings beside them (optionsItems).
      options: { title: 'Options', layout: 'options', overlay: this.optionsFrom !== 'main' && this.optionsFrom !== 'lobby',
        back: this.optionsFrom === 'lobby' ? 'lobby' : this.optionsFrom === 'main' ? this.menuHome || 'main' : 'pause', items: options,
        focus: Math.max(0, options.findIndex(it => it.size === 'cat' && it.cat === this.optionsCategory)) },
      // Controls (the title's footer and pause): every key the player can change, one row each (choose it, then press the
      // new key; js/input.js bindKey), then the fixed ones for the device used last (showControls draws both).
      controls: { title: 'Controls', layout: 'controls', overlay: this.controlsFrom === 'pause', back: this.controlsFrom === 'pause' ? 'pause' : this.menuHome || 'main',
        focus: late.usingPad() ? late.BIND_SLOTS.length + 1 : 0,   // a pad's buttons stay put (its rows only show them): it starts on Back
        items: [...late.BIND_SLOTS.map(s => ({ name: s.name, note: s.desc || '', size: 'bind', kind: 'bind', slot: s.id, go: () => this.rebind(s.id) })),
          { name: 'Reset keys', size: 'foot', desc: '', go: () => { this.rebinding = null; late.resetBindings(); events.emit('device', { device: late.input.device }); } },
          { name: 'Back', desc: '', cue: 'menuBack', go: () => this.showMenu(this.controlsFrom === 'pause' ? 'pause' : this.menuHome || 'main') }] },
    };
  },
  // Options' entries. A setting's `kind` is its control: 'toggle' (Off/On), 'cycle' (‹ value ›), 'slider' (`min`..`max`
  // with its number) or 'text' (its value, shown; choosing the row edits it); a setting without one is an action. Its
  // `desc` is the help line, only where it tells you something.
  optionsItems() {
    const toggle = (cat, name, key, desc, on = v => v !== false) => ({ size: 'set', cat, name, kind: 'toggle', value: on(late.settings[key]), desc,
      adjust: d => { late.settings[key] = d ? d > 0 : !on(late.settings[key]); } });   // left is Off, right is On, Enter flips
    // `step`: each press moves by it (a percentage in tens); `unit` follows the number shown.
    const slider = (cat, name, key, min, max, desc, step = 1, unit = '') => ({ size: 'set', cat, name, kind: 'slider', value: late.settings[key], min, max, step, unit, desc,
      adjust: d => { late.settings[key] = clamp(Math.round(Number(late.settings[key]) / step) * step + d * step, min, max); } });
    const back = this.optionsFrom === 'lobby' ? 'lobby' : this.optionsFrom === 'main' ? this.menuHome || 'main' : 'pause';
    return [
      ...[['game', 'Game'], ['camera', 'Camera'], ['graphics', 'Graphics'], ['sound', 'Sound']].map(([cat, name]) => ({ size: 'cat', cat, name, desc: '',
        go: () => { this.chooseCategory(cat); this.select(this.menuItems.findIndex(it => it.size === 'set' && it.cat === cat)); } })),
      // The name online play shows (js/name-ask.js); kept with the save.
      { size: 'set', cat: 'game', name: 'Name', kind: 'text', value: late.progress.name || 'Not set', desc: 'What your party and the weekly board see.',
        go: () => late.nameAsk.open({ action: 'Save', then: () => { if (this.screen === 'options') this.showMenu('options', true); } }) },
      toggle('game', 'Lessons', 'lessons', 'Cards and key hints that teach the controls the first times they are needed.'),
      { size: 'set', cat: 'game', name: 'Show lessons again', desc: 'Forget which lessons you have learned, so every card shows again.',
        go: () => { late.lessons.forget(); late.worldHints.forget(); late.markLines.forget(); late.hud.forgetControlsTips(); late.settings.lessons = true; late.saveSettings(); this.showMenu('options', true); } },
      slider('camera', 'Camera motion', 'cameraMotion', 0, 100, 'Finisher camera moves and screen flashes. Off for a steadier view.', 10, '%'),
      slider('camera', 'Camera speed', 'sensitivity', 1, 10, 'How fast the mouse and the right stick turn the camera.'),
      toggle('camera', 'Invert camera', 'invert', '', v => v === true),
      toggle('graphics', 'FPS counter', 'fpsCounter', '', v => v === true),
      slider('sound', 'Volume', 'volume', 0, 10, ''),
      slider('sound', 'Music', 'music', 0, 10, ''),
      { name: 'Reset to defaults', size: 'foot', desc: '', go: () => {
        const graphics = late.settings.graphics;   // the preset stays (a test's Bare): changing it rebuilds the shaders
        Object.assign(late.settings, late.readSettings(null), { graphics, keys: late.settings.keys });   // the keys have their own reset (Controls)
        late.saveSettings(); late.applySettings(); this.showMenu('options', true);
      } },
      { name: 'Back', desc: '', cue: 'menuBack', go: () => this.showMenu(back) },
    ];
  },
  // The title's Boss Rush: the mode in a line, or who is in the public lobby right now (multiplayer.lobby). It always
  // opens the lobby; Boss Rush alone is the lobby screen's: its button when the lobby can't be reached, a quiet footer
  // entry when it can (VISION, 2026-11-21).
  titleLobby() {
    const L = typeof late.multiplayer !== 'undefined' ? late.multiplayer.lobby : { state: 'absent' }, n = L.players;
    const live = L.state === 'online' && n > 0, reachable = L.state === 'online';
    const line = live ? `${n} playing online now${L.playing ? ` · ${L.playing}` : ' · in the lobby'}` : '';
    return { line, info: live, lobbyState: live ? 'live' : reachable ? 'open' : L.state, reachable };
  },
  // A new answer from the lobby: rewrite Boss Rush's line in place (the screen and the selection stay).
  refreshTitleLobby() {
    if (this.screen !== 'main' || this.mode !== 'menu') return;
    const at = (this.menuItems || []).findIndex(it => it.online);
    if (at < 0) return;
    Object.assign(this.menuItems[at], this.titleLobby());
    this.titleLine(); this.holdLine();
  },
  // The title's Tutorial: the showcase, then the sparring scene, then the title again (js/showcase.js, js/sparring.js).
  playTutorial() {
    let started = false;   // a show that fails half-way calls onEnd and returns false: the scene still starts once
    const spar = () => { if (!started) { started = true; late.$('loading').classList.remove('show'); late.sparring.start({ back: 'main' }); } };
    if (typeof late.showcase === 'undefined') { spar(); return; }
    // The show's setup builds its three grounds (seconds on a laptop): the loading screen covers it, painted first,
    // instead of a title frozen under the pointer. play() lifts it.
    // On the stepped clock (tests) at once, as loadingFirst.
    const go = () => { this.pendingLoad = false; if (!late.showcase.play({ toMenu: false, onEnd: spar })) spar(); };
    if (this.manualClock) { go(); return; }
    if (this.pendingLoad) return;
    this.pendingLoad = true;   // a second click while the screen paints starts nothing more
    late.$('loadName').textContent = ''; late.$('loadTip').textContent = '';
    late.$('loading').classList.add('show');
    // the show builds levels and bosses from packs that may still be streaming in behind the title (src/main.ts)
    requestAnimationFrame(() => requestAnimationFrame(() => bakedReady() ? go()
      : bakedLoad().then(go, e => { console.error(e); window.__bootError?.('The game did not load.\nReload the page, or check your connection.'); })));
  },
  // The title's mode under the pointer or the keys: the line under the rows describes it.
  chooseMode(i) {
    const it = (this.menuItems || [])[i];
    if (!it || it.size !== 'mode') return;
    this.titleMode = i;
    this.titleLine();
  },
  // The line under the title's modes: the selected entry's own note when it has one (the new-version button), else
  // the last mode pointed at.
  titleLine() {
    const items = this.menuItems || [], it = items[this.selected], mode = items[this.titleMode];
    late.$('menuDesc').textContent = this.descOf(it) || (mode ? mode.line || '' : '');
  },
  showMenu(screen, keepSelection) {
    if (screen === 'lobby') { late.multiplayer.show(); return; }
    if (screen === 'practice' || screen === 'practiceGroup') this.practiceAdding = false;   // Esc from a list being added from
    if (screen === 'main') this.menuHome = 'main';   // Options and Controls opened from the title's More return there
    if (screen === 'main' && typeof late.storyRun !== 'undefined') late.storyRun.end();   // the title ends any story session (saved on the way out)
    const s = this.screens()[screen], list = late.$('menuList');
    const inGame = screen === 'pause' || (screen === 'graphicsLost' && this.graphicsInGame) || (screen === 'options' && this.optionsFrom !== 'main' && (this.optionsFrom !== 'lobby' || late.multiplayer.active()))
      || (screen === 'controls' && this.controlsFrom === 'pause');
    if (!inGame) {
      this.mode = 'menu';
      this.zoomTarget = this.cam.zoom = CONFIG.zoom.default;   // zoom resets when returning to the menu
      this.cam.pitch = 0;
    } else this.mode = 'pause';
    this.screen = screen; this.clearControls(); this.setLock(null); this.rebinding = null;
    if (document.pointerLockElement) document.exitPointerLock();
    const layout = s.layout || 'list', title = layout === 'title', menu = late.$('menu');
    menu.classList.toggle('title-menu', title);
    menu.classList.toggle('pause-menu', layout === 'pause');
    menu.classList.toggle('options-menu', layout === 'options');
    menu.classList.toggle('controls-menu', layout === 'controls');
    menu.classList.toggle('mode-menu', layout === 'mode');   // a mode's own menu (the Story menu): its primary action heads the low column
    menu.classList.toggle('still', late.reducedMotion());
    menu.classList.toggle('boss-team-menu', screen === 'bossBattle');
    menu.classList.remove('hidden'); menu.classList.toggle('overlay', !!s.overlay);
    late.hud.root.classList.add('hidden');   // in a game, pause and options veil the held frame without the HUD (resume brings it back)
    late.$('menuTitle').textContent = s.title; late.$('menuSub').textContent = s.sub || ''; late.$('menuNotice').textContent = s.notice || '';
    for (const id of ['menuList', 'menuAct', 'menuFootActions', 'menuSide']) late.$(id).textContent = '';
    this.menuItems = s.items;   // what select() and adjust() read, so a key press never rebuilds every screen
    this.menuButtons = [];      // every button in item order, wherever it sits (the title and Options spread them out)
    this.menuLayout = layout; this.lastColumn = 'list';
    // The title's pieces take the shared UI pieces (js/ui-theme.js): modes are rows (Boss Rush, the lead, a primary
    // button), the rest are quiet text buttons in the footer. Every other screen: entries are rows, Back is a footer button with
    // its key, and Options' settings are rows beside their categories, each with its control.
    const titleClass = { mode: 'title-mode ui-row', foot: 'title-foot ui-text-button', update: 'title-foot title-update ui-text-button' };
    s.items.forEach((it, i) => {
      const b = document.createElement('button'), at = this.itemPlace(it);
      b.type = 'button';
      if (title ? it.size === 'mode' || it.desc : at !== 'foot') b.setAttribute('aria-describedby', 'menuDesc');
      b.className = title ? it.lead ? 'title-mode title-lead ui-row' : titleClass[it.size] : at === 'foot' ? 'ui-text-button' + (this.isBackItem(it) ? ' menu-back' : '')
        : it.primary ? 'menuBtn ui-primary' : 'menuBtn ui-row' + (it.size === 'set' || it.size === 'bind' ? ' setting' : '') + (it.size ? ` ${it.size}` : '');
      b.innerHTML = '<span class="n"></span>';
      if (it.note) { const note = document.createElement('span'); note.className = 'note'; note.textContent = it.note; b.appendChild(note); }
      if (!title && this.isBackItem(it)) { const key = document.createElement('span'); key.className = 'ui-key'; key.setAttribute('aria-hidden', 'true'); b.prepend(key); }
      if (it.kind) b.appendChild(this.menuControl(it, i));
      if (it.size === 'cat') b.setAttribute('aria-pressed', 'false');
      if (it.label) b.setAttribute('aria-label', it.label);
      if (it.team) b.dataset.team = it.team;
      if (it.row) b.style.gridRow = it.row;
      if (it.disabled) { b.setAttribute('aria-disabled', 'true'); b.classList.add('unavailable'); }
      this.fillRow(b, it);
      b.addEventListener('focus', () => this.select(i));
      // A click on an Options category only chooses it; every other button, the title's modes included, does its job.
      b.addEventListener('click', () => { this.menuTouched = true; this.select(i); if (it.size !== 'cat') this.confirm(); });
      // Scrolling can put another row under a stationary pointer. Only actual mouse movement may select it, and the
      // pointer only points: it never changes the chosen category.
      b.addEventListener('mousemove', ev => {
        if ((!ev.movementX && !ev.movementY) || this.selected === i) return;
        events.emit('menuMove'); this.menuTouched = true;
        this.hovering = true; try { this.select(i); } finally { this.hovering = false; }
      });
      (title ? it.size === 'mode' ? list : late.$('menuFootActions')
        : at === 'foot' ? late.$('menuFootActions') : at === 'side' ? late.$('menuSide') : list).appendChild(b);
      this.menuButtons.push(b);
    });
    this.menuParty(!!s.party);
    if (layout === 'pause') { this.pauseKey = null; this.tickPause(); }
    this.showMenuHint();   // draws the Controls screen's list too
    if (!keepSelection) this.menuTouched = false;
    if (title) this.chooseMode(keepSelection && this.titleMode != null ? this.titleMode : s.focus);
    if (layout === 'options') this.chooseCategory(this.optionsCategory);
    this.select(keepSelection ? this.selected : s.focus ?? Math.max(0, s.items.findIndex(it => !it.disabled)), true);
    this.holdLine();
    if (screen === 'main' && typeof late.multiplayer !== 'undefined') late.multiplayer.peek();   // who is online right now
  },
  // A mode menu's party (PLAN S2b): the lobby's panel mirrored beside the low column, its heading and your row.
  // Story is played alone until friends can join it (PLAN S7), so it lists you alone.
  menuParty(show) {
    const box = late.$('menuParty'); box.hidden = !show; box.textContent = '';
    if (!show) return;
    box.innerHTML = '<div class="party-head"><h2>Party</h2></div><div class="party-row" data-self="true"><span class="party-name"></span><span class="party-role">Leader</span></div>';
    const name = typeof late.progress !== 'undefined' && late.progress.name;
    box.querySelector('.party-name').textContent = `${name || 'You'} (you)`;
  },
  // Where an entry sits off the title: Back (and any `size: 'foot'` entry) in the footer, Options' settings beside their
  // categories, everything else in the list.
  isBackItem(it) { return it.name === 'Back' && it.cue === 'menuBack'; },
  itemPlace(it) { return it.size === 'foot' || this.isBackItem(it) ? 'foot' : it.size === 'set' || it.size === 'bind' ? 'side' : 'list'; },
  // An Options setting's control (its `kind`): an Off/On pair, a value cycled in place (‹ value ›) or a slider with its
  // number. Each part takes a click; the keys and the pad change the focused setting with left and right.
  menuControl(it, i) {
    const v = document.createElement('span');
    v.className = 'v ' + { toggle: 'seg', cycle: 'cyc', slider: 'slide', bind: 'key', text: 'text' }[it.kind]; v.setAttribute('aria-hidden', 'true');
    if (it.kind === 'bind') return v;   // its key, written by fillRow
    if (it.kind === 'text') { v.appendChild(document.createElement('span')); return v; }
    const cur = () => this.menuItems[i];
    const part = (cls, text, fn) => {
      const p = document.createElement('span'); p.className = cls; p.textContent = text; v.appendChild(p);
      if (fn) p.addEventListener('click', ev => { ev.stopPropagation(); this.menuTouched = true; this.select(i); fn(ev); });
      return p;
    };
    if (it.kind === 'toggle') { part('off', 'Off', () => { if (cur().value) this.adjust(-1); }); part('on-side', 'On', () => { if (!cur().value) this.adjust(1); }); }
    else if (it.kind === 'cycle') { part('al', '‹', () => this.adjust(-1)); part('val', ''); part('ar', '›', () => this.adjust(1)); }
    else {
      const track = part('track', '', ev => {
        const r = track.getBoundingClientRect(), x = cur(), f = clamp((ev.clientX - r.left) / Math.max(1, r.width), 0, 1);
        const want = Math.round(x.min + f * (x.max - x.min)), step = x.step || 1, moves = Math.round((want - x.value) / step);
        if (moves) this.adjust(moves);
      });
      track.append(document.createElement('i'), document.createElement('b'));
      part('num', '');
    }
    return v;
  },
  // An entry's name, and a setting's control showing its value.
  fillRow(b, it) {
    b.querySelector('.n').textContent = it.name;
    const v = it.kind && b.querySelector('.v');
    if (!v) return;
    if (it.kind === 'bind') {   // a key of the Controls screen: its key, or what it waits for
      const s = late.BIND_SLOTS.find(x => x.id === it.slot), waiting = this.rebinding === it.slot;
      v.textContent = waiting ? this.rebindRefused ? 'Another key' : 'Press a key' : late.slotLabel(s);
      v.classList.toggle('waiting', waiting); b.classList.toggle('waiting', waiting);
      b.setAttribute('aria-label', waiting ? `${it.name}: press the new key, or Escape to keep ${late.slotLabel(s)}` : `${it.name}: ${late.slotLabel(s)}${it.note ? `. ${it.note}` : ''}`);
      return;
    }
    if (it.kind === 'toggle') { v.children[0].classList.toggle('on', !it.value); v.children[1].classList.toggle('on', !!it.value); }
    else if (it.kind === 'cycle') v.children[1].textContent = it.value;
    else if (it.kind === 'text') v.children[0].textContent = it.value;
    else {
      const f = `${((it.value - it.min) / (it.max - it.min) * 100).toFixed(1)}%`;
      v.querySelector('i').style.width = f; v.querySelector('b').style.left = f; v.querySelector('.num').textContent = it.value + (it.unit || '');
    }
    b.setAttribute('aria-label', `${it.name}: ${it.kind === 'toggle' ? it.value ? 'On' : 'Off' : it.value}`);
  },
  // Options' chosen category: its row is pressed and only its settings show.
  chooseCategory(id) {
    const items = this.menuItems || [], btns = this.menuButtons || [];
    if (!items.some(it => it.size === 'cat' && it.cat === id)) id = (items.find(it => it.size === 'cat') || {}).cat;
    this.optionsCategory = id;
    items.forEach((it, k) => {
      if (it.size === 'cat') btns[k].setAttribute('aria-pressed', String(it.cat === id));
      else if (it.size === 'set') btns[k].hidden = it.cat !== id;
    });
  },
  // Pause's right side: what the run, the level or the fight stands at. Online it is redrawn when a second turns over.
  pauseFacts() {
    const rows = [], mp = typeof late.multiplayer !== 'undefined' && late.multiplayer.active() ? late.multiplayer : null, r = mp && mp.rush;
    const clock = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec) % 60).padStart(2, '0')}`;
    if (r) rows.push(['Fight', String(r.fight)], ['Time', clock(r.clock), ` / par ${clock(r.par)}`, r.clock > r.par]);
    else if (this.kind === 'level' && this.level) rows.push(['Level', this.level.name]);
    else if (this.kind === 'arena' && this.duelId) {
      rows.push(['Fighting', [this.duelId, ...(this.duelPartners || [])].map(id => ENEMY_BY_ID[id].name).join(', ')]);
      if (this.practiceWon > 0 && this.enemies.some(e => e.isBoss())) rows.push(['Speed', `Fight ${this.practiceWon + 1}`, ` · ${rushPace(this.practiceWon).toFixed(2)}×`]);
    }
    if (mp && !mp.alone) rows.push(['Party', mp.info.players.map(p => p.name).join(', ')]);   // alone, the run holds and the party is you
    // The abilities held: each with its level, rarity and what it does (abilityHeldList, js/ability-cards.js).
    const held = (this.player && this.player.kit && this.player.kit.ids) || [];
    return { rows, held, note: mp && !mp.alone ? r ? 'The run goes on while this is open.' : 'The world goes on while this is open.' : '' };
  },
  tickPause() {
    if (this.screen !== 'pause' || this.mode !== 'pause') return;
    const mp = typeof late.multiplayer !== 'undefined' && late.multiplayer.active() ? late.multiplayer : null, r = mp && mp.rush;
    const key = (r ? r.fight * 1e5 + Math.floor(r.clock) : 0) + (mp ? mp.info.players.length * 1e9 : 0);   // a new second, or the party changed
    if (key === this.pauseKey) return;
    this.pauseKey = key;
    const side = late.$('menuSide'), f = this.pauseFacts();
    side.textContent = '';
    if (f.rows.length) {
      const dl = document.createElement('dl'); dl.className = 'menu-facts';
      for (const [label, value, extra, over] of f.rows) {
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = label; dd.textContent = value;
        if (extra) { const span = document.createElement('span'); span.textContent = extra; dd.appendChild(span); }
        if (over) dd.classList.add('over');
        dl.append(dt, dd);
      }
      side.appendChild(dl);
    }
    const held = late.abilityHeldList(f.held);
    if (held) { const h = document.createElement('h3'); h.className = 'menu-held-title'; h.textContent = 'Abilities'; side.append(h, held); }
    if (f.note) { const p = document.createElement('p'); p.className = 'menu-side-note'; p.textContent = f.note; side.appendChild(p); }
  },
  // The footer's keys follow the device used last, so this is redone when it changes: the hints on the right (with the
  // version on the title and in pause) and the key on Back.
  showMenuHint() {
    const s = this.screens()[this.screen], hint = late.$('menuHint'), layout = s.layout || 'list', pad = late.usingPad();
    for (const b of this.menuButtons || []) if (b.classList.contains('menu-back')) b.querySelector('.ui-key').textContent = pad ? late.keyLabel('PadB') : 'Esc';
    if (layout === 'controls') this.showControls();
    hint.classList.add('ui-hints'); hint.textContent = '';
    if (s.hint) { hint.textContent = s.hint; return; }
    // Controls on a pad has only Back, which shows its key; on a keyboard, Enter on a row waits for its new key.
    const keys = layout === 'controls' && pad ? [] : [[pad ? 'D-pad' : '↑ ↓', 'Move']];
    if (layout === 'options') keys.push(['← →', 'Change']);
    if (layout !== 'controls' || !pad) keys.push([pad ? late.keyLabel('PadA') : 'Enter', layout === 'controls' ? 'Change key' : 'Select']);
    if (layout === 'title' || layout === 'pause') keys.push(['', VERSION]);
    for (const [key, label] of keys) {
      const item = document.createElement('span'), cap = document.createElement('span');
      cap.className = 'ui-key'; cap.textContent = key; item.append(cap, label); hint.appendChild(item);
    }
    if (layout === 'title') this.titleKeys();
  },
  // The Controls screen, redrawn when the device or a key changes: the keys the player can change (rows in two columns,
  // each with its key), then the fixed controls (js/input.js controlRows) with a note where one needs it.
  showControls() {
    const side = late.$('menuSide'), list = document.createElement('dl');
    const online = typeof late.multiplayer !== 'undefined' && late.multiplayer.connected;
    let binds = side.querySelector('.menu-binds');
    if (!binds) { binds = document.createElement('div'); binds.className = 'menu-binds'; side.prepend(binds); }
    (this.menuItems || []).forEach((it, i) => {
      const b = this.menuButtons[i];
      if (it.kind !== 'bind' || !b) return;
      if (b.parentNode !== binds) binds.appendChild(b);
      this.fillRow(b, it);
    });
    // Filled down the first column, then the next: three columns on a wide screen, two on a narrow one, one on a phone.
    for (const n of [2, 3]) binds.style.setProperty(`--rows${n}`, Math.ceil(binds.children.length / n));
    list.className = 'menu-controls';
    const FIXED = ['Camera', 'Jump attack', 'Lobby', 'Restart', 'Game menu', 'Pause', 'Help'];
    for (const [name, keys, note] of late.controlRows(online).filter(r => FIXED.includes(r[0]))) {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = name;
      dd.textContent = late.keycap(keys).replace(/(^|\s)([a-z])(?=\s|$)/g, (m, a, b) => a + b.toUpperCase());   // "c / l" -> "C / L"
      if (note) { const span = document.createElement('span'); span.textContent = (keys ? ' ' : '') + note; dd.appendChild(span); }
      row.append(dt, dd); list.appendChild(row);
    }
    const old = side.querySelector('dl.menu-controls');
    if (old) old.replaceWith(list); else side.appendChild(list);
  },
  // Choosing a key's row waits for the new key (js/boot.js hands it to finishRebind); choosing it again lets it be.
  // A controller's buttons stay as they are.
  rebind(slot) {
    if (late.usingPad()) { if (this.rebinding) { this.rebinding = null; this.showControls(); } return; }   // a pad's buttons stay put
    this.rebinding = this.rebinding === slot ? null : slot; this.rebindRefused = false;
    this.showControls();
  },
  finishRebind(code) {
    if (code === 'Escape' || code === 'Enter' || code === 'NumpadEnter') { this.rebinding = null;   // Esc, or Enter again: keep the old key
      events.emit('menuBack'); this.showControls(); return; }
    if (!late.bindKey(this.rebinding, code)) { this.rebindRefused = true; this.showControls(); return; }   // R, F1...: still waiting
    this.rebinding = null; events.emit('menuConfirm');
    events.emit('device', { device: late.input.device });   // every key cap and line redraws from the new keys
  },
  // The leading mode (Boss Rush) shows the confirm key while it is selected.
  titleKeys() {
    if (this.screen !== 'main' || !this.menuButtons) return;
    const p = (this.menuItems || []).findIndex(x => x.lead), key = p >= 0 && this.menuButtons[p].querySelector('.ui-key');
    if (key) key.textContent = this.selected === p ? late.usingPad() ? late.keyLabel('PadA') : 'Enter' : '';
  },
  // One step of directional menu input (keys, D-pad or stick); 'next' and 'prev' (Tab) go through every entry in order.
  menuStep(dir) {
    const items = this.menuItems || [], it = items[this.selected], shown = i => !(this.menuButtons[i] && this.menuButtons[i].hidden);
    this.menuTouched = true;
    if (dir === 'next' || dir === 'prev') {
      const n = items.length, d = dir === 'next' ? 1 : -1;
      let to = this.selected;
      do to = (to + d + n) % n; while (!shown(to) && to !== this.selected);
      events.emit('menuMove'); this.select(to, true);
      return;
    }
    if (this.menuLayout === 'title' && it) {
      // Rows: each mode, then the footer's entries together.
      // Up and down go row to row (wrapping); left and right go along the footer.
      const rows = [];
      items.forEach((x, i) => { if (!shown(i)) return;
        const key = x.size === 'mode' ? `mode${i}` : x.size === 'update' ? 'foot' : x.size, row = rows.find(r => r.key === key);
        if (row) row.at.push(i); else rows.push({ key, at: [i] }); });
      const r = Math.max(0, rows.findIndex(row => row.at.includes(this.selected))), row = rows[r].at;
      const to = dir === 'down' || dir === 'up' ? rows[(r + (dir === 'down' ? 1 : -1) + rows.length) % rows.length].at[0]
        : row.length > 1 ? row[(row.indexOf(this.selected) + (dir === 'left' ? -1 : 1) + row.length) % row.length] : this.selected;
      if (to !== this.selected) { events.emit('menuMove'); this.select(to, true); }
      return;
    }
    // Every other screen has columns: the list, Options' settings beside it, and the footer as one row under both. Up
    // and down go along a column and pass through the footer at either end; left and right change a setting, go
    // between a category and its settings, or go along the footer.
    const place = i => this.itemPlace(items[i]), column = p => items.map((_, i) => i).filter(i => shown(i) && place(i) === p);
    const here = it ? place(this.selected) : 'list', col = column(here), k = col.indexOf(this.selected), foot = column('foot');
    let to = this.selected;
    if (dir === 'up' || dir === 'down') {
      const d = dir === 'down' ? 1 : -1;
      if (here === 'foot') { const back = column(this.lastColumn); if (back.length) to = back[d > 0 ? 0 : back.length - 1]; }
      else if (col[k + d] != null) to = col[k + d];
      else to = foot.length ? foot[0] : col[(k + d + col.length) % col.length];
    } else {
      const d = dir === 'left' ? -1 : 1;
      if (here === 'foot') to = col[(k + d + col.length) % col.length];
      else if (it && it.adjust) { if (!(it.kind === 'toggle' && (d > 0) === !!it.value)) this.adjust(d); return; }
      else if (it && it.size === 'cat' && d > 0) { this.chooseCategory(it.cat); const set = column('side'); if (set.length) to = set[0]; }
      else if (it && it.size === 'bind') {   // across the columns, as many as the screen shows
        const binds = document.querySelector('#menuSide .menu-binds'), cols = binds ? getComputedStyle(binds).gridTemplateColumns.split(' ').length : 1;
        to = cols > 1 ? col[k + d * Math.ceil(col.length / cols)] ?? this.selected : this.selected;
      }
      else if (here === 'side' && d < 0) to = items.findIndex(x => x.size === 'cat' && x.cat === this.optionsCategory);
    }
    if (here !== 'foot') this.lastColumn = here;
    if (to !== this.selected && to >= 0) { events.emit('menuMove'); this.select(to, true); }
  },
  select(i, focus = true) {
    const btns = this.menuButtons || [], n = btns.length, title = this.screen === 'main';
    this.selected = n ? (i + n) % n : 0;
    btns.forEach((b, k) => { b.classList.toggle('sel', k === this.selected); b.tabIndex = k === this.selected ? 0 : -1; });
    const cur = btns[this.selected];
    if (focus && cur && document.activeElement !== cur) cur.focus({ preventScroll: true });
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const it = (this.menuItems || [])[this.selected];
    if (it && it.size === 'cat' && !this.hovering) this.chooseCategory(it.cat);
    if (it && this.itemPlace(it) !== 'foot') this.lastColumn = this.itemPlace(it);
    if (title) { if (it && it.size === 'mode') this.chooseMode(this.selected); this.titleLine(); this.titleKeys(); }
    else late.$('menuDesc').textContent = this.descOf(it);
  },
  // The line under a menu's rows says only what the rows don't show: live state (an item's `info`: who is online, where
  // Continue resumes, a save that failed, crates to open, a new version) or a changelog entry, which is that screen's
  // text. No line explains a row (Aleix, 2026-12-03: "Why is there a subtext there though? ... avoid those annoying
  // subtitles and unnecessary texts").
  descOf(it) { return it && (it.info || this.screen === 'changelog') ? it.desc || '' : ''; },
  // The line keeps the height of the tallest one this screen can show (one line is the CSS's), so moving between rows
  // never moves the menu, even when a line wraps: a save that can't be written, a new version in a wide font.
  holdLine() {
    const el = late.$('menuDesc'), shown = el.textContent, title = this.menuLayout === 'title';
    el.style.minHeight = ''; el.textContent = '';
    const empty = el.offsetHeight;
    let tallest = 0;
    for (const it of this.menuItems || []) for (const text of [it.info && it.desc, title && it.line]) {
      if (!text) continue;
      el.textContent = text; tallest = Math.max(tallest, el.offsetHeight);
    }
    el.textContent = shown;
    if (tallest <= empty) return;
    const cs = getComputedStyle(el), edge = cs.boxSizing === 'border-box' ? 0
      : ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((n, k) => n + (parseFloat(cs[k]) || 0), 0);
    el.style.minHeight = `${tallest - edge}px`;
  },
  confirm() { const it = (this.menuItems || [])[this.selected]; if (!it || it.disabled) return; if (it.go) { events.emit(it.cue || 'menuConfirm'); it.go(); } else this.adjust(it.kind === 'toggle' ? 0 : 1); },
  adjust(d) {
    const it = this.menuItems[this.selected];
    if (!it || !it.adjust) return;
    it.adjust(d); late.saveSettings(); late.applySettings();
    events.emit('menuAdjust', { dir: d });
    // Only the values change: rewrite them in place (the list, its buttons and the selection stay).
    const items = this.screens()[this.screen].items, btns = this.menuButtons;
    this.menuItems = items;
    items.forEach((x, i) => { if (btns[i]) this.fillRow(btns[i], x); });
    late.$('menuDesc').textContent = this.descOf(items[this.selected]);
  },
  // Esc or pad B: pause resumes; on an Options setting it goes back to its category first; elsewhere one screen back.
  menuBack() {
    const s = this.screens()[this.screen], it = (this.menuItems || [])[this.selected];
    if (this.screen === 'pause') this.resume();
    else if (it && it.size === 'set') { events.emit('menuMove'); this.select(this.menuItems.findIndex(x => x.size === 'cat' && x.cat === this.optionsCategory), true); }
    else if (s.back) { events.emit('menuBack'); this.showMenu(s.back); }
  },
  // fromPointer: triggered by losing mouse capture rather than by the pause key.
  pause(fromPointer, fromFocus = false) {
    const online = typeof late.multiplayer !== 'undefined' && late.multiplayer.active();
    if (online && late.multiplayer.runIntroActive) return;
    if (fromPointer && online && (late.multiplayer.spectatorMode || late.multiplayer.abilityPending)) return;   // the ability pick freed the mouse
    if (this.mode !== 'play' || (!online && !this.player.alive())) return;   // online menus remain available while dead or spectating
    this.showMenu('pause');
    events.emit('pause');
  },
  resume() {
    if (this.graphicsLost) { this.showMenu('graphicsLost'); return; }   // nothing to play on until the GPU is back
    this.mode = 'play'; this.clearControls();
    late.$('menu').classList.add('hidden'); late.hud.root.classList.remove('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    events.emit('resume');
  },
  clearControls(all = false) {
    late.input.clear(all);
    if (typeof late.touch !== 'undefined') late.touch.releaseAll();   // fingers held on the touch controls count again only once lifted
    if (this.player) this.player.buffer = null;
  },
  enterPlay() {
    this.mode = 'play';
    late.$('menu').classList.add('hidden'); late.hud.root.classList.remove('hidden');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (this.graphicsLost) { this.graphicsInGame = true; this.showMenu('graphicsLost'); }   // a load that ends with no GPU holds there
  },
  // A duel. Most are fought in the arena; a test enemy can name a room level (`arena`) and starts for both sides there.
  // `won`: Practice's Speed, its bosses at Boss Rush's pace after that many fights won (0: their own pace).
  startFight(id, partners = [], won = 0) {
    const d = ENEMY_BY_ID[id];   // (PLAN R5, pass 500) a boss's own boss arena, else the sea wharf (js/data/rush.js duelArena)
    this.kind = 'arena'; this.duelId = id; this.duelPartners = partners; this.practiceWon = won;
    this.level = duelArena(d);
    late.hud.controlsTipsCounted = false;   // a new fight for the controls panel's count (js/hud.js)
    this.enterPlay(); this.reset(); this.showLoading(...this.duelCard(id, partners));
  },
  // Loading card for a duel, or for a group of opponents fought together. A Boss Rush fight's card names only its boss
  // ("Duel:" is Practice's word, PLAN R4).
  duelCard(id, partners = []) {
    const defs = [id, ...partners].map(i => ENEMY_BY_ID[i]), duel = typeof late.multiplayer !== 'undefined' && late.multiplayer.connected && late.multiplayer.info.session ? '' : 'Duel: ';
    return defs.length > 1 ? [`${duel}${defs.map(d => d.name).join(' & ')}`, `${defs.length} ${defs.every(isBossDef) ? 'bosses' : 'foes'} at once. Fight them together.`] : [`${duel}${defs[0].name}`, defs[0].description];
  },
  startLevel(id) {
    this.kind = 'level'; this.duelPartners = []; this.level = ALL_LEVELS.find(l => l.id === id); late.hud.controlsTipsCounted = false; this.enterPlay(); this.reset();
    this.showLoading(this.level.name, this.level.description);
  },
  // The level that follows this one: the level's own `next`.
  nextLevelId() {
    return this.level.next || null;
  },
  // The loading screen over a fresh level or duel: its name, a line about it, and the controller note. The world
  // waits behind it (boot.js steps nothing while `loading` > 0), then it fades.
  showLoading(name, tip) {
    late.$('loadName').textContent = name; late.$('loadTip').textContent = tip || ''; late.$('loadPadText').textContent = CONFIG.hud.text.controller;
    document.documentElement.style.setProperty('--load-fade', CONFIG.loading.fade + 's');
    late.$('loading').classList.add('show');
    const elapsed = this.loadStarted == null ? 0 : (performance.now() - this.loadStarted) / 1000;
    this.loading = Math.max(CONFIG.loading.readyTime, CONFIG.loading.time - elapsed);
    this.loadCalm = this.loadHeld = 0;   // tickLoading's settle
  },
  // The title card first, the work after: shows the loading screen (a level's name and line) and waits until it is on
  // screen before `fn` builds the level, so a long build never looks like a freeze. Under a hand-stepped clock (tests)
  // it runs at once. A second request while one is pending is dropped.
  loadingFirst(name, tip, fn) {
    if (this.pendingLoad) return;
    if (this.manualClock) { fn(); return; }
    this.pendingLoad = true; this.mode = 'loading'; late.input.clear();
    this.loadStarted = performance.now();
    late.$('loadName').textContent = name; late.$('loadTip').textContent = tip || ''; late.$('loadPadText').textContent = CONFIG.hud.text.controller;
    late.$('loading').classList.add('show'); late.$('menu').classList.add('hidden');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const build = () => {
        this.pendingLoad = false;
        // The build's textures bake in the background (js/textures.js); tickLoading holds the screen until they are in.
        try { if (typeof late.TEXLIB !== 'undefined') late.TEXLIB.deferred(fn); else fn(); } finally { this.loadStarted = null; }
      };
      // The models' packs still streaming in behind the title (src/main.ts): the card stays up until they are in.
      if (bakedReady()) build();
      else bakedLoad().then(build, e => { console.error(e); window.__bootError?.('The game did not load.\nReload the page, or check your connection.'); });
    }));
  },
  // What a level's loading screen says: its name and description.
  levelCard(id) {
    const L = ALL_LEVELS.find(l => l.id === id);
    return [L ? L.name : '', L ? L.description : ''];
  },
  tickLoading(dt) {
    if (this.loading <= 0) return;
    const S = CONFIG.loading.settle;
    this.loadCalm = dt <= S.frame ? (this.loadCalm || 0) + 1 : 0;   // frames in a row on time
    this.loading = Math.max(0, this.loading - dt);
    if (this.loading <= 0 && typeof late.TEXLIB !== 'undefined' && late.TEXLIB.waiting()) this.loading = 1e-3;   // textures still baking: hold
    // (pass 451) the new level's first full-size frames still long (the GPU's first sight of it): hold, CONFIG.loading.settle
    else if (this.loading <= 0 && this.loadCalm < S.frames && (this.loadHeld = (this.loadHeld || 0) + dt) < S.max) this.loading = 1e-3;
    if (this.loading <= 0) late.$('loading').classList.remove('show');
  },
  // R: instant on the death, win or level-complete screens; otherwise press twice.
  requestRestart() {
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.active()) { if (!late.multiplayer.alone) late.multiplayer.show(); return; }   // alone: Start over is in pause
    if (typeof late.storyRun !== 'undefined' && late.storyRun.active()) return;   // a campaign has no restart: death returns you to the bonfire
    if (!this.player.alive() || this.duelWon() || this.complete || this.restartArm > 0) { this.reset(); return; }
    this.restartArm = CONFIG.restartConfirmTime;
  },
});

