// Weapons with an after-effect: fire keeps burning, electricity jumps on, void shells pull together, mines wait. All state is plain values on the unit or building.
import { UNITS, BUILDINGS } from './data.js';
import { cls, hurt, kill, splash } from './combat.js';
const BURN = 40; // ticks a target keeps burning after the last flame touched it

export function ignite(sim, e, amt, p) { // called by hurt() for fire damage. A unit burns at one rate; more flames only make a building burn faster
  if (e.dead || (e.k === 'u' && UNITS[e.type].fly)) return; const lit = e.burn > sim.tick, B = e.k === 'b'; if (B && (e.done < 1 || BUILDINGS[e.type].wall)) return;
  const add = 1.5 + amt * .25; e.bd = B ? Math.min(e.mhp * .012, (lit ? e.bd : 0) + add * .5) : Math.max(lit ? e.bd : 0, add); e.burn = sim.tick + BURN; e.bp = p;
}
export function updateBurning(sim) { // twice a second. Armour does not help against being on fire
  if (sim.tick % 5) return; const T = sim.tick, tickle = e => { e.hp -= e.bd * .5 * (e.k === 'u' && cls(e) === 'veh' ? .4 : 1); e.hit = T; if (e.hp <= 0) kill(sim, e, e.bp); };
  for (const u of sim.units) if (u.burn > T && !u.dead) tickle(u); for (let i = sim.blds.length - 1; i >= 0; i--) { const b = sim.blds[i]; if (b && b.burn > T) tickle(b); }
}
export function chain(sim, q, t) { // q: the projectile that hit t. Jumps to the closest enemy not hit yet, a little weaker every time
  const hit = [t.id], pts = [[q.tx, q.y1, q.tz]]; let from = { x: q.tx, z: q.tz }, amt = q.atk;
  for (let i = 0; i < q.ch; i++) { let best = null, bd = 3.1; sim.forNear(from.x, from.z, 3.2, e => { if (hit.includes(e.id) || !sim.enemy(q.p, e.p)) return; const d = Math.hypot(e.x - from.x, e.z - from.z); if (d < bd) { bd = d; best = e; } }); if (!best) break;
    hit.push(best.id); from = { x: best.x, z: best.z }; pts.push([best.x, UNITS[best.type].fly ? 4 : .5, best.z]); amt *= .75; hurt(sim, best, amt, q.dt, q.p, q.sid); }
  if (pts.length > 1) sim.emit('zap', { x: q.tx, z: q.tz, pts });
}
export function pull(sim, q) { // drags enemies towards the middle, so they stand together when the next one lands
  sim.forNear(q.tx, q.tz, q.pull, u => { const d = UNITS[u.type]; if (!sim.enemy(q.p, u.p) || d.fly || d.naval || d.pop > 8) return; const dx = q.tx - u.x, dz = q.tz - u.z, l = Math.hypot(dx, dz); if (l < .4 || l > q.pull) return; const k = Math.min(1.6, l * .6) / l, x = u.x + dx * k, z = u.z + dz * k; if (sim.inMap(x, z) && !sim.walkerOf(u)((z | 0) * sim.N + (x | 0))) return; u.x = x; u.z = z; });
}
export function burnGround(sim, x, z, r, t, p) { for (const q of sim.zones) if (q.k === 'fire' && q.p === p && (q.x - x) ** 2 + (q.z - z) ** 2 < 2) { q.t = Math.max(q.t, t); return; } if (sim.zones.length < 60) sim.zones.push({ k: 'fire', x, z, r, t, p }); }
export function fireZone(sim, z) { if (sim.tick % 5 === 0) sim.forNear(z.x, z.z, z.r, u => { if (!UNITS[u.type].fly && sim.enemy(z.p, u.p) && Math.hypot(u.x - z.x, u.z - z.z) < z.r) hurt(sim, u, 9 * (1 + sim.players[z.p].age * .3), 'fire', z.p); }); }
export function mine(sim, b, d) { // one of the charges goes off when an enemy on foot or wheels comes close
  if ((sim.tick + b.id) % 3 || b.cd > 0) { if (b.cd > 0) b.cd -= .1; return; } let t = null; sim.forNear(b.x, b.z, 1.9, u => { if (t || !sim.enemy(b.p, u.p)) return; const f = UNITS[u.type]; if (!f.fly && !f.naval && Math.hypot(u.x - b.x, u.z - b.z) < 1.35 + f.r) t = u; }); if (!t) return;
  b.cd = .5; b.ch = (b.ch ?? d.mine) - 1; const dmg = 90 * (1 + sim.players[b.p].age * .3); splash(sim, t.x, t.z, 1.5, dmg, 'bomb', b.p); sim.emit('impact', { x: t.x, z: t.z, y: 0, k: 'shell', r: 1.7 }); if (b.ch <= 0) sim.removeBuilding(b);
}
export function heal(sim, b, d) { if ((sim.tick + b.id) % 10) return; const team = sim.players[b.p].team; sim.forNear(b.x, b.z, d.heal, u => { if (sim.players[u.p].team !== team || u.hp >= u.mhp) return; const c = cls(u); if (c !== 'inf' && c !== 'cav') return; if (Math.hypot(u.x - b.x, u.z - b.z) < d.heal) { u.hp = Math.min(u.mhp, u.hp + 3 + u.mhp * .02); u.burn = 0; u.heal = sim.tick; } }); }
// Industries: what a player's buildings add on top of the technologies. One of each is enough; more do not stack.
export function industry(P, T) { const I = P.ind = {}, mills = []; for (const b of P.blds) { if (b.done < 1 || b.emp > T) continue; const d = BUILDINGS[b.type]; if (d.boost) for (const k in d.boost) I[k] = Math.max(I[k] || 1, d.pw < 0 && P.pw < .4 ? 1 : d.boost[k]); if (d.near) mills.push(b, d); }
  for (const b of P.blds) if (b.type === 'farm') { let m = 0; for (let i = 0; i < mills.length; i += 2) if (Math.hypot(mills[i].x - b.x, mills[i].z - b.z) < mills[i + 1].near) m = 1; if (b.ml !== m && (b.ml || m)) b.ml = m; } }
