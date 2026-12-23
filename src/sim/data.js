// ALL GAME BALANCE LIVES HERE. Pure data: no logic, no rendering.
// To add a unit: add an entry to UNITS + a model builder with the same id in render/models-units.js.
// To add a building: add to BUILDINGS + a builder in render/models-buildings.js.

export const RES = ['food', 'wood', 'stone', 'gold', 'oil', 'uran'];
export const RES_INFO = {
  food: { n: 'Food', i: '🍖' }, wood: { n: 'Wood', i: '🪵' }, stone: { n: 'Stone', i: '🪨' },
  gold: { n: 'Gold', i: '🪙' }, oil: { n: 'Oil', i: '🛢️' }, uran: { n: 'Uranium', i: '☢️' },
};

export const AGES = [
  { n: 'Dark Age', cost: {}, time: 0, d: 'Huts, militia and mud.' },
  { n: 'Castle Age', cost: { food: 400, wood: 150 }, time: 40, d: 'Knights, castles and trebuchets.' },
  { n: 'Gunpowder Age', cost: { food: 700, gold: 350 }, time: 50, d: 'Muskets and cannon.' },
  { n: 'Industrial Age', cost: { food: 1000, gold: 600, stone: 200 }, time: 60, d: 'Oil, electricity, landships and biplanes.' },
  { n: 'Atomic Age', cost: { food: 1300, gold: 900, oil: 250 }, time: 70, d: 'Jets, tanks, reactors and THE BOMB.' },
  { n: 'Digital Age', cost: { food: 1600, gold: 1300, oil: 500 }, time: 75, d: 'Drones, stealth, automation.' },
  { n: 'Fusion Age', cost: { food: 2000, gold: 1700, oil: 600, uran: 200 }, time: 80, d: 'Mechs, railguns, energy shields.' },
  { n: 'Singularity Age', cost: { food: 2600, gold: 2400, oil: 900, uran: 500 }, time: 90, d: 'Matter fabrication, motherships, black holes.' },
];

// Damage type (row) vs armour class (column)
export const DMG = {
  melee:  { inf: 1,   cav: 1,   siege: 1.6, veh: .45, ship: .3, air: 0,   bld: .5 },
  spear:  { inf: .9,  cav: 2.6, siege: 1.2, veh: .4, ship: .3,  air: 0,   bld: .35 },
  pierce: { inf: 1.1, cav: .9,  siege: .5,  veh: .25, ship: .5, air: .7,  bld: .15 },
  bullet: { inf: 1.3, cav: 1.3, siege: .8,  veh: .4, ship: .35,  air: .7,  bld: .25 },
  shell:  { inf: .8,  cav: 1,   siege: 1.3, veh: 1.3, ship: 1.2, air: .4,  bld: 1.1 },
  siege:  { inf: .6,  cav: .6,  siege: 1.2, veh: .8, ship: 1.1,  air: 0,   bld: 2.6 },
  missile:{ inf: .7,  cav: .8,  siege: 1.2, veh: 1.7, ship: 1.5, air: 1.8, bld: .8 },
  bomb:   { inf: 1.2, cav: 1.2, siege: 1.3, veh: 1.1, ship: 1.4, air: 0,   bld: 1.8 },
  energy: { inf: 1.2, cav: 1.2, siege: 1.1, veh: 1.2, ship: 1.2, air: 1.2, bld: .9 },
  torpedo:{ inf: 0,   cav: 0,   siege: 0,   veh: 0,   ship: 2.2, air: 0,  bld: 1.2 },
  fire:   { inf: 1.4, cav: 1.4, siege: 1.5, veh: .35, ship: .9, air: 0,  bld: 1.1 }, // and keeps burning, see elements.js
  shock:  { inf: 1,   cav: 1,   siege: 1.2, veh: 1.7, ship: 1.5, air: 1.2, bld: .5 }, // jumps to others close by
  nuke:   { inf: 1,   cav: 1,   siege: 1,   veh: 1, ship: 1,   air: .8,  bld: 1 },
};

