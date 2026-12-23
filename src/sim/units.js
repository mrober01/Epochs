// Per-unit behaviour: movement, orders, gathering, building, fighting, flying.
// Orders (u.o.t): idle move amove attack gather build patrol explore bombnuke
import { UNITS, BUILDINGS, RESOURCE_NODES, GATHER, rankOf } from './data.js';
import { fire, canHit, detonate } from './combat.js';
import { enter } from './garrison.js';
const DT = .1, PI2 = 6.28318;

const angTo = (a, b) => { let d = (b - a) % PI2; if (d > 3.14159) d -= PI2; if (d < -3.14159) d += PI2; return d; };
export function setOrder(u, o) { u.o = o; u.tgt = 0; u.path = null; u.pk = ''; u.preq = null; u.fail = 0; u.wait = 0; u.work = 0; u.back = 0; }
export function done(sim, u) { if (u.q.length) { const o = u.q.shift(); setOrder(u, o); } else { setOrder(u, { t: 'idle' }); u.hx = u.x; u.hz = u.z; } }

export function speed(sim, u) { const d = UNITS[u.type]; return d.spd * (d.worker ? sim.M(u.p, 'vspd') : 1); }
const turn = (u, a, r) => { const d = angTo(u.dir, a); u.dir += Math.max(-r, Math.min(r, d)); };

function tryStep(sim, u, nx, nz) {
  const N = sim.N; if (nx < .3 || nz < .3 || nx > N - .3 || nz > N - .3) return false; const w = sim.walkerOf(u), c = (nz | 0) * N + (nx | 0);
  if (w(c) || !w((u.z | 0) * N + (u.x | 0))) { u.x = nx; u.z = nz; return true; } return false;
}
function separate(sim, u, d) {
  let ax = 0, az = 0; sim.forNear(u.x, u.z, 1.2, e => { if (e === u) return; const f = UNITS[e.type]; if (!!f.fly !== !!d.fly || !!f.naval !== !!d.naval || e.work) return; const dx = u.x - e.x, dz = u.z - e.z, m = (d.r + f.r) * .95, q = dx * dx + dz * dz; if (q < m * m) { const l = Math.sqrt(q); if (l < .01) { ax += (u.id > e.id ? 1 : -1) * .1; az += .05; return; } const k = (m - l) / l * (f.r / (d.r + f.r)); ax += dx * k; az += dz * k; } });
  if (ax || az) { const l = Math.hypot(ax, az), m = Math.min(l, .16) / l; if (!tryStep(sim, u, u.x + ax * m, u.z + az * m)) { tryStep(sim, u, u.x + ax * m, u.z) || tryStep(sim, u, u.x, u.z + az * m); } }
}
// Walk until within `reach` of rect. Returns 1 arrived, -1 unreachable, 0 on the way.
function goTo(sim, u, d, key, r, reach) {
  const dx = Math.max(r[0] - u.x, 0, u.x - r[2]), dz = Math.max(r[1] - u.z, 0, u.z - r[3]), dist = Math.hypot(dx, dz);
  if (dist <= reach) { u.path = null; u.pk = ''; u.preq = null; return 1; }
  if (d.fly) { const cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2, a = Math.atan2(cx - u.x, cz - u.z); turn(u, a, .5); const s = Math.min(dist, d.spd * DT); u.x += Math.sin(a) * s; u.z += Math.cos(a) * s; u.mv = 1; return 0; }
  if (u.pk !== key && (!u.preq || u.preq.key !== key)) { const q = !u.preq; u.preq = { key, r, reach }; if (q) sim.pathQ.push(u); }
  const p = u.path; if (!p) return 0;
  if (u.pi >= p.length) { if (u.pk !== key) return 0; if (u.pok) { u.pk = ''; return (u.fail = (u.fail || 0) + 1) > 5 ? -1 : 0; } return -1; }
  const tx = p[u.pi], tz = p[u.pi + 1], ex = tx - u.x, ez = tz - u.z, l = Math.hypot(ex, ez), s = speed(sim, u) * DT, ox = u.x, oz = u.z;
  if (l < Math.max(s, .12) || (u.pi < p.length - 2 && l < .35)) { u.pi += 2; if (l > .01) tryStep(sim, u, u.x + ex * Math.min(1, s / l), u.z + ez * Math.min(1, s / l)); u.mv = 1; return 0; }
  const a = Math.atan2(ex, ez); turn(u, a, d.cls === 'veh' || d.cls === 'siege' ? .28 : .7); const k = Math.abs(angTo(u.dir, a)) > 1 ? .4 : 1, nx = u.x + ex / l * s * k, nz = u.z + ez / l * s * k;
  if (!tryStep(sim, u, nx, nz) && !tryStep(sim, u, nx, u.z) && !tryStep(sim, u, u.x, nz)) { u.pk = ''; u.path = null; if ((u.fail = (u.fail || 0) + 1) > 8) return -1; }
  u.mv = 1; if (Math.hypot(u.x - ox, u.z - oz) < s * .2) { if (++u.stuck > 12) { u.stuck = 0; u.pk = ''; u.path = null; if ((u.fail = (u.fail || 0) + 1) > 8) return -1; } } else u.stuck = 0;
  return 0;
}

