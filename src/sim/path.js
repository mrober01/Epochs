// A* on the tile grid with reusable buffers. Goal = being within `reach` of a rectangle.
const D = 1.41421;
export class Pathfinder {
  constructor(N) {
    this.N = N; const n = N * N; this.g = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Uint32Array(n); this.closed = new Uint32Array(n); this.gen = 0;
    this.heap = new Int32Array(n * 2 + 16); this.f = new Float32Array(n); this.used = 0;
  }
  // walk(i) -> bool. Returns {pts:[x,z,...], ok:boolean}. pts ends at the goal (or the closest reachable tile).
  find(sx, sz, r, reach, walk, maxNodes = 9000) {
    const N = this.N, { g, from, stamp, closed, heap, f } = this, gen = ++this.gen;
    const [x0, z0, x1, z1] = r;
    const H = (x, z) => { const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1); return dx > dz ? dx + dz * .41421 : dz + dx * .41421; };
    const dist = (x, z) => { const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1); return Math.sqrt(dx * dx + dz * dz); };
    let hn = 0;
    const push = i => { let k = hn++; const v = f[i]; while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]] <= v) break; heap[k] = heap[p]; k = p; } heap[k] = i; };
    const pop = () => { const top = heap[0], last = heap[--hn], v = f[last]; let k = 0; for (;;) { let c = k * 2 + 1; if (c >= hn) break; if (c + 1 < hn && f[heap[c + 1]] < f[heap[c]]) c++; if (f[heap[c]] >= v) break; heap[k] = heap[c]; k = c; } heap[k] = last; return top; };
    const cx = Math.min(N - 1, Math.max(0, sx | 0)), cz = Math.min(N - 1, Math.max(0, sz | 0)), s = cz * N + cx;
    g[s] = 0; f[s] = H(cx + .5, cz + .5); from[s] = -1; stamp[s] = gen; push(s);
    let best = s, bestH = 1e9, n = 0, ok = false; const rr = Math.max(reach, .71);
    while (hn > 0 && n < maxNodes) {
      const i = pop(); if (closed[i] === gen) continue; closed[i] = gen; n++;
      const x = i % N, z = (i / N) | 0, d = dist(x + .5, z + .5);
      if (d < bestH) { bestH = d; best = i; }
      if (d <= rr) { ok = true; best = i; break; }
      const L = x > 0 && walk(i - 1), R = x < N - 1 && walk(i + 1), U = z > 0 && walk(i - N), B = z < N - 1 && walk(i + N);
      const t = (j, c) => { if (closed[j] === gen) return; const ng = g[i] + c; if (stamp[j] !== gen || ng < g[j]) { stamp[j] = gen; g[j] = ng; from[j] = i; f[j] = ng + H(j % N + .5, ((j / N) | 0) + .5) * 1.15; if (hn < heap.length) push(j); } };
      if (L) t(i - 1, 1); if (R) t(i + 1, 1); if (U) t(i - N, 1); if (B) t(i + N, 1);
      if (L && U && walk(i - N - 1)) t(i - N - 1, D); if (R && U && walk(i - N + 1)) t(i - N + 1, D);
      if (L && B && walk(i + N - 1)) t(i + N - 1, D); if (R && B && walk(i + N + 1)) t(i + N + 1, D);
    }
    this.used = n;
    const cells = []; for (let i = best; i !== -1; i = from[i]) cells.push(i); cells.reverse();
    // string-pull
    const pts = []; let a = 0, ax = sx, az = sz;
    while (a < cells.length - 1) {
      let b = a + 1; for (let k = Math.min(cells.length - 1, a + 24); k > b; k--) if (this.los(ax, az, cells[k] % N + .5, ((cells[k] / N) | 0) + .5, walk)) { b = k; break; }
      ax = cells[b] % N + .5; az = ((cells[b] / N) | 0) + .5; pts.push(ax, az); a = b;
    }
    if (ok && x1 - x0 < .01 && z1 - z0 < .01 && (x1 | 0) >= 0 && walk((z1 | 0) * N + (x1 | 0))) { if (pts.length) { pts[pts.length - 2] = x1; pts[pts.length - 1] = z1; } else pts.push(x1, z1); }
    return { pts, ok };
  }
  los(x0, z0, x1, z1, walk) {
    const N = this.N, dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz); if (L < .01) return true;
    const n = Math.ceil(L * 2.5), px = -dz / L * .3, pz = dx / L * .3;
    for (let i = 1; i <= n; i++) { const x = x0 + dx * i / n, z = z0 + dz * i / n; if (!walk(((z + pz) | 0) * N + ((x + px) | 0)) || !walk(((z - pz) | 0) * N + ((x - px) | 0))) return false; }
    return true;
  }
}
