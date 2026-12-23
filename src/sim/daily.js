// Daily Challenge: one Last Stand a day, the same for everyone. The date decides the world, the age and a twist. No server needed.
export const TWISTS = { // size = how much enemy comes, hp = how tough each one is, big = drawn and fought as giants
  giants: { i: '🗿', n: 'Giants', d: 'Few enemies, but every one is a giant.', size: .42, big: 2.3 },
  swarm: { i: '🐜', n: 'Swarm', d: 'Twice the enemies, half the health.', size: 1.5, hp: .5 },
  sky: { i: '☄️', n: 'Falling sky', d: 'Meteors rain on the battlefield. They hit everyone.', size: .88 },
  boss: { i: '👹', n: 'Boss rush', d: 'A boss leads every single wave.', size: .62, boss: 1 },
  rich: { i: '💰', n: 'Gold rush', d: 'You start rich, and so do they.', size: 1.3, rich: 1 },
  fort: { i: '🏰', n: 'Fortress', d: 'You start with a ring of towers. They come in force.', size: 1.15, towers: 6 },
  stampede: { i: '🐎', n: 'Stampede', d: 'Everything they send is fast.', size: 1.05, fast: 1 },
};
import { smashCfg } from './smash.js';
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function daily(key) { // everything about that day's challenge
  let h = 2166136261; for (const c of 'epochs' + key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const pick = l => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; h = (h ^ (h >>> 16)) >>> 0; return l[h % l.length]; };
  const K = Object.keys(TWISTS), n = Math.floor(Date.parse(key + 'T00:00:00Z') / 864e5); // the twist never repeats on two days in a row
  const w = Math.floor(n / K.length); let a = K.map((k, i) => [Math.imul(w * 31 + i * 7 + 5, 2654435761) >>> 0, k]).sort((x, y) => x[0] - y[0]).map(q => q[1]); const twist = a[((n % K.length) + K.length) % K.length];
  const age = pick([0, 1, 1, 2, 3, 3, 4, 5]), biome = pick(['temperate', 'desert', 'arctic', 'autumn', 'temperate', 'mars']), seed = pick(Array.from({ length: 97 }, (_, i) => 1000 + i * 101)); return { key, twist, age, biome, seed };
}
export const dailyCfg = key => { const D = daily(key); return { mode: 'stand', map: 'plains', size: 96, startRes: TWISTS[D.twist].rich ? 'huge' : 'high', res: 'high', pace: 3, popCap: 90, reveal: true, victory: 'sandbox', biome: D.biome, startAge: D.age, seed: D.seed, daily: key, twist: D.twist, players: [{ human: true, team: 0, diff: 1, auto: { workers: 1, balance: 1, build: 1, scout: 1, defend: 1, research: 1 } }, { diff: 2, team: 1 }] }; };
export const dailyScore = sim => { const A = sim.stand, P = sim.players[0]; return A.done * 1000 + P.st.kills * 5; };
// the day's Smash! city: same buildings, same place for everyone. Not Mars every time, and never the last age, so there are always more cities to come
export function dailySmash(key) { let h = 2166136261; for (const c of 'smash' + key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const r = n => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return h % n; }; return { key, age: r(6), biome: ['temperate', 'autumn', 'desert', 'arctic', 'mars'][r(5)], seed: 1 + r(1e6) }; }
export const dailySmashCfg = key => { const D = dailySmash(key); return { ...smashCfg(D.age, D.biome, D.seed), dsmash: key }; };
