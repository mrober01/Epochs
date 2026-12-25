// Every player action (human, autopilot or AI) goes through runCommand. Returns true/false or an error string.
import { UNITS, BUILDINGS, TECHS, AGES, STRIKES, RES } from './data.js';
import { arenaCmd, god } from './modes.js';
import { smashCmd } from './smash.js';
import { stompCmd } from './stomp.js';
import { standCmd } from './stand.js';
import { undoCmd, planCmd } from './plans.js';
import { adviceCmd } from './advise.js';
import { garrisonCmd, leave } from './garrison.js';
import { setOrder } from './units.js';
import { launch, useAbility } from './combat.js';

const mine = (sim, p, ids) => (ids || []).map(i => sim.ents.get(i)).filter(u => u && u.k === 'u' && u.p === p && !u.dead);
function give(u, o, q) { if (q && u.o.t !== 'idle') u.q.push(o); else { u.q = []; setOrder(u, o); } }

export function formation(sim, us, x, z) { // spread units over a grid around the target, slow/ranged at the back
  if (!us.length) return []; if (us.length === 1) return [[us[0], x, z]]; let cx = 0, cz = 0, mr = 0; for (const u of us) { cx += u.x; cz += u.z; mr = Math.max(mr, UNITS[u.type].r); } cx /= us.length; cz /= us.length;
  const a = Math.atan2(x - cx, z - cz), s = Math.sin(a), c = Math.cos(a), cols = Math.ceil(Math.sqrt(us.length * 1.7)), gap = Math.max(.75, mr * 2.1), N = sim.N;
  return [...us].sort((p, q) => UNITS[p.type].rng - UNITS[q.type].rng).map((u, i) => { const rows = Math.ceil(us.length / cols), k = (i % cols - (cols - 1) / 2) * gap, r = ((rows - 1) / 2 - ((i / cols) | 0)) * gap; let gx = x + c * k + s * r, gz = z - s * k + c * r; if (!UNITS[u.type].fly && (!sim.inMap(gx, gz) || !sim.walkerOf(u)((gz | 0) * N + (gx | 0)))) { gx = x; gz = z; } return [u, gx, gz]; });
}
export function trainable(sim, p, type) { const d = UNITS[type], P = sim.players[p]; return d.age <= P.age; }
export function techsFor(sim, p) { const P = sim.players[p]; return Object.keys(TECHS).filter(k => !P.tech[k] && TECHS[k].age <= P.age && !P.blds.some(b => b.q.some(q => q.tech === k))); }
export function tradeRate(sim, p) { return sim.players[p].tech.banking ? .78 : .62; }

