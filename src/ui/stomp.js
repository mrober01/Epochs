// Dino Stomp: the city builder, the buttons and numbers while you play, hints, sounds, and the end screen. No game rules: it only sends commands.
import { Sim } from '../sim/sim.js';
import { AGES } from '../sim/data.js';
import { stompCfg, mult, flat, growth, metres, STOMP, SIZES, ARMY, KINDS, NAMES, FIRE_AT, CD } from '../sim/stomp.js';
import { SKINS } from '../render/dino.js';
import { play, mood } from '../audio.js';
import { $ } from './hud.js';
const touch = matchMedia('(pointer: coarse)').matches, R = n => Math.random() * n | 0, one = L => L[R(L.length)];
const ERAS = ['🛖', '🏰', '🎩', '🏭', '🏙️', '💻', '⚛️', '🛸'], LANDS = { temperate: ['🌳', 'Green'], autumn: ['🍂', 'Autumn'], desert: ['🏜️', 'Desert'], arctic: ['❄️', 'Snow'], mars: ['🔴', 'Mars'] }, TIMES = { day: ['☀️', 'Day', .4], sunset: ['🌇', 'Sunset', .74], night: ['🌙', 'Night', .93], dawn: ['🌅', 'Dawn', .272] };
const TYPES = { mix: ['🏘️', 'Mixed'], homes: ['🏡', 'Homes'], centre: ['🏦', 'City centre'], works: ['🏭', 'Factories'], fort: ['🏯', 'Fortress'], fun: ['🎡', 'Funfair'] }, ARMIES = ['🕊️', '🪖', '🔥'], SCALE = ['▫️', '◻️', '⬜'];
const RANKS = [[0, 'Sleepy lizard', '🦎'], [15000, 'Garden pest', '🐊'], [50000, 'Bad neighbour', '🦕'], [120000, 'City crusher', '🦖'], [250000, 'King of the monsters', '👑'], [400000, 'Extinction event', '☄️']], rank = s => RANKS.filter(r => s >= r[0]).pop();
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch { } };
export const stompBest = () => +get('epochs.best.stomp', 0) || 0;
const FIRST = { era: 4, land: 'temperate', kind: 'mix', size: 1, time: 'day', army: 1, skin: 'green' };

export class StompUI {
  constructor(G) { this.G = G; this.o = this.clean(get('epochs.stomp', {})); this.seed = 1 + R(1e6); this.used = {}; this.h = {}; this.shown = 0; this.quiet = 0; this.fast = 1; this.fastT = 0; }
  clean(o) { const q = { ...FIRST, ...(o && typeof o === 'object' ? o : {}) }; if (!(q.era >= 0 && q.era < 8)) q.era = 4; if (!LANDS[q.land]) q.land = 'temperate'; if (!KINDS[q.kind]) q.kind = 'mix'; if (!SIZES[q.size]) q.size = 1; if (!TIMES[q.time]) q.time = 'day'; if (!ARMY[q.army]) q.army = 1; if (!SKINS[q.skin]) q.skin = 'green'; return q; }
  cfg() { const o = this.o; return { ...stompCfg(o.era, o.land, this.seed, { size: o.size, kind: o.kind, army: o.army }), skin: o.skin }; }
  light() { const v = this.G.view; v.opts.tod = 'cycle'; v.opts.dayLen = 1e9; v.tod = TIMES[this.o.time][2]; } // the time of day you chose stays for the whole round
  off() { const G = this.G, s = G.settings; G.view.opts.tod = s.tod; G.view.opts.dayLen = s.dayLen; G.view.cam.tilt = s.tilt; G.view.free = 0; clearTimeout(this.wait); this.fast = 1; }

