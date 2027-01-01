/** Pista fechada definida por pontos; amostras regulares dão posição, direção e largura. */

export interface ControlPoint { x: number; z: number; y?: number; w?: number; fall?: boolean }
export interface Ramp { s: number; d: number; w: number; len: number; h: number }
export interface Pad { s: number; d: number; w: number; len: number }
export interface Spot { s: number; d: number }
export interface Box extends Spot { double?: boolean }
export interface TrackDef {
  name: string;
  points: ControlPoint[];
  /** Frações da volta (0 a 1) convertidas em distância ao construir. */
  ramps: (Omit<Ramp, 's'> & { at: number })[];
  pads: (Omit<Pad, 's'> & { at: number })[];
  boxes: { at: number; d: number[]; double?: number[] }[];
  coins: { at: number; d: number; n: number; gap: number }[];
}

export interface Sample { x: number; y: number; z: number; tx: number; tz: number; heading: number; w: number; fall: boolean; curve: number }
export interface Projection { i: number; s: number; d: number; y: number; w: number; fall: boolean }

const STEP = 40;
export const VERGE = 170;

export class Track {
  readonly name: string;
  readonly samples: Sample[] = [];
  readonly length: number;
  readonly step: number;
  readonly ramps: Ramp[];
  readonly pads: Pad[];
  readonly boxes: Box[] = [];
  readonly coins: Spot[] = [];

  constructor(def: TrackDef) {
    this.name = def.name;
    const fine = curve(def.points);
    let total = 0;
    const acc = fine.map((p, i) => {
      if (i) total += Math.hypot(p.x - fine[i - 1]!.x, p.z - fine[i - 1]!.z);
      return total;
    });
    total += Math.hypot(fine[0]!.x - fine.at(-1)!.x, fine[0]!.z - fine.at(-1)!.z);
    const n = Math.round(total / STEP);
    this.step = total / n;
    this.length = total;
    let j = 0;
    for (let i = 0; i < n; i++) {
      const at = i * this.step;
      while (j + 1 < acc.length && acc[j + 1]! < at) j++;
      const a = fine[j]!, b = fine[(j + 1) % fine.length]!;
      const end = j + 1 < acc.length ? acc[j + 1]! : total;
      const k = end > acc[j]! ? (at - acc[j]!) / (end - acc[j]!) : 0;
      const mix = (u: number, v: number) => u + (v - u) * k;
      this.samples.push({ x: mix(a.x, b.x), y: mix(a.y, b.y), z: mix(a.z, b.z), w: mix(a.w, b.w), fall: a.fall, tx: 0, tz: 0, heading: 0, curve: 0 });
    }
    for (let i = 0; i < n; i++) {
      const p = this.at(i - 1), q = this.at(i + 1), s = this.at(i);
      const len = Math.hypot(q.x - p.x, q.z - p.z);
      s.tx = (q.x - p.x) / len;
      s.tz = (q.z - p.z) / len;
      s.heading = Math.atan2(s.tx, s.tz);
    }
    for (let i = 0; i < n; i++) this.at(i).curve = wrapAngle(this.at(i + 2).heading - this.at(i - 2).heading) / (4 * this.step);

    const s = (at: number) => at * total;
    this.ramps = def.ramps.map(({ at, ...r }) => ({ ...r, s: s(at) }));
    this.pads = def.pads.map(({ at, ...p }) => ({ ...p, s: s(at) }));
    for (const row of def.boxes) for (const d of row.d) this.boxes.push({ s: s(row.at), d, double: row.double?.includes(d) });
    for (const c of def.coins) for (let k = 0; k < c.n; k++) this.coins.push({ s: this.wrap(s(c.at) + k * c.gap), d: c.d });
  }

  at(i: number): Sample {
    const n = this.samples.length;
    return this.samples[((i % n) + n) % n]!;
  }

  wrap(s: number): number {
    return ((s % this.length) + this.length) % this.length;
  }

  /** Diferença com sinal entre duas distâncias na volta. */
  delta(from: number, to: number): number {
    const d = this.wrap(to - from);
    return d > this.length / 2 ? d - this.length : d;
  }

