// Damage, projectiles, superweapon strikes, fallout.
import { smashed } from './smash.js';
import { stomped } from './stomp.js';
import { UNITS, BUILDINGS, DMG, AGE_ATK, AGE_DT, AGE_PROJ, STRIKES, ABILITIES, rankOf } from './data.js';
import { setOrder } from './units.js';
import { gunners, leave } from './garrison.js';
import { raided } from './review.js';
import { ignite, chain, pull, burnGround, fireZone } from './elements.js';
const DT = .1;
const PSPD = { arrow: 13, bullet: 34, boulder: 8, ball: 14, shell: 20, bomb: 8, rocket: 15, airbomb: 5, plasma: 24, beam: 400, rail: 300, torpedo: 5, farrow: 12, flame: 9, arc: 400, firerocket: 14, void: 9 };
const ARC = { arrow: .12, boulder: .45, ball: .12, shell: .12, bomb: .4, farrow: .14, firerocket: .22, void: .18 };

export const cls = e => e.k === 'b' ? 'bld' : UNITS[e.type].cls;
export function canHit(tg, e) { const air = e.k === 'u' && !!UNITS[e.type].fly; return tg === 'b' || (tg === 'a') === air; }

// Whoever is hit fights back, and idle soldiers nearby come to help.
function react(sim, e, d, s, isB) {
  if (!isB && !d.worker && !d.fisher && d.atk && e.st !== 'pas' && !d.bldOnly && !(d.seaOnly && !(UNITS[s.type] && UNITS[s.type].naval))) {
    const o = e.o, hits = canHit(d.tg, s); if (!hits && sim.players[e.p].human && !(sim.cantT > sim.tick)) { sim.cantT = sim.tick + 400; sim.emit('cant', { p: e.p, k: e.type, a: s.type, x: e.x, z: e.z }); }
    if (hits) {
      const cur = e.tgt && sim.ents.get(e.tgt);
      if (o.t === 'idle' || o.t === 'amove' || o.t === 'patrol') { if (!cur || (cur.k === 'b' && s.k === 'u')) { e.tgt = s.id; e.path = null; e.pk = ''; } }
      else if (s.k === 'u' && e.st !== 'hold' && d.fly !== 'plane' && Math.hypot(s.x - e.x, s.z - e.z) < d.rng + 5) { const on = o.t === 'attack' && sim.ents.get(o.id); if ((o.t === 'move' && !o.run) || (o.t === 'attack' && !o.auto && on && on.k === 'b')) { e.q.unshift({ ...o }); setOrder(e, { t: 'attack', id: s.id, auto: 1, x: e.x, z: e.z }); } }
    }
  }
  if (e.callT > sim.tick) return; e.callT = sim.tick + 12;
  sim.forNear(e.x, e.z, 12, u => { if (u.p !== e.p || u === e || u.tgt || u.dead || (u.o.t !== 'idle' && !(u.o.t === 'move' && !u.o.run && s.k === 'u' && Math.hypot(u.x - s.x, u.z - s.z) < 7)) || (u.st !== 'agg' && u.st !== 'def')) return; const f = UNITS[u.type]; if (f.worker || f.fisher || !f.atk || f.naval || f.bldOnly || !canHit(f.tg, s)) return; if (u.o.t === 'move') { if (f.fly !== 'plane') { u.q.unshift({ ...u.o }); setOrder(u, { t: 'attack', id: s.id, auto: 1, x: u.x, z: u.z }); } return; } u.tgt = s.id; if (!u.help) { u.hx = u.x; u.hz = u.z; } u.help = sim.tick; });
}
export function hurt(sim, e, amt, dt, sp, sid) {
  if (!e || e.dead || e.k === 'r') return; const isB = e.k === 'b', d = isB ? BUILDINGS[e.type] : UNITS[e.type], P = sim.players[e.p];
  if (dt !== 'nuke' || amt < 1500) for (const b of P.blds) if (b.shp > 0 && b.done >= 1) { const R = BUILDINGS[b.type].shield; if (R && (b.x - e.x) ** 2 + (b.z - e.z) ** 2 < R * R) { const t = Math.min(b.shp, amt); b.shp -= t; amt -= t; b.sh = sim.tick; if (amt <= 0) return; break; } }
  let dmg = Math.max(amt * .12, amt * (DMG[dt][isB ? 'bld' : d.cls] ?? 1) - (d.arm || 0)); if (isB && e.done < 1) dmg *= 1.5; if (!isB && e.kills > 2) dmg *= 1 - rankOf(e.kills) * .07;
  e.hp -= dmg; e.hit = sim.tick; if (dt === 'fire') ignite(sim, e, amt, sp);
  if (sp !== undefined && sp !== e.p && e.type !== 'scout' && !(e.o && e.o.t === 'explore') && (!P.attacked || sim.tick - P.attacked.t > 20 || (P.attacked.x - e.x) ** 2 + (P.attacked.z - e.z) ** 2 < 400)) { const fresh = !P.attacked || sim.tick - P.attacked.t > 250; P.attacked = { t: sim.tick, x: e.x, z: e.z, by: sp, b: isB || !!d.worker }; if (P.human && (isB || d.worker || fresh)) raided(sim, P, e, fresh); if (fresh) sim.emit('alert', { p: e.p, x: e.x, z: e.z }); }
  if (e.hp <= 0) return kill(sim, e, sp, sid);
  if (sid && sp !== undefined && sp !== e.p) { const s = sim.ents.get(sid); if (s && !s.dead && s.k !== 'r') react(sim, e, d, s, isB); }
}
export function kill(sim, e, sp, sid) {
  if (e.dead) return; if (sim.smash) smashed(sim, e); if (sim.stomp) stomped(sim, e); const P = sim.players[e.p], K = sp !== undefined && sp !== e.p ? sim.players[sp] : null;
  if (e.k === 'b') {
    sim.removeBuilding(e); if (e.gar) leave(sim, e, .35); P.st.bLost++; if (K) K.st.razed++; sim.emit('bdie', { x: e.x, z: e.z, s: e.s, k: e.type, p: e.p });
    if (BUILDINGS[e.type].melt && e.done >= 1) { sim.emit('melt', { x: e.x, z: e.z, p: e.p }); detonate(sim, e.x, e.z, 7, 2200, e.p, 'nuke'); }
  } else { e.dead = 1; sim.ents.delete(e.id); P.st.lost++; if (K) K.st.kills++; const s = sid && sim.ents.get(sid); if (s && s.k === 'u') { const r = rankOf(s.kills++); if (rankOf(s.kills) > r) sim.emit('rank', { x: s.x, z: s.z, p: s.p, k: s.type, r: r + 1 }); } sim.emit('udie', { x: e.x, z: e.z, k: e.type, p: e.p, dir: e.dir }); }
}
export function splash(sim, x, z, r, amt, dt, p, sid, air, skip) {
  sim.forNear(x, z, r + 1, e => { if (e === skip || !sim.enemy(p, e.p)) return; const f = !!UNITS[e.type].fly; if (f !== !!air) return; const d = Math.hypot(e.x - x, e.z - z) - UNITS[e.type].r; if (d < r) hurt(sim, e, amt * (1 - Math.max(0, d) / r * .6), dt, p, sid); });
  if (!air) for (let i = sim.blds.length - 1; i >= 0; i--) { const b = sim.blds[i]; if (!b || b === skip || !sim.enemy(p, b.p)) continue; const d = Math.hypot(Math.max(Math.abs(b.x - x) - b.s / 2, 0), Math.max(Math.abs(b.z - z) - b.s / 2, 0)); if (d < r) hurt(sim, b, amt * .7, dt, p, sid); }
}

