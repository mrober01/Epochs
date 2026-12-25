// Core simulation: state, tick loop, helpers. Deterministic, no DOM. 10 ticks per game second.
import { updateGarrisons } from './garrison.js';
import { startArena, updateArena, startCity, updateCity } from './modes.js';
import { startStand, updateStand, updateCrates } from './stand.js';
import { startStory, updateStory } from './story.js';
import { startFirst, updateFirst } from './first.js';
import { startSmash, updateSmash } from './smash.js';
import { startStomp, updateStomp } from './stomp.js';
import { startWho, updateWho } from './who.js';
import { startBlitz, updateBlitz } from './blitz.js';
import { startChaos, updateChaos } from './chaos.js';
import { note } from './review.js';
import { RES, AGES, UNITS, BUILDINGS, TECHS, RESOURCE_NODES, HOUSE_POP, AGE_BHP, STRIKES, TEAM_NAMES, TEAM_COLORS, MODULES } from './data.js';
import { generateMap, makeRng } from './map.js';
import { Pathfinder } from './path.js';
import { updateUnit } from './units.js';
import { updateGoals } from './goals.js';
import { updateProjectiles, updateStrikes, buildingAttack, updateHeroes, hurt } from './combat.js';
import { updateBurning, industry, mine, heal } from './elements.js';
import { think } from './brain.js';
import { runCommand } from './commands.js';

export const TPS = 10, DT = .1, HC = 4; // HC = unit hash cell size

export const DEFAULT_CFG = {
  seed: 1, size: 128, map: 'plains', biome: 'temperate', res: 'normal', startAge: 0, maxAge: 7, startRes: 'normal',
  popCap: 150, victory: 'conquest', nukes: true, reveal: false, peace: 0, speedMul: 1, instant: false,
  pace: 1, timeLimit: 0, // pace: economy, training, building and research speed. timeLimit: minutes, 0 = none (highest score wins)
  players: [{ human: true, team: 0, diff: 1 }, { team: 1, diff: 1 }],
};
const START_RES = {
  low: { food: 200, wood: 200, stone: 100, gold: 100 }, normal: { food: 300, wood: 350, stone: 200, gold: 200 },
  high: { food: 1500, wood: 1500, stone: 1000, gold: 1000, oil: 300, uran: 100 }, huge: { food: 20000, wood: 20000, stone: 20000, gold: 20000, oil: 10000, uran: 5000 },
};

const HEAVY = new Set(['factory', 'siege', 'dock', 'airbase']); // what a Steelworks speeds up
export class Sim {
  constructor(cfg) {
    this.cfg = { ...DEFAULT_CFG, ...cfg };
    const map = generateMap(this.cfg); this.initGrid(map);
    this.rnd = makeRng(this.cfg.seed + 99); this.tick = 0; this.nextId = 1;
    this.players = this.cfg.players.map((p, i) => this.makePlayer(p, i));
    for (const r of map.res) this.addRes(r.type, r.x, r.z, r.n);
    this.players.forEach((p, i) => {
      const s = map.starts[i]; p.home = { x: s.x, z: s.z }; if (this.cfg.mode === 'arena' || this.cfg.mode === 'smash' || this.cfg.mode === 'stomp' || this.cfg.mode === 'who' || ((this.cfg.mode === 'stand' || this.cfg.mode === 'story') && i)) return;
      this.addBuilding('tc', i, s.x - 2, s.z - 2, true);
      const nv = this.cfg.startRes === 'low' ? 4 : 6;
      for (let k = 0; k < nv; k++) this.addUnit('villager', i, s.x + Math.cos(k) * 3.4, s.z + Math.sin(k) * 3.4);
      this.addUnit('scout', i, s.x + 4, s.z - 3.2);
    });
    this.refresh(); this.updateFog(); if (this.cfg.mode === 'arena') startArena(this); if (this.cfg.mode === 'city') startCity(this); if (this.cfg.mode === 'stand') startStand(this); if (this.cfg.mode === 'story') startStory(this); if (this.cfg.first) startFirst(this); if (this.cfg.blitz) startBlitz(this); if (this.cfg.chaos) startChaos(this); if (this.cfg.mode === 'smash') startSmash(this); if (this.cfg.mode === 'stomp') startStomp(this); if (this.cfg.mode === 'who') startWho(this);
  }

