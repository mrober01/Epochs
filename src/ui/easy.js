// Easy controls: drag troops to send them, tap a place to get choices, Undo and Back buttons, dotted lines to where people are going.
// Contains no game rules: everything ends in G.cmd().
import { UNITS, BUILDINGS, RESOURCE_NODES, ICON } from '../sim/data.js';
import { ROOM, inside, fits } from '../sim/garrison.js';
import { snapshot, soldiers } from '../sim/plans.js';
import { $, esc } from './hud.js';
const ORDERS = new Set(['move', 'amove', 'attack', 'gather', 'garrison', 'build', 'patrol', 'explore', 'stop']), EDGE = 46;
const FIRST = ['house', 'farm', 'barracks', 'park', 'apartments', 'range', 'storehouse', 'tower', 'lab', 'stable', 'market', 'factory', 'airbase', 'castle', 'siege', 'dock', 'solar', 'coalplant', 'stadium'];

export class Easy {
  constructor(G) { this.G = G; this.reset(); this.bind(); }
  reset() { this.pull = null; this.trails = []; this.last = null; this.backs = []; this.backT = 0; this.spot = null; this.wasOpen = false; }
  mount(ui) {
    this.reset(); ui.insertAdjacentHTML('beforeend', '<svg id="pull" class="hide" aria-hidden="true"><line/><line/><circle r="17"/><circle r="5"/></svg><div id="pullt" class="hide"></div><div id="spot" class="glass hide" role="menu"></div><div id="chips"><button data-act="undo" class="hide">↩ Undo</button><button data-act="back" class="hide">⬅ Back</button></div>');
    ui.classList.remove('pulling'); this.svg = $('#pull'); this.txt = $('#pullt'); this.box = $('#spot');
  }

  bind() { // drag a troop bar button or a squad tag onto the map
    const G = this.G; addEventListener('pointerdown', e => { this.mouse = e.pointerType === 'mouse'; }, true); let d = null; document.getElementById('ui').addEventListener('pointerdown', e => { const b = e.target.closest('[data-tr],[data-sq]'); d = b && G.playing && G.me >= 0 && e.button === 0 && G.settings.pull !== false && b.dataset.tr !== 'defend' && !G.ghost && !G.aim ? { b, id: e.pointerId, x: e.clientX, y: e.clientY } : null; }, true);
    addEventListener('pointermove', e => { if (!d || e.pointerId !== d.id) return; if (d.on) return this.move(e.clientX, e.clientY); const dx = e.clientX - d.x, dy = e.clientY - d.y, t = d.b.dataset; if (Math.hypot(dx, dy) < 14 || (t.tr && e.pointerType !== 'mouse' && -dy < 10 && !G.ui.troops.bar.classList.contains('fits'))) return; const l = t.tr ? G.ui.troops.list(t.tr) : (G.ui.troops.tags[+t.sq]?._c?.l || []); if (!this.begin(l, e.clientX, e.clientY, true)) { d = null; return; } d.on = 1; try { G.canvas.setPointerCapture(e.pointerId); } catch {} });
    addEventListener('pointerup', e => { if (d && e.pointerId === d.id) { if (d.on) this.end(e.clientX, e.clientY); d = null; } }); addEventListener('pointercancel', e => { if (d && e.pointerId === d.id) { if (d.on) this.stop(); d = null; } });
  }