  // ---- build your city: the real city stands behind the buttons and changes with every tap
  build() { this.G.playing = false; this.G.ui.el.innerHTML = ''; this.show(); this.draw(); }
  show() {
    const G = this.G; G.cine.stop(); G.sim = new Sim(this.cfg()); G.sim.cmd(0, { c: 'stomp', k: 'show' }); G.sim.ev = []; G.acc = 0; this.light(); G.view.load(G.sim); this.light(); this.look(1);
  }
  look(now) { const G = this.G, v = G.view, c = v.cam, S = G.sim.stomp, tall = innerWidth < innerHeight, r = SIZES[this.o.size].r * 5, N = G.sim.N / 2; c.tilt = 0; c.tdist = (tall ? 44 : 26) + r * (tall ? 2.5 : 1.7); const a = c.yaw; /* the panel covers the bottom on a phone and the right side on a wide screen */ const dn = tall ? r * .95 + 7 : 0, rt = tall ? 0 : r * .62 + 4; c.tx = N + Math.sin(a) * dn + Math.cos(a) * rt; c.tz = N + Math.cos(a) * dn - Math.sin(a) * rt; if (now) { c.dist = c.tdist; c.x = c.tx; c.z = c.tz; } return S; }
  draw() {
    const o = this.o, row = (k, t, L) => `<div class="sb"><h3>${t}</h3><div class="sbc" data-row="${k}">${L.map(([v, i, n, d]) => `<button data-m="sb:${k}:${v}" class="${String(o[k]) === String(v) ? 'on' : ''}" aria-pressed="${String(o[k]) === String(v)}"${d ? ` title="${d}"` : ''}><span>${i}</span>${n}</button>`).join('')}</div></div>`;
    const html = row('era', 'Era', AGES.map((a, i) => [i, ERAS[i], a.n.replace(' Age', '')])) + row('kind', 'City', Object.entries(TYPES).map(([k, v]) => [k, ...v])) + row('size', 'Size', SIZES.map((s, i) => [i, SCALE[i], s.n])) + row('land', 'Land', Object.entries(LANDS).map(([k, v]) => [k, ...v])) + row('time', 'Time', Object.entries(TIMES).map(([k, v]) => [k, v[0], v[1]])) + row('army', 'Army', ARMY.map((a, i) => [i, ARMIES[i], `${a.n} <em>×${a.m}</em>`])) + `<div class="sb"><h3>Dino</h3><div class="sbc skins">${Object.entries(SKINS).map(([k, v]) => `<button data-m="sb:skin:${k}" class="${o.skin === k ? 'on' : ''}" aria-pressed="${o.skin === k}"><i style="background:linear-gradient(135deg,${v.c[0]} 45%,${v.c[3]} 46% 60%,${v.c[1]} 61%)"></i>${v.n}</button>`).join('')}</div></div>`;
    const M = this.G.menus, at = M.m && M.m.classList.contains('sbuild') ? [$('.body', M.m).scrollTop, ...[...M.m.querySelectorAll('.sbc')].map(e => e.scrollLeft)] : null, m = M.panel('🦖 Build your city', html, '<button data-m="sb:any:1">🎲 Surprise me</button><button class="pri big" data-m="stompgo">🦖 STOMP!</button>', 'stay sbuild'); if (at) m.classList.add('still');
    if (at) { $('.body', m).scrollTop = at[0]; m.querySelectorAll('.sbc').forEach((e, i) => { e.scrollLeft = at[i + 1]; }); } else m.querySelectorAll('.sbc .on').forEach(e => { const p = e.parentNode; p.scrollLeft = e.offsetLeft - p.offsetLeft - p.clientWidth / 2 + e.clientWidth / 2; });
  }
  set1(k, v) {
    const o = this.o; if (k === 'any') { this.seed = 1 + R(1e6); Object.assign(o, { era: R(8), land: one(Object.keys(LANDS)), kind: one(Object.keys(TYPES)), size: R(3), time: one(Object.keys(TIMES)), skin: one(Object.keys(SKINS)) }); this.G.menus.m = null; $('.sbuild')?.remove(); } else o[k] = k === 'era' || k === 'size' || k === 'army' ? +v : v;
    put('epochs.stomp', o); this.draw(); if (k === 'time') return this.light(); if (k === 'skin') { this.G.sim.cfg.skin = v; return; } if (k === 'army') play('alert', .3); clearTimeout(this.wait); this.wait = setTimeout(() => { if (this.building) this.show(); }, 60); // the button lights up first, then the city changes
  }
  get building() { const G = this.G; return !G.playing && !!(G.sim && G.sim.stomp) && !!$('.sbuild'); }
  go(fresh) { // the city you saw is the city you get; "Again" builds a new one with the same choices
    if (fresh) this.seed = 1 + R(1e6); clearTimeout(this.wait); this.used = { ...this.used, bomb: 0 }; this.G.newGame(this.cfg()); this.light(); mood.age = this.o.era; play('roar', 1); this.G.view.cam.dist = this.G.view.cam.tdist;
  }