export function runCommand(sim, p, c) {
  const P = sim.players[p]; if (!P || !P.alive) return false;
  switch (c.c) {
    case 'move': case 'amove': { const us = mine(sim, p, c.ids); for (const [u, x, z] of formation(sim, us, c.x, c.z)) { const o = { t: c.c, x, z }; if (c.c === 'move' && !c.q) { if (c.run || (sim.tick - (u.mvT ?? -99) < 30)) o.run = 1; u.mvT = sim.tick; } give(u, o, c.q); } return us.length > 0; }
    case 'patrol': { const us = mine(sim, p, c.ids); for (const [u, x, z] of formation(sim, us, c.x, c.z)) give(u, { t: 'patrol', x, z, bx: u.x, bz: u.z }, c.q); return true; }
    case 'attack': { const t = sim.ents.get(c.id); if (!t || t.k === 'r') return false; for (const u of mine(sim, p, c.ids)) { const d = UNITS[u.type]; if (d.worker && t.k === 'u' && c.auto) continue; if (d.bldOnly && t.k !== 'b') continue; give(u, { t: 'attack', id: c.id }, c.q); } return true; }
    case 'gather': { const t = sim.ents.get(c.id); if (!t) return false; let first = true; for (const u of mine(sim, p, c.ids)) if (t.type === 'fish' ? UNITS[u.type].fisher : UNITS[u.type].worker) { let id = c.id; if (t.k === 'b' && !first) { const f = sim.nearestFarm(u); if (!f || f.id === c.id) continue; id = f.id; } if (t.k === 'b') sim.ents.get(id).w = u.id; give(u, { t: 'gather', id }, c.q); first = false; } return true; }
    case 'build': { for (const u of mine(sim, p, c.ids)) if (UNITS[u.type].worker) give(u, { t: 'build', id: c.id, prev: c.keep && u.o.t === 'gather' ? { t: 'gather', id: u.o.id, r: u.o.r, x: u.o.x, z: u.o.z } : undefined }, c.q); return true; }
    case 'place': {
      if (!sim.buildable(c.type, p)) return 'Not available yet'; if (!sim.canPlace(c.type, p, c.tx, c.tz)) return 'Cannot build there'; const cost = sim.bldCost(c.type, p); if (!sim.afford(p, cost)) return 'Not enough resources';
      sim.pay(p, cost); const b = sim.addBuilding(c.type, p, c.tx, c.tz, false); sim.emit('place', { x: b.x, z: b.z, p }); if (c.ids) runCommand(sim, p, { c: 'build', ids: c.ids, id: b.id, q: c.q, keep: c.keep }); return b;
    }
    case 'train': {
      const b = sim.ents.get(c.id), d = UNITS[c.u]; if (!b || b.p !== p || b.done < 1 || d.from !== b.type) return false; if (d.age > P.age) return 'Requires ' + AGES[d.age].n; if (d.last < P.age) return 'Out of date'; if (d.hero && (P.units.some(u => UNITS[u.type].hero && !u.dead) || P.blds.some(x => x.q.some(q => q.u && UNITS[q.u].hero)))) return 'You can have one hero at a time'; let n = 0;
      for (let i = 0; i < (d.hero ? 1 : c.n || 1); i++) { if (b.q.length >= 15) return n ? true : 'Queue is full'; if (!sim.afford(p, d.cost)) return n ? true : 'Not enough resources'; sim.pay(p, d.cost); b.q.push({ u: c.u, t: 0, total: d.time }); n++; } return true;
    }
    case 'repeat': { const b = sim.ents.get(c.id); if (!b || b.p !== p || !UNITS[c.u] || UNITS[c.u].hero) return false; b.rep = b.rep === c.u ? null : c.u; return true; }
    case 'cancel': { const b = sim.ents.get(c.id); if (!b || b.p !== p) return false; const q = b.q.splice(c.i, 1)[0]; if (!q) return false; sim.pay(p, q.u ? UNITS[q.u].cost : q.tech ? TECHS[q.tech].cost : q.age ? AGES[P.age + 1].cost : STRIKES[q.strike].cost, -1); if (q.age) P.ageing = null; return true; }
    case 'research': {
      const T = TECHS[c.k], b = c.id ? sim.ents.get(c.id) : P.blds.filter(x => x.type === 'lab' && x.done >= 1).sort((a, z) => a.q.length - z.q.length)[0]; if (!b) return 'Build a University first'; if (P.tech[c.k] || P.blds.some(x => x.q.some(q => q.tech === c.k))) return 'Already researched'; if (T.age > P.age) return 'Requires ' + AGES[T.age].n;
      if (!sim.afford(p, T.cost)) return 'Not enough resources'; sim.pay(p, T.cost); b.q.push({ tech: c.k, t: 0, total: T.time }); return true;
    }
    case 'age': {
      if (P.age >= sim.cfg.maxAge) return 'Final age reached'; if (P.ageing) return 'Already advancing'; const b = P.blds.filter(x => x.type === 'tc' && x.done >= 1).sort((a, z) => a.q.length - z.q.length)[0], A = AGES[P.age + 1]; if (!b) return 'Needs a Town Center'; if (!sim.afford(p, A.cost)) return 'Not enough resources';
      sim.pay(p, A.cost); const q = { age: 1, t: 0, total: A.time }; if (b.q.length && b.q[0].t > 0) b.q.splice(1, 0, q); else b.q.unshift(q); P.ageing = b.id; return true;
    }
    case 'arm': { const b = sim.ents.get(c.id); if (!b || b.p !== p || !b.type) return false; const k = BUILDINGS[b.type].strike, S = STRIKES[k]; if (!S.cost) return false; if (b.stock + b.q.length >= S.max) return 'Silo is full'; if (!sim.afford(p, S.cost)) return 'Not enough resources'; sim.pay(p, S.cost); b.q.push({ strike: k, t: 0, total: S.time }); return true; }
    case 'strike': { const b = sim.ents.get(c.id); if (!b || b.p !== p || !(b.stock > 0) || !sim.inMap(c.x, c.z)) return false; b.stock--; launch(sim, p, BUILDINGS[b.type].strike, c.x, c.z, b); return true; }
    case 'bombnuke': { if (!sim.cfg.nukes) return 'Nukes are disabled in this match'; const u = mine(sim, p, c.ids).find(q => UNITS[q.type].nuke && !(q.nk > 0)); if (!u) return 'No bomb ready'; u.q = []; setOrder(u, { t: 'bombnuke', x: c.x, z: c.z }); return true; }
    case 'ability': { let r = false; for (const u of mine(sim, p, c.ids)) if (UNITS[u.type].hero) r = useAbility(sim, u); return r; }
    case 'rally': { const b = sim.ents.get(c.id); if (!b || b.p !== p) return false; b.rally = { x: c.x, z: c.z, id: c.tid || 0 }; return true; }
    case 'demolish': { for (const i of c.ids) { const b = sim.ents.get(i); if (!b || b.p !== p) continue; if (b.k === 'b') { leave(sim, b); sim.pay(p, BUILDINGS[b.type].cost, b.done < 1 ? -.9 : -.4); for (let k = b.q.length - 1; k >= 0; k--) runCommand(sim, p, { c: 'cancel', id: b.id, i: k }); sim.removeBuilding(b); sim.emit('bdie', { x: b.x, z: b.z, s: b.s, k: b.type, p }); } else { b.dead = 1; sim.ents.delete(b.id); sim.emit('udie', { x: b.x, z: b.z, k: b.type, p, dir: b.dir }); } } return true; }
    case 'stop': for (const u of mine(sim, p, c.ids)) { u.q = []; setOrder(u, { t: 'idle' }); u.hx = u.x; u.hz = u.z; } return true;
    case 'explore': for (const u of mine(sim, p, c.ids)) { u.q = []; setOrder(u, { t: 'explore' }); } return true;
    case 'stance': for (const u of mine(sim, p, c.ids)) u.st = c.s; return true;
    case 'trade': { if (!P.blds.some(b => b.type === 'market' && b.done >= 1)) return 'Build a Market first'; const w = { oil: 1.4, uran: 3 }, amt = c.n || 100; if (P.res[c.from] < amt) return 'Not enough resources'; P.res[c.from] -= amt; P.res[c.to] += amt * tradeRate(sim, p) * (w[c.from] || 1) / (w[c.to] || 1); return true; }
    case 'auto': P.auto[c.m] = c.v; if (c.m === 'scout' && c.v) for (const u of P.units) if (u.type === 'scout' && u.o.t === 'idle') setOrder(u, { t: 'explore' }); return true;
    case 'weights': Object.assign(P.weights, c.w); return true;
    // sandbox / cheats
    case 'abuy': case 'aclear': case 'afight': case 'aauto': return arenaCmd(sim, p, c);
    case 'garrison': case 'call': case 'leave': return garrisonCmd(sim, p, c);
    case 'perk': case 'wavenow': return standCmd(sim, p, c);
    case 'advice': { const r = adviceCmd(sim, p, c); if (r && r.m && sim.story) sim.story.did = 'green'; return r; }
    case 'undo': return undoCmd(sim, p, c);
    case 'plan': return planCmd(sim, p, c);
    case 'coach': if (sim.story) sim.story.did = c.k; return true;
    case 'smash': case 'sfree': return smashCmd(sim, c);
    case 'stomp': case 'sroar': case 'stail': case 'sfire': return stompCmd(sim, p, c);
    case 'god': return god(sim, p, c.k, c.x, c.z);
    case 'cheat': if (c.k === 'res') for (const r of RES) P.res[r] += 5000; if (c.k === 'age' && P.age < sim.cfg.maxAge) sim.setAge(P, P.age + 1); if (c.k === 'reveal') { P.reveal = true; } if (c.k === 'instant') sim.cfg.instant = !sim.cfg.instant; if (c.k === 'spawn') sim.addUnit(c.u, p, c.x, c.z); return true;
  }
  return false;
}
