// The strategic brain. Runs computer opponents AND the human's autopilot modules (P.auto flags).
// It only acts through sim.cmd(), exactly like a person would.
import { UNITS, BUILDINGS, TECHS, AGES, DIFFS, STRIKES, HOUSE_POP, RES } from './data.js';
import { techsFor } from './commands.js';

const count = (P, t, doneOnly) => { let n = 0; for (const b of P.blds) if (b.type === t && (!doneOnly || b.done >= 1)) n++; return n; };
const queued = (P, u) => { let n = 0; for (const b of P.blds) for (const q of b.q) if (q.u === u) n++; return n; };

export function think(sim, P) {
  const A = P.auto, B = P.brain, diff = DIFFS[P.human ? 2 : P.diff];
  if (!P.human) { P.think = diff.think; P.bonus = diff.gather; }
  const vills = P.units.filter(u => UNITS[u.type].worker), army = P.units.filter(u => !UNITS[u.type].worker && !UNITS[u.type].fisher && u.type !== 'scout');
  const tcs = P.blds.filter(b => b.type === 'tc' && b.done >= 1);
  const ctx = { sim, P, A, B, diff, vills, army, tcs, home: tcs[0] || P.blds[0] || P.home, reserve: {} };
  // saving goals: what we refuse to spend on lesser things
  if (A.age && P.age < sim.cfg.maxAge && !P.ageing && vills.length >= Math.min(diff.vills * .55, 9 + P.age * 6)) ctx.reserve = AGES[P.age + 1].cost;
  if (A.workers) { workers(ctx); if (sim.tick % 40 < 20) fishing(ctx); }
  if (A.balance) balance(ctx);
  if (A.build) build(ctx);
  if (A.age) age(ctx);
  if (A.research) research(ctx);
  if (A.train) train(ctx);
  if (A.defend) defend(ctx);
  if (A.attack) attack(ctx);
  if (A.supers) supers(ctx);
  if (A.scout) for (const u of P.units) if (u.type === 'scout' && u.o.t === 'idle' && !u.tgt) sim.cmd(P.i, { c: 'explore', ids: [u.id] });
  if (A.build || A.balance) market(ctx);
}

const canSpend = (c, cost, slack = 1) => { const r = c.P.res; for (const k in cost) if (r[k] - (c.reserve[k] || 0) * slack < cost[k]) return false; return true; };