  // ---- drag to send
  grab(px, py, mouse) { // which of your people a finger landed on: [units] or null
    const G = this.G; if (G.me < 0 || G.settings.pull === false || G.ghost || G.aim || G.boxMode || (G.sim.arena && G.sim.arena.phase === 'buy')) return null; const civ = q => (UNITS[q.type].worker || UNITS[q.type].fisher) && !G.sel.has(q.id), find = (f, r) => { const q = G.hit(px, py, !mouse, u => u.p === G.me && f(u), r); return q && q.k === 'u' ? q : null; }, u = find(q => !civ(q), mouse ? 11 : 25) || (G.view.cam.dist < 42 ? find(civ, mouse ? 9 : 15) : null); if (!u || u.k !== 'u' || u.p !== G.me) return null;
    if (G.sel.has(u.id)) return G.myUnits(); if (mouse && !G.simple && !G.coach.on) return null; // with a mouse, dragging from the ground or an unselected unit draws a box
    const d = UNITS[u.type]; if (d.worker || d.fisher || u.type === 'scout') return [u]; return soldiers(G.P).filter(q => !UNITS[q.type].naval === !d.naval && Math.hypot(q.x - u.x, q.z - u.z) < 5.5); // a soldier brings the squad around them
  }
  begin(us, x, y, bar) { const G = this.G; us = us.filter(u => !u.dead); if (!us.length) return false; this.shut(); const was = [...G.sel]; G.select(us.map(u => u.id)); G.sound('select'); if (navigator.vibrate) navigator.vibrate(12); G.ui.el.classList.add('pulling'); this.pull = { was, ids: us.map(u => u.id), x, y, free: !bar && !this.edge(x, y) }; this.move(x, y); return true; }
  units() { const S = this.G.sim; return this.pull.ids.map(i => S.ents.get(i)).filter(u => u && !u.dead && u.k === 'u'); }
  edge(x, y) { const w = innerWidth, h = innerHeight - (this.G.ui.sh || 0); if (y > h) return [0, 0]; /* over the troop bar: letting go cancels */ const dx = x < EDGE ? 1 - x / EDGE : x > w - EDGE ? -(1 - (w - x) / EDGE) : 0, dy = y < EDGE ? 1 - y / EDGE : y > h - EDGE ? -(1 - (h - y) / EDGE) : 0; return dx || dy ? [dx, dy] : null; }
  move(x, y) { const p = this.pull; if (!p) return; p.x = x; p.y = y; if (!p.free && !this.edge(x, y)) p.free = true; }
  where(x, y) { // what is under the finger: the map, the small map, or a button (= cancel)
    const G = this.G, t = document.elementFromPoint(x, y), m = t && t.closest('#mini') && $('#mini canvas'); if (m) { const r = m.getBoundingClientRect(), N = G.sim.N, g = { x: (x - r.left) / r.width * N, z: (y - r.top) / r.height * N }; return G.sim.inMap(g.x, g.z) ? { g } : null; }
    if (t && t !== G.canvas && t.closest('#ui button, #ui .glass') && !t.closest('#sq')) return null; const g = G.view.pick(x, y); if (!g || !G.sim.inMap(g.x, g.z)) return null; return { g, e: G.hit(x, y, true, q => q.p !== G.me && G.sim.enemy(G.me, q.p), 26) };
  }
  what(w, us) { // label and colour for letting go here
    const G = this.G, e = w && w.e; if (!w) return ['✕ Let go to cancel', '#c9d3e0']; const work = us.some(u => UNITS[u.type].worker), all = us.length > 1 ? ` (${us.length})` : '';
    if (e && e.k !== 'r' && G.sim.enemy(G.me, e.p)) return [`⚔️ Attack ${(UNITS[e.type] || BUILDINGS[e.type]).n}${all}`, '#ff6a55']; if (e && e.k === 'r' && us.some(u => e.type === 'fish' ? UNITS[u.type].fisher : UNITS[u.type].worker)) return [`⛏️ Gather ${RESOURCE_NODES[e.type].res}${all}`, '#ffd05a'];
    if (e && e.k === 'b' && e.p === G.me) { if (work && (e.done < 1 || e.hp < e.mhp * .99)) return [`🔨 ${e.done < 1 ? 'Build' : 'Repair'} ${BUILDINGS[e.type].n}`, '#ffd05a']; if (e.type === 'farm' && work) return ['🌾 Work on the farm', '#ffd05a']; if (e.done >= 1 && inside(e) < (ROOM[e.type] || 0) && us.some(fits)) return [`🏰 Go inside the ${BUILDINGS[e.type].n}`, '#7cc4ff']; }
    return ['🚩 Go here' + all, '#7dff9a'];
  }
  end(x, y) {
    const G = this.G, p = this.pull; if (!p) return; const us = this.units(), w = this.where(x, y); this.stop(); if (!us.length) return; if (!w) { G.select(p.was); return G.sound('click'); }
    if (!this.mouse || G.simple) G.sel.clear(); // sent and done: the next tap must not redirect them. With a mouse in Full they stay selected, as experienced players expect
    const e = w.e, busy = e && (e.k === 'r' ? us.some(u => e.type === 'fish' ? UNITS[u.type].fisher : UNITS[u.type].worker) : true); const foe = e && e.k !== 'r' && G.sim.enemy(G.me, e.p); if (busy && G.order(e, w.g, false, us, false)) { if (foe) { const ids = us.filter(u => !UNITS[u.type].worker && !UNITS[u.type].fisher).map(u => u.id); if (ids.length) G.cmd({ c: 'amove', ids, x: e.x, z: e.z, q: true }); } return; } // when that one falls, deal with whatever stands next to it
    const sol = us.filter(u => !UNITS[u.type].worker && !UNITS[u.type].fisher).map(u => u.id), civ = us.map(u => u.id).filter(i => !sol.includes(i)); if (sol.length) G.cmd({ c: 'amove', ids: sol, x: w.g.x, z: w.g.z }); if (civ.length) G.cmd({ c: 'move', ids: civ, x: w.g.x, z: w.g.z }); G.ping(w.g.x, w.g.z); G.sound('order');
  }
  stop() { if (!this.pull) return; this.pull = null; this.G.ui.el.classList.remove('pulling'); if (this.svg) { this.svg.classList.add('hide'); this.txt.classList.add('hide'); } }

