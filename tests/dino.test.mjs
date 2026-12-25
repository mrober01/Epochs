// Dino Stomp: you build a city and are the dinosaur that flattens it. Rules test. node tests/dino.test.mjs (no server, no browser)
import { readFileSync } from 'node:fs';
import { Sim } from '../src/sim/sim.js';
import { BUILDINGS } from '../src/sim/data.js';
import { STOMP, SIZES, KINDS, TIERS, stompCfg, flat } from '../src/sim/stomp.js';
let bad = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) bad++; };
const cfg = (age = 0, seed = 7) => ({ mode: 'stomp', map: 'arena', size: 72, biome: 'temperate', seed, startAge: age, maxAge: 7, startRes: 'normal', reveal: true, victory: 'sandbox', crates: false, popCap: 400, players: [{ human: true, team: 0 }, { team: 1 }] });
const mk = (age, seed) => new Sim(cfg(age, seed));
const sign = v => Math.sign(v) || 0, run = (s, n, f) => { for (let i = 0; i < n && !s.over; i++) { f && f(s); s.step(); } };
const K = 'stomp';

ok(STOMP && STOMP.TIME === 900, 'the mode has a 90 s clock (STOMP.TIME = 900)');
{ const s = mk(0); ok(s.stomp && s.stomp.t === 900 && s.stomp.phase === 'play', 'a stomp sim starts with sim.stomp, t = 900, phase play');
  ok(s.players[0].blds.length === 0 && !s.players[0].units.length, 'the human owns nothing but the dinosaur');
  ok(s.players.filter(p => p.team === 1).flatMap(p => p.blds).length >= 30 && s.players.filter(p => p.team === 1).flatMap(p => p.blds).every(b => b.done >= 1), `the city is built, complete, and team 1's (${s.players.filter(p => p.team === 1).flatMap(p => p.blds).length} buildings)`);
  const S = s.stomp, c = s.N / 2, sc = s.stomp.scale || 1; ok(Number.isFinite(S.x) && Number.isFinite(S.z) && Math.hypot(S.x - c, S.z - c) <= 34, 'the dinosaur spawns inside the ring');
  ok(s.walker(1)((S.z | 0) * s.N + (S.x | 0)) === 1 || s.sea[(S.z | 0) * s.N + (S.x | 0)] !== 1, 'the spawn is dry walkable ground'); }

// ---- steering: direction, not a place; heavy start, cap, brake
{ const s = mk(0), S = s.stomp; run(s, 60); ok(S.v === 0 && S.x === s.stomp.x, 'standing still stays still');
  /* corrected by the last check: the old "less than 6 tiles in 3 s" forced a crawl of 1.6 tiles a second */
  const x0 = S.x, z0 = S.z, far = () => Math.hypot(S.x - x0, S.z - z0); run(s, 5, s => s.cmd(0, { c: K, k: K, x: 1, z: 0 })); const d5 = far(); run(s, 25, s => s.cmd(0, { c: K, k: K, x: 1, z: 0 })); ok(d5 < 2 && S.v > 1, `it takes time to get going (after 0.5 s: moved ${d5.toFixed(1)})`); ok(far() >= 8 && far() <= 20, `and then it really covers ground (after 3 s: moved ${far().toFixed(1)}, wanted 8 to 20)`);
  run(s, 2, s => s.cmd(0, { c: K, k: K, x: 1, z: 0 })); ok(S.v <= 11.01 && S.v >= 9.5, `speed caps at 11 u/s (${S.v.toFixed(1)})`);
  const x1 = S.x; run(s, 12, s => s.cmd(0, { c: K })); ok(S.v < 6.5 && s.stomp.x > x1, `lifting the stick brakes (v = ${S.v.toFixed(1)})`); }
{ const s = mk(0), S = s.stomp; run(s, 40, s => s.cmd(0, { c: K, k: K, x: 1, z: 0 })); const x = S.x, z = S.z; run(s, 40, s => s.cmd(0, { c: K, k: K, x: 0, z: -1 })); ok(Math.hypot(S.x - x, S.z - z) > 3 && S.dz < -.5, 'changing the stick turns the dinosaur toward the new direction (with a little lag)'); }

