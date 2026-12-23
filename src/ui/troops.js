// Finding and commanding troops: the troop bar (one button per kind of soldier) and the tappable tags over squads on the map.
import { UNITS } from '../sim/data.js';
import { thumb } from '../render/thumbs.js';
const civ = d => d.worker || d.fisher;
export const KINDS = { // in the order shown. f(unit data, type)
  all: { i: '⚔️', n: 'All troops', f: (d, t) => t !== 'scout' },
  hero: { i: '👑', n: 'Hero', f: d => d.hero },
  foot: { i: '🗡️', n: 'Foot', f: d => d.cls === 'inf' && d.rng < 2 && !d.hero },
  shot: { i: '🏹', n: 'Shooters', f: d => d.cls === 'inf' && d.rng >= 2 && !d.hero },
  ride: { i: '🐎', n: 'Riders', f: (d, t) => d.cls === 'cav' && t !== 'scout' && !d.hero },
  tank: { i: '🛡️', n: 'Vehicles', f: d => d.cls === 'veh' },
  siege: { i: '💣', n: 'Siege', f: d => d.cls === 'siege' },
  air: { i: '✈️', n: 'Aircraft', f: d => d.cls === 'air' },
  ship: { i: '⚓', n: 'Ships', f: d => d.cls === 'ship' },
  scout: { i: '🧭', n: 'Scouts', f: (d, t) => t === 'scout' },
};
const kindOf = t => Object.keys(KINDS).find(k => k !== 'all' && KINDS[k].f(UNITS[t], t)) || 'foot';
const same = (a, sel) => a.length === sel.size && a.every(u => sel.has(u.id));