  // ---- on the screen while you play
  mount(ui) {
    this.h = {}; this.shown = 0; this.quiet = 0; this.fast = 1;
    ui.insertAdjacentHTML('afterbegin', `<div id="pts" aria-hidden="true"></div><div id="sn"><div class="r"><b id="st"></b><b id="ss">0</b><b id="sx"></b></div><div class="cb"><i></i><span id="sf"></span></div><div class="two"><div class="mb mh"><span>❤️</span><div><i></i></div></div><div class="mb gr"><span></span><div><i></i></div></div></div></div>
      <div id="stick" class="hide" aria-hidden="true"><i></i></div><div id="shint" class="hide"></div><div id="sbtn"><button id="bfire" aria-label="Fire breath"><i></i><span>🔥</span><b>Fire</b></button><button id="btail" aria-label="Tail swipe"><i></i><span>🌀</span><b>Tail</b></button><button id="broar" aria-label="Roar"><i></i><span>🦖</span><b>ROAR</b></button></div>`);
    for (const k of ['fire', 'tail', 'roar']) { const b = $('#b' + k), f = () => { if (!this.G.held) this.power(k); }; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); f(); }); b.addEventListener('click', e => { if (!e.detail) f(); }); } // on the press, so it feels instant and works while the other thumb steers
  }
  power(k) { const r = this.G.cmd({ c: 's' + k }); if (r === true) this.used[k] = 1; else { const b = $('#b' + k); if (b) { b.classList.remove('wag'); void b.offsetWidth; b.classList.add('wag'); } if (k === 'fire' && this.G.sim.stomp.tier < FIRE_AT) this.G.ui.toast('🔒 Grow a little more to breathe fire', '', 1500); } return r; }
  put(k, sel, v, f) { if (this.h[k] === v) return; this.h[k] = v; const e = $(sel); if (e) f(e, v); }
  frame(dt) { // every frame
    const G = this.G, S = G.sim.stomp, T = G.sim.tick; if (this.building) { this.look(); return; } if (!S || !G.playing || !$('#sn')) return; G.view.free = G.cine.on; if (this.fastT > 0 && (this.fastT -= dt) <= 0) this.fast = 1;
    const text = (e, v) => { e.textContent = v; }, wide = (e, v) => { e.style.width = v + '%'; }, on = S.phase === 'play', m = mult(S), f = flat(S); this.shown += (S.score - this.shown) * Math.min(1, dt * 11); if (S.score - this.shown < 6) this.shown = S.score;
    this.put('t', '#st', Math.ceil(Math.max(0, S.t) / 10) + 's', text); this.put('s', '#ss', Math.round(this.shown).toLocaleString(), text); this.put('m', '#sx', m > 1 ? '×' + m : '', (e, v) => { e.textContent = v; e.className = m > 3 ? 'hot' : ''; }); this.put('f', '#sf', `${S.city ? `City ${S.city + 1} · ` : ''}${f}% flat`, text); this.put('fw', '#sn .cb i', f, wide); this.put('hp', '#sn .mh i', Math.round(S.hp), wide); this.put('lo', '#sn .mh', S.hp < 35, (e, v) => e.classList.toggle('low', v)); this.put('g', '#sn .gr i', Math.round(growth(S) * 100), wide); this.put('l', '#sn .gr span', metres(S) + ' m', text); this.put('low', '#sn', !!S.on && S.t <= 100 && on, (e, v) => e.classList.toggle('low', v));
    for (const k of ['fire', 'tail', 'roar']) { const lock = k === 'fire' && S.tier < FIRE_AT, full = CD[k], rd = !lock && S.cd[k] <= 0 && on; this.put(k + 'c', `#b${k} i`, lock ? 0 : Math.round((1 - S.cd[k] / full) * 50) * 2, (e, v) => { e.style.height = v + '%'; }); this.put(k + 'r', '#b' + k, rd, (e, v) => { e.classList.toggle('ready', v); if (v && this.used[k] && k === 'fire') play('gift', .5); }); if (k === 'fire') { this.put('lk', '#bfire', lock, (e, v) => e.classList.toggle('lock', v)); this.put('li', '#bfire span', lock ? '🔒' : '🔥', text); } }
    this.put('b', '#sbtn', on, (e, v) => e.classList.toggle('hide', !v));
    const p = G.stick, st = $('#stick'), vis = !!(p && on && !G.held); if (st.classList.contains('hide') === vis) st.classList.toggle('hide', !vis); if (vis) { st.style.transform = `translate(${p.x0}px,${p.y0}px)`; st.firstChild.style.transform = `translate(${p.x - p.x0}px,${p.y - p.y0}px)`; }
    // one hint at a time, only until it has been understood
    this.quiet = S.v > .5 ? 0 : this.quiet + dt; let h = '', up = true, at = STOMP.TIME + S.extra - S.t; const rd = k => S.cd[k] <= 0, seen = this.used, tip = (b, k) => { h = `<b>${b}</b><small>${k}</small>`; }; if (on && S.stun <= T && !G.held) {
      if (!S.on || this.quiet > 4) { up = false; h = touch ? '<i class="hand">👆</i><b>Slide your finger to walk</b><small>Walk into buildings to smash them</small>' : '<b>Hold the mouse button to walk</b><small>or use <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> · walk into buildings to smash them</small>'; }
      else if (S.tier >= FIRE_AT && !seen.fire && rd('fire')) tip(touch ? 'Press 🔥 to breathe fire!' : 'Press F to breathe fire!', 'Keep walking while it burns'); else if (!seen.roar && at > 45 && rd('roar')) tip(touch ? 'Now press ROAR!' : 'Press Space to ROAR!', 'It knocks over everything in front of you'); else if (seen.roar && !seen.tail && at > 110 && rd('tail')) tip(touch ? 'Press 🌀 for a tail swipe' : 'Press E for a tail swipe', 'It hits everything around you'); }
    this.put('h', '#shint', h, (e, v) => { e.classList.toggle('hide', !v); if (v) e.innerHTML = v; }); this.put('hu', '#shint', up, (e, v) => e.classList.toggle('up', v)); for (const k of ['roar', 'tail', 'fire']) this.put('p' + k, '#b' + k, h.includes({ roar: 'ROAR', tail: 'swipe', fire: 'breathe' }[k]), (e, v) => e.classList.toggle('press', v));
  }
  slow(rate, t) { if (this.G.settings.shake === false) return; this.fast = rate; this.fastT = t; } // a blink of slow motion gives the big moments weight
  handle(e) { // what the rules announce: sound, buzz and words. Returns true when nobody else needs to react
    const G = this.G, S = G.sim.stomp, buzz = n => { if (G.settings.shake && navigator.vibrate) navigator.vibrate(n); }, big = (m, ms = 1700, c = 'big') => G.ui.toast(m, c, ms); switch (e.t) {
      case 'stomp': play('thud', .3 + .2 * e.s); return true; case 'roar': play('roar', 1.2); play('boom', .5); buzz([40, 30, 90]); return true; case 'stail': play('whoosh', 1); buzz(20); return true; case 'sfire': play('flame', 1); play('roar', .5); [500, 1000, 1500, 2000].forEach(t => setTimeout(() => { if (G.sim.stomp === S && S.fire > 0 && !G.held) play('flame', .9); }, t)); buzz(80); return true;
      case 'sbig': play('age', .6); play('roar', .5); buzz(50); this.slow(.35, .35); big(e.tier === FIRE_AT ? `🔥 ${metres(S)} m tall. You can breathe FIRE!` : `⬆️ ${NAMES[e.tier]}! ${metres(S)} m tall`, 2000); return true;
      case 'sgold': if (!this.used.gold) big('✨ Smash the shining building for more time', 2600, 'good'); play('gift', .5); return true; case 'sgot': this.used.gold = 1; play('win', .7); buzz([30, 30, 30]); big(`✨ +${e.n.toLocaleString()}${e.s ? ` and +${e.s} s` : ''}. All powers ready!`, 1900, 'good'); return true;
      case 'shell': if (e.ph === 'warn') { play('drop', .7); if (!this.used.bomb) { this.used.bomb = 1; big('💣 Get out of the red circle!', 2400, 'bad'); } } else { play('boom', .9); if (e.ph === 'hit') { buzz(70); $('#sn .mh')?.animate?.([{ transform: 'scale(1.15)' }, { transform: 'none' }], 180); } } return true;
      case 'sko': play('collapse', 1); buzz(120); big('💫 Ouch! Up again in a moment', 2000, 'bad'); return true; case 'sup': play('roar', .7); return true; case 'slast': big('⏰ Last ten seconds!', 1800); play('alert'); return true;
      case 'sflat': this.slow(.3, .9); big(`🏙️ City flattened! +${e.pts.toLocaleString()}${e.s ? ` and +${e.s} s` : ''}`, 2600); play('win'); buzz([60, 40, 60, 40, 160]); return true; case 'scity': if (e.n) { mood.age = e.age; big(`City ${e.n + 1}: ${AGES[e.age].n}, and stronger`, 2200); play('place'); } return true;
      case 'bdie': if (e.s > 3) this.slow(.15, .06); return false; case 'sover': G.sel.clear(); play('roar', 1); return true;
    } return false;
  }

  // ---- the end screen
  over() {
    const S = this.G.sim.stomp, was = stompBest(), rec = S.score > was, r = rank(S.score), nx = RANKS[RANKS.indexOf(r) + 1]; if (rec) put('epochs.best.stomp', String(S.score)); play('win', .6);
    const tip = S.kos ? 'Tip: keep moving. Shots miss you, and red circles are easy to leave.' : S.tier < 3 ? 'Tip: walk straight through the small houses first. You grow quickly there.' : !this.used.gold ? 'Tip: the shining building gives you time and refills every power.' : this.o.army < 2 ? 'Tip: a fierce army makes every point worth more.' : 'Tip: breathe fire along a street and keep walking.';
    this.G.menus.panel(rec && was ? '🏆 New record!' : S.city ? '🏙️ City flattened!' : '🦖 What a mess!', `<div class="sres"><div class="big">${S.score.toLocaleString()}</div><div class="rk">${r[2]} ${r[1]}</div></div><div class="snum"><div><b>${S.n}</b>buildings</div><div><b>${metres(S)} m</b>tall</div><div><b>${S.units}</b>troops squashed</div><div><b>${S.city}</b>cit${S.city === 1 ? 'y' : 'ies'} flat</div></div><p style="text-align:center;color:var(--dim);margin:10px 0 0">${rec ? (was ? `Your old best was ${was.toLocaleString()}.` : 'That is your first score to beat.') : `Your best is ${was.toLocaleString()}.`}${nx ? ` Next rank at ${nx[0].toLocaleString()}.` : ''}<br>${tip}</p>`, '<button data-m="quit" aria-label="Main menu">🚪 Menu</button><button data-m="stompshare">🔗 Share</button><button data-m="stomp">🏙️ New city</button><button class="pri big" data-m="dstomp">🦖 Again</button>', 'stay');
  }
  share() { const S = this.G.sim.stomp, r = rank(S.score), o = this.o; return `EPOCHS Dino Stomp 🦖\n${S.score.toLocaleString()} points: ${r[1]} ${r[2]}\n${S.n} buildings down, ${metres(S)} m tall\n${ERAS[o.era]} ${AGES[o.era].n} · ${TYPES[o.kind][1]} · ${SIZES[o.size].n}. Beat that!`; }
}