  // ---- tap a place first, then choose
  offer(g, e) {
    const G = this.G, S = G.sim; if (this.wasOpen || G.me < 0 || S.over || !S.inMap(g.x, g.z) || (S.arena && S.arena.phase === 'buy') || (S.story && S.story.m === 'coach')) return; const P = G.P, sol = soldiers(P).filter(u => !UNITS[u.type].naval), vil = P.units.filter(u => UNITS[u.type].worker && !u.dead), sc = P.units.filter(u => u.type === 'scout' && !u.dead), B = [], b = (k, i, t) => B.push(`<button data-spot="${k}"><i>${i}</i>${t}</button>`);
    if (e && e.k !== 'r' && S.enemy(G.me, e.p)) { if (sol.length) b('attack', '⚔️', 'Attack this'); } else if (e && e.k === 'r') { if (vil.length && e.type !== 'fish') b('gather', '👷', `Send ${Math.min(3, vil.length)} workers`); if (sol.length) b('army', '⚔️', 'Send army'); } else { if (sol.length) b('army', '⚔️', 'Send army here'); if (vil.length) b('build', '🏗️', 'Build here'); if (sc.length) b('scout', '🧭', 'Scout here'); }
    if (!B.length) return; this.spot = { x: g.x, z: g.z, id: e ? e.id : 0, t: performance.now() }; this.box.innerHTML = B.join(''); this.box.classList.remove('hide', 'cards'); G.ping(g.x, g.z, [.9, .9, 1], .7);
  }
  shut() { this.wasOpen = !!this.spot; this.spot = null; if (this.box) this.box.classList.add('hide'); }
  choose(k) {
    const G = this.G, S = G.sim, P = G.P, q = this.spot; if (!q) return; const e = q.id && S.ents.get(q.id), sol = soldiers(P).filter(u => !UNITS[u.type].naval).map(u => u.id), done = (x, z) => { this.shut(); this.wasOpen = false; G.sound('order'); G.ping(x, z); };
    if (k === 'army') { G.cmd({ c: 'amove', ids: sol, x: q.x, z: q.z }); return done(q.x, q.z); } if (k === 'attack') { if (e) G.cmd({ c: 'attack', ids: sol, id: e.id }); G.sel.clear(); return done(q.x, q.z); } if (k === 'scout') { G.cmd({ c: 'move', ids: P.units.filter(u => u.type === 'scout' && !u.dead).map(u => u.id), x: q.x, z: q.z }); return done(q.x, q.z); }
    if (k === 'gather') { if (e) { const r = RESOURCE_NODES[e.type].res; G.cmd({ c: 'gather', ids: this.close(q, u => !(u.o.t === 'gather' && u.o.r === r)).slice(0, 3).map(u => u.id), id: e.id }); } G.sel.clear(); return done(q.x, q.z); }
    if (k === 'build') { const L = FIRST.filter(t => S.buildable(t, G.me) && (S.city || !BUILDINGS[t].city) && (!BUILDINGS[t].shore || !S.canPlace('house', G.me, q.x | 0, q.z | 0))).slice(0, 8); this.box.innerHTML = L.map(t => `<button data-spot="b:${t}" class="${S.afford(G.me, BUILDINGS[t].cost) ? '' : 'no'}"><i>${ICON[t] || '🏗️'}</i>${BUILDINGS[t].n}</button>`).join('') + '<button data-spot="more"><i>⋯</i>All</button>'; this.box.classList.add('cards'); q.t = performance.now(); return; }
    if (k === 'more') { const v = this.close(q)[0]; this.shut(); this.wasOpen = false; if (v) G.select([v.id]); return; }
    if (k.startsWith('b:')) { this.shut(); this.wasOpen = false; G.startPlace(k.slice(2)); if (G.ghost) G.ghostMove(q.x, q.z); }
  }
  close(q, f = () => true) { const d = u => Math.hypot(u.x - q.x, u.z - q.z) + (f(u) ? 0 : 500) + (u.o.t === 'build' ? 40 : 0); return this.G.P.units.filter(u => UNITS[u.type].worker && !u.dead).sort((a, b) => d(a) - d(b)); }