function wants(c) { // relative need per gatherable resource
  const { P } = c, w = { ...P.weights }, r = P.res, need = { food: 1.25, wood: 1.15 - P.age * .06, stone: P.age > 2 ? .55 : .32, gold: .5 + Math.min(P.age, 5) * .34 };
  const s = {}; for (const k in need) { const tgt = 350 + P.age * 220 + (c.reserve[k] || 0); s[k] = need[k] * (w[k] ?? 1) * Math.max(.12, Math.min(2.2, 1.6 - r[k] / tgt)); }
  if (P.age === 0 && c.vills.length < 10) { s.stone = 0; s.gold *= .3; } if (r.stone > 900) s.stone = 0; return s;
}
function tally(c) { const n = { food: 0, wood: 0, stone: 0, gold: 0 }; for (const v of c.vills) if (v.o.t === 'gather') { const k = v.o.r || (v.carry && v.carry.r); if (k in n) n[k]++; } return n; }
function neediest(c, n) { const s = wants(c); let best = 'food', bv = -1; for (const k in s) { const v = s[k] / (n[k] + .7); if (v > bv) { bv = v; best = k; } } return best; }
export function sendTo(c, v, kind) {
  const { sim, P } = c, hx = c.home.x, hz = c.home.z; let t = null;
  if (kind === 'food') { t = sim.nearestRes(hx, hz, 'food', 17); const f = sim.nearestFarm(v); if (!t || (f && sim.dist(v, f) < 14)) t = f || t; if (!t) t = sim.nearestRes(v.x, v.z, 'food', 30); }
  else { let bd = 1e9; for (const b of P.blds) if (b.done >= 1 && BUILDINGS[b.type].drop) { const r = sim.nearestRes(b.x, b.z, kind, 24); if (r) { const d = Math.hypot(r.x - b.x, r.z - b.z) * 2 + Math.hypot(r.x - v.x, r.z - v.z) * .4; if (d < bd) { bd = d; t = r; } } } if (!t) t = sim.nearestRes(hx, hz, kind, 55); }
  if (!t) return false; sim.cmd(P.i, { c: 'gather', ids: [v.id], id: t.id }); v.o.r = kind; return true;
}
function workers(c) {
  const { sim, P, diff, vills, tcs } = c; const cap = Math.min(diff.vills, P.human ? Math.min(60, sim.cfg.popCap * .42) : sim.cfg.popCap * .45);
  for (const t of tcs) if (vills.length + queued(P, 'villager') < cap && t.q.length < 2 && P.pop < P.cap && P.res.food >= 50 + (vills.length > cap * .75 ? c.reserve.food || 0 : 0)) sim.cmd(P.i, { c: 'train', id: t.id, u: 'villager', n: 1 });
  const n = tally(c); for (const v of vills) if (v.o.t === 'idle') {
    const site = P.blds.find(b => b.done < 1 && !vills.some(q => q.o.t === 'build' && q.o.id === b.id)); if (site) { sim.cmd(P.i, { c: 'build', ids: [v.id], id: site.id }); v.o.id = site.id; continue; }
    const k = neediest(c, n); if (sendTo(c, v, k)) n[k]++; else for (const q of ['wood', 'food', 'gold', 'stone']) if (q !== k && sendTo(c, v, q)) { n[q]++; break; }
  }
}
function fishing(c) { // a few boats per dock while there is fish nearby
  const { sim, P } = c; for (const b of P.blds) if (b.type === 'dock' && b.done >= 1 && b.q.length < 1 && P.units.filter(u => UNITS[u.type].fisher).length < 4 && sim.nearestRes(b.x, b.z, 'fish', 30) && canSpend(c, UNITS.fishboat.cost, .6)) sim.cmd(P.i, { c: 'train', id: b.id, u: 'fishboat', n: 1 });
}
function shore(c) { // closest legal dock site to home
  const { sim, P, home, B } = c; if (B.noDock > sim.tick) return null; for (let r = 7; r <= 30; r += 1.5) for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, x = Math.round(home.x + Math.cos(a) * r), z = Math.round(home.z + Math.sin(a) * r); if (sim.canPlace('dock', P.i, x, z)) return [x, z]; } B.noDock = sim.tick + 1200; return null;
}
function balance(c) {
  const { sim, P, vills, B } = c; if (sim.tick - (B.bal || 0) < 80) return; B.bal = sim.tick; const n = tally(c), s = wants(c), tot = Object.values(s).reduce((a, b) => a + b, 0), g = Object.values(n).reduce((a, b) => a + b, 0); if (g < 4) return;
  let hi = null, lo = null, hv = 0, lv = 0; for (const k in s) { const d = n[k] - s[k] / tot * g; if (d > hv) { hv = d; hi = k; } if (d < lv) { lv = d; lo = k; } }
  if (hi && lo && hv > 1.2 && lv < -1) { let m = Math.min(3, Math.floor(Math.min(hv, -lv))); for (const v of vills) if (m > 0 && v.o.t === 'gather' && v.o.r === hi && !v.back) { if (sendTo(c, v, lo)) m--; else break; } }
}

export function near4(vills, lack) { // up to 3 villagers from the resource that has the most people
  const g = {}; for (const v of vills) if (v.o.t === 'gather' && v.o.r && v.o.r !== lack && !(v.carry && v.carry.n > 4)) (g[v.o.r] = g[v.o.r] || []).push(v); const b = Object.values(g).sort((x, y) => y.length - x.length)[0]; return b && b.length > 3 ? b.slice(0, 3) : [];
}

