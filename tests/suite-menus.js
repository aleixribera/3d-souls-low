'use strict';
// ============================================================================
// The menus (PLAN S2b): their scenes drawn by id, their shape (one main action, four choices at most), title to menu and
// back by keys and the pad. Loaded after tests/suite.js (only with #dev): `await __arena.tests.run('Menus:')`.
// ============================================================================
(function () {
  const A = window.__arena, { Game } = A, { expect, test } = A.tests;
  const poll = gamepad.poll;   // the real one (sim.begin swaps it)
  // On the title with nothing in play, the clock running (the menus' scene draws only then); `fn` runs, then all is put back.
  async function onTitle(fn) {
    const manual = Game.manualClock, suspended = input.suspended, join = multiplayer.join;
    try {
      Game.manualClock = false; input.suspended = false; multiplayer.join = () => {};
      if (Game.player) Game.clearActors();   // a fight left by an earlier test
      Game.tickLoading(Infinity);   // and its loading card
      Game.showMenu('main'); lobbyScene.frame(1);
      return await fn();
    } finally { Game.manualClock = manual; input.suspended = suspended; multiplayer.join = join; Game.showMenu('main'); }
  }
  const draw = () => { for (let i = 0; i < 3; i++) lobbyScene.frame(0.1); };
  const pieces = id => { let n = 0; stage.group.traverse(o => { if (o.userData.prop === id) n++; }); return n; };

  // Aleix: "a new player model or a new barrel model instantly works in the menu without the agent needing to do anything".
  test('Menus: the scenes draw every piece by id, so a new barrel look and a new player model show with no menu work', () => onTitle(() => {
    draw();
    expect.ok(lobbyScene.scene === 'deck' && stage.id.startsWith('menu:deck'), `the title stands on the ship's deck (${lobbyScene.scene}, ${stage.id}; mode ${Game.mode}, loading ${Game.loading}, player ${!!Game.player}, hidden ${document.hidden}, turn ${!$('turnPhone') || $('turnPhone').hidden}, menu ${$('menu').className}, screen ${Game.screen})`);
    expect.ok(lobbyScene.model === PLAYER_DEF.look.model && lobbyScene.bodies === 1, `you stand there in the player's model (${lobbyScene.model}, ${lobbyScene.bodies} bodies)`);
    const want = MENU_SCENES.deck.pieces.filter(P => P.prop === 'barrel').length;
    expect.ok(want > 0 && pieces('barrel') === want, `every barrel of the scene is the 'barrel' prop (${pieces('barrel')} of ${want})`);
    // Swap both models, as a new Blender barrel and a new player model would: the menu draws the new ones.
    const barrel = PROP_LOOKS.barrel, model = PLAYER_DEF.look.model;
    const other = model === 'rogue' ? 'hollowSoldier' : 'rogue';   // any other figure's model
    let built = 0;
    try {
      PROP_LOOKS.barrel = g => { built++; g.add(new THREE.Mesh(new THREE.TetrahedronGeometry(0.4), new THREE.MeshBasicMaterial({ color: 0x00ff00 }))); };
      PLAYER_DEF.look.model = other;
      lobbyScene.rebuild(); draw();
      expect.ok(built === want, `the new barrel look drew every barrel (${built} of ${want})`);
      expect.ok(lobbyScene.model === other && lobbyScene.bodies === 1, `the new player model stands there (${lobbyScene.model}, wanted ${other})`);
      Game.showMenu('storyPick'); draw();
      expect.ok(lobbyScene.scene === 'harbour' && built > want, `the Story menu's harbour, built from the same ids (${lobbyScene.scene}, ${built - want} barrels)`);
    } finally { PROP_LOOKS.barrel = barrel; PLAYER_DEF.look.model = model; lobbyScene.rebuild(); }
  }));

  // The menus' shape (PLAN S2b): one main action each, four visible choices at most, the rest behind More.
  test('Menus: the title and Story menu show four choices at most, one main action, Back to the title', () => onTitle(() => {
    const visible = () => [...document.querySelectorAll('#menuList button')].filter(b => b.offsetParent);
    expect.ok(visible().length <= 4, `the title: ${visible().map(b => b.textContent).join(', ')}`);
    const story = Game.menuItems.findIndex(it => it.name === 'Story');
    Game.select(story); Game.confirm();
    expect.ok(Game.screen === 'storyPick' && Game.menuLayout === 'mode', `Story opens its own menu (${Game.screen}, ${Game.menuLayout})`);
    const primary = document.querySelectorAll('#menuList .ui-primary');
    expect.ok(primary.length === 1 && primary[0].classList.contains('sel'), `one main action, focused (${primary.length})`);
    expect.ok(visible().length <= 4 && !$('menuParty').hidden && /\(you\)/.test($('menuParty').textContent), `four choices at most and the party beside them (${visible().length}, ${$('menuParty').textContent})`);
    Game.menuBack();
    expect.ok(Game.screen === 'main' && $('menuParty').hidden, `Back returns to the title (${Game.screen})`);
  }));

  // The pad's path (the keys' and touch's: tools/menu-path.cjs): title, Story's menu, Back, Boss Rush, Story's main
  // action into play, pause, play.
  test('Menus: the pad walks the title to Story and back, to Boss Rush, and from Story into play, pause and back', () => onTitle(async () => {
    const read = gamepad.read, idle = { connected: true, buttons: PAD_BUTTONS.map(() => 0), axes: [0, 0, 0, 0] }, step = CONFIG.step;
    const press = code => {
      const buttons = PAD_BUTTONS.map(c => c === code ? 1 : 0);
      gamepad.read = () => ({ connected: true, buttons, axes: [0, 0, 0, 0] }); poll.call(gamepad, step);
      gamepad.read = () => idle; poll.call(gamepad, step);
    };
    const on = () => (Game.menuItems[Game.selected] || {}).name;
    const until = name => { for (let i = 0; i < 8 && on() !== name; i++) press('PadDown'); expect.ok(on() === name, `the pad reaches ${name} (${on()})`); };
    let joined = 0; multiplayer.join = () => { joined++; };
    const before = sparring.before; sparring.before = then => then();
    try {
      gamepad.release(); gamepad.neutralRequired = false; gamepad.read = () => idle;
      until('Story'); press('PadA');
      expect.ok(Game.screen === 'storyPick' && Game.menuItems[Game.selected].primary, `A opens Story's menu on its main action (${Game.screen}, ${on()})`);
      press('PadB'); expect.ok(Game.screen === 'main', `B returns to the title (${Game.screen})`);
      until('Boss Rush'); press('PadA'); expect.ok(joined === 1, 'A on Boss Rush opens its lobby');
      until('Story'); press('PadA'); press('PadA');
      for (let i = 0; i < 60 && (Game.pendingLoad || Game.mode !== 'play'); i++) { await new Promise(r => requestAnimationFrame(r)); Game.tickLoading(CONFIG.loading.time + 0.01); }
      if (typeof storyCutscene !== 'undefined' && storyCutscene.active) storyCutscene.stop();
      expect.ok(Game.mode === 'play' && !!Game.player, `A on the main action plays the Story (${Game.mode})`);
      // The menus' scene lets go when play takes its stage (pass 228): the fight blooms as the game does, its pause is plain.
      expect.ok(visuals.passes.bloom.threshold === CONFIG.VISUALS.bloom.threshold && !$('menu').classList.contains('scene') && !lobbyScene.active,
        `the scene let go of the bloom (${visuals.passes.bloom.threshold}) and the menu's look (${$('menu').className})`);
      press('PadStart'); expect.ok(Game.mode === 'pause' && Game.screen === 'pause', `Start pauses (${Game.mode})`);
      press('PadStart'); expect.ok(Game.mode === 'play', `and Start plays on (${Game.mode})`);
    } finally { gamepad.read = read; gamepad.release(); sparring.before = before; if (Game.player) Game.clearActors(); }
  }));
})();
