// Map generation + seeded random. Pure functions, no DOM.
import { RESOURCE_NODES } from './data.js';

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.get = () => s; f.set = v => { s = v | 0; };
  return f;
}

function hash2(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, s, oct = 4) { let a = .5, f = 1, r = 0, t = 0; for (let i = 0; i < oct; i++) { r += a * vnoise(x * f, y * f, s + i * 17); t += a; a *= .5; f *= 2; } return r / t; }

export const MAP_TYPES = {
  arena: { n: 'Arena', d: 'A flat field for battles', hide: 1 },
  plains: { n: 'Plains', d: 'Open land, few obstacles' },
  lakes: { n: 'Lakes', d: 'Water splits the land' },
  highlands: { n: 'Highlands', d: 'Mountains and passes' },
  river: { n: 'Great River', d: 'A river with fords' },
  forest: { n: 'Deep Forest', d: 'Trees everywhere' },
  crater: { n: 'Crater', d: 'Rich, contested centre' },
  islands: { n: 'Archipelago', d: 'Islands joined by land bridges; navies rule' },
};
export const BIOMES = {
  temperate: 'Temperate', autumn: 'Autumn', desert: 'Desert', arctic: 'Arctic', mars: 'Mars',
};

// Returns {N, h: Float32 (N+1)^2 corner heights, pass: Uint8 N*N terrain (0 land, 1 water, 2 cliff), starts, res[]}
export function generateMap(cfg) {
  const N = cfg.size, S = N + 1, seed = cfg.seed, rnd = makeRng(seed * 7 + 11), type = cfg.map;
  const h = new Float32Array(S * S), P = cfg.players.length, c = N / 2;
  const starts = [], a0 = rnd() * 6.283, R = N * (type === 'arena' ? .2 : P === 2 ? .33 : .345);
  for (let i = 0; i < P; i++) { const a = a0 + i / P * 6.2832; starts.push({ x: Math.round(c + Math.cos(a) * R), z: Math.round(c + Math.sin(a) * R) }); }
  const ra = rnd() * 6.283, rc = Math.cos(ra), rs = Math.sin(ra);
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const n = fbm(x / 26, z / 26, seed, 4), m = fbm(x / 17 + 90, z / 17, seed + 5, 4), det = fbm(x / 7, z / 7, seed + 9, 2) - .5;
    let y = 1.1 + (n - .5) * 2.6 + det * .5;
    const d = Math.hypot(x - c, z - c) / c;
    if (type === 'islands') { const l = fbm(x / 24 + 7, z / 24, seed + 31, 3); y = y * .5 + .75; if (l < .52) y -= (.52 - l) * 26; }
    else if (type === 'lakes') { const l = fbm(x / 19 + 7, z / 19, seed + 31, 3); if (l < .43) y -= (.43 - l) * 22; }
    else if (type !== 'river' && type !== 'crater') { const l = fbm(x / 20 + 7, z / 20, seed + 31, 3); if (l < .3) y -= (.3 - l) * 22; }
    const mt = type === 'highlands' ? .56 : .67; if (m > mt) y += Math.pow((m - mt) * 9, 1.4) * 3.2;
    if (type === 'river') {
      const u = (x - c) * rc + (z - c) * rs, v = -(x - c) * rs + (z - c) * rc, w = u + Math.sin(v / 13 + seed) * 7 + Math.sin(v / 5) * 1.5;
      const ford = Math.abs(((v / N * 3.2 + 10.25) % 1) - .5) < .12; const k = Math.max(0, 1 - Math.abs(w) / 6);
      y = ford ? y + (0.35 - y) * Math.min(1, k * 1.6) : y - k * k * (3 - 2 * k) * 4;
    }
    if (type === 'crater') { const e = Math.abs(d - .3); const ang = Math.atan2(z - c, x - c); const gap = Math.sin(ang * 4 + seed) > .1; if (e < .06 && !gap) y += (1 - e / .06) * 4.5; if (d < .27) y = y * .4 + .4; }
    // flatten starting areas
    for (const s of starts) { const q = Math.hypot(x - s.x, z - s.z); if (q < 19) { const t = Math.min(1, Math.max(0, (19 - q) / 7)); y += (1.1 + det * .25 - y) * t; } }
    if (type === 'arena') { y = 1.1 + det * .25; if (d > .7) y += (d - .7) * 9; }
    // coast: whole map is an island, so edges always look good
    const ed = Math.min(x, z, N - x, N - z) + (fbm(x / 9, z / 9, seed + 77, 2) - .5) * 5; if (ed < 7) y = y * Math.max(0, ed / 7) - (1 - Math.max(0, ed) / 7) * 2.6;
    h[z * S + x] = y;
  }
  const pass = new Uint8Array(N * N);
  const classify = () => {
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const a = h[z * S + x], b = h[z * S + x + 1], d = h[(z + 1) * S + x], e = h[(z + 1) * S + x + 1];
      const mn = Math.min(a, b, d, e), mx = Math.max(a, b, d, e);
      pass[z * N + x] = (a + b + d + e) / 4 < 0.08 ? 1 : (mx - mn > 1.15 || mn > 4.6) ? 2 : 0;
    }
  };
  classify();
  // Guarantee every start is connected: carve a causeway where flood fill fails.
  const flood = () => {
    const seen = new Uint8Array(N * N), st = [starts[0].z * N + starts[0].x]; seen[st[0]] = 1;
    while (st.length) { const i = st.pop(), x = i % N, z = (i / N) | 0; if (x > 0 && !seen[i - 1] && !pass[i - 1]) { seen[i - 1] = 1; st.push(i - 1); } if (x < N - 1 && !seen[i + 1] && !pass[i + 1]) { seen[i + 1] = 1; st.push(i + 1); } if (z > 0 && !seen[i - N] && !pass[i - N]) { seen[i - N] = 1; st.push(i - N); } if (z < N - 1 && !seen[i + N] && !pass[i + N]) { seen[i + N] = 1; st.push(i + N); } }
    return seen;
  };
  for (let i = 1; i < P; i++) {
    if (flood()[starts[i].z * N + starts[i].x]) continue;
    const A = starts[0], B = starts[i], L = Math.hypot(B.x - A.x, B.z - A.z);
    for (let t = 0; t <= L; t += .5) {
      const w = Math.sin(t / L * 3.14159) * Math.sin(t / 9) * 5, cx = A.x + (B.x - A.x) * t / L - (B.z - A.z) / L * w, cz = A.z + (B.z - A.z) * t / L + (B.x - A.x) / L * w;
      for (let z = Math.floor(cz - 4); z <= cz + 4; z++) for (let x = Math.floor(cx - 4); x <= cx + 4; x++) { if (x < 0 || z < 0 || x > N || z > N) continue; const q = Math.hypot(x - cx, z - cz); if (q > 4) continue; const k = Math.min(1, (4 - q) / 2), g = Math.min(1.3, Math.max(.55, h[z * S + x])); h[z * S + x] += (g - h[z * S + x]) * k; }
    }
    classify();
  }
  const reach = flood();

  // --- resources
  const res = [], used = new Uint8Array(N * N);
  const free = (x, z) => x > 2 && z > 2 && x < N - 3 && z < N - 3 && !pass[z * N + x] && !used[z * N + x];
  const put = (t, x, z) => { if (!free(x, z)) return false; used[z * N + x] = 1; res.push({ type: t, x: x + .5, z: z + .5, n: RESOURCE_NODES[t].n }); return true; };
  const putDep = (t, x, z) => { for (let j = -1; j < 3; j++) for (let i = -1; i < 3; i++) if (!free(x + i, z + j)) return false; if (!reach[z * N + x]) return false; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) used[(z + j) * N + x + i] = 1; res.push({ type: t, x: x + 1, z: z + 1, n: RESOURCE_NODES[t].n }); return true; };
  const cluster = (t, cx, cz, k) => { let n = 0; for (let tr = 0; tr < k * 14 && n < k; tr++) { const r = Math.sqrt(k) * .62 + tr * .03; if (put(t, Math.round(cx + (rnd() * 2 - 1) * r), Math.round(cz + (rnd() * 2 - 1) * r))) n++; } };
  // reserve the town center area
  for (const s of starts) for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) used[(s.z + z) * N + s.x + x] = 1;
  const rich = { low: .6, normal: 1, high: 1.6, extreme: 2.6 }[cfg.res] || 1;
  for (const s of starts) {
    const b = rnd() * 6.28, at = (k, r) => [Math.round(s.x + Math.cos(b + k) * r), Math.round(s.z + Math.sin(b + k) * r)];
    cluster('berry', ...at(0, 9), 7); cluster('gold', ...at(1.3, 11), 6); cluster('stone', ...at(2.5, 11), 5);
    cluster('tree', ...at(3.7, 11), 26); cluster('tree', ...at(5.1, 12), 26); cluster('gold', ...at(4.4, 17), 5);
    for (const [t, k0] of [['oil', .6], ['oil', 3.1], ['uran', 1.9]]) for (let tr = 0; tr < 60; tr++) if (putDep(t, ...at(k0 + tr * .11, 14 + tr % 9))) break;
  }
  const area = N * N / 16384;
  const scatter = (n, f) => { n = Math.round(n * area * rich); for (let i = 0, t = 0; i < n && t < n * 30; t++) { const x = 4 + (rnd() * (N - 8)) | 0, z = 4 + (rnd() * (N - 8)) | 0; if (!reach[z * N + x]) continue; let near = false; for (const s of starts) if (Math.hypot(s.x - x, s.z - z) < 20) near = true; if (near) continue; f(x, z); i++; } };
  scatter(8, (x, z) => cluster('gold', x, z, 6)); scatter(6, (x, z) => cluster('stone', x, z, 5)); scatter(7, (x, z) => cluster('berry', x, z, 6));
  scatter(8, (x, z) => putDep('oil', x, z)); scatter(6, (x, z) => putDep('uran', x, z));
  if (type === 'crater') { for (let i = 0; i < 6; i++) { const a = i * 1.047, r = N * .07; cluster('gold', c + Math.cos(a) * r, c + Math.sin(a) * r, 8); putDep(i % 2 ? 'oil' : 'uran', Math.round(c + Math.cos(a + .5) * r * 1.3), Math.round(c + Math.sin(a + .5) * r * 1.3)); } }
  const dens = { plains: .66, lakes: .61, islands: .6, arena: .56, highlands: .62, river: .62, forest: .5, crater: .64 }[type] + (cfg.biome === 'desert' || cfg.biome === 'mars' ? .06 : 0);
  for (let z = 3; z < N - 3; z++) for (let x = 3; x < N - 3; x++) {
    const f = fbm(x / 11 + 40, z / 11, seed + 60, 3); if (f < dens - .05 || !reach[z * N + x]) continue;
    let near = false; for (const s of starts) if (Math.hypot(s.x - x, s.z - z) < 13) near = true; if (near) continue;
    if (rnd() < Math.min(.62, (f - dens + .06) * 7)) put('tree', x, z);
  }
  // Forests may wall a start in: cut a 3-wide trail through trees along a BFS path when that happens.
  const treeAt = new Map(); res.forEach(r => { if (!RESOURCE_NODES[r.type].dep) treeAt.set((r.z | 0) * N + (r.x | 0), r); else for (const j of [0, -1, -N, -N - 1]) treeAt.set(r.z * N + r.x + j, r); });
  const bfs = (from, blockTrees) => { const par = new Int32Array(N * N).fill(-2), q = [from]; par[from] = -1; for (let k = 0; k < q.length; k++) { const i = q[k], x = i % N; for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && par[j] === -2 && !pass[j] && !(blockTrees && treeAt.has(j))) { par[j] = i; q.push(j); } } return par; };
  const o = starts[0].z * N + starts[0].x;
  for (let i = 1; i < P; i++) { const g = starts[i].z * N + starts[i].x; if (bfs(o, true)[g] !== -2) continue; const par = bfs(o, false); for (let c = g; c >= 0; c = par[c]) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const j = c + dz * N + dx, t = treeAt.get(j); if (t && (t.type === 'tree' || (dx === 0 && dz === 0))) { t.cut = 1; for (const [q, r] of treeAt) if (r === t) treeAt.delete(q); } } }
  // Wildlife, added last so older seeds keep their maps: fish in open water, deer herds on land
  const sea = (x, z) => x > 0 && z > 0 && x < N - 1 && z < N - 1 && pass[z * N + x] === 1 && h[z * S + x] < -.55 && h[(z + 1) * S + x + 1] < -.55; const life = res.filter(r => !r.cut);
  const fishAt = (x, z) => { if (sea(x, z) && !used[z * N + x]) { used[z * N + x] = 1; life.push({ type: 'fish', x: x + .5, z: z + .5, n: RESOURCE_NODES.fish.n }); return true; } return false; };
  for (const s of starts) { const c2 = []; for (let z = 1; z < N - 1; z += 2) for (let x = 1; x < N - 1; x += 2) if (sea(x, z)) c2.push([Math.hypot(x - s.x, z - s.z) + rnd() * 9, x, z]); c2.sort((a, b) => a[0] - b[0]); let k = 0; for (const [, x, z] of c2) { if (k >= 6) break; if (fishAt(x, z)) k++; } }
  for (let i = 0, t = 0; i < 16 * area && t < 900; t++) if (fishAt(1 + (rnd() * (N - 2)) | 0, 1 + (rnd() * (N - 2)) | 0)) i++;
  if (cfg.biome !== 'mars') for (let g = 0, t = 0; g < Math.round(5 * area) && t < 300; t++) { const x = 6 + (rnd() * (N - 12)) | 0, z = 6 + (rnd() * (N - 12)) | 0; if (!reach[z * N + x] || !free(x, z) || starts.some(s => Math.hypot(s.x - x, s.z - z) < 14)) continue; g++; for (let i = 0; i < 4; i++) { const a = x + (rnd() * 5 - 2) | 0, b = z + (rnd() * 5 - 2) | 0; if (free(a, b) && !(treeAt.has(b * N + a) && !treeAt.get(b * N + a).cut)) { used[b * N + a] = 1; life.push({ type: 'deer', x: a + .5, z: b + .5, n: RESOURCE_NODES.deer.n }); } } }
  if (cfg.biome !== 'mars') for (const s of starts) for (let g = 0, t = 0; g < 2 && t < 60; t++) { // a flock or two within an easy walk of each town
    const an = rnd() * 6.283, d = 12 + rnd() * 6, x = (s.x + Math.cos(an) * d) | 0, z = (s.z + Math.sin(an) * d) | 0; if (x < 4 || z < 4 || x > N - 5 || z > N - 5 || !reach[z * N + x] || !free(x, z)) continue; g++;
    for (let i = 0; i < 4; i++) { const a = x + (rnd() * 4 - 1.5) | 0, b = z + (rnd() * 4 - 1.5) | 0; if (free(a, b) && !(treeAt.has(b * N + a) && !treeAt.get(b * N + a).cut)) { used[b * N + a] = 1; life.push({ type: 'sheep', x: a + .5, z: b + .5, n: RESOURCE_NODES.sheep.n }); } } }
  if (type === 'arena') return { N, h, pass, starts, res: life.filter(r => r.type === 'tree' && Math.hypot(r.x - c, r.z - c) > N * .37) };
  return { N, h, pass, starts, res: life };
}