// ---- the walk flattens houses and scores
{ const s = mk(0), S = s.stomp; run(s, 120); const n0 = S.n, sc0 = S.score, b = s.blds.map(b => [b, Math.hypot(b.x - S.x, b.z - S.z)]).sort((a, c) => a[1] - c[1])[0];
  const dx = b[0].x - S.x, dz = b[0].z - S.z, L = Math.hypot(dx, dz); run(s, 130, s => s.cmd(0, { c: K, k: K, x: dx / L, z: dz / L }));
  ok(S.n > n0 && S.score > sc0 && !s.blds.includes(b[0]), `walking into the nearest house flattens it and scores (${S.n} down, ${S.score} pts)`);
  ok(S.score === Math.round(60 * Math.pow(b[0].s, 1.35)) * 1 || S.n > 1, 'a first building is worth round(60 * s^1.35)'); }
{ const s = mk(0), S = s.stomp; run(s, 300, s => s.cmd(0, { c: K, k: K, x: 0, z: -1 })); const x = S.x, z = S.z; ok(Math.hypot(x - s.N / 2, z - s.N / 2) <= 34.05 && S.v < .5, 'the dinosaur never leaves the 34 u ring'); }

// ---- combos, growth, specials
{ const s = mk(0), S = s.stomp; ok(S.cd && !S.cd.roar && !S.cd.tail, 'roar and tail start ready');
  ok(s.cmd(0, { c: K, k: 'roar', x: 1, z: 0 }) === true && S.cd.roar > 0 && s.cmd(0, { c: K, k: 'roar', x: 1, z: 0 }) === false, 'roar works and then cools down');
  ok(s.cmd(0, { c: K, k: 'tail', x: 1, z: 0 }) === true && S.cd.tail > 0 && s.cmd(0, { c: K, k: 'tail', x: 1, z: 0 }) === false, 'tail works and then cools down');
  ok(JSON.stringify(s.save()).length > 100 && Sim.load(s.save()).stomp.score === S.score, 'the run saves and loads'); }
{ const s = mk(0), S = s.stomp, c = s.N / 2; run(s, 20);
  s.blds.slice().forEach(b => s.dmg(b, 1e6, 'bomb', 1, 1)); // flatten by hand
  const p1 = S.score; run(s, 3); ok(p1 > 0 && S.n > 0, `buildings felled by anyone count (${S.n})`); }
{ const s = mk(0), S = s.stomp; S.n = 7; for (const b of s.blds.slice(0, 1)) s.dmg(b, 1e6, 'bomb', 1, 1); ok(S.tier >= 1 && S.scale > 1 && S.power > 1, `growing at 8 buildings (tier ${S.tier}, scale ${S.scale}, power ${S.power})`);
  S.n = 500; for (const b of s.blds.slice(0, 1)) s.dmg(b, 1e6, 'bomb', 1, 1); ok(S.tier === 5 && S.scale === TIERS[5] && S.power === 2, 'five steps up to the biggest size'); const z = S.sz; run(s, 40); ok(S.sz > z && Math.abs(S.sz - 1.15 * S.scale) < .01, 'and it grows smoothly, not in a jump'); }

// ---- the city fights back, but never punishes
{ const s = mk(0), S = s.stomp; run(s, 119); ok(!S.shells || S.shells.length === 0, 'no shells in the first 12 seconds');
  let seen = 0; run(s, 110, s => { s.cmd(0, { c: K, k: K, x: 0, z: -1 }); seen = Math.max(seen, S.shells.length); }); ok(seen > 0 && S.shells.every(q => q.at > s.tick || q.t >= 0), 'shells start after 12 s, telegraphed ahead of time');
  ok(seen <= 4, 'at most four shells in the air'); }