export class Troops {
  constructor(G) { this.G = G; this.tags = []; this.sq = []; this.t = 0; this.key = ''; }
  mount(ui) { document.getElementById('lab').insertAdjacentHTML('afterend', '<div id="sq"></div>'); ui.insertAdjacentHTML('beforeend', '<div id="troops" class="hide" role="toolbar" aria-label="Troops"></div>'); this.bar = document.getElementById('troops'); this.box = document.getElementById('sq'); this.tags = []; this.sq = []; this.key = ''; }
  list(k) { // living units behind a button. g1..g9 = saved groups
    const G = this.G; if (k[0] === 'g' && +k[1]) return (G.groups[k[1]] || []).map(i => G.sim.ents.get(i)).filter(u => u && !u.dead && u.k === 'u' && u.p === G.me);
    return G.P.units.filter(u => !u.dead && !civ(UNITS[u.type]) && KINDS[k].f(UNITS[u.type], u.type));
  }
  alarm() { const A = this.G.P.attacked, S = this.G.sim; return A && S.tick - A.t < 150 && !S.arena && !S.over ? A : null; }
  update() {
    const G = this.G, S = G.sim, el = this.bar; if (!el) return; el.classList.toggle('off', !!(G.ghost || G.aim)); const small = Math.min(innerWidth, innerHeight) < 600, hide = small && G.selected().some(e => e.k === 'u' && civ(UNITS[e.type])) || G.me < 0 || (S.arena && S.arena.phase === 'buy') || S.over && !S.stand; let L = [];
    if (!hide) { for (const k in KINDS) { const l = this.list(k); if (l.length) L.push([k, l]); } if (L.length === 2 && L[0][0] === 'all' && L[0][1].length === L[1][1].length) L.splice(1, 1); for (const k in G.groups) { const l = this.list('g' + k); if (l.length) L.push(['g' + k, l]); } }
    const sim = (G.simple || S.cfg.blitz) && !hide && !S.city && !S.arena && !S.over, plans = sim && L.length ? [['attack', '⚔️', 'Attack'], ['defend', '🛡️', 'Defend'], ['explore', '🧭', 'Explore']].filter(([k]) => k === 'explore' ? !S.allSeen : L[0][0] === 'all') : []; if (G.simple) L = L.filter(q => /^(all|hero|scout|g\d)$/.test(q[0]));
    const al = L.some(q => q[0] === 'all') && this.alarm(), P = G.P;
    const top = l => { const n = {}; let b = l[0].type; for (const u of l) if ((n[u.type] = (n[u.type] || 0) + 1) > (n[b] || 0)) b = u.type; return b; };
    const V = L.map(([k, l]) => [k, l.length, k === 'all' ? '' : top(l), G.sel.size && same(l, G.sel) ? 1 : 0, l.some(u => u.tgt || u.o.t === 'attack') ? 1 : 0]), key = JSON.stringify([V, plans.length, P.plan, !!al, P.age, P.color]); if (key === this.key) return; this.key = key;
    el.classList.toggle('hide', !V.length && !plans.length); const sl = el.scrollLeft; el.innerHTML = (al ? '<button class="tr alarm" data-tr="defend"><i>🚨</i><span><b>Defend</b></span></button>' : '') + plans.filter(q => !(al && q[0] === 'defend')).map(([k, i, n]) => `<button class="tr plan ${P.plan === k ? 'on' : ''}" data-plan="${k}"><i>${i}</i><span><b>${n}</b></span></button>`).join('') + V.map(([k, n, t, on, f]) => `<button class="tr ${on ? 'on' : ''}" data-tr="${k}" aria-pressed="${!!on}" aria-label="${n} ${KINDS[k]?.n || 'Group ' + k[1]}">${t ? `<img alt="" src="${thumb('u', t, P.age, P.color)}">` : '<i>⚔️</i>'}<span><b>${n}</b><small>${KINDS[k]?.n.replace(' troops', '') || '📌 ' + k[1]}</small></span>${f ? '<em>💥</em>' : ''}</button>`).join(''); el.scrollLeft = sl; el.classList.toggle('fits', el.scrollWidth <= el.clientWidth + 1); // nothing to scroll: a drag in any direction can carry troops
  }
  pick(k) { // first tap selects them, the next taps visit them one place after the other, and when there is nowhere left to go, a tap unselects
    const G = this.G; if (k === 'defend') return this.defend(); const l = this.list(k); if (!l.length) return; const again = same(l, G.sel); if (!again) { G.select(l.map(u => u.id)); G.sound('select'); this.at = 0; }
    if (again && (this.at >= this.clusters(l, 8).length || l.every(u => G.onScreen(u)))) { G.sel.clear(); this.at = 0; return G.sound('click'); }
    if (again || !l.some(u => G.onScreen(u))) { const C = this.clusters(l, 8).sort((a, b) => b.l.length - a.l.length), c = C[(this.at = this.at || 0) % C.length]; this.at++; G.easy.go(c.x, c.z); }
    if (!localStorage.getItem('epochs.seenT')) { localStorage.setItem('epochs.seenT', 1); G.ui.toast('Selected! Tap the ground to send them. ✕ Unselect lets them go', '', 6000); }
  }
  plan(k) { // Simple controls: one button moves the whole army
    const G = this.G, r = G.cmd({ c: 'plan', k }); if (r !== true) return; G.sel.clear(); G.sound('order'); const l = k === 'explore' ? G.P.units.filter(u => u.o.t === 'explore') : this.list('all'), u = l.find(u => u.o.x !== undefined); G.easy.forget(l.map(q => q.id)); if (u && k !== 'explore') G.easy.trail(l.map(q => q.id), u.o.x, u.o.z, k === 'attack');
    G.ui.toast({ attack: '⚔️ The whole army attacks', defend: '🛡️ The army guards your base', explore: '🧭 Off to explore' }[k], 'good', 4000, l[0]);
  }
  defend() { const G = this.G, A = this.alarm(); if (!A) return; const l = this.list('all').filter(u => !UNITS[u.type].naval); if (!l.length) return; G.select(l.map(u => u.id)); G.cmd({ c: 'amove', ids: l.map(u => u.id), x: A.x, z: A.z }); G.easy.go(A.x, A.z); G.ping(A.x, A.z, [1, .4, .2], 2); G.sound('order'); G.ui.toast('🚨 All troops are on their way', 'good'); }
  clusters(l, r) { const C = []; for (const u of l) { let c = C.find(q => Math.hypot(q.x - u.x, q.z - u.z) < r); if (!c) { c = { x: u.x, z: u.z, l: [] }; C.push(c); } c.l.push(u); c.x += (u.x - c.x) / c.l.length; c.z += (u.z - c.z) / c.l.length; } return C; }
  frame() { // tags over squads. Hidden while troops are selected, so they never catch an order meant for the ground
    const G = this.G, v = G.view, box = this.box; if (!box) return; const off = G.me < 0 || G.sel.size || G.ghost || G.aim || G.settings.labels === 'off' || v.cam.dist < 11 || (G.sim.arena && G.sim.arena.phase === 'buy');
    if (off) this.sq = []; else if (this.t-- <= 0) { this.t = 8; const l = G.P.units.filter(u => !u.dead && !civ(UNITS[u.type])), sc = l.filter(u => u.type === 'scout'); this.sq = [...this.clusters(l.filter(u => u.type !== 'scout'), 2.5 + v.cam.dist * .06), ...sc.map(u => ({ x: u.x, z: u.z, l: [u] }))].slice(0, 14); }
    let n = 0; for (const c of this.sq) {
      let x = 0, z = 0, m = 0, hi = 0; const k = {}; for (const u of c.l) if (!u.dead) { x += u.x; z += u.z; m++; const q = kindOf(u.type); k[q] = (k[q] || 0) + 1; if (UNITS[u.type].fly) hi = 5; } if (!m) continue; x /= m; z /= m; const p = v.project(x, v.groundY(x, z) + 1.9 + hi, z); if (!p.ok || p.x < 10 || p.y < 50 || p.x > innerWidth - 10 || p.y > innerHeight - 30) continue;
      let e = this.tags[n]; if (!e) { e = this.tags[n] = document.createElement('button'); box.append(e); } e._c = c; const b = Object.keys(k).sort((a, q) => k[q] - k[a])[0], h = KINDS[b].i + (m > 1 ? ' ' + m : ''); if (e._h !== h) { e._h = h; e.textContent = h; e.dataset.sq = n; e.setAttribute('aria-label', `Select ${m} ${KINDS[b].n}`); } e.style.transform = `translate(${x = p.x | 0}px,${p.y | 0}px) translate(-50%,-100%)`; if (e._o !== 0) { e._o = 0; e.style.display = ''; } n++;
    } for (let i = n; i < this.tags.length; i++) if (this.tags[i]._o !== 1) { this.tags[i]._o = 1; this.tags[i].style.display = 'none'; }
  }
  tag(i) { const c = this.tags[i]?._c, G = this.G; if (!c) return; G.select(c.l.filter(u => !u.dead).map(u => u.id)); G.sound('select'); }
}