// src: unit or building. a: {atk, dt, proj, spl, rng}
export function fire(sim, s, t, a) {
  s.atkT = sim.tick; const isU = s.k === 'u', d = isU ? UNITS[s.type] : BUILDINGS[s.type];
  if (!a.proj) { hurt(sim, t, a.atk, a.dt, s.p, s.id); sim.emit('melee', { x: t.x, z: t.z, k: s.type }); return; }
  const dist = Math.hypot(t.x - s.x, t.z - s.z), sp = PSPD[a.proj], y0 = a.proj === 'torpedo' ? .04 : isU ? (d.fly ? flyY(s.type) : .7 * (d.r > .5 ? 1.3 : 1)) : s.type === 'castle' ? 4 : s.type === 'teslatower' ? 3.35 : s.type === 'tower' || s.type === 'lasertower' ? 3.2 : 1.6;
  const y1 = a.proj === 'torpedo' ? .04 : t.k === 'u' ? (UNITS[t.type].fly ? flyY(t.type) : .5) : .9; let tx = t.x, tz = t.z;
  if (t.k === 'b') { tx += (sim.rnd() - .5) * t.s * .5; tz += (sim.rnd() - .5) * t.s * .5; }
  const dur = Math.max(.05, Math.hypot(dist, y1 - y0) / sp);
  sim.projs.push({ k: a.proj, p: s.p, sid: s.id, tid: t.id, x: s.x + Math.sin(s.dir) * .4, z: s.z + Math.cos(s.dir) * .4, y: Math.max(0, sim.height(s.x, s.z)) + y0, tx, tz, y1, t: 0, dur, arc: (ARC[a.proj] || 0) * dist, atk: a.atk, dt: a.dt, spl: a.spl || 0, ...(a.chain ? { ch: a.chain } : {}), ...(a.pool ? { pool: a.pool } : {}), ...(a.pull ? { pull: a.pull } : {}), air: t.k === 'u' && !!UNITS[t.type].fly, id: sim.nextId++, r: sim.rnd() });
  sim.emit('fire', { x: s.x, z: s.z, y: y0, k: a.proj, d: s.dir, tx, tz, y1, u: s.type });
}
export const flyY = type => ({ heli: 4, drone: 3.6, mothership: 8, nukebomber: 7.5, stealth: 7.5, jet: 6.4, starfighter: 6.8, biplane: 5 }[type] || 6);