// ---- construction
export function spot(c, type, cx, cz, rMin, rMax, margin = 1) {
  const { sim, P } = c, s = BUILDINGS[type].s, N = sim.N; const a0 = sim.rnd() * 6.28;
  for (let r = rMin; r <= rMax; r += 1.3) { const n = Math.ceil(r * 2.4) + 4; for (let i = 0; i < n; i++) {
    const a = a0 + i / n * 6.283, tx = Math.round(cx + Math.cos(a) * r - s / 2), tz = Math.round(cz + Math.sin(a) * r - s / 2); if (!sim.canPlace(type, P.i, tx, tz)) continue;
    let ok = true; for (let z = tz - margin; ok && z < tz + s + margin; z++) for (let x = tx - margin; x < tx + s + margin; x++) { const e = sim.cell[z * N + x]; if (e) { const q = sim.ents.get(e); if (!(q && q.type === 'tree') || type === 'tc') { ok = false; break; } } } if (ok) return [tx, tz];
  } } return null;
}
export function put(c, type, at, nb = 2) {
  if (!at) return false; const { sim, P, vills } = c, cx = at[0] + BUILDINGS[type].s / 2, cz = at[1] + BUILDINGS[type].s / 2;
  const free = vills.filter(v => v.o.t !== 'build').sort((a, b) => (a.x - cx) ** 2 + (a.z - cz) ** 2 - (b.x - cx) ** 2 - (b.z - cz) ** 2).slice(0, nb); if (!free.length) return false;
  const r = sim.cmd(P.i, { c: 'place', type, tx: at[0], tz: at[1], ids: free.map(v => v.id), keep: true }); return !!(r && r.id);
}
export function deposit(c, kind) { const { sim, P, home } = c; let best = null, bd = 60; for (const d of sim.deps) { if (d.type !== kind || sim.cell[(d.z | 0) * sim.N + (d.x | 0)] !== d.id) continue; const q = Math.hypot(d.x - home.x, d.z - home.z); if (q < bd && sim.canPlace(kind === 'oil' ? 'oilwell' : 'umine', P.i, d.x - 1, d.z - 1)) { let danger = false; for (const b of sim.blds) if (sim.enemy(P.i, b.p) && Math.hypot(b.x - d.x, b.z - d.z) < 14) danger = true; if (!danger) { bd = q; best = d; } } } return best && [best.x - 1, best.z - 1]; }

