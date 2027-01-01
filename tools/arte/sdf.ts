/** Campos de distância para esculpir modelos. Fórmulas: V1 e V2 em docs/visual.md. Metros; +z é a frente, +x a esquerda do piloto. */
export type F = (x: number, y: number, z: number) => number;
export type V = readonly [number, number, number];

const { sqrt, abs, max, min, hypot, sin, cos, PI } = Math;

export const esfera = ([a, b, c]: V, r: number): F => (x, y, z) => hypot3(x - a, y - b, z - c) - r;
const hypot3 = (x: number, y: number, z: number) => sqrt(x * x + y * y + z * z);

export const elips = ([a, b, c]: V, [rx, ry, rz]: V): F => (x, y, z) => {
  const px = x - a, py = y - b, pz = z - c;
  const k0 = hypot3(px / rx, py / ry, pz / rz), k1 = hypot3(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-9 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};

/** Cápsula de a até b, com raios diferentes nas pontas. */
export const cap = (a: V, b: V, ra: number, rb = ra): F => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = max(0, min(1, (px * bx + py * by + pz * bz) / l2));
    return hypot3(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
  };
};
/** Tubo por vários pontos, arredondado por Catmull-Rom. */
export const tubo = (pts: V[], r: number | number[], passos = 6): F => {
  const P = (i: number) => pts[max(0, min(pts.length - 1, i))]!;
  const R = (i: number) => (typeof r === 'number' ? r : r[max(0, min(r.length - 1, i))]!);
  const q: [V, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < passos; k++) q.push([cr(P(i - 1), P(i), P(i + 1), P(i + 2), k / passos), R(i) + (R(i + 1) - R(i)) * (k / passos)]);
  q.push([P(pts.length - 1), R(pts.length - 1)]);
  const segs = q.slice(1).map((b, i) => cap(q[i]![0], b[0], q[i]![1], b[1]));
  return (x, y, z) => { let d = Infinity; for (const s of segs) { const e = s(x, y, z); if (e < d) d = e; } return d; };
};
const cr = (a: V, b: V, c: V, d: V, t: number): V => [0, 1, 2].map((i) =>
  0.5 * (2 * b[i]! + (c[i]! - a[i]!) * t + (2 * a[i]! - 5 * b[i]! + 4 * c[i]! - d[i]!) * t * t + (3 * b[i]! - a[i]! - 3 * c[i]! + d[i]!) * t * t * t)) as unknown as V;