export function updateProjectiles(sim) {
  const l = sim.projs; let w = 0;
  for (let i = 0; i < l.length; i++) {
    const q = l[i]; q.t += DT; const t = q.tid && sim.ents.get(q.tid);
    if (t && t.k === 'u' && (q.spl === 0 || q.k === 'rocket' || q.k === 'plasma' || q.k === 'beam')) { q.tx = t.x; q.tz = t.z; }
    if (q.t < q.dur) { l[w++] = q; continue; }
    if (q.pull) pull(sim, q); if (q.pool) burnGround(sim, q.tx, q.tz, q.spl * .8, q.pool, q.p);
    if (q.spl) { if (t) hurt(sim, t, q.atk * (Math.hypot(t.x - q.tx, t.z - q.tz) < q.spl + (t.k === 'b' ? t.s : .3) ? 1 : 0), q.dt, q.p, q.sid); splash(sim, q.tx, q.tz, q.spl, q.atk, q.dt, q.p, q.sid, q.air, t); }
    else if (t) hurt(sim, t, q.atk, q.dt, q.p, q.sid);
    if (q.ch && t) chain(sim, q, t);
    sim.emit('impact', { x: q.tx, z: q.tz, y: q.y1, k: q.k, r: q.spl });
  }
  l.length = w;
}

export function buildingAttack(sim, b, d, pw) {
  if (b.cd > 0) { b.cd -= DT * pw; return; } if (d.pw < 0 && pw < .3) return;
  if ((sim.tick + b.id) % 4) return; const P = sim.players[b.p], rng = d.rng * sim.M(b.p, 'rng') + (d.ageAtk ? P.age * .4 : 0), tg = d.tg;
  let best = null, bd = 1e9; sim.forNear(b.x, b.z, rng + 3, e => { if (!sim.enemy(b.p, e.p) || !canHit(tg, e)) return; const q = Math.hypot(e.x - b.x, e.z - b.z) - b.s / 2; if (q > rng || (UNITS[e.type].stealth && q > 6)) return; const s = q + (UNITS[e.type].worker ? 3 : 0); if (s < bd) { bd = s; best = e; } });
  if (!best) return; const a = d.ageAtk ? { atk: d.atk * AGE_ATK[P.age], dt: AGE_DT[P.age], proj: AGE_PROJ[P.age] } : d;
  b.cd = d.cd / gunners(b); b.dir = Math.atan2(best.x - b.x, best.z - b.z); fire(sim, b, best, a);
}

