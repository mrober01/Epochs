// Optional goal chain for the human player: teaches the game step by step and pays small rewards.
// Each goal: n text, h hint, rew reward, age = skipped when a match starts later than this, f(sim, P) -> [have, need]
import { UNITS, BUILDINGS } from './data.js';
const b = (P, t) => P.blds.reduce((n, x) => n + (x.type === t && x.done >= 1 ? 1 : 0), 0), u = (P, f) => P.units.reduce((n, x) => n + (f(UNITS[x.type]) ? 1 : 0), 0);
export const GOALS = [
  { n: 'Have 10 villagers', h: 'Tap the Town Center, then tap Villager.', age: 0, rew: { food: 100 }, f: (s, P) => [u(P, d => d.worker), 10] },
  { n: 'Build a House', h: 'Tap a villager, then House. Houses let you have more people.', age: 0, rew: { wood: 60 }, f: (s, P) => [b(P, 'house'), 1] },
  { n: 'Build a Barracks', h: 'Tap a villager and open the Military tab.', age: 0, rew: { food: 100, gold: 40 }, f: (s, P) => [b(P, 'barracks'), 1] },
  { n: 'Have 5 soldiers', h: 'Tap the Barracks and train fighters.', age: 0, rew: { gold: 100 }, f: (s, P) => [u(P, d => !d.worker && d.atk > 5), 5] },
  { n: 'Reach the Castle Age', h: 'Collect the food and wood, then press ⏫.', age: 0, rew: { stone: 250 }, f: (s, P) => [P.age, 1] },
  { n: 'Research a technology', h: 'Build a University, then press 🔬.', age: 1, rew: { food: 150, wood: 150 }, f: (s, P) => [Object.keys(P.tech).length, 1] },
  { n: 'Catch some fish', h: 'Build a Dock on the shore and train a Fishing Boat.', age: 1, rew: { wood: 200 }, f: (s, P) => [u(P, d => d.fisher), 1] },
  { n: 'Build a Castle', h: 'It needs a lot of stone. It also trains heroes.', age: 2, rew: { food: 200, gold: 200 }, f: (s, P) => [b(P, 'castle'), 1] },
  { n: 'Recruit a hero', h: 'Tap the Castle and train your hero.', age: 5, rew: { gold: 200 }, f: (s, P) => [u(P, d => d.hero), 1] },
  { n: 'Destroy an enemy building', h: 'Select your army with ⚔️ and tap an enemy building.', age: 6, rew: { gold: 300 }, f: (s, P) => [P.st.razed, 1] },
  { n: 'Reach the Industrial Age', h: 'Keep pressing ⏫ when it lights up.', age: 2, rew: { oil: 100 }, f: (s, P) => [P.age, 3] },
  { n: 'Make 60 power', h: 'Build a Coal Plant. Factories need electricity.', age: 4, rew: { oil: 100, gold: 150 }, f: (s, P) => [Math.round(P.pwMake), 60] },
  { n: 'Have 5 vehicles or aircraft', h: 'Build a War Factory or an Airbase.', age: 6, rew: { oil: 200 }, f: (s, P) => [u(P, d => d.cls === 'veh' || d.cls === 'air'), 5] },
  { n: 'Own a superweapon', h: 'Look in the Super tab: silo, EMP, orbital laser or black hole.', age: 7, rew: { uran: 100, gold: 300 }, f: (s, P) => [P.blds.filter(x => x.done >= 1 && BUILDINGS[x.type].strike).length, 1] },
  { n: 'Reach the Singularity Age', h: 'The end of history. Or the start.', age: 6, rew: { gold: 1000, uran: 200 }, f: (s, P) => [P.age, 7] },
];
export function updateGoals(sim, P) {
  let i = P.goal | 0; while (i < GOALS.length && (GOALS[i].age < sim.cfg.startAge || (GOALS[i].n.startsWith('Reach') && GOALS[i].f(sim, P)[1] > sim.cfg.maxAge))) i++;
  P.goal = i; const g = GOALS[i]; if (!g) return; const [a, n] = g.f(sim, P); if (a < n) return;
  for (const k in g.rew) P.res[k] += g.rew[k]; P.goal++; sim.emit('goal', { p: P.i, i });
}