  // ---- undo, trails
  before(c) { const S = this.G.sim; if (!ORDERS.has(c.c) || !c.ids || c.q) return null; const us = c.ids.map(i => S.ents.get(i)).filter(u => u && u.k === 'u' && u.p === this.G.me && !u.dead); return us.length ? snapshot(us) : null; }
  after(c, snap) { // remember it, and draw where they are going
    const now = performance.now(), L = this.last; if (L && now - L.t < 60) { const have = new Set(L.l.map(s => s.id)); L.l.push(...snap.filter(s => !have.has(s.id))); L.t = now; } else this.last = { l: snap, t: now };
    this.trails = this.trails.map(t => ({ ...t, ids: t.ids.filter(i => !c.ids.includes(i)) })).filter(t => t.ids.length); if (c.c !== 'stop' && c.c !== 'explore') { const e = c.id && this.G.sim.ents.get(c.id); if (e || c.x !== undefined) this.trails.push({ ids: [...c.ids], id: e ? e.id : 0, x: e ? e.x : c.x, z: e ? e.z : c.z, t: now, red: c.c === 'attack' }); if (this.trails.length > 6) this.trails.shift(); }
  }
  forget(ids) { const k = new Set(ids); this.trails = this.trails.map(t => ({ ...t, ids: t.ids.filter(i => !k.has(i)) })).filter(t => t.ids.length); }
  trail(ids, x, z, red) { this.forget(ids); this.trails.push({ ids, id: 0, x, z, t: performance.now(), red }); }
  undo() { const L = this.last, G = this.G; this.last = null; if (!L) return; G.sim.cmd(G.me, { c: 'undo', l: L.l }); const ids = new Set(L.l.map(s => s.id)); this.trails = this.trails.filter(t => !t.ids.some(i => ids.has(i))); G.sound('select'); G.ui.toast('↩ Undone', 'good', 1500); }
  lines() { // for the renderer: [{x0, z0, x1, z1, red}]
    const S = this.G.sim, now = performance.now(), out = []; this.trails = this.trails.filter(t => { if (now - t.t > 25000) return false; let x = 0, z = 0, n = 0, on = 0; for (const i of t.ids) { const u = S.ents.get(i); if (!u || u.dead || (u.o.t === 'idle' && !u.tgt)) continue; x += u.x; z += u.z; n++; if (this.G.sel.has(i)) on = 1; } if (!n) return now - t.t < 300; const e = t.id && S.ents.get(t.id); if (t.id && !e) return false; if (e) { t.x = e.x; t.z = e.z; } x /= n; z /= n; if (Math.hypot(x - t.x, z - t.z) < 1.8) return false; if (on || now - t.t < 5000) out.push({ x0: x, z0: z, x1: t.x, z1: t.z, red: t.red }); return true; }); return out;
  }

