'use strict';
// Each direction's presentation, drawn as HTML over its own game frames (tools/style-boards.cjs): the title screen, the
// HUD in a fight, the Pillager Captain's villain intro. Mock-ups for the boards, not the game's UI: the words are the
// game's (its title, its menu, the Captain's name and his line in Corvel). Aleix's UI rules hold in all five: no
// centred hero, no card grids, no decorative gradients, no pill shapes, no cream page, no italic accents, no numbered
// labels, no decorative monospace, and a title stands alone (nothing over or under it).
const TITLE = 'Combat Arena 3D', MENU = ['Boss Rush', 'Story', 'Practice', 'More'], PICKED = 1;
const NAME = 'Pillager Captain', LINE = 'Everything that shines is mine!';
const BASE = `*{box-sizing:border-box;margin:0;padding:0}body{width:1280px;height:720px;overflow:hidden;position:relative;background:#000}
.bg{position:absolute;inset:0;background-size:cover;background-position:center}`;
const page = (css, body) => `<!doctype html><meta charset="utf-8"><style>${BASE}${css}</style>${body}`;
const bg = (url, extra = '') => `<div class="bg" style="background-image:url(${url});${extra}"></div>`;
const menu = (cls = '') => MENU.map((m, i) => `<li class="${i === PICKED ? 'on' : ''} ${cls}">${m}</li>`).join('');
const svgUrl = s => `url("data:image/svg+xml;utf8,${encodeURIComponent(s)}")`;

