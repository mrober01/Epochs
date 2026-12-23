// Blitz (cfg.blitz): a whole war in five minutes. Both sides start with a finished town and an army, fresh troops arrive for free,
// and points decide it unless a Town Center falls first. No extra state is saved: points come from the statistics, the rest from the clock.
import { UNITS, BUILDINGS } from './data.js';
import { arenaUnits } from './modes.js';
import { setOrder } from './units.js';
import { build, free } from './story.js';
export const BLITZ = { blitz: true, map: 'plains', size: 80, startRes: 'high', res: 'high', pace: 4, popCap: 90, timeLimit: 5, reveal: true, victory: 'conquest', nukes: false, helpers: true };
const FRESH = 250, RAID = 350, FIRST = 300; // ticks: free troops every 25 s, a rival attack every 35 s, the first one after 30 s
export const points = P => P.st.kills + P.st.razed * 100;
const soldiers = P => P.units.filter(u => { const d = UNITS[u.type]; return !u.dead && !d.worker && !d.fisher && !d.naval && u.type !== 'scout'; });
function squad(sim, P, pop) { // a mixed bag of this age's troops next to the Town Center
  const L = arenaUnits(P.age).filter(k => { const d = UNITS[k]; return d.age >= P.age - 1 && d.pop < 6 && !d.nuke && d.fly !== 'plane' && d.tg !== 'a' && !d.hero; }), h = P.home, foe = sim.players[1 - P.i].home, l = Math.hypot(foe.x - h.x, foe.z - h.z) || 1, x = h.x + (foe.x - h.x) / l * 6.5, z = h.z + (foe.z - h.z) / l * 6.5; let n = 0, siege = 0;
  for (let i = 0; i < 30 && pop > 0; i++) { const k = L[sim.rnd() * L.length | 0], d = UNITS[k]; if (d.pop > pop && i < 20) continue; if (d.cls === 'siege' && siege++) continue; const [X, Z] = free(sim, P.i, k, x, z), u = sim.addUnit(k, P.i, X, Z); u.hx = X; u.hz = Z; pop -= d.pop; n++; sim.refresh(); }
  return { n, x, z };
}
export function startBlitz(sim) {
  sim.cfg.maxAge = sim.cfg.startAge; const a = sim.cfg.startAge, T = ['barracks', 'range', a ? 'siege' : 'stable', ...(a > 2 ? ['factory', 'coalplant'] : ['stable']), ...(a > 3 ? ['airbase'] : []), 'house', 'house', 'house', 'house', 'tower', 'tower'];
  for (const P of sim.players) { const h = P.home; T.forEach((t, i) => { if (P.i && t === 'tower') return; const an = i * 2.4 + .6, r = t === 'house' ? 8 : t === 'tower' ? 7 : 10.5; build(sim, P.i, t, h.x + Math.cos(an) * r, h.z + Math.sin(an) * r); }); sim.refresh();
    const tc = P.blds.find(b => b.type === 'tc'); tc.hp = tc.mhp = Math.round(tc.mhp * .6); if (P.human) P.auto.train = true; else { P.auto.attack = P.auto.age = false; P.auto.train = P.diff > 1; } squad(sim, P, 14 + a); }
}
export function updateBlitz(sim) { // every 5 ticks. A new Town Center that is still being built does not save anyone
  if (sim.over) return; const [a, b] = sim.players, T = sim.tick, tc = P => P.blds.some(q => q.type === 'tc' && q.done >= 1); if (!tc(b)) return sim.win(a.team, 'You knocked out their Town Center'); if (!tc(a)) return sim.win(b.team, 'They knocked out your Town Center');
  if (T % FRESH === 0) for (const P of sim.players) if (P.pop < sim.cfg.popCap - 6) { const q = squad(sim, P, Math.round((5 + P.age * .6) * (P.human ? 1 : [.5, .85, 1.15, 1.5][P.diff]))); if (P.human && q.n) sim.emit('bfresh', { n: q.n, x: q.x, z: q.z, p: P.i }); }
  for (const P of sim.players) if (!P.human && T >= FIRST && (T - FIRST) % RAID === 0) { const L = soldiers(P).filter(u => u.o.t === 'idle' && !u.tgt), n = Math.ceil(L.length * [.45, .65, .8, 1][P.diff]), go = L.slice(0, n); if (!go.length) continue; const from = go[0], Q = sim.players[1 - P.i]; let t = null, bd = 1e9; for (const q of Q.blds) if (q.type !== 'mines' && q.type !== 'farm') { const d = Math.hypot(q.x - from.x, q.z - from.z); if (d < bd) { bd = d; t = q; } } if (t) for (const u of go) setOrder(u, { t: 'amove', x: t.x, z: t.z }); }
  if (T >= sim.cfg.timeLimit * 600) { const p = points(a), q = points(b); sim.win(p >= q ? a.team : b.team, p === q ? 'Time is up. A draw goes to you' : 'Time is up. Most points wins'); }
}
