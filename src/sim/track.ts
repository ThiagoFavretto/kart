import { LAPS } from './constants.ts';
import type { Hazard, HazardDef } from './perigos.ts';

/** Pista fechada definida por pontos, com desvios opcionais; amostras regulares dão posição, direção e largura. */

export interface ControlPoint {
  x: number; z: number; y?: number; w?: number;
  /** Ponte sem proteção: quem passa da beira cai. */
  fall?: boolean;
  /** Trecho elevado com mureta junto à beira. */
  deck?: boolean;
  /** Sem chão: só passa quem vem voando de asa. */
  air?: boolean;
  /** Terreno ruim: só compensa com impulso. */
  rough?: boolean;
}
interface On { b?: number }
export interface Ramp extends On { s: number; d: number; w: number; len: number; h: number; glide?: boolean }
/** `spring`: tambor que joga o kart para cima, em vez de empurrar. */
export interface Pad extends On { s: number; d: number; w: number; len: number; spring?: boolean }
/** Argola no ar: quem passa voando por dentro ganha impulso. `y` é a altura do centro, na unidade dos pontos. */
export interface Hoop extends On { s: number; d: number; y: number }
/** Raio da argola: decisão nossa. */
export const HOOP = 130;
export interface Spot extends On { s: number; d: number }
export interface Box extends Spot { double?: boolean }
/** `rough` avisa o computador de que o desvio tem terreno ruim. Desvio que sai da pista em `from` e volta em `to`; `b`, no resto da pista, é a posição dele nesta lista, a partir de 1. */
export interface BranchDef { from: number; to: number; points: ControlPoint[]; rough?: boolean }
export type Theme = 'campo' | 'canion' | 'fogo' | 'ruinas' | 'ilhas';
export interface TrackDef {
  name: string;
  theme: Theme;
  points: ControlPoint[];
  /** Com byPoint, toda posição `at`, `from` e `to` é o número do ponto (3,5 = meio do caminho entre o 3 e o 4); sem, é a fração da volta. */
  byPoint?: boolean;
  branches?: BranchDef[];
  /** Voltas da corrida; sem isto, `LAPS`. */
  laps?: number;
  /** Altura da superfície do lago, na mesma unidade dos pontos. */
  water?: number;
  /** Altura da lava, só para o desenho: quem cai nela volta para a pista. */
  lava?: number;
  hazards?: HazardDef[];
  ramps: (Omit<Ramp, 's'> & { at: number })[];
  pads: (Omit<Pad, 's'> & { at: number })[];
  hoops?: (Omit<Hoop, 's'> & { at: number })[];
  boxes: { at: number; d: number[]; double?: number[]; b?: number }[];
  coins: { at: number; d: number; n: number; gap: number; b?: number }[];
}

export interface Sample { x: number; y: number; z: number; tx: number; tz: number; heading: number; w: number; fall: boolean; deck: boolean; air: boolean; water: boolean; rough: boolean; verge: number; curve: number }
/** `b`: 0 na pista principal, ou o número do desvio. `s` é sempre a distância equivalente na pista principal. */
export interface Projection { i: number; s: number; d: number; y: number; w: number; fall: boolean; b: number; verge: number }
/** `step`: distância entre amostras. `at`: `s` equivalente de cada amostra. `link`: amostra da outra faixa ali ao lado, ou -1. */
export interface Lane { samples: Sample[]; s0: number; s1: number; rough: boolean; step: number; at: number[]; link: number[] }

export interface Place { x: number; y: number; z: number; heading: number; i: number }

const STEP = 40;
/** Faixa de grama até a cerca; em trecho elevado, a mureta fica logo depois da beira. */
export const VERGE = 170;
const DECK_VERGE = 12;
/** Índice de amostra de um desvio = número do desvio × BASE + posição nele. */
export const BASE = 10000;

