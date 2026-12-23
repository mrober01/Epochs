// Helpers for easy controls. undo: put units back on the orders they had. plan: Attack / Defend / Explore for the whole army.
import { UNITS } from './data.js';
import { setOrder } from './units.js';
import { target } from './brain.js';
export const soldiers = P => P.units.filter(u => { const d = UNITS[u.type]; return !u.dead && !d.worker && !d.fisher && u.type !== 'scout'; });

export const snapshot = us => us.map(u => ({ id: u.id, x: u.x, z: u.z, o: JSON.parse(JSON.stringify(u.o)), q: JSON.parse(JSON.stringify(u.q || [])), w: u.wave || 0 }));
export function undoCmd(sim, p, c) { // c.l = what snapshot() returned before the order
  let n = 0; for (const s of c.l || []) { const u = sim.ents.get(s.id); if (!u || u.k !== 'u' || u.p !== p || u.dead) continue; u.q = (s.q || []).map(o => ({ ...o })); u.wave = s.w; setOrder(u, s.o.t === 'idle' ? { t: 'move', x: s.x, z: s.z } : { ...s.o }); n++; } return n > 0;
}
export function planCmd(sim, p, c) {
  const P = sim.players[p], A = P.auto, L = soldiers(P), land = L.filter(u => !UNITS[u.type].naval), home = P.blds.find(b => b.type === 'tc') || P.home;
  if (c.k === 'attack') {
    if (!L.length) return 'You have no soldiers yet'; const t = target({ sim, P }, land[0] || L[0]); if (!t) return 'No enemy to attack'; A.attack = A.defend = true; P.plan = 'attack';
    for (const u of L) u.wave = 1; P.brain.waveN = L.length; sim.cmd(p, { c: 'amove', ids: L.map(u => u.id), x: t.x, z: t.z }); return true;
  }
  if (c.k === 'defend') { A.attack = false; A.defend = true; P.plan = 'defend'; for (const u of L) u.wave = 0; const far = land.filter(u => Math.hypot(u.x - home.x, u.z - home.z) > 13); if (far.length) sim.cmd(p, { c: 'move', run: 1, ids: far.map(u => u.id), x: home.x + 5, z: home.z + 5 }); return true; }
  if (c.k === 'explore') { let s = P.units.filter(u => u.type === 'scout' && !u.dead); if (!s.length) s = land.filter(u => u.o.t === 'idle').slice(0, 1); if (!s.length) s = land.slice(0, 1); if (!s.length) return 'You have nobody to send yet'; A.scout = true; P.plan = 'explore'; sim.cmd(p, { c: 'explore', ids: s.map(u => u.id) }); return true; }
  return false;
}