// Fixed-wing flight: always moving, circles its target point.
function flyPlane(sim, u, d, tx, tz, attack) {
  const dx = tx - u.x, dz = tz - u.z, l = Math.hypot(dx, dz), v = d.spd * DT; let a;
  if (attack) { if (u.out > 0) { u.out -= DT; a = u.dir; } else { a = Math.atan2(dx, dz); if (l < Math.max(1.2, d.spd * .22)) u.out = 1.1 + (u.id % 5) * .14; } }
  else { const R = 4.5 + (u.id % 4) * .9; if (l > R * 1.8) a = Math.atan2(dx, dz); else a = Math.atan2(dx, dz) + 1.57 - Math.max(-.8, Math.min(.8, (l - R) * .35)); }
  const o = u.dir; turn(u, a, .11 + d.spd * .011); u.bank = angTo(o, u.dir) * 6; u.x += Math.sin(u.dir) * v; u.z += Math.cos(u.dir) * v; u.mv = 1;
  const N = sim.N; u.x = Math.max(-6, Math.min(N + 6, u.x)); u.z = Math.max(-6, Math.min(N + 6, u.z)); return l;
}

export function acquire(sim, u, d, R) {
  let best = null, bs = 1e9; if (!d.bldOnly) sim.forNear(u.x, u.z, R, e => { if (!sim.enemy(u.p, e.p)) return; const f = UNITS[e.type]; if (!canHit(d.tg, e)) return; const q = Math.hypot(e.x - u.x, e.z - u.z); if (f.naval && !d.naval && !d.fly && (d.rng < 2 || q > d.rng)) return; if (d.seaOnly && !f.naval) return; if (d.naval && !f.naval && q > d.rng + 1.5) return; if (q > R || (f.stealth && q > 5) || (d.min && q < d.min)) return; const s = q + (f.worker ? 2.5 : 0) + (f.cls === 'bld' ? 5 : 0) + (e.type === 'gate' ? 1 : 0); if (s < bs) { bs = s; best = e; } });
  if (best && !d.bldOnly) return best; if (d.tg === 'a') return null;
  for (const P of sim.players) { if (P.team === sim.players[u.p].team || !P.alive) continue; for (const b of P.blds) { if (b.type === 'mines') continue; const q = sim.dist(u, b); if ((d.seaOnly && b.type !== 'dock') || (d.naval && q > d.rng + 1.5)) continue; if (q > R || (d.min && q < d.min)) continue; const s = q + (BUILDINGS[b.type].atk ? 0 : b.type === 'wall' ? 9 : 4); if (s < bs) { bs = s; best = b; } } }
  return best;
}
function shoot(sim, u, d, t) {
  const m = sim.M(u.p, 'a_' + d.cls) * (1 + [0, .12, .25, .4][rankOf(u.kills)]) * (u.aura > sim.tick ? 1.15 : 1) * (u.buff > sim.tick ? 1.5 : 1); fire(sim, u, t, { atk: d.atk * m, dt: d.dt, proj: d.proj, spl: d.spl, chain: d.chain, pool: d.pool, pull: d.pull });
  if (d.burst) { u.bu = (u.bu || 0) + 1; if (u.bu < d.burst) { u.cd = .35; return; } u.bu = 0; } u.cd = d.cd;
}
// Fight target t. Returns false if t is no longer valid.
function engage(sim, u, d, t, chase) {
  if (!t || t.dead || !canHit(d.tg, t) || !d.atk) return false; if (d.seaOnly && !(t.k === 'b' ? t.type === 'dock' : UNITS[t.type].naval)) return false; const bl = t.k === 'b', rng = bl ? Math.max(.85, d.rng * (d.rng > 1 ? sim.M(u.p, 'rng') : 1)) : d.rng * (d.rng > 1 ? sim.M(u.p, 'rng') : 1), dist = sim.dist(u, t);
  if (d.fly === 'plane') { flyPlane(sim, u, d, t.x, t.z, true); const f = Math.abs(angTo(u.dir, Math.atan2(t.x - u.x, t.z - u.z))) < (d.proj === 'airbomb' ? 9 : .6); if (dist < rng && f && u.cd <= 0) shoot(sim, u, d, t); return true; }
  if (d.min && dist < d.min) { if (!chase) return false; const a = Math.atan2(u.x - t.x, u.z - t.z); u.dir = a; tryStep(sim, u, u.x + Math.sin(a) * d.spd * DT, u.z + Math.cos(a) * d.spd * DT); u.mv = 1; return true; }
  if (dist <= rng) { const a = Math.atan2(t.x - u.x, t.z - u.z); if (d.tur) u.tur = a; else turn(u, a, .6); u.path = null; u.pk = ''; if (u.cd <= 0) shoot(sim, u, d, t); return true; }
  if (!chase) return false;
  const r = goTo(sim, u, d, 't' + t.id + '_' + ((t.x / 2) | 0) + '_' + ((t.z / 2) | 0), sim.rect(t), Math.max(bl ? .8 : .3, rng * .92)); return r !== -1;
}