export class Track {
  readonly name: string;
  readonly theme: Theme;
  readonly water: number | null;
  readonly lava: number | null;
  readonly hazards: Hazard[];
  /** Amostras da pista principal. */
  readonly samples: Sample[];
  readonly lanes: Lane[] = [];
  readonly laps: number;
  readonly length: number;
  readonly step: number;
  readonly ramps: Ramp[];
  readonly pads: Pad[];
  readonly hoops: Hoop[];
  readonly boxes: Box[] = [];
  readonly coins: Spot[] = [];

  constructor(def: TrackDef) {
    this.name = def.name;
    this.theme = def.theme;
    this.laps = def.laps ?? LAPS;
    this.water = def.water ?? null;
    this.lava = def.lava ?? null;
    const fine = curve(def.points, true), main = this.sample(fine, true);
    this.samples = main.samples;
    this.length = main.total;
    this.step = main.step;
    this.lanes.push({ samples: main.samples, s0: 0, s1: main.total, rough: false, step: main.step, at: main.samples.map((_, i) => i * main.step), link: main.samples.map(() => -1) });
    const s = (at: number) => {
      if (!def.byPoint) return at * this.length;
      const f = at * PER_POINT, i = Math.floor(f);
      return main.acc[i % fine.length]! + (f - i) * ((main.acc[(i + 1) % fine.length]! || this.length) - main.acc[i % fine.length]!);
    };
    for (const d of def.branches ?? []) this.branch(d, s(d.from), s(d.to));

    this.ramps = def.ramps.map(({ at, ...r }) => ({ ...r, s: s(at) }));
    this.pads = def.pads.map(({ at, ...p }) => ({ ...p, s: s(at) }));
    this.hoops = (def.hoops ?? []).map(({ at, ...h }) => ({ ...h, s: s(at) }));
    for (const row of def.boxes) for (const d of row.d) this.boxes.push({ s: s(row.at), d, double: row.double?.includes(d), b: row.b });
    this.hazards = (def.hazards ?? []).map((h, id) => ({ ...h, id, s: s(h.at), span: 'to' in h ? this.delta(s(h.at), s(h.to)) : 0 }));
    for (const c of def.coins) for (let k = 0; k < c.n; k++) this.coins.push({ s: this.wrap(s(c.at) + k * c.gap), d: c.d, b: c.b });
  }

  private sample(fine: Required<ControlPoint>[], closed: boolean): { samples: Sample[]; total: number; step: number; acc: number[] } {
    let total = 0;
    const acc = fine.map((p, i) => {
      if (i) total += Math.hypot(p.x - fine[i - 1]!.x, p.z - fine[i - 1]!.z);
      return total;
    });
    if (closed) total += Math.hypot(fine[0]!.x - fine.at(-1)!.x, fine[0]!.z - fine.at(-1)!.z);
    const n = Math.round(total / STEP), step = total / n, out: Sample[] = [];
    let j = 0;
    for (let i = 0; i < n + (closed ? 0 : 1); i++) {
      const at = i * step;
      while (j + 1 < acc.length && acc[j + 1]! < at) j++;
      const a = fine[j]!, b = closed ? fine[(j + 1) % fine.length]! : fine[Math.min(j + 1, fine.length - 1)]!;
      const end = j + 1 < acc.length ? acc[j + 1]! : total;
      const k = end > acc[j]! ? (at - acc[j]!) / (end - acc[j]!) : 0;
      const mix = (u: number, v: number) => u + (v - u) * k;
      const y = mix(a.y, b.y);
      out.push({
        x: mix(a.x, b.x), y, z: mix(a.z, b.z), w: mix(a.w, b.w), fall: a.fall, deck: a.deck, air: a.air, rough: a.rough,
        water: this.water !== null && !a.air && y < this.water - 30, verge: a.fall ? 0 : a.deck ? DECK_VERGE : VERGE, tx: 0, tz: 0, heading: 0, curve: 0,
      });
    }
    const m = out.length, get = (i: number) => (closed ? out[((i % m) + m) % m]! : out[Math.max(0, Math.min(m - 1, i))]!);
    out.forEach((q, i) => {
      const p = get(i - 1), r = get(i + 1), len = Math.hypot(r.x - p.x, r.z - p.z);
      q.tx = (r.x - p.x) / len;
      q.tz = (r.z - p.z) / len;
      q.heading = Math.atan2(q.tx, q.tz);
    });
    out.forEach((q, i) => { q.curve = wrapAngle(get(i + 2).heading - get(i - 2).heading) / (4 * step); });
    return { samples: out, total, step, acc };
  }