/** Caixa de cantos redondos; h são as meias-medidas. */
export const caixa = ([a, b, c]: V, [hx, hy, hz]: V, r = 0.02): F => (x, y, z) => {
  const qx = abs(x - a) - hx + r, qy = abs(y - b) - hy + r, qz = abs(z - c) - hz + r;
  return hypot3(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};
/** Cilindro de meia altura h no eixo indicado, com borda de raio r. */
export const cil = ([a, b, c]: V, eixo: 'x' | 'y' | 'z', h: number, raio: number, r = 0.015, topo = raio): F => (x, y, z) => {
  const p = [x - a, y - b, z - c] as const;
  const [u, v, w] = eixo === 'x' ? [p[1], p[2], p[0]] : eixo === 'y' ? [p[0], p[2], p[1]] : [p[0], p[1], p[2]];
  const R = raio + (topo - raio) * max(0, min(1, (w + h) / (2 * h)));
  const dr = (hypot(u, v) - R + r) * (topo === raio ? 1 : 0.9), dh = abs(w) - h + r;
  return min(max(dr, dh), 0) + hypot(max(dr, 0), max(dh, 0)) - r;
};
export const toro = ([a, b, c]: V, eixo: 'x' | 'y' | 'z', R: number, r: number): F => (x, y, z) => {
  const p = [x - a, y - b, z - c] as const;
  const [u, v, w] = eixo === 'x' ? [p[1], p[2], p[0]] : eixo === 'y' ? [p[0], p[2], p[1]] : [p[0], p[1], p[2]];
  return hypot(hypot(u, v) - R, w) - r;
};
/** Meio espaço: dentro é onde dot(p, n) < d. */
export const plano = (n: V, d: number): F => { const l = hypot3(...n); return (x, y, z) => (x * n[0] + y * n[1] + z * n[2]) / l - d; };

/** União suave: k é a espessura da fusão. */
export const une = (k: number, ...fs: F[]): F => (x, y, z) => {
  let d = fs[0]!(x, y, z);
  for (let i = 1; i < fs.length; i++) {
    const e = fs[i]!(x, y, z);
    if (k <= 0) { if (e < d) d = e; continue; }
    const h = max(k - abs(d - e), 0) / k;
    d = min(d, e) - h * h * k * 0.25;
  }
  return d;
};
export const corta = (k: number, f: F, ...gs: F[]): F => { const g = une(0, ...gs); const u = une(k, (x, y, z) => -f(x, y, z), g); return (x, y, z) => -u(x, y, z); };
export const inter = (k: number, ...fs: F[]): F => { const u = une(k, ...fs.map((f): F => (x, y, z) => -f(x, y, z))); return (x, y, z) => -u(x, y, z); };
export const infla = (f: F, r: number): F => (x, y, z) => f(x, y, z) - r;
export const casca = (f: F, t: number): F => (x, y, z) => abs(f(x, y, z)) - t;
export const espelha = (f: F): F => (x, y, z) => f(abs(x), y, z);
export const move = (f: F, [a, b, c]: V): F => (x, y, z) => f(x - a, y - b, z - c);
export const escala = (f: F, s: number | V): F => {
  if (typeof s === 'number') return (x, y, z) => f(x / s, y / s, z / s) * s;
  const m = min(...s);
  return (x, y, z) => f(x / s[0], y / s[1], z / s[2]) * m;
};
/** Gira em torno de um ponto, em radianos, na ordem x, y, z. */
export const gira = (f: F, [rx, ry, rz]: V, [a, b, c]: V = [0, 0, 0]): F => {
  const [cx, sx, cy, sy, cz, sz] = [cos(rx), sin(rx), cos(ry), sin(ry), cos(rz), sin(rz)];
  return (x, y, z) => {
    let px = x - a, py = y - b, pz = z - c, t: number;
    t = px * cz + py * sz; py = -px * sz + py * cz; px = t;
    t = px * cy - pz * sy; pz = px * sy + pz * cy; px = t;
    t = py * cx + pz * sx; pz = -py * sx + pz * cx; py = t;
    return f(px + a, py + b, pz + c);
  };
};
/** Repete n vezes em volta de um eixo; f deve estar desenhada perto do ângulo zero (eixo y: +z; eixo x: +y; eixo z: +y). */
export const roda = (n: number, eixo: 'x' | 'y' | 'z', f: F): F => {
  const passo = (2 * PI) / n;
  return (x, y, z) => {
    const [u, v] = eixo === 'y' ? [z, x] : eixo === 'x' ? [y, z] : [y, x];
    const r = hypot(u, v); let t = Math.atan2(v, u);
    t -= Math.round(t / passo) * passo;
    const a = r * cos(t), b = r * sin(t);
    return eixo === 'y' ? f(b, y, a) : eixo === 'x' ? f(x, a, b) : f(b, a, z);
  };
};
/** Ondula a superfície com ruído suave. */
export const rugas = (f: F, amp: number, freq: number, fase = 0): F => (x, y, z) =>
  (f(x, y, z) + amp * (sin(x * freq + fase) * sin(y * freq * 1.1 + fase * 2) * sin(z * freq * 0.9 + fase * 3) + 0.5 * sin(x * freq * 2.1 + 1) * sin(y * freq * 1.9 + fase) * sin(z * freq * 2.2))) * 0.8;

/** Peça: uma superfície de uma cor só, para a borda entre cores sair nítida. */
export interface Peca {
  f: F; cor: number | ((x: number, y: number, z: number, nx: number, ny: number, nz: number) => number);
  /** Rugosidade, metal e luz própria, de 0 a 1. */
  rug: number; met: number; luz: number;
  /** Tamanho do cubo de amostragem e erro aceito na redução, em metros. */
  h: number; erro: number;
}
export const peca = (cor: Peca['cor'], f: F, o: Partial<Omit<Peca, 'f' | 'cor'>> = {}): Peca => ({ f, cor, rug: 0.5, met: 0, luz: 0, h: 0.016, erro: 0.0016, ...o });
/** Faixa pintada: a própria superfície, um pouco maior, só dentro da máscara. */
export const faixa = (cor: Peca['cor'], base: F, mascara: F, o: Partial<Omit<Peca, 'f' | 'cor'>> = {}, alto = 0.005): Peca => peca(cor, inter(0.004, infla(base, alto), mascara), o);

export const mistura = (a: number, b: number, t: number) => {
  t = max(0, min(1, t));
  const c = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s;
  return c(16) | c(8) | c(0);
};
export type Modelo = Record<string, Peca[]>;
