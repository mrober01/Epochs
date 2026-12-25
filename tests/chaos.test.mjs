// Chaos mode: announced, fair, repeatable, saved. Written before the code, as the contract. node tests/chaos.test.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../src/sim/sim.js';
import { BLITZ, points } from '../src/sim/blitz.js';
import { CHAOS, EVENTS } from '../src/sim/chaos.js';
import { UNITS } from '../src/sim/data.js';
import { POWERS } from '../src/sim/modes.js';
let bad = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) bad++; };
const mk = (base, age, diff, seed) => { const { helpers, ...B } = base; return new Sim({ ...B, startAge: age, seed, players: [{ human: true, team: 0, auto: { workers: 1, balance: 1, build: 1, scout: 1, defend: 1 } }, { team: 1, diff }] }); };
const attack = s => { if (s.tick === 100 || s.tick % 300 === 0) s.cmd(0, { c: 'plan', k: 'attack' }); };
const play = (s, bot, until = 3400) => { const L = []; while (!s.over && s.tick < until) { bot(s); const pts = s.players.map(points), tcs = s.players.map(P => P.blds.find(b => b.type === 'tc')).filter(Boolean).map(b => [b.x, b.z]); s.step(); for (const e of s.ev) if (e.t === 'chaos') L.push({ ...e, tick: s.tick, pts, tcs, who: s.chaos.p, near: s.units.filter(u => !u.dead && Math.hypot(u.x - e.x, u.z - e.z) < POWERS[e.k].r).map(u => [u.p, UNITS[u.type].cls, UNITS[u.type].worker ? 1 : 0]) }); s.ev.length = 0; } return L; };

ok(CHAOS.blitz === true && CHAOS.chaos === true, 'Chaos is a Blitz with chaos on');
const need = ['barrage', 'tornado', 'dino', 'emp', 'blackhole', 'heal', 'rage', 'army']; ok(need.every(k => EVENTS[k]) && !EVENTS.nuke, 'the promised events exist, no nukes');
ok(Object.values(EVENTS).every(e => e.i && e.n && e.d && e.d.length <= 45 && typeof e.good === 'boolean'), 'each has an icon, a name, a short sentence, good or bad');
{ const s = mk(BLITZ, 2, 1, 5); ok(play(s, attack, 900).length === 0 && s.chaos === undefined, 'a normal Blitz has no chaos'); }

const kinds = new Set(); let wins = 0, all = [], over = 0;
for (let age = 0; age < 8; age++) { const s = mk(CHAOS, age, 0, 11 + age * 7), L = play(s, attack); if (s.over) over++; if (s.over && s.over.team === 0) wins++; all.push({ s, L }); }
const E = all.flatMap(g => g.L), W = E.filter(e => e.ph === 'warn'), H = E.filter(e => e.ph === 'hit'); for (const h of H) kinds.add(h.k);
ok(over === 8, `every game ends (${over}/8)`); ok(H.length >= 16, `plenty happens (${H.length} events in 8 games)`); ok(kinds.size >= 6, `and it varies (${[...kinds].join(' ')})`);
let t1 = 1, gap = 1, pair = 1, twice = 1, far = 1, late = 1, gift = 1, inside = 1;
for (const { s, L } of all) { const w = L.filter(e => e.ph === 'warn'), h = L.filter(e => e.ph === 'hit'); if (h[0] && (h[0].tick < 295 || h[0].tick > 410)) t1 = 0;
  h.forEach((e, i) => { const q = w[i]; if (!q || q.k !== e.k || q.x !== e.x || q.z !== e.z || Math.abs(e.tick - q.tick - 50) > 6) pair = 0; if (i) { const d = e.tick - h[i - 1].tick; if (d < 195 || d > 310) gap = 0; if (e.k === h[i - 1].k) twice = 0; } if (e.tick > s.cfg.timeLimit * 600 - 40) late = 0; const g = EVENTS[e.k].good; if (q && g) { const [a, b] = q.pts, want = b < a ? 1 : 0; if (e.p !== want || q.who !== want) gift = 0; } if (!g && e.p !== -1) gift = 0; });
  for (const e of w) { if (!s.inMap(e.x, e.z)) inside = 0; if (e.k !== 'heal' && e.k !== 'rage') for (const [x, z] of e.tcs) if (Math.hypot(e.x - x, e.z - z) < 11.9) far = 0; } }
ok(t1, 'the first one after about 30 seconds'); ok(gap, 'then one every 20 to 30 seconds'); ok(pair, 'each is announced 5 seconds ahead, at the right place'); ok(twice, 'never the same twice in a row'); ok(inside && far, 'on the map and away from both Town Centers'); ok(late, 'none in the last moments'); ok(gift, 'gifts go to whoever was behind at the warning');
const G = H.filter(e => e.k === 'heal' || e.k === 'rage'), useful = G.filter(e => e.near.some(u => u[0] === e.p)).length; ok(G.length > 3 && useful >= G.length * .85, `healing and rage reach the right troops (${useful} of ${G.length})`);
const D = H.filter(e => e.k === 'army'), landed = D.filter(e => e.near.filter(u => u[0] === e.p && !u[2]).length >= 4).length; ok(D.length && landed === D.length, `the free army always lands (${landed} of ${D.length})`);
const Z = W.filter(e => e.k === 'emp'); ok(Z.every(e => e.near.some(u => !['inf', 'cav'].includes(u[1]))), `EMP is only used against machines (${Z.length})`);
const X = W.filter(e => !EVENTS[e.k].good), aimed = X.filter(e => e.near.length).length; ok(aimed >= X.length * .85, `disasters are aimed at somebody (${aimed} of ${X.length})`);
ok(wins >= 5, `pressing Attack still beats an easy rival (${wins}/8)`);

const sig = L => L.map(e => [e.tick, e.ph, e.k, e.x, e.z].join()).join('|');
ok(sig(play(mk(CHAOS, 3, 1, 77), attack, 1500)) === sig(play(mk(CHAOS, 3, 1, 77), attack, 1500)), 'same seed, same chaos');
{ const s = mk(CHAOS, 1, 1, 9); let g = 0; while (!(s.chaos && s.chaos.k) && g++ < 1000) s.step(); const t = Sim.load(s.save()), c = { ...s.chaos }; ok(JSON.stringify(t.chaos) === JSON.stringify(s.chaos), 'saving during a warning keeps it'); s.ev.length = t.ev.length = 0; const h = play(t, () => {}, c.at + 10).find(e => e.ph === 'hit'); ok(h && h.k === c.k && h.x === c.x && h.z === c.z, 'and it still hits after loading'); }
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
ok(/FLAGS\s*=\s*\[[^\]]*'chaos'/.test(src('ui/share.js')), 'match links carry it'); ok(/chaos:\s*\{[^}]*\.\.\.CHAOS/.test(src('ui/menus.js')) && /<h3>[^<]*Chaos/.test(src('ui/menus.js')), 'it is on the title screen and in the help'); ok(/e\.t === 'chaos'/.test(src('main.js')), 'the player is told'); ok(/sim\.chaos/.test(src('render/fx.js')), 'the place is marked on the map'); ok(!/chaos:\s*\{\s*i:\s*'🎲'/.test(src('ui/menus.js')) && /cfg\.chaos|c\.chaos/.test(src('ui/menus.js')), 'own icon, and Next age stays in Chaos');
console.log(bad ? bad + ' FAILURES' : 'ALL PASS'); process.exit(bad ? 1 : 0);