  // ---- jumping around: every jump can be taken back
  go(x, z, d) { const c = this.G.view.cam; if (Math.hypot(x - c.tx, z - c.tz) > 14) { this.backs.push([c.tx, c.tz, c.tdist]); if (this.backs.length > 8) this.backs.shift(); this.backT = performance.now(); } this.G.view.jump(x, z, d); }
  back() { const b = this.backs.pop(); if (!b) return; this.G.view.jump(...b); this.backT = this.backs.length ? performance.now() : 0; }

  frame(dt) {
    const G = this.G, v = G.view, p = this.pull, now = performance.now(); if (!this.svg) return; const chip = (a, on) => { const e = $(`#chips [data-act=${a}]`); if (e.classList.contains('hide') === on) e.classList.toggle('hide', !on); }; chip('undo', !!this.last && now - this.last.t < 6000 && !p); chip('back', this.backs.length > 0 && now - this.backT < 12000 && !p); G.ui.el.classList.toggle('chips', !!$('#chips button:not(.hide)'));
    if (this.spot) { const q = this.spot, s = v.project(q.x, v.groundY(q.x, q.z), q.z), b = this.box, w = b.offsetWidth, h = b.offsetHeight; if (!s.ok || now - q.t > 9000 || s.x < -20 || s.y < 0 || s.x > innerWidth + 20 || s.y > innerHeight || G.ghost || G.aim) this.shut(); else { const top = $('#top').offsetHeight + 12, y = s.y - h - 16 > top ? s.y - h - 16 : s.y + 20; b.style.transform = `translate(${Math.max(6, Math.min(innerWidth - w - 62, s.x - w / 2)) | 0}px,${Math.max(top, Math.min(innerHeight - h - 6 - (G.ui.sh || 0), y)) | 0}px)`; } }
    if (!p) return; const us = this.units(); if (!us.length) return this.stop(); if (p.free) { const e = this.edge(p.x, p.y); if (e) { const k = 560 * dt; G.input.pan(e[0] * k, e[1] * k); } }
    let x = 0, z = 0; for (const u of us) { x += u.x / us.length; z += u.z / us.length; } const s = v.project(x, v.groundY(x, z) + .4, z), w = this.where(p.x, p.y), [t, col] = this.what(w, us), S = this.svg, [l0, l1, c0, c1] = S.children; S.classList.remove('hide'); this.txt.classList.remove('hide');
    for (const [l, wd, c, da] of [[l0, 9, 'rgba(8,14,22,.55)', ''], [l1, 5, col, '14 9']]) { l.setAttribute('x1', s.x); l.setAttribute('y1', s.y); l.setAttribute('x2', p.x); l.setAttribute('y2', p.y); l.setAttribute('stroke', c); l.setAttribute('stroke-width', wd); l.setAttribute('stroke-dasharray', da); } l1.setAttribute('stroke-dashoffset', -(now / 22 % 23)); for (const c of [c0, c1]) { c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); } c0.setAttribute('stroke', col); c1.setAttribute('fill', col);
    if (this.txt._t !== t) this.txt.textContent = this.txt._t = t; this.txt.style.borderColor = col; const tw = this.txt.offsetWidth; this.txt.style.transform = `translate(${Math.max(6, Math.min(innerWidth - tw - 6, p.x - tw / 2)) | 0}px,${(p.y > 120 ? p.y - 84 : p.y + 46) | 0}px)`; // above the finger, or it would be hidden
  }
}