  private branch(def: BranchDef, s0: number, s1: number): void {
    const end = (s: number): ControlPoint => { const p = this.place(s, 0), q = this.at(p.i); return { x: p.x, z: p.z, y: p.y, w: def.points[0]!.w ?? 300, deck: q.deck }; };
    // O primeiro e o último pontos só dão a direção de saída e de chegada.
    const fine = curve([end(s0 - 260), end(s0), ...def.points, end(s1), end(s1 + 260)], false);
    const { samples, step } = this.sample(fine, false);
    const main = this.lanes[0]!, b = this.lanes.length, n = main.samples.length;
    // Amostra da outra faixa mais próxima, se as duas encostam ali.
    const touch = (p: Sample, other: Sample[], i0: number, i1: number): number => {
      let best = -1, bestD = Infinity;
      for (let i = i0; i <= i1; i++) {
        const q = other[i]!, gap = Math.hypot(q.x - p.x, q.z - p.z);
        if (gap < bestD) { bestD = gap; best = i; }
      }
      const q = other[best]!;
      return bestD < (p.w + q.w) / 2 + p.verge + q.verge && Math.abs(q.y - p.y) < 60 ? best : -1;
    };
    const first = Math.max(0, Math.round(s0 / this.step) - 12), last = Math.min(n - 1, Math.round(s1 / this.step) + 12);
    const link = samples.map((p) => touch(p, main.samples, first, last));
    // Junto da pista principal, `s` é o dela; no meio, cresce por igual. Assim a troca de caminho não muda a colocação.
    const n1 = samples.length - 1, a = link.findIndex((i) => i < 0), z = link.findLastIndex((i) => i < 0);
    const side = (j: number) => { const p = samples[j]!, q = main.samples[link[j]!]!; return link[j]! * this.step + (p.x - q.x) * q.tx + (p.z - q.z) * q.tz; };
    const at: number[] = [];
    for (let j = 0; j < a; j++) at[j] = Math.max(at[j - 1] ?? 0, side(j));
    for (let j = n1; j > z; j--) at[j] = Math.min(at[j + 1] ?? Infinity, side(j));
    const from = at[a - 1] ?? s0, to = at[z + 1] ?? s1;
    for (let j = a; j <= z; j++) at[j] = from + ((to - from) * (j - a + 1)) / (z - a + 2);
    [s0, s1] = [at[0]!, at[n1]!];
    this.lanes.push({ samples, s0, s1, rough: def.rough ?? false, step, at, link });
    for (let i = first; i <= last; i++) { const j = touch(main.samples[i]!, samples, 0, samples.length - 1); if (j >= 0) main.link[i] = b * BASE + j; }
  }

  /** Amostra pelo índice; passando da ponta de um desvio, continua na pista principal. */
  at(i: number): Sample {
    const main = this.samples, n = main.length;
    if (i >= BASE / 2) {
      const b = Math.floor((i + BASE / 2) / BASE), j = i - b * BASE, l = this.lanes[b]!;
      if (j >= 0 && j < l.samples.length) return l.samples[j]!;
      i = j < 0 ? Math.round(l.s0 / this.step) + j : Math.round(l.s1 / this.step) + j - l.samples.length + 1;
    }
    return main[((i % n) + n) % n]!;
  }

  wrap(s: number): number {
    return ((s % this.length) + this.length) % this.length;
  }

  /** Diferença com sinal entre duas distâncias na volta. */
  delta(from: number, to: number): number {
    const d = this.wrap(to - from);
    return d > this.length / 2 ? d - this.length : d;
  }