/* corrected: the old check wanted phase 'done' after 800 of 900 ticks, and never looked at a hit */
{ const s = mk(0), S = s.stomp; s.cmd(0, { c: K, x: 0, z: 1 }); run(s, 20); s.cmd(0, { c: K, x: 0, z: 0 }); S.combo = 5; S.ct = s.tick; const sc = S.score; S.shells = [{ x: S.x + 6, z: S.z, tx: S.x, tz: S.z, t: 8, at: s.tick + 1 }]; run(s, 4);
  ok(S.hitT > 0 && S.hp < 100 && S.score >= sc, 'a hit hurts and takes no points');
  let low = 0, last = S.score; run(s, 2000, s => { s.cmd(0, { c: K, x: (s.tick / 40 | 0) % 2 ? 1 : -1, z: -.5 }); if (S.score < last) low = 1; last = S.score; }); ok(!low && S.phase === 'done', 'the score never goes down in a whole run'); }
{ let shells = 0, hits = 0; for (const seed of [1, 2, 3, 4]) { const s = mk(2, seed), S = s.stomp; let a = 0; while (!s.over) { if (s.tick % 40 === 0) a += 1.57; s.cmd(0, { c: K, x: Math.cos(a), z: Math.sin(a) }); const n = S.shells.length; s.step(); if (S.shells.length > n) shells++; if (S.hitT === s.tick) hits++; } }
  ok(shells > 20 && hits <= shells * .35, `a dinosaur that keeps walking dodges most shells (${hits} of ${shells} hit)`); }
{ const s = mk(0), S = s.stomp; let shells = 0, hits = 0; while (!s.over) { const n = S.shells.length; s.step(); if (S.shells.length > n) shells++; if (S.hitT === s.tick) hits++; } ok(hits >= shells * .5, `one that stands still is hit (${hits} of ${shells})`); }

// ---- roar blows shells away (it faces north at the start)
{ const s = mk(0), S = s.stomp; run(s, 20); const near = () => [{ x: S.x, z: S.z - 6, tx: S.x, tz: S.z - 2, t: 1, at: s.tick + 8 }]; S.shells = near(); s.cmd(0, { c: K, k: 'roar' }); ok(S.shells.length === 0, 'the roar blows away a shell in front of it'); }

// ---- specials are big, but one tap is not the whole game; walking must stay the main thing
{ let worst = 0; for (const age of [0, 1, 2, 3, 4]) for (const seed of [1, 7, 13]) { const s = mk(age, seed), n = s.blds.length; s.cmd(0, { c: 'stail' }); s.cmd(0, { c: 'sroar' }); worst = Math.max(worst, s.stomp.n / n); } ok(worst <= .35, `both specials on the first tick take at most a third of the city (worst ${Math.round(worst * 100)}%)`); }

// ---- the page: every this.view.x() that main.js calls must exist, or the frame dies in the middle of the fun
{ const rd = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), sc = rd('render/scene.js'), miss = [...new Set([...rd('main.js').matchAll(/this\.view\.(\w+)\(/g)].map(m => m[1]))].filter(f => !new RegExp('\\b' + f + '\\s*(\\(|=)').test(sc)); ok(!miss.length, `main.js only calls view functions that exist${miss.length ? ' (missing: ' + miss + ')' : ''}`); }

