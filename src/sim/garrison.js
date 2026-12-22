// Soldiers and villagers inside buildings. People inside are plain objects in b.gar (so saves just work) and are not in sim.units.
// They are safe, heal slowly, and make the building shoot faster. If it falls, they climb out wounded.
import { UNITS, BUILDINGS } from './data.js';
import { setOrder } from './units.js';
export const ROOM = { tower: 4, castle: 12, tc: 10 };
export const inside = b => (b.gar ? b.gar.length : 0);
export const fits = u => { const d = UNITS[u.type]; return !u.dead && !u.boss && d.cls === 'inf' && !d.hero && !d.fly && !d.naval; };
const hasRoom = b => b && !b.dead && b.k === 'b' && b.done >= 1 && ROOM[b.type] > inside(b);
// attack speed of the building: shooters help most, villagers a little
export function gunners(b) { let m = 1; if (b.gar) for (const u of b.gar) { const d = UNITS[u.type]; m += d.worker ? .06 : d.rng > 1.5 ? .22 : .1; } return Math.min(m, 3); }

export function enter(sim, u, b) {
  if (!hasRoom(b) || b.p !== u.p || !fits(u)) return false;
  (b.gar || (b.gar = [])).push({ ...u, path: null, preq: null, pk: '', q: [], tgt: 0, o: { t: 'idle' }, ret: u.o.ret || null });
  u.dead = 1; sim.ents.delete(u.id); sim.emit('enter', { x: b.x, z: b.z, p: b.p, id: b.id }); return true;
}
export function leave(sim, b, harm = 0) {
  const L = b.gar || []; b.gar = []; if (!sim.players[b.p].alive) return 0; const P = sim.players[b.p];
  L.forEach((s, i) => {
    const d = UNITS[s.type], e = sim.exitPoint(b, d.r + .15 + (i % 3) * .5), u = { ...s, x: e.x, z: e.z, px: e.x, pz: e.z, hx: e.x, hz: e.z, mv: 0, stuck: 0 }, m = sim.unitHp(u.type, u.p) * (u.big || 1);
    u.hp = Math.max(1, u.hp * m / u.mhp * (1 - harm)); u.mhp = m; const o = u.ret; delete u.ret; setOrder(u, o && sim.ents.get(o.id) ? o : { t: 'idle' }); sim.ents.set(u.id, u); sim.units.push(u); P.units.push(u);
  });
  return L.length;
}
export function garrisonCmd(sim, p, c) {
  const P = sim.players[p];
  if (c.c === 'leave') { const b = sim.ents.get(c.id); return !!(b && b.p === p && b.k === 'b' && leave(sim, b)); }
  const send = (us, b) => { let n = 0, room = ROOM[b.type] - inside(b) - P.units.filter(u => !u.dead && u.o.t === 'garrison' && u.o.id === b.id && !us.includes(u)).length; for (const u of us) { if (n >= room) break; const o = u.o.t === 'gather' ? { t: 'gather', id: u.o.id, r: u.o.r, x: u.o.x, z: u.o.z } : null; u.q = []; setOrder(u, { t: 'garrison', id: b.id, ret: o }); n++; } return n; };
  if (c.c === 'call') { // fill this building with whoever is close: soldiers for a tower or castle, villagers for a town center
    const b = sim.ents.get(c.id); if (!b || b.p !== p || !ROOM[b.type]) return false; if (!hasRoom(b)) return 'It is full'; const tc = b.type === 'tc', R = tc ? 40 : 28;
    const us = P.units.filter(u => fits(u) && u.o.t !== 'garrison' && !!UNITS[u.type].worker === tc && u.type !== 'scout' && Math.hypot(u.x - b.x, u.z - b.z) < R).sort((a, z) => (UNITS[z.type].rng > 1.5) - (UNITS[a.type].rng > 1.5) || Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(z.x - b.x, z.z - b.z));
    return send(us, b) > 0 || (tc ? 'No villagers nearby' : 'No foot soldiers nearby');
  }
  let us = (c.ids || []).map(i => sim.ents.get(i)).filter(u => u && u.k === 'u' && u.p === p && fits(u)); if (!us.length) return 'Only people on foot can go inside';
  if (c.id) { const b = sim.ents.get(c.id); if (!b || b.p !== p || !ROOM[b.type]) return false; return hasRoom(b) && send(us, b) > 0 ? true : 'It is full'; }
  let sent = 0; for (const b of P.blds.filter(hasRoom).sort((a, z) => Math.hypot(a.x - us[0].x, a.z - us[0].z) - Math.hypot(z.x - us[0].x, z.z - us[0].z))) { if (!us.length) break; const n = send(us, b); sent += n; us = us.slice(n); } // no building named: use the nearest ones
  return sent > 0 || (P.blds.some(b => ROOM[b.type]) ? 'Everything is full' : 'Build a Watch Tower first');
}
export function updateGarrisons(sim) { // once per second
  for (const b of sim.blds) if (b.gar && b.gar.length) for (const u of b.gar) if (u.hp < u.mhp) u.hp = Math.min(u.mhp, u.hp + 2 + u.mhp * .01);
}