// n name, age, from building, cost, time (s), pop, hp, atk, dt damage type, cls armour class, arm armour,
// rng range (tiles; <1 = melee), min minimum range, cd seconds between attacks, spd tiles/s, los sight,
// proj projectile kind, spl splash radius, chain jumps to this many more, pool leaves burning ground (s), pull drags together (tiles), tg targets g|a|b (ground/air/both), fly hover|plane, tur turret, r radius
export const UNITS = {
  villager:   { n: 'Villager', age: 0, from: 'tc', cost: { food: 50 }, time: 9, pop: 1, hp: 40, atk: 3, dt: 'melee', cls: 'inf', arm: 0, rng: .4, cd: 1.5, spd: 1.7, los: 6, tg: 'g', r: .25, worker: 1, d: 'Gathers, builds and repairs. Becomes a robot in later ages.' },
  // --- Barracks
  militia:    { n: 'Militia', age: 0, from: 'barracks', cost: { food: 50, gold: 15 }, time: 9, pop: 1, hp: 60, atk: 7, dt: 'melee', cls: 'inf', arm: 0, rng: .4, cd: 1.3, spd: 1.6, los: 7, tg: 'g', r: .28, d: 'Cheap early fighter.' },
  spearman:   { n: 'Spearman', age: 0, from: 'barracks', cost: { food: 35, wood: 25 }, time: 8, pop: 1, hp: 55, atk: 6, dt: 'spear', cls: 'inf', arm: 0, rng: .7, cd: 1.6, spd: 1.6, los: 7, tg: 'g', r: .28, d: 'Skewers cavalry.' },
  swordsman:  { n: 'Swordsman', age: 1, from: 'barracks', cost: { food: 60, gold: 25 }, time: 10, pop: 1, hp: 95, atk: 12, dt: 'melee', cls: 'inf', arm: 2, rng: .4, cd: 1.3, spd: 1.5, los: 7, tg: 'g', r: .3, d: 'Mail-clad footman.' },
  musketeer:  { n: 'Musketeer', age: 2, from: 'barracks', cost: { food: 60, gold: 40 }, time: 11, pop: 1, hp: 85, atk: 22, dt: 'bullet', cls: 'inf', arm: 1, rng: 6, cd: 2.6, spd: 1.55, los: 8, tg: 'b', proj: 'bullet', r: .28, d: 'Slow to reload, hits hard.' },
  rifleman:   { n: 'Rifleman', age: 3, from: 'barracks', cost: { food: 70, gold: 40 }, time: 10, pop: 1, hp: 110, atk: 20, dt: 'bullet', cls: 'inf', arm: 2, rng: 7, cd: 1.5, spd: 1.7, los: 9, tg: 'b', proj: 'bullet', r: .28, d: 'Trench-hardened infantry.' },
  commando:   { n: 'Commando', age: 4, from: 'barracks', cost: { food: 80, gold: 60 }, time: 10, pop: 1, hp: 150, atk: 13, dt: 'bullet', cls: 'inf', arm: 4, rng: 7, cd: .45, spd: 1.9, los: 10, tg: 'b', proj: 'bullet', r: .28, d: 'Automatic fire, fast on foot.' },
  rocketeer:  { n: 'Rocket Trooper', age: 4, from: 'barracks', cost: { food: 70, gold: 60, oil: 10 }, time: 12, pop: 1, hp: 130, atk: 60, dt: 'missile', cls: 'inf', arm: 3, rng: 8, cd: 3, spd: 1.6, los: 10, tg: 'b', proj: 'rocket', spl: .7, r: .28, d: 'Kills tanks and aircraft.' },
  flamer:     { n: 'Flamethrower', age: 3, from: 'barracks', cost: { food: 80, gold: 50, oil: 15 }, time: 12, pop: 1, hp: 155, atk: 8, dt: 'fire', cls: 'inf', arm: 3, rng: 3.2, cd: .3, spd: 1.65, los: 8, tg: 'g', proj: 'flame', spl: .8, r: .3, d: 'Short reach, but whole groups and buildings catch fire.' },
  powerarmor: { n: 'Power Armor', age: 6, from: 'barracks', cost: { food: 120, gold: 130, uran: 5 }, time: 14, pop: 2, hp: 420, atk: 34, dt: 'energy', cls: 'inf', arm: 9, rng: 7.5, cd: .6, spd: 2, los: 11, tg: 'b', proj: 'plasma', r: .36, d: 'Fusion-powered exo-suit.' },
  phase:      { n: 'Phase Trooper', age: 7, from: 'barracks', cost: { food: 150, gold: 200, uran: 15 }, time: 15, pop: 2, hp: 480, atk: 90, dt: 'energy', cls: 'inf', arm: 12, rng: 8, cd: 1, spd: 2.8, los: 12, tg: 'b', proj: 'beam', regen: 8, r: .34, d: 'Half here, half elsewhere. Self-repairing.' },
  // --- Archery / Firing range
  archer:     { n: 'Archer', age: 0, from: 'range', cost: { food: 25, wood: 45 }, time: 10, pop: 1, hp: 38, atk: 6, dt: 'pierce', cls: 'inf', arm: 0, rng: 5.5, cd: 1.7, spd: 1.6, los: 8, tg: 'b', proj: 'arrow', r: .26, d: 'Ranged support.' },
  crossbow:   { n: 'Crossbowman', age: 1, from: 'range', cost: { food: 35, wood: 40, gold: 25 }, time: 11, pop: 1, hp: 55, atk: 13, dt: 'pierce', cls: 'inf', arm: 1, rng: 6.5, cd: 2, spd: 1.55, los: 9, tg: 'b', proj: 'arrow', r: .27, d: 'Armour-piercing bolts.' },
  firearcher: { n: 'Fire Archer', age: 1, from: 'range', cost: { food: 30, wood: 60, gold: 20 }, time: 12, pop: 1, hp: 48, atk: 6, dt: 'fire', cls: 'inf', arm: 0, rng: 6, cd: 2.4, spd: 1.6, los: 8, tg: 'g', proj: 'farrow', r: .26, d: 'Burning arrows. Great against buildings and siege engines.' },
  grenadier:  { n: 'Grenadier', age: 2, from: 'range', cost: { food: 60, gold: 45 }, time: 12, pop: 1, hp: 95, atk: 26, dt: 'shell', cls: 'inf', arm: 1, rng: 4.5, cd: 2.6, spd: 1.55, los: 8, tg: 'g', proj: 'bomb', spl: 1.3, r: .28, d: 'Lobs explosives at groups.' },
  gunner:     { n: 'Machine Gunner', age: 3, from: 'range', cost: { food: 70, gold: 65 }, time: 13, pop: 1, hp: 115, atk: 9, dt: 'bullet', cls: 'inf', arm: 2, rng: 7, cd: .28, spd: 1.35, los: 9, tg: 'b', proj: 'bullet', r: .3, d: 'Shreds infantry and biplanes.' },
  sniper:     { n: 'Sniper', age: 4, from: 'range', cost: { food: 80, gold: 100 }, time: 15, pop: 1, hp: 85, atk: 110, dt: 'bullet', cls: 'inf', arm: 1, rng: 12, cd: 3.6, spd: 1.7, los: 14, tg: 'g', proj: 'bullet', r: .26, d: 'Extreme range, single shot.' },
  tesla:      { n: 'Tesla Trooper', age: 5, from: 'range', cost: { food: 90, gold: 110, oil: 15 }, time: 14, pop: 1, hp: 230, atk: 50, dt: 'shock', cls: 'inf', arm: 5, rng: 5.5, cd: 1.5, spd: 1.75, los: 11, tg: 'b', proj: 'arc', chain: 3, r: .3, d: 'Lightning that jumps from one enemy to the next. Fries machines.' },
  // --- Stable / Motor pool
  scout:      { n: 'Scout', age: 0, from: 'stable', cost: { food: 80 }, time: 9, pop: 1, hp: 70, atk: 5, dt: 'melee', cls: 'cav', arm: 0, rng: .5, cd: 1.5, spd: 3.2, los: 10, tg: 'g', r: .4, d: 'Fast eyes. Try Auto-Explore.' },
  knight:     { n: 'Knight', age: 1, from: 'stable', cost: { food: 70, gold: 65 }, time: 14, pop: 1, hp: 150, atk: 16, dt: 'melee', cls: 'cav', arm: 3, rng: .6, cd: 1.4, spd: 2.7, los: 8, tg: 'g', r: .42, d: 'Heavy cavalry in full plate.' },
  cuirassier: { n: 'Cuirassier', age: 2, from: 'stable', cost: { food: 80, gold: 80 }, time: 14, pop: 1, hp: 190, atk: 24, dt: 'melee', cls: 'cav', arm: 4, rng: .6, cd: 1.3, spd: 2.9, los: 9, tg: 'g', r: .42, d: 'Sabre and breastplate.' },
  armoredcar: { n: 'Armored Car', age: 3, from: 'stable', cost: { gold: 90, oil: 20 }, time: 14, pop: 2, hp: 280, atk: 10, dt: 'bullet', cls: 'veh', arm: 5, rng: 6.5, cd: .3, spd: 3.4, los: 11, tg: 'b', proj: 'bullet', tur: 1, r: .5, d: 'Fast raider.' },
  buggy:      { n: 'Attack Buggy', age: 4, from: 'stable', cost: { gold: 120, oil: 25 }, time: 12, pop: 2, hp: 360, atk: 13, dt: 'bullet', cls: 'veh', arm: 5, rng: 7, cd: .28, spd: 4.4, los: 12, tg: 'b', proj: 'bullet', tur: 1, r: .5, d: 'Hit, run, and hit again.' },
  robowolf:   { n: 'Robot Wolf', age: 5, from: 'stable', cost: { gold: 100, oil: 10 }, time: 9, pop: 1, hp: 390, atk: 44, dt: 'melee', cls: 'veh', arm: 7, rng: .6, cd: .8, spd: 4.6, los: 12, tg: 'g', regen: 3, r: .4, d: 'Hunts in packs. Very fast, steel teeth.' },
  hoverbike:  { n: 'Hoverbike', age: 6, from: 'stable', cost: { gold: 150, oil: 20 }, time: 12, pop: 2, hp: 420, atk: 32, dt: 'energy', cls: 'veh', arm: 6, rng: 6.5, cd: .5, spd: 5, los: 13, tg: 'b', proj: 'plasma', r: .45, d: 'Blistering anti-grav raider.' },
  // --- Heroes: trained at the Castle, one alive at a time. last = final age they are offered. abil = key of ABILITIES
  king:       { n: 'Warrior King', age: 1, last: 2, from: 'castle', cost: { food: 300, gold: 250 }, time: 25, pop: 3, hp: 700, atk: 38, dt: 'melee', cls: 'cav', arm: 6, rng: .7, cd: 1.1, spd: 2.7, los: 11, tg: 'g', regen: 4, hero: 1, abil: 'rally', r: .45, d: 'Hero. Nearby troops hit 15% harder. Ability: Battle Cry.' },
  general:    { n: 'Field General', age: 3, last: 5, from: 'castle', cost: { food: 400, gold: 500, oil: 50 }, time: 28, pop: 3, hp: 1100, atk: 60, dt: 'bullet', cls: 'inf', arm: 8, rng: 8, cd: .7, spd: 2.1, los: 14, tg: 'b', proj: 'bullet', regen: 6, hero: 1, abil: 'barrage', r: .3, d: 'Hero. Nearby troops hit 15% harder. Ability: Artillery Barrage.' },
  overmind:   { n: 'AI Overmind', age: 6, last: 7, from: 'castle', cost: { gold: 900, uran: 80 }, time: 32, pop: 4, hp: 3600, atk: 150, dt: 'energy', cls: 'inf', arm: 16, rng: 9, cd: .8, spd: 2.6, los: 16, tg: 'b', proj: 'beam', regen: 20, hero: 1, abil: 'nanites', r: .34, d: 'Hero. Nearby troops hit 15% harder. Ability: Nanite Swarm.' },
  // --- Siege
  ram:        { n: 'Battering Ram', age: 1, from: 'siege', cost: { wood: 160, gold: 50 }, time: 16, pop: 2, hp: 260, atk: 35, dt: 'siege', cls: 'siege', arm: 6, rng: .6, cd: 2.4, spd: 1.1, los: 6, tg: 'g', bldOnly: 1, r: .55, d: 'Shrugs off arrows, eats gates.' },
  trebuchet:  { n: 'Trebuchet', age: 1, from: 'siege', cost: { wood: 200, gold: 120 }, time: 22, pop: 3, hp: 160, atk: 75, dt: 'siege', cls: 'siege', arm: 1, rng: 13, min: 3.5, cd: 6, spd: .9, los: 10, tg: 'g', proj: 'boulder', spl: 1.4, r: .7, d: 'The superior siege engine.' },
  cannon:     { n: 'Cannon', age: 2, from: 'siege', cost: { wood: 150, gold: 160 }, time: 20, pop: 3, hp: 200, atk: 85, dt: 'siege', cls: 'siege', arm: 2, rng: 10, min: 2, cd: 4.2, spd: 1.1, los: 10, tg: 'g', proj: 'ball', spl: 1.2, r: .6, d: 'Knocks on castle walls.' },
  howitzer:   { n: 'Howitzer', age: 3, from: 'siege', cost: { gold: 200, oil: 30 }, time: 22, pop: 3, hp: 260, atk: 115, dt: 'siege', cls: 'siege', arm: 3, rng: 15, min: 4, cd: 4.5, spd: 1.2, los: 10, tg: 'g', proj: 'shell', spl: 1.8, r: .65, d: 'Long-range artillery.' },
  mlrs:       { n: 'Rocket Artillery', age: 4, from: 'siege', cost: { gold: 260, oil: 70 }, time: 24, pop: 3, hp: 380, atk: 70, dt: 'bomb', cls: 'siege', arm: 4, rng: 17, min: 5, cd: 6, burst: 4, spd: 2, los: 11, tg: 'g', proj: 'rocket', spl: 1.8, tur: 1, r: .7, d: 'Salvos that saturate an area.' },
  firestorm:  { n: 'Firestorm Launcher', age: 5, from: 'siege', cost: { gold: 300, oil: 100 }, time: 24, pop: 3, hp: 460, atk: 55, dt: 'fire', cls: 'siege', arm: 5, rng: 16, min: 4, cd: 6.5, burst: 3, spd: 2, los: 11, tg: 'g', proj: 'firerocket', spl: 2, pool: 5, tur: 1, r: .7, d: 'Rockets that leave the ground on fire.' },
  railgun:    { n: 'Railgun', age: 6, from: 'siege', cost: { gold: 420, uran: 30 }, time: 26, pop: 4, hp: 650, atk: 520, dt: 'shell', cls: 'siege', arm: 8, rng: 19, min: 3, cd: 6, spd: 1.8, los: 14, tg: 'g', proj: 'rail', tur: 1, r: .8, d: 'Hypersonic slug through anything.' },
  voidcannon: { n: 'Void Cannon', age: 7, from: 'siege', cost: { gold: 750, uran: 90 }, time: 32, pop: 6, hp: 1000, atk: 460, dt: 'bomb', cls: 'siege', arm: 12, rng: 18, min: 4, cd: 6, spd: 1.8, los: 15, tg: 'g', proj: 'void', spl: 2.6, pull: 5, tur: 1, r: .85, d: 'Fires tiny black holes that drag enemies together.' },
  // --- Factory
  landship:   { n: 'Landship Mk I', age: 3, from: 'factory', cost: { gold: 160, oil: 40 }, time: 20, pop: 3, hp: 620, atk: 42, dt: 'shell', cls: 'veh', arm: 9, rng: 6, cd: 2.2, spd: 1.2, los: 9, tg: 'g', proj: 'shell', spl: .7, r: .75, d: 'Slow rolling fortress.' },
  tank:       { n: 'Battle Tank', age: 4, from: 'factory', cost: { gold: 220, oil: 60 }, time: 18, pop: 3, hp: 950, atk: 90, dt: 'shell', cls: 'veh', arm: 13, rng: 8, cd: 2.2, spd: 2.3, los: 10, tg: 'g', proj: 'shell', spl: .8, tur: 1, r: .75, d: 'Backbone of modern war.' },
  flak:       { n: 'AA Vehicle', age: 4, from: 'factory', cost: { gold: 170, oil: 45 }, time: 16, pop: 2, hp: 480, atk: 42, dt: 'missile', cls: 'veh', arm: 7, rng: 11, cd: 1.1, spd: 2.5, los: 13, tg: 'a', proj: 'rocket', spl: 1, tur: 1, r: .65, d: 'Clears the sky.' },
  robotank:   { n: 'AI Tank', age: 5, from: 'factory', cost: { gold: 280, oil: 60 }, time: 16, pop: 2, hp: 1000, atk: 72, dt: 'shell', cls: 'veh', arm: 14, rng: 9, cd: 1.3, spd: 2.8, los: 12, tg: 'b', proj: 'shell', spl: .6, tur: 1, regen: 4, r: .7, d: 'Crewless, self-repairing.' },
  mech:       { n: 'Assault Mech', age: 6, from: 'factory', cost: { gold: 420, oil: 60, uran: 20 }, time: 22, pop: 4, hp: 2100, atk: 85, dt: 'energy', cls: 'veh', arm: 18, rng: 9, cd: .8, spd: 2.1, los: 13, tg: 'b', proj: 'plasma', spl: .8, r: .85, d: 'Bipedal war machine.' },
  titan:      { n: 'Titan', age: 7, from: 'factory', cost: { gold: 1100, oil: 200, uran: 120 }, time: 45, pop: 10, hp: 8500, atk: 380, dt: 'energy', cls: 'veh', arm: 28, rng: 12, cd: 1.6, spd: 1.5, los: 16, tg: 'b', proj: 'beam', spl: 1.8, regen: 15, r: 1.5, d: 'A walking city-killer.' },
  // --- Dock. naval = sails on water; fisher = gathers fish; seaOnly = can only hit ships and docks
  fishboat:   { n: 'Fishing Boat', age: 0, from: 'dock', cost: { wood: 70 }, time: 9, pop: 1, hp: 90, atk: 0, dt: 'melee', cls: 'ship', arm: 0, rng: .5, cd: 2, spd: 2, los: 8, tg: 'g', naval: 1, fisher: 1, r: .5, d: 'Finds fish by itself and brings in food.' },
  galley:     { n: 'War Galley', age: 1, from: 'dock', cost: { wood: 110, gold: 40 }, time: 14, pop: 2, hp: 240, atk: 14, dt: 'pierce', cls: 'ship', arm: 3, rng: 7, cd: 1.1, spd: 2.6, los: 10, tg: 'b', proj: 'arrow', naval: 1, r: .7, d: 'Fast oared warship full of archers.' },
  galleon:    { n: 'Galleon', age: 2, from: 'dock', cost: { wood: 180, gold: 110 }, time: 20, pop: 3, hp: 520, atk: 60, dt: 'siege', cls: 'ship', arm: 5, rng: 9, cd: 2.6, burst: 3, spd: 2.2, los: 11, tg: 'g', proj: 'ball', spl: .9, naval: 1, r: .85, d: 'Rolling broadsides of cannon fire.' },
  ironclad:   { n: 'Ironclad', age: 3, from: 'dock', cost: { gold: 200, oil: 50 }, time: 22, pop: 3, hp: 1000, atk: 85, dt: 'shell', cls: 'ship', arm: 12, rng: 10, cd: 2.6, spd: 2.1, los: 11, tg: 'g', proj: 'shell', spl: 1, tur: 1, naval: 1, r: .85, d: 'Steam and steel. Laughs at cannonballs.' },
  battleship: { n: 'Battleship', age: 4, from: 'dock', cost: { gold: 420, oil: 140 }, time: 30, pop: 5, hp: 2400, atk: 210, dt: 'bomb', cls: 'ship', arm: 18, rng: 17, cd: 3.6, burst: 3, spd: 2.1, los: 14, tg: 'g', proj: 'shell', spl: 2, tur: 1, naval: 1, r: 1.1, d: 'Nine big guns that reach far inland.' },
  submarine:  { n: 'Submarine', age: 4, from: 'dock', cost: { gold: 260, oil: 90 }, time: 22, pop: 3, hp: 620, atk: 240, dt: 'torpedo', cls: 'ship', arm: 8, rng: 8, cd: 4, spd: 2.6, los: 12, tg: 'g', proj: 'torpedo', naval: 1, stealth: 1, seaOnly: 1, r: .75, d: 'Unseen until close. Torpedoes ships and docks.' },
  destroyer:  { n: 'Missile Destroyer', age: 5, from: 'dock', cost: { gold: 380, oil: 110 }, time: 24, pop: 4, hp: 1800, atk: 120, dt: 'missile', cls: 'ship', arm: 14, rng: 14, cd: 1.5, spd: 3.1, los: 17, tg: 'b', proj: 'rocket', spl: 1, tur: 1, naval: 1, r: .95, d: 'Guided missiles against ships, land and aircraft.' },
  hydra:      { n: 'Hydra Warship', age: 7, from: 'dock', cost: { gold: 900, oil: 120, uran: 90 }, time: 34, pop: 7, hp: 5600, atk: 420, dt: 'energy', cls: 'ship', arm: 24, rng: 15, cd: 1.4, spd: 3.4, los: 18, tg: 'b', proj: 'beam', spl: 1.4, tur: 1, regen: 12, naval: 1, r: 1.05, d: 'Twin-hulled energy warship that repairs itself.' },
  // --- Airbase
  biplane:    { n: 'Biplane', age: 3, from: 'airbase', cost: { wood: 80, gold: 90, oil: 20 }, time: 14, pop: 2, hp: 160, atk: 9, dt: 'bullet', cls: 'air', arm: 1, rng: 6, cd: .25, spd: 5, los: 13, tg: 'b', proj: 'bullet', fly: 'plane', r: .7, d: 'Dawn of air power.' },
  jet:        { n: 'Jet Fighter', age: 4, from: 'airbase', cost: { gold: 220, oil: 90 }, time: 16, pop: 2, hp: 380, atk: 80, dt: 'missile', cls: 'air', arm: 5, rng: 10, cd: 1.4, spd: 9, los: 16, tg: 'b', proj: 'rocket', spl: .6, fly: 'plane', r: .8, d: 'Air superiority.' },
  heli:       { n: 'Gunship', age: 4, from: 'airbase', cost: { gold: 200, oil: 70 }, time: 17, pop: 2, hp: 480, atk: 45, dt: 'missile', cls: 'air', arm: 6, rng: 8, cd: 1.1, spd: 3.8, los: 13, tg: 'g', proj: 'rocket', spl: .7, fly: 'hover', r: .8, d: 'Hovers and hunts armour.' },
  nukebomber: { n: 'Nuclear Bomber', age: 4, from: 'airbase', cost: { gold: 500, oil: 180, uran: 80 }, time: 34, pop: 5, hp: 750, atk: 170, dt: 'bomb', cls: 'air', arm: 6, rng: 1.6, cd: .9, spd: 5.5, los: 14, tg: 'g', proj: 'airbomb', spl: 2.2, fly: 'plane', nuke: 90, r: 1.4, d: 'Carpet-bombs, and carries one atomic bomb (rearms).' },
  drone:      { n: 'Attack Drone', age: 5, from: 'airbase', cost: { gold: 90, oil: 15 }, time: 7, pop: 1, hp: 170, atk: 24, dt: 'missile', cls: 'air', arm: 3, rng: 6, cd: .9, spd: 5, los: 14, tg: 'b', proj: 'rocket', fly: 'hover', r: .45, d: 'Cheap swarms.' },
  stealth:    { n: 'Stealth Bomber', age: 5, from: 'airbase', cost: { gold: 600, oil: 200, uran: 60 }, time: 32, pop: 5, hp: 850, atk: 330, dt: 'bomb', cls: 'air', arm: 9, rng: 1.6, cd: .8, spd: 7.5, los: 15, tg: 'g', proj: 'airbomb', spl: 2.4, fly: 'plane', stealth: 1, nuke: 75, r: 1.4, d: 'Only seen up close. Nuclear capable.' },
  starfighter:{ n: 'Starfighter', age: 6, from: 'airbase', cost: { gold: 420, oil: 90, uran: 30 }, time: 18, pop: 3, hp: 950, atk: 75, dt: 'energy', cls: 'air', arm: 11, rng: 9, cd: .4, spd: 10, los: 17, tg: 'b', proj: 'plasma', fly: 'plane', r: .8, d: 'Trans-atmospheric interceptor.' },
  mothership: { n: 'Mothership', age: 7, from: 'airbase', cost: { gold: 1600, oil: 300, uran: 250 }, time: 60, pop: 12, hp: 9500, atk: 420, dt: 'energy', cls: 'air', arm: 24, rng: 9, cd: 1.1, spd: 2.2, los: 18, tg: 'b', proj: 'beam', spl: 1.5, fly: 'hover', regen: 20, r: 2.6, d: 'Gravity-defying dreadnought.' },
};