  /**
   * Projeta um ponto na pista procurando perto da última amostra conhecida. Onde um desvio encosta na pista principal,
   * escolhe a faixa em que o ponto está. `y` desempata quando a busca é longa e a pista passa por cima de si mesma.
   */
  project(x: number, z: number, hint: number, out: Projection, reach = 5, y?: number): Projection {
    const b = hint >= BASE / 2 ? Math.floor((hint + BASE / 2) / BASE) : 0;
    let on = this.nearest(b, hint - b * BASE, x, z, reach, y);
    const link = this.lanes[b]!.link[on.j] ?? -1;
    if (link >= 0 || (b && (on.j === 0 || on.j === this.lanes[b]!.samples.length - 1))) {
      const c = b ? 0 : Math.floor((link + BASE / 2) / BASE);
      const from = link >= 0 ? link - c * BASE : Math.round((on.j ? this.lanes[b]!.s1 : this.lanes[b]!.s0) / this.step);
      const other = this.nearest(c, from, x, z, 9, y), here = Math.abs(on.d) - on.w / 2, there = Math.abs(other.d) - other.w / 2;
      // Além da ponta do desvio só existe a pista principal; dentro das duas, vale ela.
      const side = b ? on : other, n = this.lanes[b || c]!.samples.length - 1;
      if ((side.j === n && side.along > 0) || (side.j === 0 && side.along < 0)) return this.write(0, b ? other : on, out);
      if (b ? there <= 0 || there < here : here > 0 && there < here) { on = other; return this.write(c, on, out); }
    }
    return this.write(b, on, out);
  }
  private nearest(b: number, hint: number, x: number, z: number, reach: number, y?: number): { j: number; along: number; d: number; w: number } {
    const l = this.lanes[b]!.samples, n = l.length;
    let best = 0, bestD = Infinity;
    for (let i = hint - reach; i <= hint + reach; i++) {
      const j = b ? Math.max(0, Math.min(n - 1, i)) : ((i % n) + n) % n, p = l[j]!;
      const d = (x - p.x) ** 2 + (z - p.z) ** 2 + (y === undefined ? 0 : (2 * (y - p.y)) ** 2);
      if (d < bestD) { bestD = d; best = j; }
    }
    const p = l[best]!;
    return { j: best, along: (x - p.x) * p.tx + (z - p.z) * p.tz, d: (x - p.x) * p.tz - (z - p.z) * p.tx, w: p.w };
  }
  private write(b: number, on: { j: number; along: number; d: number }, out: Projection): Projection {
    const lane = this.lanes[b]!, l = lane.samples, n = l.length, p = l[on.j]!;
    const k = Math.max(-1, Math.min(1, on.along / this.step)), t = Math.abs(k), q = this.at(b * BASE + on.j + (k < 0 ? -1 : 1));
    out.i = b * BASE + on.j;
    out.b = b;
    out.s = b ? this.wrap(lane.at[on.j]! + k * Math.abs(lane.at[Math.max(0, Math.min(n - 1, on.j + Math.sign(k)))]! - lane.at[on.j]!)) : this.wrap(on.j * this.step + on.along);
    out.d = on.d;
    out.y = p.y + (q.y - p.y) * t;
    out.w = p.w + (q.w - p.w) * t;
    out.fall = p.fall;
    out.verge = p.verge;
    return out;
  }

  /** Ponto do mundo a uma distância s e deslocamento lateral d (positivo = esquerda de quem dirige), no desvio b se ele passar por ali. */
  place(s: number, d: number, b = 0): Place { return this.ahead(s, 0, d, b); }