const A_ALL = P => P.auto.train && P.auto.attack; // everything handed over
function build(c) {
  const { sim, P, B, diff, vills, home, tcs } = c; if (!vills.length) return; const a = P.age, sites = P.blds.filter(b => b.done < 1), n = t => count(P, t);
  for (const s of sites) if (!vills.some(v => v.o.t === 'build' && v.o.id === s.id || v.q.some(q => q.id === s.id))) { const v = vills.filter(v => v.o.t !== 'build').sort((x, y) => (x.x - s.x) ** 2 + (x.z - s.z) ** 2 - (y.x - s.x) ** 2 - (y.z - s.z) ** 2)[0]; if (v) sim.cmd(P.i, { c: 'build', ids: [v.id], id: s.id, keep: true }); }
  if (sites.length >= 2 + (vills.length > 25 ? 2 : 0)) return;
  const ok = t => sim.afford(P.i, BUILDINGS[t].cost), near = (t, r0 = 5, r1 = 24, m = 1) => ok(t) && put(c, t, spot(c, t, home.x, home.z, r0, r1, m), BUILDINGS[t].time > 25 ? 4 : 2);
  if (!tcs.length && !n('tc')) return near('tc', 0, 20);
  const pending = sites.filter(b => b.type === 'house').length * HOUSE_POP[a]; if (P.cap + pending < sim.cfg.popCap && P.pop + 5 + a * 3 > P.cap + pending && near('house', 6)) return;
  // economy
  const hour = sim.tick - (B.st || -999); if (hour > 150) { B.st = sim.tick; for (const k of ['wood', 'gold', 'stone']) { if (!ok('storehouse')) break; const g = vills.filter(v => v.o.t === 'gather' && v.o.r === k); if (g.length < 2) continue; const v = g[0], t = sim.ents.get(v.o.id); if (!t || t.k !== 'r') continue; const d = sim.nearestDrop(t.p === undefined ? { ...t, p: P.i } : t); if (d && sim.dist(t, d) > 6 && !sites.some(s => s.type === 'storehouse')) { if (put(c, 'storehouse', spot(c, 'storehouse', t.x, t.z, 1.5, 6, 0), 2)) return; } } }
  const berries = sim.nearestRes(home.x, home.z, 'food', 16), farmsWanted = sim.city ? (sim.city.need.food < .9 ? Math.min(16, n('farm', 1) + 1) : 0) : Math.min(22, Math.round(vills.length * (berries ? .12 : .38))) * (n('vfarm') > 3 ? .5 : 1);
  if (n('farm') < farmsWanted && (vills.length > 9 || !berries) && P.res.wood > 90 && !sites.some(s => s.type === 'farm')) { const drops = P.blds.filter(b => b.type === 'tc' || (b.type === 'storehouse' && Math.hypot(b.x - home.x, b.z - home.z) < 12)); const d = drops[(sim.rnd() * drops.length) | 0] || home; if (put(c, 'farm', spot(c, 'farm', d.x, d.z, 3.5, 11, 0), 1)) return; }
  if (P.pwUse > P.pwMake * .92 || (P.pwUse && P.pwMake - P.pwUse < 30)) { const t = ['fusion', 'nuclear', 'solar', 'coalplant'].find(t => sim.buildable(t, P.i) && ok(t)); if (t && !sites.some(s => BUILDINGS[s.type].pw > 0) && near(t, 9, 26)) return; }
  if (sim.city) { // it runs the utilities; the rest is the player's town, but it lends a hand when something has been missing for a while
    const C = sim.city, full = C.pop > C.cap * .8 * (.15 + C.h * .95), low = Object.entries(C.need).filter(([k, v]) => v < .6 && k !== 'food' && k !== 'power').sort((x, y) => x[1] - y[1])[0]; if (!low && !full) { B.cw = sim.tick; } if (n('market') < 1 && near('market', 7)) return;
    if (sim.tick - (B.cw || 0) < (A_ALL(P) ? 100 : 900)) return; B.cw = sim.tick; const t = low && (!full || low[1] < .4) ? { fun: a > 2 && C.pop > 450 && ok('stadium') ? 'stadium' : a > 1 && C.pop > 250 && !n('funfair') && ok('funfair') ? 'funfair' : 'park', jobs: a > 0 && !n('sawmill') ? 'sawmill' : a > 1 && !n('bank') ? 'bank' : n('market') > n('lab') ? 'lab' : 'market', safe: a > 0 && !n('hospital') ? 'hospital' : 'tower', clean: a > 4 ? 'solar' : 'park' }[low[0]] : a > 2 && ok('apartments') ? 'apartments' : 'house'; near(t, 5, 34); return;
  }
  // ordered wish list: [type, how many, minimum villagers]
  const W = [['barracks', 1, 9], ['storehouse', 1, 7], ...(a >= 3 ? [['oilwell', 2, 10], ['coalplant', n('nuclear') + n('fusion') + n('solar') ? 0 : 1, 10], ['factory', 1, 12], ['airbase', 1, 16]] : []), ['range', 1, 14], ['lab', 1, 14], ['market', 1, 18], ['stable', 1, 18], ['oilwell', 2 + (a > 4 ? 2 : 0), 14], ['coalplant', 1, 14], ['factory', 1, 18], ['umine', 1 + (a > 5 ? 2 : 0), 16], ['airbase', 1, 20], ['siege', 1, 22], ['mill', n('farm') > 3 ? 1 : 0, 14], ['sawmill', 1, 20], ['bank', 1, 20], ['refinery', n('oilwell') > 1 ? 1 : 0, 18], ['hospital', 1, 22], ['steelworks', n('factory') ? 1 : 0, 26], ['tower', 1 + Math.min(5, a), 20], ['castle', a > 1 ? 1 : 0, 24], ['nuclear', 1, 24], ['vfarm', a > 5 ? 5 : 3, 20], ['datacenter', a > 5 ? 3 : 2, 20], ['sam', 2, 24], ['silo', P.auto.supers ? 1 : 0, 24], ['abm', 1, 24], ['fusion', 1, 22], ['shieldgen', 1, 24], ['lasertower', 4, 24], ['teslatower', a > 5 ? 1 : 3, 24], ['mines', a > 1 ? 2 : 0, 24], ['empgen', P.auto.supers ? 1 : 0, 24], ['uplink', P.auto.supers ? 1 : 0, 24], ['fabricator', 3, 20], ['horizon', P.auto.supers ? 1 : 0, 24], ['barracks', 2, 30], ['factory', 2 + (a > 5 ? 1 : 0), 30], ['airbase', 2, 32], ['tc', a > 1 ? 2 : 1, 30], ['lab', 2, 34]];
  if (!n('dock') && vills.length >= (sim.cfg.map === 'islands' ? 10 : 15) && canSpend(c, BUILDINGS.dock.cost, .8) && put(c, 'dock', shore(c), 2)) return;
  for (const [t, k, mv] of W) {
    if (vills.length < Math.min(mv, diff.vills * .8) || n(t) >= k || !sim.buildable(t, P.i)) continue; const D = BUILDINGS[t];
    if (!canSpend(c, D.cost, ['barracks', 'storehouse', 'oilwell', 'coalplant', 'umine', 'lab'].includes(t) ? 0 : .8)) { if ((t === 'factory' || t === 'airbase') && !n(t)) return; continue; } // save up for heavy industry
    if (D.on) { if (put(c, t, deposit(c, D.on), 2)) return; continue; }
    const def = D.cat === 'def' && t !== 'castle'; if (t === 'tc') { const g = sim.res.filter(r => r.type === 'gold' && Math.hypot(r.x - home.x, r.z - home.z) > 22).sort((x, y) => Math.hypot(x.x - home.x, x.z - home.z) - Math.hypot(y.x - home.x, y.z - home.z))[0]; if (g && put(c, t, spot(c, t, g.x, g.z, 4, 10), 5)) return; continue; }
    if (near(t, def ? 9 : D.s > 3 ? 9 : 7, def ? 17 : 28)) return;
  }
}
function age(c) { const { sim, P } = c; if (P.age < sim.cfg.maxAge && !P.ageing && Object.keys(c.reserve).length && sim.afford(P.i, AGES[P.age + 1].cost)) sim.cmd(P.i, { c: 'age' }); }
function research(c) {
  const { sim, P } = c; const labs = P.blds.filter(b => b.type === 'lab' && b.done >= 1 && b.q.length < 1); if (!labs.length) return;
  const l = techsFor(sim, P.i).sort((a, b) => TECHS[a].age - TECHS[b].age); for (const k of l) { if (k === 'satellites' && !P.human) continue; if (canSpend(c, TECHS[k].cost, .9)) { sim.cmd(P.i, { c: 'research', k, id: labs[0].id }); return; } }
}
function market(c) {
  const { sim, P, B } = c; if (!count(P, 'market', true) || sim.tick - (B.mk || 0) < 50) return; B.mk = sim.tick; const r = P.res, g = ['food', 'wood', 'stone', 'gold'], base = 600 + P.age * 350;
  const lim = { food: base, gold: base, wood: Math.min(base, 500 + P.age * 200), stone: Math.min(base, 500 + P.age * 200), oil: P.age > 3 ? 900 : 700 }; if (P.age >= 3) g.push('oil');
  let lo = [...g].sort((a, b) => r[a] - r[b])[0]; if (P.age >= 3 && r.oil < 100) lo = 'oil'; else if (P.age >= 5 && r.uran < 60) lo = 'uran'; const hi = g.filter(k => k !== lo).sort((a, b) => (r[b] - lim[b]) - (r[a] - lim[a]))[0]; // sell what is furthest over its own limit
  if (r[hi] > lim[hi] && r[lo] < 400) sim.cmd(P.i, { c: 'trade', from: hi, to: lo, n: 200 });
}