const UI = {
  // Today's menus (js/ui-theme.js): Palatino titles, Segoe UI text, the gold accent, a dark veil, square corners.
  boardc: {
    css: `.veil{position:absolute;background:#080a0cd6}
      h1{font:600 56px 'Palatino Linotype',Palatino,serif;color:#f2e6c8;letter-spacing:.5px}
      .menu{list-style:none;font:500 28px 'Palatino Linotype',serif;color:#d8cfbd}
      .menu li{padding:9px 0 9px 18px;border-left:3px solid transparent}.menu li.on{color:#d9b56b;border-left-color:#d9b56b;padding-left:26px}
      .hp{position:absolute;left:32px;top:30px;width:360px;height:14px;border:1px solid #000;background:#2a0d0b;box-shadow:0 0 0 1px #d9b56b66}
      .hp i{display:block;height:100%;width:72%;background:#b3261e}
      .st{position:absolute;left:32px;top:52px;display:flex;gap:5px}.st i{width:68px;height:3px;background:#f2efe6}.st i.off{background:#f2efe633}
      .fl{position:absolute;left:32px;top:66px;display:flex;gap:6px}.fl i{width:13px;height:18px;background:#e0902a;border:1px solid #2a1406;border-radius:3px 3px 5px 5px}.fl i.off{background:#3a2a1a}
      .boss{position:absolute;left:260px;right:260px;bottom:46px}.boss b{font:600 21px 'Palatino Linotype',serif;color:#f2e6c8;display:block;margin-bottom:6px}
      .boss div{height:9px;border:1px solid #000;background:#2a0d0b;box-shadow:0 0 0 1px #d9b56b55}.boss div i{display:block;height:100%;width:64%;background:#9e1f17}
      .band{position:absolute;left:0;right:0;bottom:70px;height:150px;background:#080a0cd0;border-top:1px solid #d9b56b}
      .band b{position:absolute;left:64px;top:34px;font:600 66px 'Palatino Linotype',serif;color:#d9b56b}
      .band q{position:absolute;right:64px;top:62px;font:400 24px 'Segoe UI',sans-serif;color:#e8e0cc;quotes:'\\201C' '\\201D'}`,
    title: f => page(UI.boardc.css, `${bg(f.title)}<div class="veil" style="left:0;top:0;bottom:0;width:560px"></div>
      <h1 style="position:absolute;left:60px;top:110px">${TITLE}</h1><ul class="menu" style="position:absolute;left:44px;top:280px">${menu()}</ul>`),
    hud: f => page(UI.boardc.css, `${bg(f.hud)}<div class="hp"><i></i></div><div class="st"><i></i><i></i><i class="off"></i></div>
      <div class="fl"><i></i><i class="off"></i></div><div class="boss"><b>${NAME}</b><div><i></i></div></div>`),
    intro: f => page(UI.boardc.css, `${bg(f.intro)}<div class="band"><b>${NAME}</b><q>${LINE}</q></div>`),
  },
  // Deep teal and coral on a sunny day: rounded-corner tags (never pills), a swallowtail ribbon, a speech balloon.
  tradewind: {
    css: `.rib{position:absolute;padding:14px 70px 16px 34px;background:#ff7a59;color:#fff;font:900 54px 'Segoe UI Black','Segoe UI',sans-serif;
        clip-path:polygon(0 0,100% 0,calc(100% - 34px) 50%,100% 100%,0 100%);text-shadow:0 3px 0 #c4482e}
      .rib.under{background:#0b4f5c;color:transparent;text-shadow:none}
      .tags{position:absolute;list-style:none;display:flex;flex-direction:column;gap:8px}
      .tags li{width:250px;padding:10px 18px;border-radius:6px;background:#0b4f5ce8;color:#f4fffd;font:600 25px 'Segoe UI Semibold','Segoe UI',sans-serif;position:relative}
      .tags li.on{background:#ffd75e;color:#083a44;font-weight:800}.tags li.on::before{content:'';position:absolute;left:-22px;top:15px;border:11px solid transparent;border-left:14px solid #ff7a59}
      .plate{position:absolute;left:24px;top:22px;padding:12px 14px;border-radius:10px;background:#0b4f5cd9;display:grid;grid-template-columns:auto auto;gap:8px 14px;align-items:center}
      .bar{width:330px;height:18px;border-radius:5px;background:#083a44;overflow:hidden;border:2px solid #f4fffd}.bar i{display:block;height:100%;width:72%;background:#ff7a59}
      .st{display:flex;gap:5px}.st i{width:60px;height:6px;border-radius:3px;background:#ffd75e}.st i.off{background:#ffd75e44}
      .fl{display:flex;gap:8px;grid-row:span 2}.fl i{width:22px;height:30px;border-radius:9px 9px 11px 11px;background:#ff7a59;border:3px solid #f4fffd;position:relative}
      .fl i::before{content:'';position:absolute;left:4px;top:-9px;width:8px;height:7px;background:#f4fffd;border-radius:2px}.fl i.off{background:#083a44}
      .bossr{position:absolute;right:24px;top:22px;text-align:right}.bossr .rib{position:relative;font-size:27px;padding:8px 26px 10px 46px;clip-path:polygon(0 0,100% 0,100% 100%,0 100%,22px 50%);text-shadow:0 2px 0 #c4482e}
      .bossr .bar{width:440px;margin-top:8px;height:14px}.bossr .bar i{width:64%;background:#ffd75e}
      .balloon{position:absolute;background:#fff;border:4px solid #0b4f5c;border-radius:36px;padding:20px 30px;font:900 27px 'Segoe UI Black',sans-serif;color:#0b4f5c}
      .balloon::after{content:'';position:absolute;left:58px;bottom:-30px;border:15px solid transparent;border-top:24px solid #0b4f5c}`,
    title: f => page(UI.tradewind.css, `${bg(f.title)}
      <div class="rib under" style="left:52px;top:70px;transform:rotate(-3deg)">${TITLE}</div><div class="rib" style="left:40px;top:58px;transform:rotate(-3deg)">${TITLE}</div>
      <ul class="tags" style="left:72px;bottom:70px">${menu()}</ul>`),
    hud: f => page(UI.tradewind.css, `${bg(f.hud)}<div class="plate"><div class="bar"><i></i></div><div class="fl"><i></i><i class="off"></i></div>
      <div class="st"><i></i><i></i><i class="off"></i></div></div>
      <div class="bossr"><div class="rib">${NAME}</div><div class="bar"><i></i></div></div>`),
    intro: f => page(UI.tradewind.css, `${bg(f.intro)}
      <div class="rib under" style="left:56px;top:520px;font-size:72px;transform:rotate(-4deg)">${NAME}</div>
      <div class="rib" style="left:40px;top:506px;font-size:72px;background:#0b4f5c;text-shadow:0 4px 0 #062a32;transform:rotate(-4deg)">${NAME}</div>
      <div class="balloon" style="left:740px;top:60px">${LINE}</div>`),
  },
  // Navy, white and signal yellow: condensed type, parallelogram slabs, letterbox and a diagonal cut for the villain.
  sakuga: {
    css: `.cond{font-family:Bahnschrift,'Arial Narrow',sans-serif;font-stretch:condensed;font-weight:700;text-transform:uppercase}
      h1{position:absolute;left:56px;bottom:60px;font-size:104px;line-height:.86;color:#fff;letter-spacing:1px;paint-order:stroke;-webkit-text-stroke:10px #0e1630}
      .slabs{position:absolute;right:56px;top:200px;list-style:none;display:flex;flex-direction:column;align-items:flex-end;gap:10px}
      .slabs li{transform:skewX(-14deg);background:#0e1630e6;color:#fff;font-size:30px;padding:8px 34px;min-width:250px;text-align:right;border-right:6px solid #fff}
      .slabs li span{display:inline-block;transform:skewX(14deg)}.slabs li.on{background:#ffd21f;color:#0e1630;min-width:330px;border-right-color:#e8302a}
      .hp{position:absolute;left:40px;top:30px;width:400px;height:20px;transform:skewX(-18deg);background:#0e1630;border:3px solid #fff}
      .hp i{position:absolute;left:0;top:0;bottom:0;width:72%;background:#fff}.hp u{position:absolute;left:72%;top:0;bottom:0;width:9%;background:#ffd21f}
      .st{position:absolute;left:44px;top:60px;display:flex;gap:4px;transform:skewX(-18deg)}.st i{width:80px;height:6px;background:#ffd21f}.st i.off{background:#0e1630;outline:2px solid #ffd21f66}
      .fl{position:absolute;left:330px;top:58px;display:flex;gap:6px}.fl i{width:22px;height:22px;transform:skewX(-18deg);background:#ffd21f;border:3px solid #0e1630}.fl i.off{background:#0e1630;border-color:#ffd21f}
      .boss{position:absolute;left:150px;right:150px;bottom:44px}.boss b{display:block;color:#fff;font-size:30px;margin:0 0 4px 6px;paint-order:stroke;-webkit-text-stroke:6px #0e1630}
      .boss div{height:16px;transform:skewX(-18deg);background:#0e1630;border:3px solid #fff;position:relative}.boss div i{position:absolute;inset:0 36% 0 0;background:#e8302a}
      .lb{position:absolute;left:0;right:0;height:92px;background:#05070f}
      .cut{position:absolute;left:-60px;right:-60px;top:478px;height:124px;background:#fff;transform:rotate(-9deg);box-shadow:0 0 0 10px #ffd21f}
      .cut b{position:absolute;left:120px;top:4px;font-size:112px;line-height:1;color:#0e1630}
      .say{position:absolute;left:0;right:0;bottom:30px;text-align:center;font:600 28px 'Segoe UI',sans-serif;color:#fff}`,
    title: f => page(UI.sakuga.css, `${bg(f.title)}<h1 class="cond">Combat<br>Arena 3D</h1><ul class="slabs cond">${MENU.map((m, i) => `<li class="${i === PICKED ? 'on' : ''}"><span>${m}</span></li>`).join('')}</ul>`),
    hud: f => page(UI.sakuga.css, `${bg(f.hud)}<div class="hp"><i></i><u></u></div><div class="st"><i></i><i></i><i class="off"></i></div>
      <div class="fl"><i></i><i class="off"></i></div><div class="boss cond"><b>${NAME}</b><div><i></i></div></div>`),
    intro: f => page(UI.sakuga.css, `${bg(f.intro, 'background-position:center 38%')}<div class="lb" style="top:0"></div><div class="lb" style="bottom:0"></div>
      <div class="cut"><b class="cond">${NAME}</b></div><div class="say">${LINE}</div>`),
  },
  // A manga page: panel borders and gutters, brush-roughened Impact, hand-lettered balloons, a red seal for the pick.
  inktone: {
    css: `.rough{filter:url(#rough)}.panel{position:absolute;border:4px solid #000;outline:9px solid #fff;overflow:hidden;background-size:cover}
      h1{position:absolute;left:52px;top:44px;font:400 92px Impact,sans-serif;color:#000;letter-spacing:1px;paint-order:stroke;-webkit-text-stroke:12px #fff;transform:rotate(-2deg)}
      .boxes{position:absolute;left:60px;top:250px;list-style:none;display:flex;flex-direction:column;gap:14px}
      .boxes li{font:700 30px 'Ink Free','Segoe Print',sans-serif;background:#fff;border:3px solid #000;padding:6px 22px;width:230px;position:relative}
      .boxes li:nth-child(odd){transform:rotate(-1.2deg)}.boxes li:nth-child(even){transform:rotate(1deg)}
      .boxes li.on{background:#000;color:#fff}.boxes li.on::before{content:'';position:absolute;left:-34px;top:12px;width:22px;height:22px;background:#d02a20;border:3px solid #000;transform:rotate(8deg)}
      .hp{position:absolute;left:34px;top:30px;width:380px;height:22px;border:4px solid #000;background:#fff;outline:3px solid #fff}.hp i{display:block;height:100%;width:72%;background:#d02a20;border-right:4px solid #000}
      .st{position:absolute;left:34px;top:64px;display:flex;gap:7px}.st i{width:20px;height:20px;border:3px solid #000;background:#000;outline:2px solid #fff}.st i.off{background:#fff}
      .fl{position:absolute;left:130px;top:60px;display:flex;gap:8px}.fl i{width:18px;height:26px;border:3px solid #000;border-radius:3px 3px 7px 7px;background:#d02a20;outline:2px solid #fff}.fl i.off{background:#fff}
      .boss{position:absolute;left:180px;right:180px;bottom:40px}.boss b{display:block;font:400 40px Impact,sans-serif;color:#000;paint-order:stroke;-webkit-text-stroke:8px #fff;margin-bottom:4px}
      .boss div{height:18px;border:4px solid #000;background:#fff;outline:3px solid #fff}.boss div i{display:block;height:100%;width:64%;background:#000}
      .name{position:absolute;font:400 104px Impact,sans-serif;color:#000;line-height:.9;paint-order:stroke;-webkit-text-stroke:14px #fff}
      .balloon{position:absolute;background:#fff;border:4px solid #000;border-radius:50%;padding:34px 40px;font:700 30px 'Ink Free','Segoe Print',sans-serif;text-align:center;width:330px}
      .balloon::after{content:'';position:absolute;left:250px;bottom:-34px;border:14px solid transparent;border-top:40px solid #000;transform:rotate(-24deg)}`,
    defs: `<svg width="0" height="0" style="position:absolute"><filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter></svg>`,
    title: f => page(UI.inktone.css, `${UI.inktone.defs}${bg(f.title)}<h1 class="rough">${TITLE}</h1><ul class="boxes">${menu()}</ul>`),
    hud: f => page(UI.inktone.css, `${UI.inktone.defs}${bg(f.hud)}<div class="hp"><i></i></div><div class="st"><i></i><i></i><i class="off"></i></div>
      <div class="fl"><i></i><i class="off"></i></div><div class="boss"><b class="rough">${NAME}</b><div><i></i></div></div>`),
    // Three panels cut from the intro's frame: him whole, his face, the bill; a white page round them.
    intro: f => page(UI.inktone.css + 'body{background:#fff}', `${UI.inktone.defs}
      <div class="panel" style="left:16px;top:16px;width:690px;height:688px;clip-path:polygon(0 0,100% 0,88% 100%,0 100%);background-image:url(${f.intro});background-size:1280px 720px;background-position:-300px -20px"></div>
      <div class="panel" style="left:640px;top:16px;width:624px;height:330px;clip-path:polygon(10% 0,100% 0,100% 100%,4% 100%);background-image:url(${f.intro});background-size:2816px 1584px;background-position:-1118px -470px"></div>
      <div class="panel" style="left:606px;top:362px;width:658px;height:342px;clip-path:polygon(5% 0,100% 0,100% 100%,0 100%);background-image:url(${f.hud});background-size:1280px 720px;background-position:-311px -30px"></div>
      <div class="name rough" style="left:44px;top:520px">PILLAGER<br>CAPTAIN</div>
      <div class="balloon" style="left:880px;top:400px">${LINE}</div>`),
  },
  // Stickers: thick ink outlines and hard offset shadows, tilted slabs, a tape strip, halftone dots, a lettered burst.
  pop: {
    css: `.stk{position:absolute;border:5px solid #101020;box-shadow:7px 7px 0 #101020;font:400 44px Impact,'Arial Black',sans-serif;color:#101020;padding:2px 20px 4px;text-transform:uppercase}
      .list{position:absolute;right:70px;top:210px;list-style:none;display:flex;flex-direction:column;align-items:flex-end;gap:16px}
      .list li{border:4px solid #101020;box-shadow:5px 5px 0 #101020;background:#fff;font:400 32px Impact,sans-serif;color:#101020;padding:2px 22px 4px;text-transform:uppercase}
      .list li:nth-child(odd){transform:rotate(2deg)}.list li:nth-child(even){transform:rotate(-2deg)}
      .list li.on{background:#ff3d9a;color:#fff;box-shadow:8px 8px 0 #101020;transform:rotate(-4deg) scale(1.12)}
      .dots{background-image:${svgUrl("<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'><circle cx='5' cy='5' r='2.3' fill='#101020' fill-opacity='0.28'/></svg>")}}
      .hp{position:absolute;left:30px;top:30px;width:390px;height:30px;border:5px solid #101020;box-shadow:6px 6px 0 #101020;background:#fff;transform:rotate(-1.5deg)}
      .hp i{position:absolute;left:0;top:0;bottom:0;width:72%;background-color:#ff3d9a}
      .st{position:absolute;left:36px;top:76px;display:flex;gap:6px;transform:rotate(-1.5deg)}.st i{width:56px;height:12px;background:#ffe02a;border:3px solid #101020}.st i.off{background:#fff}
      .fl{position:absolute;left:230px;top:72px;display:flex;gap:10px}.fl i{width:28px;height:28px;border-radius:50%;background:#2ad8f0;border:4px solid #101020;box-shadow:3px 3px 0 #101020}.fl i.off{background:#fff}
      .tape{position:absolute;right:40px;top:28px;width:520px;padding:10px 30px 14px;background:#ffe02ae0;transform:rotate(2deg);
        clip-path:polygon(0 8%,3% 0,6% 9%,9% 1%,12% 8%,100% 0,97% 50%,100% 100%,94% 92%,91% 100%,88% 92%,0 100%,3% 50%)}
      .tape b{font:400 34px Impact,sans-serif;color:#101020;text-transform:uppercase;display:block}
      .tape div{height:16px;border:4px solid #101020;background:#fff;margin-top:6px;position:relative}.tape div i{position:absolute;left:0;top:0;bottom:0;width:64%;background:#101020}
      .burst{position:absolute;background:#ffe02a;clip-path:polygon(50% 0,58% 22%,80% 6%,74% 30%,100% 28%,80% 46%,100% 62%,74% 64%,84% 92%,60% 74%,50% 100%,40% 74%,16% 92%,26% 64%,0 62%,20% 46%,0 28%,26% 30%,20% 6%,42% 22%)}
      .name{position:absolute;font:400 92px Impact,sans-serif;color:#fff;line-height:.92;text-transform:uppercase;paint-order:stroke;-webkit-text-stroke:14px #101020;text-shadow:8px 8px 0 #ff3d9a}
      .cap{position:absolute;background:#ffe02a;border:5px solid #101020;box-shadow:7px 7px 0 #101020;padding:12px 22px;font:400 30px Impact,sans-serif;color:#101020;transform:rotate(-2deg)}`,
    title: f => page(UI.pop.css, `${bg(f.title)}
      <div class="stk" style="left:56px;top:56px;background:#ffe02a;font-size:76px;transform:rotate(-4deg)">Combat</div>
      <div class="stk" style="left:120px;top:160px;background:#ff3d9a;color:#fff;font-size:76px;transform:rotate(2deg)">Arena</div>
      <div class="stk" style="left:390px;top:150px;background:#2ad8f0;font-size:76px;transform:rotate(-9deg)">3D</div>
      <ul class="list">${menu()}</ul>`),
    hud: f => page(UI.pop.css, `${bg(f.hud)}<div class="hp"><i class="dots"></i></div><div class="st"><i></i><i></i><i class="off"></i></div>
      <div class="fl"><i></i><i class="off"></i></div><div class="tape"><b>${NAME}</b><div><i></i></div></div>`),
    intro: f => page(UI.pop.css, `${bg(f.intro)}<div class="dots" style="position:absolute;right:0;top:0;width:420px;height:300px;opacity:.9"></div>
      <div class="burst" style="left:-40px;top:400px;width:620px;height:380px"></div>
      <div class="name" style="left:40px;top:470px;transform:rotate(-5deg)">Pillager<br>Captain</div>
      <div class="cap" style="left:760px;top:70px">${LINE}</div>`),
  },
};
module.exports = { UI };