  /** O mesmo, `dist` unidades percorridas adiante. */
  ahead(s: number, dist: number, d: number, b = 0): Place {
    const l = this.lanes[b] ?? this.lanes[0]!, w = this.wrap(s), n = l.samples.length - 1;
    if (b && w < l.s1 && w + dist >= l.s0) {
      let j = 0;
      while (j < n - 1 && l.at[j + 1]! <= w) j++;
      const f = w < l.s0 ? (w + dist - l.s0) / l.step : j + Math.min(1, (w - l.at[j]!) / Math.max(1e-6, l.at[j + 1]! - l.at[j]!)) + dist / l.step;
      if (f <= n) return this.point(f, d, b);
      return this.point(this.wrap(l.s1 + (f - n) * l.step) / this.step, d, 0);
    }
    return this.point(this.wrap(s + dist) / this.step, d, 0);
  }
  private point(f: number, d: number, b: number): Place {
    const j = Math.floor(f), k = f - j, i = j + b * BASE;
    const a = this.at(i), q = this.at(i + 1);
    const tx = a.tx + (q.tx - a.tx) * k, tz = a.tz + (q.tz - a.tz) * k;
    return {
      x: a.x + (q.x - a.x) * k + tz * d,
      y: a.y + (q.y - a.y) * k,
      z: a.z + (q.z - a.z) * k - tx * d,
      heading: Math.atan2(tx, tz),
      i: b ? i : i % this.samples.length,
    };
  }

  /** Rampa sob um ponto, com a altura ali. */
  rampAt(s: number, d: number, b = 0): { h: number; glide: boolean } | null {
    for (const r of this.ramps) {
      if ((r.b ?? 0) !== b) continue;
      const a = this.delta(r.s, s);
      if (a >= 0 && a <= r.len && Math.abs(d - r.d) <= r.w / 2) return { h: (r.h * a) / r.len, glide: r.glide ?? false };
    }
    return null;
  }
  rampHeight(s: number, d: number, b = 0): number { return this.rampAt(s, d, b)?.h ?? 0; }
}
/** Projeção ainda sem posição. */
export const noTrack = (i = 0): Projection => ({ i, s: 0, d: 0, y: 0, w: 300, fall: false, b: 0, verge: VERGE });

export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

const PER_POINT = 24;
/** Catmull-Rom centrípeta. Aberta, o primeiro e o último pontos só dão a direção. */
function curve(points: ControlPoint[], closed: boolean): Required<ControlPoint>[] {
  const P = points.map((p) => ({ x: p.x, z: p.z, y: p.y ?? 0, w: p.w ?? 300, fall: p.fall ?? false, deck: p.deck ?? false, air: p.air ?? false, rough: p.rough ?? false }));
  const out: Required<ControlPoint>[] = [];
  const n = P.length;
  for (let i = closed ? 0 : 1; i < (closed ? n : n - 2); i++) {
    const [a, b, c, d] = [P[(i + n - 1) % n]!, P[i]!, P[(i + 1) % n]!, P[(i + 2) % n]!];
    const gap = (p: typeof a, q: typeof a) => Math.sqrt(Math.hypot(q.x - p.x, q.z - p.z));
    const t1 = gap(a, b), t2 = t1 + gap(b, c), t3 = t2 + gap(c, d);
    for (let k = 0; k < PER_POINT; k++) {
      const t = t1 + ((t2 - t1) * k) / PER_POINT;
      const f = (key: 'x' | 'z') => {
        const lerp = (u: number, v: number, ta: number, tb: number) => ((tb - t) * u + (t - ta) * v) / (tb - ta);
        const A1 = lerp(a[key], b[key], 0, t1), A2 = lerp(b[key], c[key], t1, t2), A3 = lerp(c[key], d[key], t2, t3);
        return lerp(lerp(A1, A2, 0, t2), lerp(A2, A3, t1, t3), t1, t2);
      };
      const e = (1 - Math.cos((Math.PI * k) / PER_POINT)) / 2;
      out.push({ x: f('x'), z: f('z'), y: b.y + (c.y - b.y) * e, w: b.w + (c.w - b.w) * e, fall: b.fall, deck: b.deck, air: b.air, rough: b.rough });
    }
  }
  if (!closed) out.push(P[n - 2]!);
  return out;
}