// s footprint size (tiles), pop housing, pw power (+ makes, - uses), drop accepts resources, h approx height (construction effect)
// gen: passive income /s, on: must sit on this deposit, atk etc: same meaning as units. ageAtk: scales with owner's age
export const BUILDINGS = {
  tc:        { n: 'Town Center', age: 0, s: 4, cost: { wood: 350, stone: 150 }, time: 60, hp: 2400, arm: 4, pop: 10, drop: 1, los: 11, atk: 9, dt: 'pierce', rng: 7, cd: 1.2, tg: 'b', proj: 'arrow', ageAtk: 1, cat: 'eco', d: 'Heart of your civilization. Trains villagers and advances ages.' },
  house:     { n: 'House', age: 0, s: 2, cost: { wood: 40 }, time: 10, hp: 500, arm: 1, pop: 8, los: 4, cat: 'eco', d: '+8 population room (more in later ages).' },
  storehouse:{ n: 'Storehouse', age: 0, s: 2, cost: { wood: 80 }, time: 12, hp: 600, arm: 1, drop: 1, los: 5, cat: 'eco', d: 'Drop-off point. Put it next to resources.' },
  farm:      { n: 'Farm', age: 0, s: 3, cost: { wood: 60 }, time: 8, hp: 200, arm: 0, los: 2, walk: 1, cat: 'eco', d: 'Endless food for one villager.' },
  market:    { n: 'Market', age: 1, s: 3, cost: { wood: 150 }, time: 20, hp: 900, arm: 1, los: 5, gen: { gold: .5 }, cat: 'eco', d: 'Exchange resources. Trickles gold.' },
  lab:       { n: 'University', age: 1, s: 3, cost: { wood: 180, stone: 50 }, time: 25, hp: 1100, arm: 2, los: 6, cat: 'eco', d: 'Research technologies.' },
  mill:      { n: 'Mill', age: 1, s: 2, cost: { wood: 120, stone: 30 }, time: 14, hp: 700, arm: 1, los: 6, near: 9, cat: 'eco', d: 'Farms within 9 tiles give 35% more food.' },
  sawmill:   { n: 'Sawmill', age: 1, s: 3, cost: { wood: 160, gold: 40 }, time: 16, hp: 900, arm: 1, los: 5, drop: 1, boost: { g_wood: 1.25 }, cat: 'eco', d: 'All wood cutting +25%, and a drop-off point. One is enough.' },
  hospital:  { n: 'Hospital', age: 1, s: 3, cost: { wood: 150, stone: 80 }, time: 18, hp: 1000, arm: 1, los: 7, heal: 10, cat: 'eco', d: 'Heals soldiers, riders and villagers within 10 tiles.' },
  bank:      { n: 'Bank', age: 2, s: 2, cost: { wood: 120, stone: 150, gold: 100 }, time: 20, hp: 1300, arm: 4, los: 5, gen: { gold: .7 }, interest: 1, cat: 'eco', d: 'Makes gold, and pays interest: the more gold you save, the more you get.' },
  refinery:  { n: 'Oil Refinery', age: 3, s: 3, cost: { wood: 120, stone: 80, gold: 150 }, time: 20, hp: 1100, arm: 3, los: 5, pw: -12, gen: { oil: .5 }, boost: { gen_oil: 1.5 }, cat: 'eco', d: 'All oil +50%. One is enough.' },
  steelworks:{ n: 'Steelworks', age: 3, s: 4, cost: { wood: 150, stone: 200, gold: 200 }, time: 28, hp: 1900, arm: 5, los: 6, pw: -20, boost: { t_heavy: 1.35, a_veh: 1.1, a_siege: 1.1, a_ship: 1.1 }, cat: 'eco', d: 'Vehicles, siege, ships and aircraft build 35% faster; the first three also hit 10% harder. One is enough.' },
  oilwell:   { n: 'Oil Well', age: 3, s: 2, cost: { wood: 120, gold: 60 }, time: 14, hp: 700, arm: 2, los: 5, on: 'oil', gen: { oil: 1.2 }, cat: 'eco', d: 'Build on an oil seep.' },
  umine:     { n: 'Uranium Mine', age: 4, s: 2, cost: { gold: 200, wood: 100 }, time: 18, hp: 900, arm: 3, los: 5, on: 'uran', gen: { uran: .8 }, pw: -10, cat: 'eco', d: 'Build on a glowing deposit.' },
  coalplant: { n: 'Coal Plant', age: 3, s: 3, cost: { wood: 150, stone: 100, gold: 80 }, time: 20, hp: 1100, arm: 3, los: 5, pw: 60, cat: 'power', d: '+60 power. Smoky.' },
  nuclear:   { n: 'Nuclear Plant', age: 4, s: 4, cost: { stone: 250, gold: 350, uran: 30 }, time: 35, hp: 1800, arm: 6, los: 6, pw: 220, melt: 1, cat: 'power', d: '+220 power. Do NOT let it get destroyed.' },
  windturbine:{ n: 'Wind Turbine', age: 4, s: 1, cost: { gold: 80, stone: 40 }, time: 9, hp: 450, arm: 2, los: 5, pw: 28, cat: 'power', d: '+28 clean power on a single tile.' },
  solar:     { n: 'Solar Array', age: 5, s: 3, cost: { gold: 160 }, time: 14, hp: 500, arm: 1, los: 4, pw: 70, cat: 'power', d: '+70 clean power.' },
  fusion:    { n: 'Fusion Reactor', age: 6, s: 4, cost: { stone: 300, gold: 700, uran: 60 }, time: 40, hp: 2600, arm: 9, los: 7, pw: 600, cat: 'power', d: '+600 power. A bottled star.' },
  vfarm:     { n: 'Vertical Farm', age: 5, s: 2, cost: { wood: 150, gold: 150 }, time: 16, hp: 900, arm: 2, los: 5, pw: -15, gen: { food: 3 }, cat: 'eco', d: 'Automated food, no villagers.' },
  datacenter:{ n: 'Data Center', age: 5, s: 3, cost: { stone: 150, gold: 250 }, time: 22, hp: 1200, arm: 3, los: 6, pw: -40, gen: { gold: 3 }, cat: 'eco', d: 'Mines gold digitally; research runs 25% faster.' },
  fabricator:{ n: 'Matter Fabricator', age: 7, s: 3, cost: { gold: 900, uran: 100 }, time: 35, hp: 2400, arm: 9, los: 7, pw: -120, gen: { food: 4, wood: 4, stone: 4, gold: 5, oil: 3, uran: 1 }, cat: 'eco', d: 'Everything from nothing (and lots of power).' },

  barracks:  { n: 'Barracks', age: 0, s: 3, cost: { wood: 130 }, time: 20, hp: 1300, arm: 2, los: 6, cat: 'mil', d: 'Infantry of every era.' },
  range:     { n: 'Range', age: 0, s: 3, cost: { wood: 140 }, time: 20, hp: 1200, arm: 2, los: 6, cat: 'mil', d: 'Archers to snipers.' },
  stable:    { n: 'Stable', age: 0, s: 3, cost: { wood: 140 }, time: 20, hp: 1200, arm: 2, los: 6, cat: 'mil', d: 'Horses, then horsepower.' },
  siege:     { n: 'Siege Workshop', age: 1, s: 3, cost: { wood: 200, stone: 50 }, time: 25, hp: 1300, arm: 3, los: 6, cat: 'mil', d: 'Trebuchets to railguns.' },
  factory:   { n: 'War Factory', age: 3, s: 4, cost: { wood: 200, stone: 150, gold: 100 }, time: 30, hp: 2200, arm: 5, los: 7, pw: -25, cat: 'mil', d: 'Tanks and mechs.' },
  airbase:   { n: 'Airbase', age: 3, s: 5, cost: { wood: 200, stone: 100, gold: 150 }, time: 32, hp: 1900, arm: 4, los: 9, pw: -25, cat: 'mil', d: 'Everything that flies.' },

  dock:      { n: 'Dock', age: 0, s: 3, cost: { wood: 150 }, time: 20, hp: 1400, arm: 3, los: 8, shore: 1, drop: 1, cat: 'mil', d: 'Place on the shoreline. Fishing boats and warships.' },

  park:      { n: 'Park', age: 0, s: 2, cost: { wood: 60 }, time: 8, hp: 200, arm: 0, los: 4, city: 1, cat: 'city', d: 'Trees, benches and a fountain. Makes 90 people happy.' },
  funfair:   { n: 'Fairground', age: 2, s: 4, cost: { wood: 200, stone: 100, gold: 200 }, time: 24, hp: 900, arm: 1, los: 7, city: 1, cat: 'city', d: 'Ferris wheel, carousel and stalls. Entertains 400 people.' },
  apartments:{ n: 'Apartments', age: 3, s: 3, cost: { stone: 150, gold: 150 }, time: 22, hp: 1200, arm: 2, los: 5, pop: 20, city: 1, pw: -6, cat: 'city', d: 'Home to as many people as five houses.' },
  stadium:   { n: 'Stadium', age: 3, s: 4, cost: { stone: 300, gold: 400 }, time: 35, hp: 1800, arm: 3, los: 7, city: 1, pw: -12, cat: 'city', d: 'Match day! Entertains 900 people.' },

  wall:      { n: 'Wall', age: 0, s: 1, cost: { stone: 4 }, time: 3, hp: 700, arm: 6, los: 2, wall: 1, cat: 'def', d: 'Drag to draw a line of walls.' },
  gate:      { n: 'Gate', age: 0, s: 1, cost: { stone: 20 }, time: 5, hp: 900, arm: 6, los: 3, wall: 1, gate: 1, cat: 'def', d: 'Lets friends through.' },
  tower:     { n: 'Watch Tower', age: 0, s: 1, cost: { wood: 40, stone: 90 }, time: 18, hp: 900, arm: 5, los: 11, atk: 10, dt: 'pierce', rng: 8.5, cd: 1.3, tg: 'b', proj: 'arrow', ageAtk: 1, cat: 'def', d: 'Guards an area; its weapon modernizes each age.' },
  mines:     { n: 'Minefield', age: 2, s: 2, cost: { wood: 30, gold: 50 }, time: 6, hp: 150, arm: 0, los: 2, walk: 1, mine: 4, cat: 'def', d: 'Four mines. They go off when enemies walk over them.' },
  castle:    { n: 'Castle', age: 1, s: 4, cost: { stone: 450, wood: 100 }, time: 60, hp: 5200, arm: 10, pop: 15, los: 13, atk: 22, dt: 'pierce', rng: 10, cd: .7, tg: 'b', proj: 'arrow', ageAtk: 1, cat: 'def', d: 'Mighty stronghold.' },
  sam:       { n: 'SAM Site', age: 4, s: 2, cost: { gold: 180, stone: 80 }, time: 18, hp: 1100, arm: 6, los: 14, pw: -10, atk: 75, dt: 'missile', rng: 13, cd: 1.2, tg: 'a', proj: 'rocket', spl: 1.2, cat: 'def', d: 'Surface-to-air missiles.' },
  abm:       { n: 'Missile Defense', age: 5, s: 2, cost: { gold: 400, stone: 100 }, time: 25, hp: 1200, arm: 7, los: 12, pw: -40, abm: 22, cat: 'def', d: 'Intercepts nuclear missiles within 22 tiles.' },
  teslatower:{ n: 'Tesla Tower', age: 4, s: 1, cost: { gold: 190, stone: 70 }, time: 18, hp: 1500, arm: 9, los: 12, pw: -20, atk: 75, dt: 'shock', rng: 8, cd: 1.5, tg: 'b', proj: 'arc', chain: 4, cat: 'def', d: 'Lightning that jumps between up to five enemies.' },
  lasertower:{ n: 'Laser Turret', age: 6, s: 1, cost: { gold: 260, stone: 80 }, time: 18, hp: 2200, arm: 12, los: 14, pw: -30, atk: 120, dt: 'energy', rng: 12, cd: .8, tg: 'b', proj: 'beam', cat: 'def', d: 'Light-speed defense.' },
  shieldgen: { n: 'Shield Generator', age: 6, s: 2, cost: { gold: 500, uran: 40 }, time: 28, hp: 1500, arm: 8, los: 8, pw: -80, shield: 9, shp: 6000, cat: 'def', d: 'Energy dome that absorbs damage.' },

  silo:      { n: 'Missile Silo', age: 4, s: 3, cost: { stone: 300, gold: 500 }, time: 40, hp: 2000, arm: 10, los: 6, pw: -40, strike: 'nuke', cat: 'super', d: 'Build and launch nuclear missiles.' },
  empgen:    { n: 'EMP Array', age: 5, s: 2, cost: { gold: 600, stone: 150 }, time: 32, hp: 1500, arm: 7, los: 7, pw: -60, strike: 'emp', cat: 'super', d: 'Shuts down enemy buildings, vehicles and aircraft in an area. Recharges free.' },
  uplink:    { n: 'Orbital Uplink', age: 6, s: 3, cost: { gold: 900, uran: 100 }, time: 45, hp: 2000, arm: 8, los: 8, pw: -100, strike: 'orbital', cat: 'super', d: 'Calls down an orbital laser. Recharges free.' },
  horizon:   { n: 'Event Horizon Lab', age: 7, s: 4, cost: { gold: 1500, uran: 300 }, time: 60, hp: 2600, arm: 10, los: 9, pw: -200, strike: 'blackhole', cat: 'super', d: 'Opens black holes on command. What could go wrong?' },
  wonder:    { n: 'World Wonder', age: 1, s: 5, cost: { wood: 1500, stone: 1500, gold: 1500 }, time: 200, hp: 7000, arm: 8, los: 14, wonder: 1, cat: 'super', d: 'Hold it for 6 minutes to win.' },
  ark:       { n: 'Interstellar Ark', age: 7, s: 5, cost: { gold: 4000, oil: 1500, uran: 1000 }, time: 240, hp: 8000, arm: 12, los: 14, pw: -150, ark: 1, cat: 'super', d: 'Finish it to leave Earth and win.' },
};
export const HOUSE_POP = [8, 8, 10, 12, 15, 18, 22, 26];
export const ICON = { tc: '🏛️', house: '🏠', storehouse: '📦', farm: '🌾', market: '⚖️', lab: '🔬', oilwell: '🛢️', umine: '⛏️', coalplant: '🏭', nuclear: '☢️', solar: '🔆', fusion: '⚛️', vfarm: '🥬', datacenter: '💾', fabricator: '🧬', barracks: '⚔️', range: '🏹', stable: '🐎', siege: '💣', factory: '🚙', airbase: '✈️', dock: '⚓', castle: '🏰', tower: '🗼', sam: '🚀', lasertower: '🔦', shieldgen: '🛡️', abm: '📡', silo: '☢️', empgen: '🌩️', uplink: '🛰️', horizon: '🌀', wonder: '🏆', ark: '🛸', gate: '🚪', wall: '🧱', park: '🌳', apartments: '🏢', stadium: '🏟️', mill: '🥖', sawmill: '🪚', hospital: '🏥', bank: '🏦', refinery: '⛽', steelworks: '🔩', windturbine: '💨', funfair: '🎡', mines: '🧨', teslatower: '⚡' };
export const CATS = { city: ['🏙️', 'City'], eco: ['🌾', 'Economy'], power: ['⚡', 'Power'], mil: ['⚔️', 'Military'], def: ['🛡️', 'Defense'], super: ['☢️', 'Super'] };

