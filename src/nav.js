// 골목 길찾기. 길을 4m쯤으로 끊어 마디로 삼고, 만나는 곳을 잇는다
import { clamp } from './util.js';
export class Nav {
  constructor(D, A) {
    // 골목 끝에서는 더 나갈 수 없으니 그 바깥길은 빼고 잇는다
    this.A = A;
    const out = o => Math.hypot(o.x, o.z) > D.R - 11,
      N = (this.n = []),
      g = new Map(),
      K = (i, j) => i * 8192 + j,
      c = v => Math.round(v / 1.5);
    const at = (x, z, w) => {
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const k of g.get(K(c(x) + i, c(z) + j)) || [])
            if (Math.hypot(N[k].x - x, N[k].z - z) < 1.4) {
              N[k].w = Math.max(N[k].w, w);
              return k;
            }
      const k = N.length;
      N.push({ x, z, w, e: [], s: [] });
      const q = K(c(x), c(z));
      g.get(q)?.push(k) || g.set(q, [k]);
      return k;
    };
    const link = (a, b, m) => {
      if (a == b || out(N[a]) || out(N[b])) return;
      const d = Math.hypot(N[a].x - N[b].x, N[a].z - N[b].z) * m;
      N[a].e.push([b, d]);
      N[b].e.push([a, d]);
    };
    for (const [h, w, , f] of D.ways) {
      const m = w > 8 ? 2.2 : h == 'steps' ? 1.25 : 1;
      let p = -1;
      for (let i = 0; i < f.length; i += 2) {
        if (i) {
          const x0 = f[i - 2],
            z0 = f[i - 1],
            dx = f[i] - x0,
            dz = f[i + 1] - z0,
            n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 4));
          for (let k = 1; k <= n; k++) {
            const q = at(x0 + (dx * k) / n, z0 + (dz * k) / n, w);
            link(p, q, m);
            p = q;
          }
        } else p = at(f[0], f[1], w);
      }
    }
    // 지도에서는 따로 그은 길이라도 막힌 것 없이 붙어 있으면 건너갈 수 있다
    const B = new Map(),
      b = v => Math.floor(v / 6);
    N.forEach((o, i) => {
      const k = K(b(o.x), b(o.z));
      B.get(k)?.push(i) || B.set(k, [i]);
    });
    N.forEach((o, i) => {
      for (let u = -1; u < 2; u++)
        for (let v = -1; v < 2; v++)
          for (const j of B.get(K(b(o.x) + u, b(o.z) + v)) || []) {
            if (j <= i) continue;
            const q = N[j],
              d = Math.hypot(o.x - q.x, o.z - q.z);
            if (
              d > 6 ||
              o.e.some(e => e[0] == j) ||
              (A.E.hill && Math.abs(A.T(o.x, o.z) - A.T(q.x, q.z)) > 0.3 * d + 0.15) ||
              !this.see(o.x, o.z, q.x, q.z, 0.3)
            )
              continue;
            link(i, j, o.w > 8 && q.w > 8 ? 2.2 : 1.15);
          }
    });
    // 떨어진 토막은 가장 가까운 큰길에 붙인다
    const comp = () => {
      const id = new Int32Array(N.length).fill(-1),
        S = [];
      for (let i = 0; i < N.length; i++) {
        if (id[i] >= 0) continue;
        const q = [i];
        id[i] = S.length;
        for (let k = 0; k < q.length; k++)
          for (const [j] of N[q[k]].e)
            if (id[j] < 0) {
              id[j] = S.length;
              q.push(j);
            }
        S.push(q);
      }
      return S.sort((a, b) => b.length - a.length);
    };
    const S = comp();
    for (let k = 1; k < S.length; k++) {
      if (out(N[S[k][0]])) continue;
      let b = null,
        bd = 16;
      for (const i of S[k])
        for (const j of S[0]) {
          const d = Math.hypot(N[i].x - N[j].x, N[i].z - N[j].z);
          if (d < bd && this.see(N[i].x, N[i].z, N[j].x, N[j].z)) {
            bd = d;
            b = [i, j];
          }
        }
      if (b) {
        link(...b, 1.4);
        S[0].push(...S[k]);
      }
    }
    this.main = new Set(S[0]);
    // 건물 뒤에 숨은 가게는 지나갈 만한 틈을 따라 길목까지 뒷길을 낸다
    for (const s of A.all) {
      if (Math.hypot(s.fx, s.fz) > D.R - 10.6) continue;
      const b = this.near(s.fx, s.fz),
        q = N[b];
      if (b >= 0 && Math.hypot(q.x - s.fx, q.z - s.fz) < 16 && this.see(s.fx, s.fz, q.x, q.z, 0.3)) continue;
      const L = this.back(s.fx, s.fz, D.R - 11);
      s.cut = !L;
      s.bk = 1;
      if (!L) continue;
      let p = L.to;
      for (const [x, z] of L) {
        const k = N.length;
        N.push({ x, z, w: 1.2, e: [], s: [] });
        this.main.add(k);
        link(p, k, 1.3);
        p = k;
      }
    }
    // 마디마다 가까운 가게를 적어 둔다
    for (const s of A.all) {
      if (s.cut) {
        s.nd = -1;
        continue;
      }
      const b = this.near(s.fx, s.fz),
        d = Math.hypot(N[b].x - s.fx, N[b].z - s.fz);
      s.nd = d < 16 && Math.hypot(s.fx, s.fz) < D.R - 10.6 ? b : -1;
      if (d < 9 && s.n) N[b].s.push(s);
    }
  }
  see(ax, az, bx, bz, w = 0) {
    if (this.A.E?.cross(ax, az, bx, bz)) return false;
    const dx = bx - ax,
      dz = bz - az,
      d = Math.hypot(dx, dz) || 1,
      n = Math.ceil(d / 0.6);
    for (const o of w ? [-w, w] : [0])
      for (let i = 1; i < n; i++)
        if (this.A.hit(ax + (dx * i) / n - (dz / d) * o, az + (dz * i) / n + (dx / d) * o)) return false;
    return true;
  }
  // 어깨가 안 걸리는 자리인지
  free(x, z, r = 0.44) {
    if (this.A.hit(x, z)) return false;
    for (let i = 0; i < 8; i++)
      if (this.A.hit(x + Math.cos(i * 0.7854) * r, z + Math.sin(i * 0.7854) * r)) return false;
    return true;
  }
  // 반 걸음 칸으로 번져 가며 가장 가까운 길목을 찾는다. 길목 쪽부터 가게까지의 꺾이는 점을 돌려준다
  back(x0, z0, R, h = 0.4, lim = 34) {
    const M = Math.ceil(lim / h),
      W = M * 2 + 1,
      P = new Int32Array(W * W).fill(-2),
      X = k => x0 + ((k % W) - M) * h,
      Z = k => z0 + (((k / W) | 0) - M) * h,
      s = M * W + M,
      Q = [s];
    P[s] = -1;
    for (let i = 0; i < Q.length; i++) {
      const k = Q[i],
        x = X(k),
        z = Z(k);
      if (i % 5 == 0 || i < 9) {
        let b = -1,
          bd = 9;
        for (const j of this.main) {
          const q = this.n[j],
            d = (q.x - x) ** 2 + (q.z - z) ** 2;
          if (d < bd && this.see(x, z, q.x, q.z, 0.36)) {
            bd = d;
            b = j;
          }
        }
        if (b >= 0) {
          const T = [];
          for (let c = k; c >= 0; c = P[c]) T.push([X(c), Z(c)]);
          const L = [T[0]];
          let a = 0;
          while (a < T.length - 1) {
            let e = a + 1;
            for (let c = Math.min(T.length - 1, a + 30); c > a + 1; c--)
              if (this.see(...T[a], ...T[c], 0.4)) {
                e = c;
                break;
              }
            L.push(T[e]);
            a = e;
          }
          L.to = b;
          return L;
        }
      }
      const cx = k % W,
        cz = (k / W) | 0;
      for (const [u, v] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const a = cx + u,
          b = cz + v;
        if (a < 0 || b < 0 || a >= W || b >= W) continue;
        const j = b * W + a;
        if (P[j] != -2) continue;
        P[j] = -3;
        const x1 = X(j),
          z1 = Z(j);
        if (Math.hypot(x1, z1) > R || !this.free(x1, z1)) continue;
        P[j] = k;
        Q.push(j);
      }
    }
    return null;
  }
  // 벽 너머 마디를 잡지 않게, 가까운 것부터 보이는지 확인한다
  near(x, z) {
    const L = [];
    for (const i of this.main) {
      const q = this.n[i],
        d = (q.x - x) ** 2 + (q.z - z) ** 2;
      if (L.length < 14 || d < L[L.length - 1][0]) {
        L.push([d, i]);
        L.sort((a, b) => a[0] - b[0]);
        if (L.length > 14) L.pop();
      }
    }
    for (const [d, i] of L) if (d < 3 || this.see(x, z, this.n[i].x, this.n[i].z)) return i;
    return L[0]?.[1] ?? -1;
  }
  // 한 마디에서 모든 마디까지의 거리
  field(a) {
    const N = this.n,
      D = new Float64Array(N.length).fill(1e9),
      P = new Int32Array(N.length).fill(-1),
      H = [[0, a]];
    D[a] = 0;
    while (H.length) {
      const [d, i] = H[0],
        l = H.pop();
      if (H.length) {
        let k = 0;
        H[0] = l;
        for (;;) {
          let c = k * 2 + 1;
          if (c >= H.length) break;
          if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++;
          if (H[c][0] >= H[k][0]) break;
          [H[c], H[k]] = [H[k], H[c]];
          k = c;
        }
      }
      if (d > D[i]) continue;
      for (const [j, w] of N[i].e) {
        const q = d + w;
        if (q < D[j]) {
          D[j] = q;
          P[j] = i;
          let k = H.push([q, j]) - 1;
          while (k) {
            const u = (k - 1) >> 1;
            if (H[u][0] <= H[k][0]) break;
            [H[u], H[k]] = [H[k], H[u]];
            k = u;
          }
        }
      }
    }
    return { D, P, a };
  }
  path(ax, az, bx, bz) {
    const b = this.near(bx, bz),
      a = this.near(ax, az);
    if (a < 0 || b < 0) return null;
    const f = this.field(b);
    if (f.D[a] > 1e8) return null;
    const L = [];
    for (let i = a; i >= 0; i = f.P[i]) L.push([this.n[i].x, this.n[i].z, this.n[i].w]);
    L.len = f.D[a] + Math.hypot(this.n[a].x - ax, this.n[a].z - az) + Math.hypot(this.n[b].x - bx, this.n[b].z - bz);
    return L;
  }
  // 지금 자리에서 막히지 않고 바로 보이는 가장 먼 길목
  aim(L, x, z, tx, tz) {
    if (Math.hypot(tx - x, tz - z) < 16 && this.see(x, z, tx, tz, 0.3)) return [tx, tz];
    let b = -1,
      n = Math.min(L.length, 9);
    for (let i = 0; i < n; i++)
      if (Math.hypot(L[i][0] - x, L[i][1] - z) < 26 && this.see(x, z, L[i][0], L[i][1], 0.34)) b = i;
    if (b < 0) b = 0;
    while (b < L.length && Math.hypot(L[b][0] - x, L[b][1] - z) < 1.6) b++;
    return L[b] || [tx, tz];
  }
}