// ---- superweapons
export function detonate(sim, x, z, r, dmg, p, kind) {
  for (const u of sim.units) { if (u.dead) continue; const d = Math.hypot(u.x - x, u.z - z); if (d < r) hurt(sim, u, dmg * (1 - (d / r) ** 2 * .85), 'nuke', p); }
  for (const b of [...sim.blds]) { const d = Math.max(0, Math.hypot(b.x - x, b.z - z) - b.s / 2); if (d < r) hurt(sim, b, dmg * (1 - (d / r) ** 2 * .85), 'nuke', p); }
  for (const e of sim.res) if (e.type === 'tree' && (e.x - x) ** 2 + (e.z - z) ** 2 < r * r * .7) sim.removeRes(e);
  if (kind === 'nuke') sim.zones.push({ k: 'fallout', x, z, r: r * .8, t: 40, p });
  sim.emit('nuke', { x, z, r, k: kind });
}
export function launch(sim, p, kind, x, z, from) { const dur = kind === 'nuke' ? 7 : kind === 'orbital' ? 7.5 : kind === 'emp' ? 2.5 : 8; sim.strikes.push({ k: kind, p, x, z, t: 0, dur, sx: from.x, sz: from.z }); sim.emit('launch', { k: kind, p, x, z, sx: from.x, sz: from.z }); }
function roam(sim, s, v, turn, gap) { // moves a strike towards the closest building in front of it; returns how far away that is
  if (s.bx === undefined) { s.bx = s.x; s.bz = s.z; } if (s.dir === undefined) s.dir = sim.rnd() * 6.283; s.px = s.bx; s.pz = s.bz; let t = null, bd = 1e9; for (const L of [sim.blds, sim.units]) { if (L === sim.units && t) break; for (const b of L) if (!b.dead && sim.enemy(s.p, b.p)) { const d = Math.hypot(b.x - s.bx, b.z - s.bz), q = d + 2 * Math.abs(Math.atan2(Math.sin(Math.atan2(b.x - s.bx, b.z - s.bz) - s.dir), Math.cos(Math.atan2(b.x - s.bx, b.z - s.bz) - s.dir))); if (q < bd) { bd = q; t = b; } } }
  let far = 99; if (t) { far = Math.max(0, Math.hypot(t.x - s.bx, t.z - s.bz) - (t.s || 0) / 2); const a = Math.atan2(t.x - s.bx, t.z - s.bz) - s.dir, d = Math.atan2(Math.sin(a), Math.cos(a)); s.dir += Math.max(-turn, Math.min(turn, d)); } else s.dir += (sim.rnd() - .5) * .2;
  if (far > gap * .6) { s.bx = Math.max(3, Math.min(sim.N - 3, s.bx + Math.sin(s.dir) * v)); s.bz = Math.max(3, Math.min(sim.N - 3, s.bz + Math.cos(s.dir) * v)); } s.go = far > gap * .6 ? 1 : 0; return far;
}
export function updateStrikes(sim) {
  const T = sim.tick;
  sim.strikes = sim.strikes.filter(s => {
    s.t += DT; const S = STRIKES[s.k];
    if (s.k === 'nuke') {
      if (!s.chk && s.t > s.dur - 1.3) { s.chk = 1; for (const b of sim.blds) { const d = BUILDINGS[b.type]; if (d.abm && b.done >= 1 && sim.enemy(s.p, b.p) && b.cd <= 0 && sim.players[b.p].pw > .4 && Math.hypot(b.x - s.x, b.z - s.z) < d.abm) { b.cd = 30; sim.emit('intercept', { x: s.x, z: s.z, sx: s.sx, sz: s.sz, bx: b.x, bz: b.z, p: b.p }); return false; } } }
      if (s.t >= s.dur) { detonate(sim, s.x, s.z, S.r, S.dmg * (1 + Math.max(0, (sim.players[s.p] ? sim.players[s.p].age : 5) - 4) * .35), s.p, 'nuke'); return false; }
    } else if (s.k === 'emp') {
      if (s.t >= s.dur) { empPulse(sim, s.x, s.z, S.r, s.p); return false; }
    } else if (s.k === 'barrage') {
      if (T % 3 === 0) { const a = sim.rnd() * 6.283, d = Math.sqrt(sim.rnd()) * S.r, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; splash(sim, x, z, 2, s.dmg, 'bomb', s.p); sim.emit('impact', { x, z, y: 0, k: 'shell', r: 2 }); }
      if (s.t >= s.dur) return false;
    } else if (s.k === 'rock') {
      if (s.t >= s.dur) { splash(sim, s.x, s.z, S.r, s.dmg, 'bomb', s.p); splash(sim, s.x, s.z, S.r, s.dmg * .6, 'bomb', s.p, 0, true); sim.emit('impact', { x: s.x, z: s.z, y: 0, k: 'rock', r: 3 }); return false; }
    } else if (s.k === 'tornado') { roam(sim, s, .34, .09, 1); // wanders from building to building, dragging troops along
      if (T % 3 === 0) { splash(sim, s.bx, s.bz, S.r, s.dmg, 'bomb', s.p); splash(sim, s.bx, s.bz, S.r, s.dmg, 'missile', s.p, 0, true); } sim.forNear(s.bx, s.bz, S.r + 2, u => { if (u.p === s.p) return; const dx = s.bx - u.x, dz = s.bz - u.z, d = Math.hypot(dx, dz) || 1; u.x += (dx / d * .25 - dz / d * .45); u.z += (dz / d * .25 + dx / d * .45); u.x = Math.max(1, Math.min(sim.N - 1, u.x)); u.z = Math.max(1, Math.min(sim.N - 1, u.z)); });
      if (s.t >= s.dur) return false;
    } else if (s.k === 'dino') { // drops in, stomps and breathes fire, then leaves
      if (s.t < 1) { s.bx = s.px = s.x; s.bz = s.pz = s.z; } else { if (!s.down) { s.down = 1; splash(sim, s.x, s.z, 3.6, s.dmg * 1.4, 'bomb', s.p); sim.emit('impact', { x: s.x, z: s.z, y: 0, k: 'rock', r: 4 }); sim.emit('roar', { x: s.x, z: s.z }); }
        const near = roam(sim, s, s.t > s.dur - 1 ? 0 : .3, .16, 1.9), fx = s.bx + Math.sin(s.dir) * 3, fz = s.bz + Math.cos(s.dir) * 3; if (T % 6 === 0) { splash(sim, s.bx, s.bz, S.r, s.dmg * .55, 'bomb', s.p); sim.emit('stomp', { x: s.bx, z: s.bz }); } s.fire = near < 4.5 && (s.t % 3) < 1.7 ? 1 : 0; if (s.fire && T % 3 === 0) splash(sim, fx, fz, 2.2, s.dmg * .4, 'bomb', s.p); if (T % 60 === 0) sim.emit('roar', { x: s.bx, z: s.bz }); }
      if (s.t >= s.dur) return false;
    } else if (s.k === 'orbital') {
      const q = s.t - 1.5; if (q > 0) { s.bx = s.x + Math.cos(q * 1.4) * q * .75; s.bz = s.z + Math.sin(q * 1.4) * q * .75; const dm = S.dmg * DT; sim.forNear(s.bx, s.bz, S.r, u => { if (sim.enemy(s.p, u.p) && Math.hypot(u.x - s.bx, u.z - s.bz) < S.r) hurt(sim, u, dm, 'energy', s.p); }); for (const b of [...sim.blds]) if (sim.enemy(s.p, b.p) && Math.hypot(b.x - s.bx, b.z - s.bz) < S.r + b.s / 2) hurt(sim, b, dm, 'energy', s.p); }
      if (s.t >= s.dur) return false;
    } else if (s.k === 'blackhole') {
      if (s.t > 1) sim.forNear(s.x, s.z, S.r, u => { const dx = s.x - u.x, dz = s.z - u.z, d = Math.hypot(dx, dz); if (d < S.r && d > .3) { const v = Math.min(d, (S.r - d + 2) * .06); u.x += dx / d * v; u.z += dz / d * v; if (d < 1.4) hurt(sim, u, 80, 'nuke', s.p); } });
      if (s.t >= s.dur) { detonate(sim, s.x, s.z, S.r * .75, S.dmg, s.p, 'blackhole'); return false; }
    }
    return true;
  });
  if (sim.zones.length) sim.zones = sim.zones.filter(z => { z.t -= DT; if (z.k === 'fire') { fireZone(sim, z); return z.t > 0; } if (T % 10 === 0) sim.forNear(z.x, z.z, z.r, u => { if (UNITS[u.type].fly) return; if (Math.hypot(u.x - z.x, u.z - z.z) < z.r) { const c = UNITS[u.type].cls; hurt(sim, u, c === 'inf' || c === 'cav' ? 9 : 4, 'nuke'); } }); return z.t > 0; });
}