  /** Projeta um ponto na pista procurando perto da última amostra conhecida. */
  project(x: number, z: number, hint: number, out: Projection, reach = 5): Projection {
    let best = hint, bestD = Infinity;
    for (let i = hint - reach; i <= hint + reach; i++) {
      const p = this.at(i);
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    const p = this.at(best);
    const along = (x - p.x) * p.tx + (z - p.z) * p.tz;
    const k = Math.max(-1, Math.min(1, along / this.step));
    const q = this.at(best + (k < 0 ? -1 : 1));
    const t = Math.abs(k);
    const n = this.samples.length;
    out.i = ((best % n) + n) % n;
    out.s = this.wrap(out.i * this.step + along);
    out.d = (x - p.x) * p.tz - (z - p.z) * p.tx;
    out.y = p.y + (q.y - p.y) * t;
    out.w = p.w + (q.w - p.w) * t;
    out.fall = p.fall;
    return out;
  }

  /** Ponto do mundo a uma distância s e deslocamento lateral d (positivo = esquerda de quem dirige). */
  place(s: number, d: number): { x: number; y: number; z: number; heading: number; i: number } {
    const f = this.wrap(s) / this.step;
    const i = Math.floor(f), k = f - i;
    const a = this.at(i), b = this.at(i + 1);
    const tx = a.tx + (b.tx - a.tx) * k, tz = a.tz + (b.tz - a.tz) * k;
    return {
      x: a.x + (b.x - a.x) * k + tz * d,
      y: a.y + (b.y - a.y) * k,
      z: a.z + (b.z - a.z) * k - tx * d,
      heading: Math.atan2(tx, tz),
      i: i % this.samples.length,
    };
  }

  rampHeight(s: number, d: number): number {
    for (const r of this.ramps) {
      const a = this.delta(r.s, s);
      if (a >= 0 && a <= r.len && Math.abs(d - r.d) <= r.w / 2) return (r.h * a) / r.len;
    }
    return 0;
  }
}

export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Catmull-Rom centrípeta fechada. */
function curve(points: ControlPoint[]): Required<ControlPoint>[] {
  const P = points.map((p) => ({ x: p.x, z: p.z, y: p.y ?? 0, w: p.w ?? 300, fall: p.fall ?? false }));
  const out: Required<ControlPoint>[] = [];
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [P[(i + n - 1) % n]!, P[i]!, P[(i + 1) % n]!, P[(i + 2) % n]!];
    const gap = (p: typeof a, q: typeof a) => Math.sqrt(Math.hypot(q.x - p.x, q.z - p.z));
    const t1 = gap(a, b), t2 = t1 + gap(b, c), t3 = t2 + gap(c, d);
    for (let k = 0; k < 24; k++) {
      const t = t1 + ((t2 - t1) * k) / 24;
      const f = (key: 'x' | 'z') => {
        const lerp = (u: number, v: number, ta: number, tb: number) => ((tb - t) * u + (t - ta) * v) / (tb - ta);
        const A1 = lerp(a[key], b[key], 0, t1), A2 = lerp(b[key], c[key], t1, t2), A3 = lerp(c[key], d[key], t2, t3);
        return lerp(lerp(A1, A2, 0, t2), lerp(A2, A3, t1, t3), t1, t2);
      };
      const e = (1 - Math.cos((Math.PI * k) / 24)) / 2;
      out.push({ x: f('x'), z: f('z'), y: b.y + (c.y - b.y) * e, w: b.w + (c.w - b.w) * e, fall: b.fall });
    }
  }
  return out;
}

/**
 * Vale dos Girassóis. O ritmo segue o de um circuito de campo clássico do gênero (Wii Moo Moo Meadows,
 * descrito na Mario Wiki): reta curta, curva longa, zigue-zague, rampa, área aberta e curva final.
 * Traçado, medidas, ponte, nome e visual são próprios. Volta de cerca de 40 s.
 */
const at = (x: number, up: number, y = 0, extra: Partial<ControlPoint> = {}): ControlPoint => ({ x: x * 68, z: -up * 68, y, ...extra });
export const SUNFLOWER: TrackDef = {
  name: 'Vale dos Girassóis',
  points: [
    at(0, 0, 0, { w: 320 }), at(22, 0, 0, { w: 320 }), at(36, 4, 20), at(46, 15, 60), at(46, 28, 100),
    at(38, 39, 110), at(25, 41, 90), at(14, 35, 60), at(4, 37, 40), at(-5, 45, 40, { w: 270, fall: true }), at(-16, 45, 40, { w: 270 }),
    at(-26, 50, 60), at(-31, 60, 90), at(-41, 66, 90), at(-52, 60, 70, { w: 340 }), at(-54, 46, 40, { w: 420 }),
    at(-51, 32, 20, { w: 420 }), at(-50, 18, 10, { w: 360 }), at(-41, 5, 0), at(-24, 0, 0, { w: 320 }),
  ],
  ramps: [{ at: 0.545, d: 0, w: 200, len: 130, h: 42 }],
  pads: [
    { at: 0.335, d: 70, w: 70, len: 110 }, { at: 0.72, d: -110, w: 70, len: 110 }, { at: 0.93, d: 90, w: 70, len: 110 },
  ],
  boxes: [
    { at: 0.13, d: [-105, -52, 0, 52, 105] },
    { at: 0.47, d: [-90, -45, 0, 45, 90], double: [0] },
    { at: 0.79, d: [-130, -65, 0, 65, 130] },
  ],
  coins: [
    { at: 0.05, d: 0, n: 4, gap: 70 }, { at: 0.2, d: 90, n: 4, gap: 70 }, { at: 0.3, d: -60, n: 3, gap: 70 },
    { at: 0.4, d: 0, n: 3, gap: 80 }, { at: 0.63, d: 80, n: 4, gap: 70 }, { at: 0.86, d: 60, n: 4, gap: 70 },
  ],
};