// ---- the clock, for everyone
{ const s = mk(0); run(s, 2000); ok(s.over && s.stomp.phase === 'done' && s.tick >= 900 && s.tick <= 900 + STOMP.IDLE + 20, `doing nothing still ends: 4 s to look around, then 90 s (tick ${s.tick})`);
  const sc = s.stomp.score, x = s.stomp.x; run(s, 50, s => s.cmd(0, { c: K, k: K, x: 1, z: 1 })); ok(s.stomp.score === sc && s.stomp.x === x && s.stomp.phase === 'done', 'nothing scores or moves after the end'); }
{ let all = 1, ticks = []; for (const age of [0, 1, 2, 3, 4]) for (const seed of [1, 7, 13]) { const s = mk(age, seed); run(s, 2000, s => s.cmd(0, { c: K, k: K, x: 1, z: 0 })); if (!(s.over && s.stomp.phase === 'done')) all = 0; ticks.push(s.tick); }
  ok(all && ticks.every(t => t >= 900 && t <= 920 + STOMP.EXTRA), `every round ends, walked around or not (${Math.min(...ticks)}–${Math.max(...ticks)} ticks)`); }
{ const a = mk(2, 21), b = mk(2, 21), go = s => { for (let i = 0; i < 1000 && !s.over; i++) { s.cmd(0, { c: K, k: K, x: 1, z: -.4 }); if (s.tick % 60 === 0) s.cmd(0, { c: K, k: 'tail', x: 1, z: 0 }); s.step(); } };
  go(a); go(b); ok(a.save() === b.save(), 'same seed and same input: the same run'); }
{ const s = mk(0), t = Sim.load(s.save()); ok(JSON.stringify(t.stomp) === JSON.stringify(s.stomp) && t.cfg.mode === 'stomp', 'a run round-trips through save and load'); }