// ---- military
const val = u => { const d = UNITS[u.type]; return (d.hp / 100 + d.atk / d.cd / 6) * (.4 + .6 * u.hp / u.mhp); };
function train(c) {
  const { sim, P, B, army, diff, vills } = c; const milCap = sim.cfg.popCap - Math.max(vills.length, diff.vills * .8); let used = 0; for (const u of army) used += UNITS[u.type].pop; if (used >= milCap * diff.army) return;
  const early = P.age < 2 && !(P.attacked && sim.tick - P.attacked.t < 300); if (early && army.length > 5 + P.diff * 3 + P.age * 6) return;
  let air = 0; for (const Q of sim.players) if (sim.enemy(P.i, Q.i)) for (const u of Q.units) if (UNITS[u.type].fly) air += UNITS[u.type].pop; B.air = air;
  // heavy weapons first; while saving for them, cheap infantry waits (unless we are weak or under attack)
  if (B.ageAt !== P.age) { B.ageAt = P.age; B.ageT = sim.tick; } const stale = sim.tick - B.ageT > 3000 / (sim.cfg.pace || 1); // stuck in one age for 5 minutes: stop spending every coin on troops, even under attack
  const HEAVY = { factory: 3, airbase: 2, siege: 1 }, threatened = P.attacked && sim.tick - P.attacked.t < 200, saved = { ...c.reserve }, order = P.blds.filter(b => b.done >= 1 && b.type !== 'tc').sort((x, y) => (HEAVY[y.type] || 0) - (HEAVY[x.type] || 0));
  for (const b of order) {
    if (b.q.length >= 2 || b.rep) continue; let opts = Object.keys(UNITS).filter(k => UNITS[k].from === b.type && UNITS[k].age <= P.age && !(UNITS[k].last < P.age) && k !== 'scout' && !UNITS[k].fisher); if (b.type === 'dock') { let n = 0; for (const u of army) if (UNITS[u.type].naval) n++; if (n >= (sim.cfg.map === 'islands' ? 12 : 5) || army.length < 8) continue; } if (b.type === 'castle' && P.units.some(u => UNITS[u.type].hero)) continue; if (!opts.length) continue;
    const newest = Math.max(...opts.map(k => UNITS[k].age)); opts = opts.filter(k => UNITS[k].age >= newest - 1);
    const w = opts.map(k => { const d = UNITS[k]; let s = Math.pow(2.3, d.age - P.age) * (d.pop > 8 ? .35 : 1); if (d.tg === 'a') s *= air > 6 ? 2 : .12; if (d.cls === 'siege') { let n = 0; for (const u of army) if (UNITS[u.type].cls === 'siege') n++; if (n > army.length * .22 + 1) s = 0; } if (d.nuke) { let n = 0; for (const u of army) if (UNITS[u.type].nuke) n++; if (n > 2) s = 0; } return s; });
    let r = sim.rnd() * w.reduce((x, y) => x + y, 0), i = 0; while (i < w.length - 1 && (r -= w[i]) > 0) i++; if (!(w[i] > 0)) continue; const cost = UNITS[opts[i]].cost;
    if (canSpend(c, cost, threatened ? (stale && army.length > 9 ? .8 : 0) : army.length < 6 + P.age * 3 ? .4 : 1.05)) sim.cmd(P.i, { c: 'train', id: b.id, u: opts[i], n: 1 }); else if (HEAVY[b.type] > 1 && !b.q.length && !threatened && army.length >= 8) { c.reserve = { ...c.reserve }; for (const k in cost) c.reserve[k] = Math.max(c.reserve[k] || 0, (saved[k] || 0) + cost[k]); }
  }
}
function defend(c) {
  const { sim, P, B, army, vills } = c, A = P.attacked; if (!A || sim.tick - A.t > 60) { if (B.def && sim.tick - A.t > 160) { B.def = 0; } return; }
  if (Math.hypot(A.x - c.home.x, A.z - c.home.z) > 42 || !A.b) return; if (B.def && sim.tick - B.def < 40) return; B.def = sim.tick;
  const ids = army.filter(u => !UNITS[u.type].naval && !(P.human && Math.hypot(u.x - A.x, u.z - A.z) > 30) && (u.o.t === 'idle' || (u.wave && Math.hypot(u.x - A.x, u.z - A.z) < 45)) && !u.tgt).map(u => u.id); if (ids.length) sim.cmd(P.i, { c: 'amove', ids, x: A.x, z: A.z });
}
function attack(c) {
  const { sim, P, B, army, diff } = c; const now = sim.tick / 10 * (sim.cfg.pace || 1); if (sim.tick / 10 < sim.cfg.peace * 60) return;
  const foes = sim.players.filter(q => q.alive && q.team !== P.team); if (!foes.length) return;
  const waveArmy = army.filter(u => u.wave), home = army.filter(u => !u.wave);
  // keep the current wave moving
  if (waveArmy.length) {
    const idle = waveArmy.filter(u => u.o.t === 'idle' && !u.tgt && !(UNITS[u.type].naval && u.nt > sim.tick)); for (const u of idle) if (UNITS[u.type].naval) u.nt = sim.tick + 250; if (idle.length) { const t = target(c, idle[0]); if (t) sim.cmd(P.i, { c: 'amove', ids: idle.map(u => u.id), x: t.x, z: t.z }); }
    if (waveArmy.length < (B.waveN || 6) * .25 && P.units.length) { for (const u of waveArmy) u.wave = 0; sim.cmd(P.i, { c: 'move', run: 1, ids: waveArmy.map(u => u.id), x: c.home.x + 6, z: c.home.z + 6 }); }
  }
  B.next = B.next || (P.human ? 0 : diff.aggro); if (now < B.next) return; let v = 0; for (const u of home) v += val(u); let ev = 1e9; for (const f of foes) { let s = 0; for (const u of f.units) if (!UNITS[u.type].worker) s += val(u); if (s < ev) ev = s; }
  const enough = home.length >= diff.wave * (P.age > 4 ? .8 : 1) && v > ev * .75 || home.length > diff.wave * 2.4 || P.pop > sim.cfg.popCap * .9; if (!enough) return;
  const t = target(c, c.home); if (!t) return; for (const u of home) u.wave = 1; B.waveN = home.length; B.next = now + (P.human ? 45 : diff.aggro * .4); sim.cmd(P.i, { c: 'amove', ids: home.map(u => u.id), x: t.x, z: t.z }); sim.emit('wave', { p: P.i, x: t.x, z: t.z });
}
export function target(c, from) { const { sim, P } = c; let best = null, bd = 1e9; for (const Q of sim.players) { if (Q.team === P.team || !Q.alive) continue; for (const b of Q.blds) { if (b.type === 'wall' || b.type === 'gate' || b.type === 'farm' || b.type === 'mines') continue; const d = Math.hypot(b.x - from.x, b.z - from.z) - (b.type === 'tc' ? 10 : 0); if (d < bd) { bd = d; best = b; } } if (!best) for (const u of Q.units) { const d = Math.hypot(u.x - from.x, u.z - from.z); if (d < bd) { bd = d; best = u; } } } return best; }
function supers(c) {
  const { sim, P } = c; if (sim.tick / 10 < sim.cfg.peace * 60) return;
  for (const b of P.blds) { const k = BUILDINGS[b.type].strike; if (!k || b.done < 1) continue; if (STRIKES[k].cost && b.stock + b.q.length < 1 && canSpend(c, STRIKES[k].cost, .5)) sim.cmd(P.i, { c: 'arm', id: b.id }); if (b.stock > 0) { const t = juicy(c, STRIKES[k].r); if (t) sim.cmd(P.i, { c: 'strike', id: b.id, x: t.x, z: t.z }); } }
  if (sim.cfg.nukes) for (const u of c.army) if (UNITS[u.type].nuke && !(u.nk > 0) && u.o.t !== 'bombnuke' && u.wave) { const t = juicy(c, 8); if (t) { sim.cmd(P.i, { c: 'bombnuke', ids: [u.id], x: t.x, z: t.z }); break; } }
}
function juicy(c, r) { // best enemy cluster that does not contain our own stuff
  const { sim, P } = c; let best = null, bs = 25; for (const Q of sim.players) { if (Q.team === P.team || !Q.alive) continue; for (let i = 0; i < 12 && Q.blds.length; i++) { const b = Q.blds[(sim.rnd() * Q.blds.length) | 0]; if (P.human && !sim.fog[(b.z | 0) * sim.N + (b.x | 0)]) continue; let s = 0; for (const x of sim.blds) if (Math.hypot(x.x - b.x, x.z - b.z) < r) s += sim.enemy(P.i, x.p) ? x.s * x.s : -40; sim.forNear(b.x, b.z, r, u => { s += sim.enemy(P.i, u.p) ? UNITS[u.type].pop * 1.5 : -6; }); if (s > bs) { bs = s; best = b; } } } return best;
}
export { RES };