// Age-scaling for towers / castles / town centers
export const AGE_ATK = [1, 1.3, 1.9, 2.8, 4.2, 5.5, 9, 13];
export const AGE_DT = ['pierce', 'pierce', 'bullet', 'bullet', 'missile', 'missile', 'energy', 'energy'];
export const AGE_PROJ = ['arrow', 'arrow', 'bullet', 'bullet', 'rocket', 'rocket', 'plasma', 'beam'];
export const AGE_BHP = [1, 1.15, 1.3, 1.6, 2, 2.4, 3.2, 4];

export const STRIKES = {
  nuke:      { n: 'Nuclear Missile', i: '☢️', cost: { gold: 300, uran: 100 }, time: 45, r: 9, dmg: 4200, max: 3, d: 'Flight time ~7s. Leaves fallout.' },
  emp:       { n: 'EMP Pulse', i: '🌩️', recharge: 130, r: 10, dmg: 0, d: 'Buildings off for 25s, machines frozen for 8s, shields drained.' },
  barrage:   { n: 'Artillery Barrage', i: '💥', r: 5, dmg: 0, hidden: 1 },
  orbital:   { n: 'Orbital Laser', i: '🛰️', recharge: 150, r: 3.2, dmg: 900, d: 'Sweeping beam for 6 seconds.' },
  rock:      { n: 'Meteor', i: '☄️', r: 2.3, dmg: 420, hidden: 1 },
  tornado:   { n: 'Tornado', i: '🌪️', r: 3, dmg: 75, hidden: 1 },
  dino:      { n: 'Giant dinosaur', i: '🦖', r: 2.6, dmg: 420, hidden: 1 },
  blackhole: { n: 'Black Hole', i: '🌀', recharge: 260, r: 10, dmg: 7000, d: 'Drags everything in, then collapses.' },
};

