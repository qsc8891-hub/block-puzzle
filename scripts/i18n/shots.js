// 말마다 화면을 훑어 보는 점검 도구 (개발 서버에서만, 게임에는 안 들어감).
//  브라우저에서 http://localhost:5281/?lang=de 를 열고 콘솔에:  await (await import('/scripts/i18n/shots.js')).run()
//  → 화면들을 한 장에 모아 보여 주고, 글자가 많이 작아졌거나 화면 밖으로 나간 글을 돌려준다. (지금 저장은 끝나면 되돌림)
const mod = async (re) => import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => re.test(n)));

export async function run({ only = null, cols = 6, w = 300 } = {}) {
  const game = window.__game;
  const { Save } = await mod(/src\/save\.js/);
  const E = await mod(/src\/game\/economy\.js/);
  const D = await mod(/src\/ui\/dialogs\.js/);
  const { LEVELS } = await mod(/src\/scenes\/GameScene\.js/);
  game.sound.mute = true;
  const bak = JSON.stringify(Save.data);
  Save.onWritten = null;
  const write = Save.write;
  Save.write = () => {};
  const adv = (ms) => {
    let t = performance.now();
    for (let i = 0; i < ms / 16; i++) game.step((t += 16), 16);
  };
  const wait = async (ms) => {
    for (let i = 0; i < ms / 60; i++) {
      adv(60);
      await new Promise((r) => setTimeout(r, 6));
    }
  };
  const set = (o) => Object.assign(Save.data, { cleared: 45, coins: 12345, hearts: 3, heartAt: Date.now() - 60000, winStreak: 2, sound: false, music: false, attendLast: '', attendCount: 2, dailyDone: '', adCounts: {}, boosters: {}, granted: Object.fromEntries(Object.keys(E.BOOSTERS).map((k) => [k, true])), themesOwned: [], theme: 'sky' }, o);
  const map = async (tab, o = {}) => {
    set(o);
    game.scene.getScenes(true)[0].scene.start('map', { tab });
    await wait(700);
    return game.scene.getScene('map');
  };
  const play = async (id, mode = 'level') => {
    set({ cleared: id - 1 });
    game.scene.getScenes(true)[0].scene.start('game', { mode, levelId: id });
    await wait(3200);
    return game.scene.getScene('game');
  };
  const lv = (id) => LEVELS.find((l) => l.id === id);
  const start = (id, o) => async () => D.showLevelStart(await map('map', { cleared: id - 1, ...o }), lv(id), () => {});
  const SHOTS = {
    map: () => map('map'),
    settings: async () => (await map('map')).showSettings(),
    language: async () => (await map('map')).showLanguages(),
    classic: () => map('classic'),
    classicLocked: () => map('classic', { cleared: 0 }),
    event: () => map('event'),
    eventDone: async () => map('event', { cleared: 3, winStreak: 0, dailyDone: new Date().toLocaleDateString('sv'), attendLast: new Date().toLocaleDateString('sv') }),
    shop: () => map('shop', { cleared: 20 }),
    theme: () => map('theme', { cleared: 21 }),
    buyTheme: async () => { const m = await map('theme'); const T = await mod(/src\/game\/theme\.js/); m.buyTheme(T.THEMES.find((t) => t.unlock.coins)); },
    start1: start(1), start3: start(3), start11: start(11, { winStreak: 5 }), start21: start(21), start31: start(31), start41: start(41), start51: start(51), start61: start(61), start71: start(71),
    ...Object.fromEntries(Object.keys(E.BOOSTERS).map((id) => ['buy_' + id, async () => D.showBuyBooster(await map('shop'), id)])),
    hearts: async () => D.showHearts(await map('map')),
    newBooster: async () => D.showNewBoosters(await map('map'), ['small']),
    reward: async () => D.showReward(await map('map'), '보물 상자!', { coins: 300, boosters: { hammer: 1, undo: 2 } }, null, 'chest', { double: { left: 1, onAd() {} } }),
    askNotify: async () => { const m = await map('map', { notify: null }); m.askNotify(true); },
    guide1: () => play(1),
    game: async () => { const g = await play(51); g.comboText({ lines: 4, streak: 3 }); await wait(260); },
    hammer: async () => { const g = await play(35); g.enterTarget('hammer'); },
    line: async () => { const g = await play(35); g.enterTarget('line', 'row'); },
    pause: async () => (await play(35)).showPause(),
    quit: async () => { const g = await play(35); g.pg.placedCount = 1; g.askQuit(); },
    loseMoves: async () => { const g = await play(44); g.pg.status = 'lost'; g.onLose('moves'); },
    loseTimer: async () => { const g = await play(51); g.pg.status = 'lost'; g.onLose('timer'); },
    loseSpace: async () => { const g = await play(3); g.pg.status = 'lost'; g.onLose('space'); },
    fail: async () => { const g = await play(44); Save.data.sameHint = 99; g.giveUp(); },
    leaveRun: async () => { const g = await play(20, 'classic'); g.pg.placedCount = 9; g.askQuit(); },
    bombTip: async () => { const g = await play(44); Save.data.bombHint = 0; g.showBombTip(); },
    // 이긴 창에 '새로 열렸어요'가 있을 때 (보물 상자 창은 건너뜀)
    ...Object.fromEntries([['winClassic', 10], ['winTheme', 20], ['winLast', 80]].map(([n, id]) => [n, async () => { const g = await play(id), ch = E.ECO.chest, every = ch.every; ch.every = 999; g.pg.status = 'won'; g.onWin(); ch.every = every; await wait(5000); }])),
    winAgain: async () => { const g = await play(12); Save.data.cleared = 45; g.pg.status = 'won'; g.onWin(); await wait(3000); },
    start8: start(8, { winStreak: 0 }), eventFirst: async () => map('event', { cleared: 2, winStreak: 0 }), heartsSome: async () => D.showHearts(await map('map')), buyInGame: async () => D.showBuyBooster(await play(35), 'hammer'),
    failHint: async () => { const g = await play(44); Save.data.sameHint = 0; g.giveUp(); }, // '다시 해도 같은 블록' 안내가 있을 때
    dailyFailHint: async () => { const g = await play(46, 'daily'); Save.data.sameHint = 0; g.giveUp(); },
    win: async () => { const g = await play(44); g.pg.status = 'won'; g.onWin(); await wait(5000); },
    classicGame: () => play(20, 'classic'),
    classicEnd: async () => { const g = await play(20, 'classic'); g.pg.status = 'lost'; g.onLose('space'); },
    toast: async () => { const m = await map('map'); (await mod(/src\/ui\/kit\.js/)).toast(m, '지금은 광고가 없어요. 잠시 뒤에 다시 해 주세요'); },
  };
  const names = Object.keys(SHOTS).filter((n) => !only || only.includes(n));
  const cv = game.canvas, h = Math.round((w * cv.height) / cv.width);
  const sheet = document.createElement('canvas');
  sheet.width = cols * w;
  sheet.height = Math.ceil(names.length / cols) * (h + 16);
  const ctx = sheet.getContext('2d');
  ctx.font = '12px sans-serif';
  const bad = [];
  let k = 0;
  for (const n of names) {
    try {
      await SHOTS[n]();
      await wait(900);
      const im = await new Promise((r) => { game.renderer.snapshot(r); adv(32); });
      const x = (k % cols) * w, y = Math.floor(k / cols) * (h + 16);
      ctx.drawImage(im, x, y + 16, w - 4, h);
      ctx.fillStyle = '#fff';
      ctx.fillText(n, x + 4, y + 12);
      const sc = game.scene.getScenes(true)[0];
      const texts = [];
      const walk = (o) => {
        if (!o.visible || o.alpha === 0) return;
        if (o.list) return o.list.forEach(walk);
        if (o.type !== 'Text' || !o.text) return;
        const b = o.getBounds();
        if (b.left < -2 || b.right > 542) bad.push(`${n}: 화면 밖 "${o.text}"`);
        texts.push([o, b]);
        const fs = parseFloat(o.style.fontSize);
        if (o.fullSize && fs < o.fullSize * 0.68) bad.push(`${n}: ${Math.round((fs / o.fullSize) * 100)}%로 작아짐 "${o.text}"`);
        if (fs < 11.5) bad.push(`${n}: 글씨 ${fs}px "${o.text}"`);
      };
      sc.children.list.forEach(walk);
      // 같은 칸(부모) 안에서 글끼리 겹침
      texts.forEach(([a, p], i) => texts.slice(i + 1).forEach(([b, q]) => {
        if (a.parentContainer !== b.parentContainer) return;
        const ox = Math.min(p.right, q.right) - Math.max(p.left, q.left), oy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
        if (ox > 4 && oy > 8) bad.push(`${n}: 겹침 "${a.text}" ↔ "${b.text}"`);
      }));
    } catch (e) {
      bad.push(`${n}: 오류 ${e.message}`);
    }
    k++;
  }
  Save.data = JSON.parse(bak);
  Save.write = write;
  document.getElementById('i18n-sheet')?.remove();
  sheet.id = 'i18n-sheet';
  sheet.style.cssText = 'position:fixed;left:0;top:0;z-index:99;background:#222';
  document.body.appendChild(sheet);
  return { size: [sheet.width, sheet.height], missing: window.__i18nMissing(), bad: [...new Set(bad)] };
}