  initGrid(map) {
    const N = this.N = map.N; this.h = map.h; this.pass = map.pass; this.starts = map.starts;
    this.cell = new Int32Array(N * N); this.wk = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) this.wk[i] = map.pass[i] ? 1 : 0;
    this.sea = new Uint8Array(N * N); for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (map.pass[z * N + x] === 1 && Math.max(map.h[z * (N + 1) + x], map.h[z * (N + 1) + x + 1], map.h[(z + 1) * (N + 1) + x], map.h[(z + 1) * (N + 1) + x + 1]) < -.28) this.sea[z * N + x] = 1; // 1 = ships can sail here
    this.seaWalk = i => this.sea[i] === 1;
    this.fog = new Uint8Array(N * N); this.fogVer = 0; this.pf = new Pathfinder(N);
    this.ents = new Map(); this.units = []; this.blds = []; this.res = []; this.deps = [];
    this.projs = []; this.strikes = []; this.zones = []; this.crates = []; this.ev = []; this.pathQ = []; this.over = null;
    this.HN = Math.ceil(N / HC); this.hash = Array.from({ length: this.HN * this.HN }, () => []);
    this.RN = Math.ceil(N / 8); this.rhash = Array.from({ length: this.RN * this.RN }, () => []);
    this.resVer = 0; this.bldVer = 0;
    this.walkers = []; // walk(i) closure per team
  }
  makePlayer(c, i) {
    const auto = {}; for (const k in MODULES) auto[k] = !c.human || !!(c.auto && c.auto[k]) || !!c.autoAll;
    return {
      i, name: c.name || TEAM_NAMES[i], color: c.color || TEAM_COLORS[i], human: !!c.human, team: c.team ?? i, diff: c.diff ?? 1,
      res: { food: 0, wood: 0, stone: 0, gold: 0, oil: 0, uran: 0, ...START_RES[this.cfg.startRes] }, age: this.cfg.startAge, ageing: null,
      tech: {}, mul: {}, pop: 0, cap: 0, pwMake: 0, pwUse: 0, pw: 1, alive: true, auto, brain: {}, weights: { food: 1, wood: 1, stone: 1, gold: 1 },
      units: [], blds: [], idle: 0, attacked: null, hist: [], st: { kills: 0, lost: 0, razed: 0, bLost: 0, gathered: 0, trained: 0 },
    };
  }

  // ---- helpers
  get human() { return this.players.findIndex(p => p.human); }
  M(p, k) { const Q = this.players[p], v = (Q.mul[k] || 1) * (Q.ind && Q.ind[k] || 1); return this.cfg.pace > 1 && (k === 'gather' || k === 'gen' || k === 'tspd' || k === 'bspd') ? v * this.cfg.pace : v; }
  enemy(a, b) { if (a < 0) return true; /* acts of god */ return this.players[a].team !== this.players[b].team; }
  emit(t, o) { if (this.ev.length < 600) { o.t = t; this.ev.push(o); } }
  walker(p) { const t = this.players[p].team + 2; return this.walkers[t] || (this.walkers[t] = (wk => i => { const v = wk[i]; return v === 0 || v === t; })(this.wk)); }
  walkerOf(u) { return UNITS[u.type].naval ? this.seaWalk : this.walker(u.p); }
  inMap(x, z) { return x >= 0 && z >= 0 && x < this.N && z < this.N; }
  height(x, z) {
    const N = this.N, S = N + 1, cx = Math.min(N - .001, Math.max(0, x)), cz = Math.min(N - .001, Math.max(0, z)), i = cx | 0, j = cz | 0, u = cx - i, v = cz - j, h = this.h, k = j * S + i;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + S] * (1 - u) + h[k + S + 1] * u) * v;
  }
  rect(e) { if (e.k !== 'b') return [e.x, e.z, e.x, e.z]; const s = e.s / 2; return [e.x - s, e.z - s, e.x + s, e.z + s]; }
  dist(u, e) { // distance from unit u to the edge of e
    if (e.k === 'b') { const s = e.s / 2, dx = Math.max(Math.abs(e.x - u.x) - s, 0), dz = Math.max(Math.abs(e.z - u.z) - s, 0); return Math.hypot(dx, dz); }
    return Math.max(0, Math.hypot(e.x - u.x, e.z - u.z) - (e.k === 'u' ? UNITS[e.type].r : .3));
  }
  afford(p, c, n = 1) { const r = this.players[p].res; for (const k in c) if (r[k] < c[k] * n) return false; return true; }
  pay(p, c, s = 1) { const r = this.players[p].res; for (const k in c) r[k] -= c[k] * s; }
  unitHp(type, p) { const d = UNITS[type]; return Math.round(d.hp * this.M(p, 'h_' + d.cls)); }
  bldHp(type, p) { return Math.round(BUILDINGS[type].hp * this.M(p, 'h_bld') * AGE_BHP[this.players[p].age]); }
  bldCost(type, p) { return BUILDINGS[type].cost; }

  // ---- entities
  addRes(type, x, z, n, id) {
    const e = { id: id || this.nextId++, k: 'r', type, x, z, n }; this.ents.set(e.id, e); this.res.push(e); const N = this.N;
    if (RESOURCE_NODES[type].dep) { this.deps.push(e); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) this.cell[(z - 1 + j) * N + x - 1 + i] = e.id; }
    else { const c = (z | 0) * N + (x | 0); this.cell[c] = e.id; this.wk[c] = 1; this.rhash[((z / 8) | 0) * this.RN + ((x / 8) | 0)].push(e); }
    return e;
  }
  removeRes(e) {
    if (e.dead) return; e.dead = 1; this.ents.delete(e.id); const c = (e.z | 0) * this.N + (e.x | 0); this.cell[c] = 0; this.wk[c] = this.pass[c] ? 1 : 0;
    const b = this.rhash[((e.z / 8) | 0) * this.RN + ((e.x / 8) | 0)], i = b.indexOf(e); if (i >= 0) b.splice(i, 1);
    this.resDirty = true; this.resVer++; this.emit('resgone', { id: e.id, k: e.type, x: e.x, z: e.z });
  }
  addUnit(type, p, x, z) {
    const d = UNITS[type], hp = this.unitHp(type, p);
    const u = { id: this.nextId++, k: 'u', type, p, x, z, px: x, pz: z, dir: this.rnd() * 6.28, hp, mhp: hp, o: { t: 'idle' }, q: [], cd: 0, st: 'agg', tgt: 0, path: null, pi: 0, pk: '', mv: 0, atkT: -99, kills: 0, hx: x, hz: z };
    u.pdir = u.dir; if (d.worker || d.fisher) u.carry = { r: '', n: 0 }; if (d.nuke) u.nk = 0; if (type === 'scout' && this.players[p].auto.scout) u.o = { t: 'explore' };
    this.ents.set(u.id, u); this.units.push(u); this.players[p].st.trained++; return u;
  }
  setCells(b, on) {
    const N = this.N, d = BUILDINGS[b.type]; for (let j = 0; j < b.s; j++) for (let i = 0; i < b.s; i++) { const c = (b.tz + j) * N + b.tx + i; this.cell[c] = on ? b.id : 0; if (!d.walk) this.wk[c] = on ? (d.gate ? this.players[b.p].team + 2 : 1) : this.pass[c] ? 1 : 0; if (this.sea[c]) this.sea[c] = on ? 2 : 1; }
    if (!on && b.dep) { const e = this.ents.get(b.dep); if (e) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) this.cell[(b.tz + j) * N + b.tx + i] = e.id; }
  }
  addBuilding(type, p, tx, tz, done) {
    const d = BUILDINGS[type], hp = this.bldHp(type, p);
    const b = { id: this.nextId++, k: 'b', type, p, tx, tz, s: d.s, x: tx + d.s / 2, z: tz + d.s / 2, mhp: hp, hp: done ? hp : Math.ceil(hp * .05), done: done ? 1 : 0, age: this.players[p].age, q: [], rally: null, cd: 0, tgt: 0 };
    if (d.on) b.dep = this.cell[tz * this.N + tx]; if (d.strike) { b.stock = 0; b.chg = 0; } if (d.shield) b.shp = 0;
    this.ents.set(b.id, b); this.blds.push(b); this.players[p].blds.push(b); this.setCells(b, true); this.bldVer++; return b;
  }
  removeBuilding(b) { if (b.dead) return; b.dead = 1; this.ents.delete(b.id); this.setCells(b, false); this.blds.splice(this.blds.indexOf(b), 1); const l = this.players[b.p].blds; l.splice(l.indexOf(b), 1); this.bldVer++; }
  canPlace(type, p, tx, tz) {
    const d = BUILDINGS[type], N = this.N; if (tx < 1 || tz < 1 || tx + d.s >= N || tz + d.s >= N) return false; if (d.shore) return this.canDock(d, p, tx, tz); let dep = 0;
    for (let j = 0; j < d.s; j++) for (let i = 0; i < d.s; i++) {
      const c = (tz + j) * N + tx + i; if (this.pass[c]) return false; if (this.players[p].human && !this.fog[c]) return false;
      const e = this.cell[c]; if (d.on) { if (!e || (dep && dep !== e)) return false; const r = this.ents.get(e); if (!r || r.type !== d.on) return false; dep = e; } else if (e) return false;
    }
    return true;
  }
  canDock(d, p, tx, tz) { // needs land to reach it from, and open water to launch into
    const N = this.N; let wet = 0, land = 0, open = 0; for (let j = -1; j <= d.s; j++) for (let i = -1; i <= d.s; i++) {
      const c = (tz + j) * N + tx + i, inn = i >= 0 && j >= 0 && i < d.s && j < d.s; if (inn) { if (this.pass[c] === 2 || this.cell[c]) return false; if (this.players[p].human && !this.fog[c]) return false; if (this.pass[c] === 1) wet++; } else { if (this.pass[c] === 0 && !this.wk[c]) land++; if (this.sea[c] === 1) open++; } }
    return wet >= 3 && land >= 2 && open >= 3;
  }
  moveDeer() { // herds wander a tile at a time; they stand still while being hunted
    for (const e of this.res) { if ((e.type !== 'deer' && e.type !== 'sheep') || e.dead || e.hold > this.tick || this.rnd() > .16) continue; if (e.hx === undefined) { e.hx = e.x; e.hz = e.z; } const N = this.N, x = e.x + ((this.rnd() * 3) | 0) - 1, z = e.z + ((this.rnd() * 3) | 0) - 1; if ((x === e.x && z === e.z) || Math.abs(x - e.hx) > 5 || Math.abs(z - e.hz) > 5 || !this.inMap(x, z)) continue;
      const a = (e.z | 0) * N + (e.x | 0), b = (z | 0) * N + (x | 0); if (this.wk[b] || this.cell[b] || this.pass[b]) continue; this.cell[a] = 0; this.wk[a] = 0; this.cell[b] = e.id; this.wk[b] = 1; const R = q => this.rhash[((q.z / 8) | 0) * this.RN + ((q.x / 8) | 0)], o = R(e), i = o.indexOf(e); if (i >= 0) o.splice(i, 1); e.x = x; e.z = z; R(e).push(e); }
  }
  buildable(type, p) { const d = BUILDINGS[type], P = this.players[p]; return d.age <= P.age && !(d.strike === 'nuke' && !this.cfg.nukes); }

  // ---- queries
  forNear(x, z, r, f) { const H = this.HN, a = Math.max(0, ((x - r) / HC) | 0), b = Math.min(H - 1, ((x + r) / HC) | 0), c = Math.max(0, ((z - r) / HC) | 0), d = Math.min(H - 1, ((z + r) / HC) | 0); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const l = this.hash[j * H + i]; for (let k = 0; k < l.length; k++) if (!l[k].dead) f(l[k]); } }
  nearestRes(x, z, kind, maxR = 20, skip) { // kind = resource name e.g. 'wood'
    let best = null, bd = maxR * maxR; const R = this.RN, a = Math.max(0, ((x - maxR) / 8) | 0), b = Math.min(R - 1, ((x + maxR) / 8) | 0), c = Math.max(0, ((z - maxR) / 8) | 0), d = Math.min(R - 1, ((z + maxR) / 8) | 0);
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) for (const e of this.rhash[j * R + i]) { if (RESOURCE_NODES[e.type].res !== kind || e.id === skip) continue; const q = (e.x - x) ** 2 + (e.z - z) ** 2 + (e.g || 0) * 3; if (q < bd) { bd = q; best = e; } }
    return best;
  }
  nearestDrop(u) { let best = null, bd = 1e9; const fi = u.type === 'fishboat'; for (const b of this.players[u.p].blds) if (b.done >= 1 && BUILDINGS[b.type].drop && (!fi || b.type === 'dock')) { const d = this.dist(u, b); if (d < bd) { bd = d; best = b; } } return best; }
  nearestFarm(u) { let best = null, bd = 1e9; for (const b of this.players[u.p].blds) if (b.type === 'farm' && b.done >= 1) { const w = b.w && this.ents.get(b.w); if (w && w !== u && w.o.t === 'gather' && w.o.id === b.id) continue; const d = this.dist(u, b); if (d < bd) { bd = d; best = b; } } return best; }

  cmd(p, c) { return runCommand(this, p, c); }
  dmg(e, amt, dt, sp, sid) { hurt(this, e, amt, dt, sp, sid); } // anything takes damage, whoever owns it

  // ---- tick
  step() {
    if (this.over && this.over.stop) return; this.tick++; const T = this.tick;
    for (const l of this.hash) l.length = 0;
    const H = this.HN, us = this.units;
    for (const u of us) { u.px = u.x; u.pz = u.z; u.pdir = u.dir; this.hash[Math.min(H - 1, Math.max(0, (u.z / HC) | 0)) * H + Math.min(H - 1, Math.max(0, (u.x / HC) | 0))].push(u); }
    // pathfinding with a per-tick node budget so big orders never freeze the game
    let budget = 14000, n = 0;
    while (n < this.pathQ.length && budget > 0) {
      const u = this.pathQ[n++]; if (u.dead || !u.preq) { u.preq = null; continue; }
      const r = this.pf.find(u.x, u.z, u.preq.r, u.preq.reach, this.walkerOf(u)); budget -= this.pf.used + 60; u.path = r.pts; u.pi = 0; u.pk = u.preq.key; u.pok = r.ok; u.preq = null;
    }
    if (n) this.pathQ.splice(0, n);
    for (let i = 0; i < us.length; i++) if (!us[i].dead) updateUnit(this, us[i]);
    for (let i = this.blds.length - 1; i >= 0; i--) this.updateBuilding(this.blds[i]);
    updateProjectiles(this); updateStrikes(this); updateBurning(this); if (this.smash) updateSmash(this); if (this.stomp) updateStomp(this);
    if (T % 12 === 0) this.moveDeer();
    if (T % 5 === 0) { this.refresh(); if (this.arena) updateArena(this); if (this.stand) updateStand(this); if (this.story) updateStory(this); if (this.who) updateWho(this); if (this.cfg.blitz) updateBlitz(this); if (this.cfg.chaos) updateChaos(this); updateCrates(this); }
    if (T % 5 === 2) this.updateFog();
    if (T % 10 === 0) { this.economy(); updateGarrisons(this); updateHeroes(this); if (this.city) updateCity(this); if (this.human >= 0 && !this.cfg.mode) updateGoals(this, this.players[this.human]); }
    if (!this.arena && !this.smash && !this.stomp && !this.who) for (const p of this.players) if (p.alive && !((this.stand || this.story) && p.i)) { const th = p.human ? 10 : p.think || 20; if ((T + p.i * 3) % th === 0) think(this, p); }
    if (T % 50 === 0) this.checkVictory();
    let dead = false; for (const u of us) if (u.dead) { dead = true; break; } if (dead) this.units = us.filter(u => !u.dead);
    if (this.resDirty) { this.res = this.res.filter(r => !r.dead); this.resDirty = false; }
  }

  refresh() { // population, power, per-player lists
    for (const p of this.players) { p.units = []; p.pop = 0; p.cap = 0; p.pwMake = 0; p.pwUse = 0; p.idle = 0; }
    for (const u of this.units) { if (u.dead) continue; const p = this.players[u.p]; p.units.push(u); p.pop += UNITS[u.type].pop; if (u.carry && u.o.t === 'idle') p.idle++; }
    for (const p of this.players) {
      for (const b of p.blds) { if (b.done < 1) continue; if (b.gar) for (const u of b.gar) p.pop += UNITS[u.type].pop; const d = BUILDINGS[b.type]; if (b.emp > this.tick) { if (d.pop) p.cap += b.type === 'house' ? HOUSE_POP[p.age] : d.pop; continue; } if (d.pop) p.cap += b.type === 'house' ? HOUSE_POP[p.age] : d.pop; if (d.pw > 0) p.pwMake += d.pw * this.M(p.i, 'power'); else if (d.pw) p.pwUse -= d.pw; }
      p.cap = Math.min(this.cfg.popCap, p.cap); p.pw = p.pwUse ? Math.min(1, p.pwMake / p.pwUse) : 1; industry(p, this.tick);
    }
  }
  economy() { // once per second
    for (const p of this.players) {
      if (!p.alive) continue; const g = this.M(p.i, 'gen') * (p.human ? 1 : p.bonus || 1), rg = p.mul.regen || 0; let paid = 0;
      for (const b of p.blds) {
        if (b.done < 1 || b.emp > this.tick) continue; const d = BUILDINGS[b.type]; const pw = d.pw < 0 ? Math.max(.2, p.pw) : 1;
        if (d.interest && !paid) { paid = 1; p.res.gold += Math.min(2.5, p.res.gold * .0012) * g; }
        if (d.gen) for (const r in d.gen) p.res[r] += d.gen[r] * g * pw * this.M(p.i, 'gen_' + r);
        if (rg && b.hp < b.mhp) b.hp = Math.min(b.mhp, b.hp + rg * 2);
      }
      for (const u of p.units) { const r = rg + (UNITS[u.type].regen || 0) + (u.kills > 4 ? 1 : 0); if (r && u.hp < u.mhp) u.hp = Math.min(u.mhp, u.hp + r); }
      if (p.res.food < 50 && p.blds.some(b => b.type === 'tc') && !p.units.some(u => UNITS[u.type].worker)) p.res.food += 2; // comeback: never permanently stuck
      if (p.mul.reveal) p.reveal = true;
      if (p.human && this.tick % 100 === 0) note(this, p);
      if (this.tick % 100 === 0) { p.hist.push([this.tick / 10 | 0, this.score(p) | 0]); if (p.hist.length > 240) p.hist = p.hist.filter((_, i) => i % 2); }
    }
  }
  score(p) { let s = p.age * 300 + p.st.kills * 8 + p.st.razed * 20 + p.st.gathered * .05; for (const u of p.units) { const c = UNITS[u.type].cost; for (const k in c) s += c[k] * .2; } for (const b of p.blds) if (b.gar) for (const u of b.gar) { const c = UNITS[u.type].cost; for (const k in c) s += c[k] * .2; } return s + p.blds.length * 20 + Object.keys(p.tech).length * 60; }

  updateBuilding(b) {
    if (b.dead || b.done < 1 || b.emp > this.tick) return; const P = this.players[b.p], d = BUILDINGS[b.type], pw = d.pw < 0 ? Math.max(.25, P.pw) : 1;
    if (d.atk) buildingAttack(this, b, d, pw); if (d.mine) return mine(this, b, d); if (d.heal) heal(this, b, d);
    if (d.shield) b.shp = Math.min(d.shp, b.shp + (P.pw > .5 ? 14 : 0)); // 140/s
    if (d.abm && b.cd > 0) b.cd -= DT * pw;
    if (d.strike) { const s = STRIKES[d.strike]; if (s.recharge && b.stock < 1) { b.chg += DT * pw / s.recharge * Math.sqrt(this.cfg.pace || 1) * (this.cfg.instant && P.human ? 30 : 1); if (b.chg >= 1) { b.chg = 0; b.stock = 1; this.emit('ready', { p: b.p, k: d.strike, id: b.id }); } } }
    if (d.wonder && !this.over) { b.hold = (b.hold || 0) + DT; if (b.hold > 360 && this.cfg.victory !== 'sandbox') this.win(P.team, 'Wonder'); }
    if (d.ark && !this.over && !b.won) { b.won = 1; this.emit('ark', { x: b.x, z: b.z, p: b.p }); if (this.cfg.victory !== 'sandbox') this.win(P.team, 'Interstellar Ark'); }
    if (b.rep && b.q.length === 0 && this.afford(b.p, UNITS[b.rep].cost)) this.cmd(b.p, { c: 'train', id: b.id, u: b.rep, n: 1 });
    const q = b.q[0]; if (!q) return;
    let sp = pw; if (q.u) { if (P.pop + UNITS[q.u].pop > P.cap && q.t >= q.total) { b.housed = 1; return; } sp *= this.M(b.p, 'tspd') * (HEAVY.has(b.type) ? this.M(b.p, 't_heavy') : 1); } else sp *= this.cfg.pace || 1; if (q.tech) sp *= P.blds.some(x => x.type === 'datacenter' && x.done >= 1) ? 1.25 : 1;
    b.housed = 0; if (this.cfg.instant && P.human) sp *= 25; if (!P.human) sp *= P.bonus > 1.3 ? 1.2 : 1;
    q.t += DT * sp; if (q.t < q.total) return;
    if (q.u) { if (P.pop + UNITS[q.u].pop > P.cap) { q.t = q.total; return; } b.q.shift(); this.spawn(b, q.u); }
    else if (q.tech) { b.q.shift(); this.applyTech(P, q.tech); }
    else if (q.age) { b.q.shift(); P.ageing = null; this.setAge(P, P.age + 1); }
    else if (q.strike) { b.q.shift(); b.stock++; this.emit('ready', { p: b.p, k: q.strike, id: b.id }); }
  }
  setAge(P, a) { P.age = Math.min(this.cfg.maxAge, a); for (const x of P.blds) { const m = this.bldHp(x.type, P.i); x.hp *= m / x.mhp; x.mhp = m; x.age = P.age; } this.bldVer++; this.emit('age', { p: P.i, age: P.age }); }
  applyTech(P, k) {
    if (P.tech[k]) return; P.tech[k] = 1; const fx = TECHS[k].fx; for (const f in fx) P.mul[f] = f === 'regen' || f === 'reveal' ? fx[f] : (P.mul[f] || 1) * fx[f];
    for (const u of this.units) if (u.p === P.i) { const m = this.unitHp(u.type, P.i); if (m !== u.mhp) { u.hp *= m / u.mhp; u.mhp = m; } }
    if (fx.h_bld) for (const x of P.blds) { const m = this.bldHp(x.type, P.i); x.hp *= m / x.mhp; x.mhp = m; }
    this.emit('tech', { p: P.i, k });
  }
  exitPoint(b, r, naval) { // free tile next to building, biased towards rally
    const w = naval ? this.seaWalk : this.walker(b.p), R = b.s / 2 + r, a0 = b.rally ? Math.atan2(b.rally.z - b.z, b.rally.x - b.x) : 1.57;
    for (let k = 0; k < (naval ? 14 : 6); k++) for (let i = 0; i < 16; i++) { const a = a0 + (i % 2 ? 1 : -1) * (i >> 1) * .4, m = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), x = b.x + Math.cos(a) * (R * m + k * .8), z = b.z + Math.sin(a) * (R * m + k * .8); if (this.inMap(x, z) && w((z | 0) * this.N + (x | 0))) return { x, z }; }
    return { x: b.x, z: b.z + R };
  }
  spawn(b, type) {
    const d = UNITS[type], e = d.fly ? { x: b.x, z: b.z } : this.exitPoint(b, d.naval ? .4 : d.r + .15, d.naval), u = this.addUnit(type, b.p, e.x, e.z); this.players[b.p].pop += d.pop; this.emit('spawn', { x: u.x, z: u.z, p: b.p, k: type });
    if (b.rally) { const t = b.rally.id && this.ents.get(b.rally.id); if (t && ((d.worker && t.type !== 'fish') || (d.fisher && t.type === 'fish')) && (t.k === 'r' || t.type === 'farm')) this.cmd(b.p, { c: 'gather', ids: [u.id], id: t.id }); else this.cmd(b.p, { c: d.worker || d.fisher ? 'move' : 'amove', ids: [u.id], x: b.rally.x, z: b.rally.z }); }
    else if (d.fly) { u.hx = b.x; u.hz = b.z; } return u;
  }

  updateFog() {
    const h = this.human, f = this.fog, N = this.N; if (h < 0 || this.cfg.reveal || this.players[h].reveal) { if (!this.allSeen) { f.fill(2); this.allSeen = true; this.fogVer++; } return; }
    for (let i = 0; i < f.length; i++) if (f[i] === 2) f[i] = 1; const team = this.players[h].team;
    const stamp = (x, z, r) => { const a = Math.max(0, Math.ceil(z - r)), b = Math.min(N - 1, Math.floor(z + r)); for (let j = a; j <= b; j++) { const w = Math.sqrt(r * r - (j - z) * (j - z)), c = Math.max(0, Math.round(x - w)), d = Math.min(N - 1, Math.round(x + w)); f.fill(2, j * N + c, j * N + d + 1); } };
    for (const u of this.units) if (!u.dead && this.players[u.p].team === team) stamp(u.x - .5, u.z - .5, UNITS[u.type].los);
    for (const b of this.blds) if (this.players[b.p].team === team) stamp(b.x - .5, b.z - .5, b.done < 1 ? 3 : BUILDINGS[b.type].los + b.s / 2);
    this.fogVer++;
  }
  seen(x, z) { return this.inMap(x, z) && this.fog[(z | 0) * this.N + (x | 0)] === 2; }

  win(team, how) { if (this.over) return; this.over = { team, how, tick: this.tick }; this.emit('over', { team, how }); }
  timeUp() { // timed matches: best team score wins
    const t = {}; for (const p of this.players) t[p.team] = (t[p.team] || 0) + this.score(p) * (p.alive ? 1 : 0); const best = Object.keys(t).sort((a, b) => t[b] - t[a])[0]; this.win(+best, 'Time is up. Highest score wins'); }
  checkVictory() {
    if (this.arena || this.stand || this.story || this.smash || this.stomp || this.who) return; if (this.cfg.first && !this.over) updateFirst(this);
    if (!this.over && this.cfg.timeLimit && !this.cfg.blitz && this.tick >= this.cfg.timeLimit * 600) return this.timeUp();
    for (const p of this.players) {
      if (!p.alive) continue; const core = p.blds.some(b => b.type !== 'wall' && b.type !== 'gate' && b.type !== 'farm' && b.type !== 'house' && b.type !== 'mines'), can = p.units.some(u => UNITS[u.type].worker);
      if (!core && !can) { p.alive = false; this.emit('defeat', { p: p.i }); for (const b of [...p.blds]) this.removeBuilding(b); for (const u of p.units) { u.dead = 1; this.ents.delete(u.id); } p.units = []; }
    }
    if (this.over || this.cfg.victory === 'sandbox' || this.players.length < 2) return;
    const teams = new Set(this.players.filter(p => p.alive).map(p => p.team)); if (teams.size === 1) this.win([...teams][0], 'Conquest'); else if (teams.size === 0) this.win(-1, 'Mutual destruction');
  }

  // ---- save / load
  save() {
    const fog = []; let c = 0, v = 0; for (const x of this.fog) { const b = x ? 1 : 0; if (b === v) c++; else { fog.push(c); v = b; c = 1; } } fog.push(c);
    return JSON.stringify({ v: 1, cfg: this.cfg, arena: this.arena, city: this.city, stand: this.stand, story: this.story, smash: this.smash, stomp: this.stomp, who: this.who, chaos: this.chaos, crates: this.crates, crT: this.crT, tick: this.tick, rnd: this.rnd.get(), nextId: this.nextId, fog, over: this.over, res: this.res.map(r => [r.id, r.type, r.x, r.z, Math.round(r.n * 100) / 100, ...(r.g ? [r.g] : [])]),
      players: this.players.map(p => ({ ...p, units: [], blds: [] })), blds: this.blds, units: this.units.filter(u => !u.dead).map(u => ({ ...u, path: null, preq: null, pk: '' })), strikes: this.strikes, zones: this.zones });
  }
  static load(json) {
    const s = typeof json === 'string' ? JSON.parse(json) : json, sim = Object.create(Sim.prototype); sim.cfg = s.cfg; sim.initGrid(generateMap(s.cfg)); sim.rnd = makeRng(1); sim.rnd.set(s.rnd); sim.tick = s.tick; sim.players = s.players; sim.nextId = s.nextId; sim.over = s.over;
    for (const r of s.res) sim.addRes(r[1], r[2], r[3], r[4] === null ? 1e9 : r[4], r[0]).g = r[5] || 0;
    for (const b of s.blds) { sim.ents.set(b.id, b); sim.blds.push(b); sim.players[b.p].blds.push(b); sim.setCells(b, true); }
    for (const u of s.units) { sim.ents.set(u.id, u); sim.units.push(u); }
    let i = 0, v = 0; for (const c of s.fog) { if (v) sim.fog.fill(1, i, i + c); i += c; v ^= 1; }
    sim.arena = s.arena; sim.city = s.city; sim.stand = s.stand; sim.story = s.story; sim.smash = s.smash; sim.stomp = s.stomp; sim.who = s.who; if (s.chaos) sim.chaos = s.chaos; sim.crates = s.crates || []; sim.crT = s.crT; sim.strikes = s.strikes; sim.zones = s.zones; sim.refresh(); sim.updateFog(); return sim;
  }
}
export { RES, AGES };