export const ABILITIES = {
  rally:   { n: 'Battle Cry', i: '📯', cd: 45, d: 'Troops within 9 tiles deal 50% more damage for 12 seconds' },
  barrage: { n: 'Barrage', i: '💥', cd: 50, d: 'Shells rain on the nearest enemies within 16 tiles' },
  nanites: { n: 'Nanites', i: '🧬', cd: 50, d: 'Restores 45% health to friends within 11 tiles' },
};
// Veteran ranks by kills
export const RANKS = ['', '🥉 Veteran', '🥈 Elite', '🥇 Legend'], rankOf = k => k >= 15 ? 3 : k >= 7 ? 2 : k >= 3 ? 1 : 0;

// fx keys are multiplied into player.mul. See sim.js mul() for how they are read.
export const TECHS = {
  axes:      { n: 'Steel Axes', i: '🪓', age: 1, cost: { food: 100, wood: 50 }, time: 20, fx: { g_wood: 1.25 }, d: '+25% wood gathering' },
  plow:      { n: 'Heavy Plow', i: '🌾', age: 1, cost: { food: 100, wood: 80 }, time: 20, fx: { g_food: 1.25 }, d: '+25% food gathering' },
  mining:    { n: 'Deep Mining', i: '⛏️', age: 1, cost: { food: 120, wood: 80 }, time: 22, fx: { g_gold: 1.25, g_stone: 1.25 }, d: '+25% gold and stone' },
  carts:     { n: 'Hand Carts', i: '🛒', age: 1, cost: { food: 150, wood: 80 }, time: 25, fx: { carry: 1.6, vspd: 1.12 }, d: 'Villagers carry more and walk faster' },
  forging:   { n: 'Forging', i: '⚒️', age: 1, cost: { food: 150, gold: 80 }, time: 25, fx: { a_inf: 1.15, a_cav: 1.15 }, d: '+15% infantry and cavalry attack' },
  plate:     { n: 'Plate Armour', i: '🛡️', age: 1, cost: { food: 180, gold: 100 }, time: 28, fx: { h_inf: 1.2, h_cav: 1.2 }, d: '+20% infantry and cavalry health' },
  masonry:   { n: 'Masonry', i: '🧱', age: 1, cost: { stone: 150, wood: 100 }, time: 28, fx: { h_bld: 1.25, bspd: 1.25 }, d: '+25% building health and build speed' },
  chemistry: { n: 'Chemistry', i: '⚗️', age: 2, cost: { food: 250, gold: 200 }, time: 32, fx: { a_inf: 1.15, a_siege: 1.25 }, d: 'Better powder: infantry and siege attack' },
  banking:   { n: 'Banking', i: '🏦', age: 2, cost: { food: 200, gold: 150 }, time: 30, fx: { gen: 1.3, g_gold: 1.15 }, d: '+30% passive income, better trade rates' },
  drill:     { n: 'Military Drill', i: '🥁', age: 2, cost: { food: 250, gold: 150 }, time: 30, fx: { tspd: 1.3 }, d: 'Units train 30% faster' },
  steam:     { n: 'Steam Power', i: '🚂', age: 3, cost: { food: 350, gold: 250 }, time: 35, fx: { gather: 1.2 }, d: '+20% all gathering' },
  assembly:  { n: 'Assembly Line', i: '🏭', age: 3, cost: { gold: 350, oil: 60 }, time: 35, fx: { tspd: 1.35, bspd: 1.3 }, d: 'Faster production and construction' },
  steel:     { n: 'Hardened Steel', i: '🔩', age: 3, cost: { gold: 350, oil: 80 }, time: 38, fx: { h_veh: 1.2, h_siege: 1.2 }, d: '+20% vehicle and siege health' },
  drilling:  { n: 'Deep Drilling', i: '🛢️', age: 3, cost: { gold: 250 }, time: 30, fx: { gen_oil: 1.5 }, d: '+50% oil' },
  fission:   { n: 'Advanced Fission', i: '⚛️', age: 4, cost: { gold: 500, uran: 60 }, time: 45, fx: { power: 1.35, gen_uran: 1.4 }, d: '+35% power, +40% uranium' },
  avionics:  { n: 'Avionics', i: '✈️', age: 4, cost: { gold: 450, oil: 150 }, time: 42, fx: { a_air: 1.2, h_air: 1.25 }, d: 'Aircraft hit harder and survive longer' },
  apfsds:    { n: 'AP Rounds', i: '💥', age: 4, cost: { gold: 450, oil: 120 }, time: 42, fx: { a_veh: 1.25, a_inf: 1.15 }, d: 'Vehicle and infantry attack' },
  satellites:{ n: 'Satellite Recon', i: '🛰️', age: 5, cost: { gold: 700, oil: 150 }, time: 45, fx: { reveal: 1 }, d: 'Reveals the whole map' },
  robotics:  { n: 'Robotics', i: '🤖', age: 5, cost: { gold: 600, oil: 150 }, time: 45, fx: { gather: 1.35, bspd: 1.4, vspd: 1.25 }, d: 'Robotic workers: +35% gathering' },
  targeting: { n: 'AI Targeting', i: '🎯', age: 5, cost: { gold: 700, oil: 200 }, time: 48, fx: { a_inf: 1.15, a_veh: 1.15, a_air: 1.15, a_siege: 1.15, rng: 1.1 }, d: '+15% all attack, +10% range' },
  nanorepair:{ n: 'Nano-Repair', i: '🧬', age: 6, cost: { gold: 900, uran: 80 }, time: 55, fx: { regen: 6 }, d: 'All units and buildings heal over time' },
  composites:{ n: 'Metamaterials', i: '💠', age: 6, cost: { gold: 900, uran: 80 }, time: 55, fx: { h_inf: 1.25, h_veh: 1.25, h_air: 1.25, h_bld: 1.25 }, d: '+25% health everywhere' },
  antimatter:{ n: 'Antimatter', i: '✨', age: 7, cost: { gold: 1500, uran: 200 }, time: 70, fx: { a_inf: 1.4, a_veh: 1.4, a_air: 1.4, a_siege: 1.4, power: 1.5 }, d: '+40% all attack, +50% power' },
  upload:    { n: 'Mind Upload', i: '🧠', age: 7, cost: { gold: 1500, uran: 200 }, time: 70, fx: { tspd: 2, gather: 1.5 }, d: 'Train twice as fast, gather +50%' },
};