function gather(sim, u, d) {
  const o = u.o, c = u.carry, cap = (d.fisher ? 24 : 10) * sim.M(u.p, 'carry'); let t = sim.ents.get(o.id);
  if (!u.back && (!t || t.dead || (t.k === 'b' && (t.done < 1 || t.p !== u.p)))) { // find a replacement nearby
    t = o.r ? sim.nearestRes(o.x ?? u.x, o.z ?? u.z, o.r, d.fisher ? 40 : 14, 0) || (o.r === 'food' ? sim.nearestFarm(u) : null) : null; if (!t) { if (c.n > 0) u.back = 1; else return done(sim, u); } else { o.id = t.id; o.x = t.x; o.z = t.z; u.path = null; u.pk = ''; if (t.k === 'b') t.w = u.id; }
  }
  if (u.back) {
    const b = sim.nearestDrop(u); if (!b) { u.work = 0; return; } u.work = 0; const r = goTo(sim, u, d, 'd' + b.id, sim.rect(b), d.fisher ? 1.6 : .8);
    if (r === 1) { sim.players[u.p].res[c.r] += c.n; sim.players[u.p].st.gathered += c.n; c.n = 0; u.back = 0; if (!t || t.dead) { u.back = 0; if (!sim.ents.get(o.id)) o.id = 0; } } else if (r === -1) { c.n = 0; u.back = 0; return done(sim, u); } return;
  }
  const kind = t.k === 'b' ? 'food' : RESOURCE_NODES[t.type].res, cr = kind === 'fish' ? 'food' : kind; o.r = kind; if (t.type === 'deer' || t.type === 'sheep') t.hold = sim.tick + 40; if (o.x === undefined) { o.x = t.x; o.z = t.z; }
  if (c.r !== cr) { c.r = cr; c.n = 0; }
  const farm = t.k === 'b', g = farm ? goTo(sim, u, d, 'f' + t.id, [t.x + ((u.id % 3) - 1) * .8, t.z + ((u.id >> 1) % 3 - 1) * .8, t.x + ((u.id % 3) - 1) * .8, t.z + ((u.id >> 1) % 3 - 1) * .8], .3) : goTo(sim, u, d, 'g' + t.id, [t.x - .4, t.z - .4, t.x + .4, t.z + .4], .86);
  if (g === -1) { const n = u.fail > 3 ? null : sim.nearestRes(u.x, u.z, kind, 18, t.id); u.fail = (u.fail || 0) + 2; if (n) { o.id = n.id; o.x = n.x; o.z = n.z; u.path = null; u.pk = ''; } else done(sim, u); return; }
  if (g !== 1) { u.work = 0; return; }
  if (!farm && !u.work) t.g = (t.g || 0) + 1; u.work = farm ? 2 : kind === 'wood' ? 3 : kind === 'food' ? 2 : 4; if (farm) t.w = u.id; u.dir = Math.atan2(t.x - u.x, t.z - u.z) || u.dir;
  const P = sim.players[u.p], rate = GATHER[kind] * (farm ? t.ml ? 1.08 : .8 : 1) * sim.M(u.p, 'g_' + kind) * sim.M(u.p, 'gather') * (P.human ? 1 : P.bonus || 1) * (1 + P.age * .06);
  const a = Math.min(rate * DT, cap - c.n, farm ? 1e9 : t.n); c.n += a; if (!farm) { t.n -= a; if (t.n <= .01) sim.removeRes(t); }
  if (c.n >= cap - .01) { u.back = 1; u.work = 0; if (!farm && t.g) t.g--; }
}
function build(sim, u, d) {
  const b = sim.ents.get(u.o.id); if (!b || b.dead || (b.done >= 1 && b.hp >= b.mhp)) return afterBuild(sim, u, b);
  const r = goTo(sim, u, d, 'b' + b.id, sim.rect(b), .8); if (r === -1) return done(sim, u); if (r !== 1) { u.work = 0; return; }
  u.work = 5; u.dir = Math.atan2(b.x - u.x, b.z - u.z); const P = sim.players[u.p], D = BUILDINGS[b.type], k = DT / D.time * sim.M(u.p, 'bspd') * (sim.cfg.instant && P.human ? 40 : 1);
  if (b.done < 1) { b.done = Math.min(1, b.done + k); b.hp = Math.min(b.mhp, b.hp + b.mhp * k); if (b.done >= 1) { b.hp = Math.max(b.hp, b.mhp * .95); sim.bldVer++; sim.emit('built', { x: b.x, z: b.z, p: b.p, k: b.type, s: b.s, id: b.id }); } }
  else { const c = D.cost; let ok = true; for (const q in c) { const v = c[q] * k * .35; if (P.res[q] < v) ok = false; else P.res[q] -= v; } if (ok) b.hp = Math.min(b.mhp, b.hp + b.mhp * k); }
}
function afterBuild(sim, u, b) {
  u.work = 0; if (u.q.length) return done(sim, u); let best = null, bd = 12;
  for (const x of sim.players[u.p].blds) if (x.done < 1) { const q = sim.dist(u, x); if (q < bd) { bd = q; best = x; } } if (best) return setOrder(u, { t: 'build', id: best.id });
  if (b && !b.dead && b.type === 'farm' && (!b.w || !sim.ents.get(b.w))) { b.w = u.id; return setOrder(u, { t: 'gather', id: b.id }); }
  if (b && !b.dead && BUILDINGS[b.type].drop) { for (const k of ['gold', 'stone', 'wood', 'food']) { const r = sim.nearestRes(b.x, b.z, k, 7); if (r) return setOrder(u, { t: 'gather', id: r.id }); } }
  if (u.o.prev) return setOrder(u, u.o.prev); done(sim, u);
}