export function empPulse(sim, x, z, r, p) {
  const T = sim.tick; for (const b of sim.blds) if (sim.enemy(p, b.p) && Math.hypot(b.x - x, b.z - z) < r + b.s / 2 && !BUILDINGS[b.type].wall) { b.emp = T + 250; if (b.shp) b.shp = 0; }
  sim.forNear(x, z, r, u => { const c = UNITS[u.type].cls; if (sim.enemy(p, u.p) && (c === 'veh' || c === 'air' || UNITS[u.type].age > 4) && Math.hypot(u.x - x, u.z - z) < r) u.emp = T + 80; });
  sim.emit('emp', { x, z, r, p });
}

// ---- heroes
export function foeNear(sim, u, r) { let best = null, bd = r; sim.forNear(u.x, u.z, r, e => { if (!sim.enemy(u.p, e.p) || UNITS[e.type].fly) return; const d = Math.hypot(e.x - u.x, e.z - u.z); if (d < bd) { bd = d; best = e; } }); if (!best) for (const b of sim.blds) if (sim.enemy(u.p, b.p)) { const d = Math.hypot(b.x - u.x, b.z - u.z) - b.s / 2; if (d < bd) { bd = d; best = b; } } return best; }
export function useAbility(sim, u) { // returns true or a message
  const k = UNITS[u.type].abil, A = ABILITIES[k], T = sim.tick, P = sim.players[u.p]; if (!A) return false; if (u.abT > T) return 'Ready in ' + Math.ceil((u.abT - T) / 10) + 's'; if (u.emp > T) return 'Disabled by EMP';
  const friends = (r, f) => sim.forNear(u.x, u.z, r, e => { if (!sim.enemy(u.p, e.p) && Math.hypot(e.x - u.x, e.z - u.z) < r) f(e); });
  if (k === 'rally') friends(9, e => { e.buff = T + 120; });
  else if (k === 'barrage') { const t = foeNear(sim, u, 16); if (!t) return 'No enemy within range'; sim.strikes.push({ k: 'barrage', p: u.p, x: t.x, z: t.z, t: 0, dur: 4, sx: u.x, sz: u.z, dmg: 45 + 30 * (P.age - 3) }); }
  else if (k === 'nanites') { friends(11, e => { e.hp = Math.min(e.mhp, e.hp + e.mhp * .45); }); for (const b of P.blds) if (b.done >= 1 && Math.hypot(b.x - u.x, b.z - u.z) < 12) b.hp = Math.min(b.mhp, b.hp + b.mhp * .2); }
  u.abT = T + A.cd * 10; sim.emit('ability', { x: u.x, z: u.z, k, p: u.p }); return true;
}
export function updateHeroes(sim) { // once per second: aura, and automatic abilities for computer players / autopilot
  for (const u of sim.units) { const d = UNITS[u.type]; if (!d.hero || u.dead) continue; sim.forNear(u.x, u.z, 7, e => { if (!sim.enemy(u.p, e.p) && Math.hypot(e.x - u.x, e.z - u.z) < 7) e.aura = sim.tick + 15; });
    const P = sim.players[u.p]; if ((P.human && !P.auto.attack && !P.auto.defend) || u.abT > sim.tick) continue; if (d.abil === 'nanites') { let hurtN = 0; sim.forNear(u.x, u.z, 11, e => { if (e.p === u.p && e.hp < e.mhp * .6) hurtN++; }); if (hurtN > 2) useAbility(sim, u); } else if (foeNear(sim, u, 10)) useAbility(sim, u); }
}