export const DIFFS = [
  { n: 'Easy', think: 40, gather: .75, vills: 22, army: .5, aggro: 960, wave: 10 },
  { n: 'Normal', think: 20, gather: 1, vills: 36, army: .8, aggro: 660, wave: 14 },
  { n: 'Hard', think: 12, gather: 1.2, vills: 50, army: 1, aggro: 480, wave: 18 },
  { n: 'Insane', think: 8, gather: 1.6, vills: 60, army: 1, aggro: 330, wave: 22 },
];

export const TEAM_COLORS = ['#2f7bff', '#ff3b30', '#ffb800', '#27c46b', '#b45cff', '#ff7a1a'];
export const TEAM_NAMES = ['Blue', 'Red', 'Gold', 'Green', 'Violet', 'Orange'];
export const RESOURCE_NODES = {
  tree: { res: 'wood', n: 120, name: 'Tree' }, berry: { res: 'food', n: 200, name: 'Berry Bush' },
  gold: { res: 'gold', n: 900, name: 'Gold Vein' }, stone: { res: 'stone', n: 700, name: 'Stone' },
  oil: { res: 'oil', n: 1e9, name: 'Oil Seep', dep: 1 }, uran: { res: 'uran', n: 1e9, name: 'Uranium Deposit', dep: 1 },
  fish: { res: 'fish', n: 600, name: 'Fish' }, deer: { res: 'food', n: 140, name: 'Deer' }, sheep: { res: 'food', n: 100, name: 'Sheep' },
};
export const GATHER = { fish: 2.2, food: 1.2, wood: 1.15, stone: .95, gold: 1 };

export const MODULES = {
  workers: ['👷', 'Workers', 'Trains villagers and sends idle ones to work'],
  balance: ['⚖️', 'Balance economy', 'Moves villagers between resources as needs change'],
  build: ['🏗️', 'Base building', 'Houses, farms, storehouses, production, power'],
  age: ['⏫', 'Advance ages', 'Saves up and moves to the next age'],
  research: ['🔬', 'Research', 'Buys technologies'],
  train: ['🎖️', 'Train army', 'Keeps production buildings busy'],
  defend: ['🛡️', 'Defend base', 'Sends the army to threats; builds towers'],
  attack: ['⚔️', 'Attack', 'Launches waves at enemies'],
  scout: ['🧭', 'Scouting', 'Scouts explore the map'],
  supers: ['☢️', 'Superweapons', 'Fires nukes and orbital weapons on its own'],
};