export function updateUnit(sim, u) {
  if (u.emp > sim.tick) { u.mv = 0; return; } // frozen by an EMP
  const d = UNITS[u.type], o = u.o, T = sim.tick; u.mv = 0; if (u.cd > 0) u.cd -= DT; if (u.nk > 0) u.nk -= DT;
  const plane = d.fly === 'plane'; let t = u.tgt ? sim.ents.get(u.tgt) : null; if (u.tgt && !t) u.tgt = 0;
  switch (o.t) {
    case 'gather': gather(sim, u, d); break;
    case 'build': build(sim, u, d); break;
    case 'garrison': { const b = sim.ents.get(o.id); if (!b || b.dead) { done(sim, u); break; } const r = goTo(sim, u, d, 'i' + b.id, sim.rect(b), .8); if (r === 1 && enter(sim, u, b)) return; if (r) { done(sim, u); if (o.ret) setOrder(u, o.ret); } break; }
    case 'attack': { const e = sim.ents.get(o.id); if (!e || (o.auto && Math.hypot(u.x - o.x, u.z - o.z) > 14) || !engage(sim, u, d, e, true)) { if (u.q.length) done(sim, u); else { setOrder(u, { t: 'idle' }); u.hx = u.x; u.hz = u.z; } } break; }
    case 'move': {
      if (plane) { if (flyPlane(sim, u, d, o.x, o.z) < 6) { done(sim, u); u.hx = o.x; u.hz = o.z; } break; }
      const r = goTo(sim, u, d, 'm' + o.x.toFixed(1) + '_' + o.z.toFixed(1), [o.x, o.z, o.x, o.z], .25); if (r) done(sim, u);
      if (d.tur && u.cd <= 0 && (T + u.id) % 4 === 0) { const e = acquire(sim, u, d, d.rng); if (e && sim.dist(u, e) <= d.rng) { u.tur = Math.atan2(e.x - u.x, e.z - u.z); shoot(sim, u, d, e); } } break;
    }
    case 'amove': case 'patrol': {
      if (t) { if (!engage(sim, u, d, t, true) || (T + u.id) % 25 === 0) { u.tgt = 0; u.path = null; u.pk = ''; } break; }
      if ((T + u.id) % 5 === 0) { const e = acquire(sim, u, d, d.los); if (e) { u.tgt = e.id; break; } }
      if (plane) { if (flyPlane(sim, u, d, o.x, o.z) < 7) { if (o.t === 'patrol') swap(o); else { done(sim, u); u.hx = o.x; u.hz = o.z; } } break; }
      const r = goTo(sim, u, d, 'm' + o.x.toFixed(1) + '_' + o.z.toFixed(1), [o.x, o.z, o.x, o.z], .6);
      if (r) { if (o.t === 'patrol' && r === 1) swap(o); else done(sim, u); } break;
    }
    case 'explore': {
      if (o.x === undefined || (u.wait = (u.wait || 0) + 1) > 250) { pickExplore(sim, u, o); u.path = null; u.pk = ''; u.wait = 0; u.fail = 0; }
      const r = plane ? (flyPlane(sim, u, d, o.x, o.z) < 5 ? 1 : 0) : goTo(sim, u, d, 'e' + (o.x | 0) + '_' + (o.z | 0), [o.x, o.z, o.x, o.z], 2); if (r) o.x = undefined; break;
    }
    case 'bombnuke': {
      const l = flyPlane(sim, u, d, o.x, o.z, true); u.out = 0;
      if (l < 1.4) { u.nk = d.nuke; const { x, z } = o; sim.strikes.push({ k: 'nuke', p: u.p, x, z, t: 5.4, dur: 7, sx: u.x, sz: u.z, chk: 1, air: 1 }); sim.emit('launch', { k: 'bomb', p: u.p, x, z, sx: u.x, sz: u.z }); u.o = { t: 'move', x: Math.max(4, Math.min(sim.N - 4, u.x + Math.sin(u.dir) * 26)), z: Math.max(4, Math.min(sim.N - 4, u.z + Math.cos(u.dir) * 26)) }; u.q = [{ t: 'move', x: u.hx, z: u.hz }]; }
      break;
    }
    default: { // idle
      if (t && u.st !== 'pas') { const far = Math.hypot(u.x - u.hx, u.z - u.hz) > (u.st === 'hold' ? .5 : (u.st === 'def' ? 7 : 16) + (T - (u.hit ?? -99) < 50 || T - (u.help ?? -99) < 80 ? 14 : 0)); if (far && !plane || !engage(sim, u, d, t, u.st !== 'hold')) { u.tgt = 0; if (far) { u.o = { t: 'move', x: u.hx, z: u.hz }; } } break; }
      if (d.fisher) { if ((T + u.id) % 25 === 0) { const f = sim.nearestRes(u.x, u.z, 'fish', 45); if (f && sim.nearestDrop(u)) setOrder(u, { t: 'gather', id: f.id }); } break; }
      if (!d.worker && u.st !== 'pas' && (T + u.id) % 6 === 0) { const e = acquire(sim, u, d, u.st === 'hold' ? d.rng : d.los); if (e) { u.tgt = e.id; if (!plane && !u.leash && !u.help) { u.hx = u.x; u.hz = u.z; } break; } }
      if (u.help && T - u.help > 40) { u.help = 0; if (!plane && Math.hypot(u.x - u.hx, u.z - u.hz) > 2) { setOrder(u, { t: 'move', x: u.hx, z: u.hz }); break; } }
      if (plane) flyPlane(sim, u, d, u.hx, u.hz);
    }
  }
  if (!u.work && !plane && (u.mv || (T + u.id) % 2 === 0)) separate(sim, u, d);
}
function swap(o) { const x = o.x, z = o.z; o.x = o.bx; o.z = o.bz; o.bx = x; o.bz = z; }
function pickExplore(sim, u, o) {
  const N = sim.N, human = sim.players[u.p].human; let bs = -1e9; o.x = u.x; o.z = u.z; const w = sim.walkerOf(u), fly = UNITS[u.type].fly;
  for (let i = 0; i < 24; i++) { const x = 4 + sim.rnd() * (N - 8), z = 4 + sim.rnd() * (N - 8), c = (z | 0) * N + (x | 0); if (!fly && !w(c)) continue; const s = (human && sim.fog[c] === 0 ? 60 : 0) - Math.hypot(x - u.x, z - u.z) * .8 + sim.rnd() * 8; if (s > bs) { bs = s; o.x = x; o.z = z; } }
}
export { detonate };