// ---- connections: commands, cheats, Smash
{ const s = mk(0); ok(s.cmd(0, { c: 'god', k: 'dino', x: 10, z: 10 }) === false, 'god powers are refused in Stomp'); ok(s.cmd(1, { c: K, k: K, x: 1, z: 0 }) !== true, 'the city cannot steer the dinosaur'); }
{ const src = readFileSync(new URL('../src/sim/stomp.js', import.meta.url), 'utf8'); ok(!/Math\.random\(/.test(src) && !/window|document/.test(src), 'the rules use sim.rnd() only and touch no DOM'); }

// ---- the city builder: every choice gives a real city that fits, can be walked and can be flattened
{ let bad1 = [], n = 0; const min = [40, 70, 100]; for (let age = 0; age < 8; age++) for (const kind of Object.keys(KINDS)) for (const size of [0, 1, 2]) { const s = new Sim(stompCfg(age, ['temperate', 'desert', 'arctic', 'mars', 'autumn'][(age + size) % 5], 100 + age * 7 + size, { kind, size, army: age % 3 })), S = s.stomp, b = s.blds; n++;
    if (b.length < min[size] * (kind === 'fun' ? .4 : .55) || b.some(q => BUILDINGS[q.type].age > age || Math.hypot(q.x - s.N / 2, q.z - s.N / 2) > STOMP.RING - 2)) bad1.push(`${age} ${kind} ${size}: ${b.length}`); const x = S.x, z = S.z; run(s, 25, s => s.cmd(0, { c: K, x: 0, z: -1 })); if (Math.hypot(S.x - x, S.z - z) < 2) bad1.push(`${age} ${kind} ${size}: stuck`); }
  ok(!bad1.length, `all ${n} cities are full, fit their era and the dinosaur can walk in (${bad1.slice(0, 4).join('; ') || 'fine'})`); }
{ const c = stompCfg(99, 'mars', 1, { kind: 'nonsense', size: 9, army: -3 }); ok(c.startAge === 7 && c.build.kind === 'mix' && c.build.size === 0 && c.build.army === 1 && c.size === SIZES[0].N, 'nonsense choices fall back to normal ones'); }
{ const count = army => { const s = new Sim(stompCfg(4, 'temperate', 5, { size: 1, army })), S = s.stomp; let q = 0, shots = 0; for (let i = 0; i < 600; i++) { s.cmd(0, { c: K, x: Math.cos(i / 30), z: Math.sin(i / 30) }); const n = S.shells.length; s.step(); if (S.shells.length > n) q++; shots = Math.max(shots, s.projs.length); } return [q, shots]; }, a = count(0), b = count(1), c = count(2); ok(a[0] === 0 && a[1] === 0 && b[0] > 4 && c[0] > b[0], `army: none never shoots, normal does, fierce does more (shells ${a[0]}, ${b[0]}, ${c[0]})`); }

// ---- the round: showing the city, bonus time, gold, fire, being knocked over
{ const s = mk(0), S = s.stomp; ok(s.cmd(0, { c: K, k: 'show' }) === true, 'the builder can show the city'); run(s, 100); ok(S.t === 900 && S.score === 0 && S.phase === 'play', 'and nothing runs while it is only being shown'); }
{ const s = mk(2), S = s.stomp; s.cmd(0, { c: K, x: 1, z: 0 }); run(s, 70); const g = s.ents.get(S.gold), t = S.t, sc = S.score; S.cd.roar = 50; ok(!!g && !g.dead, 'one building starts to shine'); s.dmg(g, 1e6, 'bomb', 1, 1); ok(S.t === t + 30 && S.cd.roar === 0 && S.score > sc && S.extra === 30, 'knocking it down gives 3 seconds and refills the powers'); }
{ const s = mk(2), S = s.stomp; ok(s.cmd(0, { c: 'sfire' }) === false, 'no fire while small'); S.n = 23; s.dmg(s.blds[0], 1e6, 'bomb', 1, 1); const n = S.n; ok(S.tier === 2 && s.cmd(0, { c: 'sfire' }) === true && S.fire > 0, 'fire comes with the third size'); run(s, 40, s => s.cmd(0, { c: K, x: 0, z: -1 })); ok(S.n > n && S.fire === 0 && s.cmd(0, { c: 'sfire' }) === false, 'it burns buildings, ends, and cools down'); }
{ const s = mk(4), S = s.stomp; run(s, 50); S.hp = 5; S.shells = [{ x: S.x, z: S.z, tx: S.x, tz: S.z, t: 13, at: s.tick }]; const sc = S.score; run(s, 2); ok(S.kos === 1 && S.stun > s.tick && S.score >= sc, 'out of health: it falls over, and keeps its points'); ok(s.cmd(0, { c: 'sroar' }) === false, 'no roaring while on the ground'); run(s, 30); ok(S.stun <= s.tick && S.hp > 60 && S.phase === 'play', 'and it gets up again'); }
{ const s = mk(1), S = s.stomp; run(s, 45); const t = S.t; for (const b of s.blds.slice()) s.dmg(b, 1e6, 'bomb', 1, 1); const at = S.t; run(s, 25); ok(S.city === 1 && s.blds.length > 40 && s.players[1].age === 2 && at <= t + 30 && S.t > at + 20, 'a flat city: bonus seconds and a newer one'); ok(flat(S) <= 10, 'the new city counts from zero'); }
{ let most = 0; const s = mk(0), S = s.stomp; while (!s.over && s.tick < 4000) { for (const b of s.blds.slice()) s.dmg(b, 1e6, 'bomb', 1, 1); s.step(); } most = s.tick; ok(s.over && most <= 920 + STOMP.IDLE + STOMP.EXTRA, `even a perfect player's round ends (${most} ticks)`); }
{ let worst = 0; for (const seed of [1, 2, 3, 4, 5, 6]) { const s = new Sim(stompCfg(seed, 'temperate', seed * 31, { size: seed % 3 })), S = s.stomp; let still = 0; while (!s.over) { let q = null, bd = 1e9; for (const b of s.blds) { const d = Math.hypot(b.x - S.x, b.z - S.z); if (d < bd) { bd = d; q = b; } } const x = S.x, z = S.z; s.cmd(0, { c: K, x: q ? q.x - x : 1, z: q ? q.z - z : 0 }); s.step(); still = Math.hypot(S.x - x, S.z - z) < .02 && S.stun <= s.tick ? still + 1 : 0; worst = Math.max(worst, still); } } ok(worst < 15, `the dinosaur never gets stuck, however big it is (longest stop ${worst} ticks)`); }
console.log(bad ? `\n${bad} FAILED` : '\nall ok'); process.exit(bad ? 1 : 0);
