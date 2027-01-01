import type { HitKind } from './constants.ts';

/**
 * Perigos da pista. Tudo depende só do quadro `t` da corrida, então cada navegador e o servidor calculam o mesmo.
 * Medidas em unidades e tempos em quadros: decisão nossa (spec 15).
 */
interface Base { at: number; d: number; b?: number; /** Quadros de um ciclo. */ period: number; /** Início do ciclo, de 0 a 1. */ phase?: number }
export type HazardDef = Base & (
  | { kind: 'press'; w: number; len: number }
  | { kind: 'slab'; w: number; len: number }
  | { kind: 'geyser'; r: number }
  | { kind: 'bar'; arm: number; arms: number }
  /** Vai de `at` até `to`, balançando `sway` para os lados. */
  | { kind: 'roll'; to: number; r: number; sway: number }
  /** Cai em um ponto novo a cada ciclo, entre `at` e `to`, até `sway` de `d`. */
  | { kind: 'rain'; to: number; r: number; sway: number }
);
export type Hazard = HazardDef & { id: number; s: number; /** Distância com sinal até `to`. */ span: number };
export type HazardKind = Hazard['kind'];

/** O que ocupa a pista agora. `y` e `top` são alturas sobre o asfalto. */
export interface Body { s: number; d: number; rs: number; rd: number; y: number; top: number; hit?: HitKind; solid?: boolean; round?: boolean }
/** Estado para desenhar e ouvir: `n` é o quadro do ciclo, `cycle` o número dele. */
export interface Pose { n: number; cycle: number; y: number; warn: number; active: boolean }

export const PRESS = { high: 170, warn: 34, fall: 13, down: 62, rise: 90 };
export const SLAB = { high: 80, warn: 40, pop: 9, up: 60, sink: 70, jump: 7 };
export const GEYSER = { warn: 60, active: 80, high: 200 };
export const RAIN = { warn: 85, active: 65, high: 1500 };
export const ROLL = { speed: 5.2 };
/** Distância entre as bolas de fogo da barra. */
export const BALL = 30;
const POST = 20;

const mod = (a: number, n: number) => ((a % n) + n) % n;
const smooth = (u: number) => u * u * (3 - 2 * u);
/** Sorteio que só depende do perigo e do ciclo. */
const lot = (id: number, cycle: number, k: number) => {
  let r = Math.imul((id + 1) * 374761393 + cycle * 668265263 + k * 1274126177, 1103515245);
  r = Math.imul(r ^ (r >>> 13), 1274126177);
  return ((r ^ (r >>> 16)) >>> 0) / 4294967296;
};

export function pose(h: Hazard, t: number): Pose {
  const at = t + (h.phase ?? 0) * h.period, n = mod(at, h.period), cycle = Math.floor(at / h.period), left = h.period - n;
  const out: Pose = { n, cycle, y: 0, warn: 0, active: false };
  if (h.kind === 'press') {
    // Cai no quadro zero do ciclo, fica, sobe e espera lá em cima.
    if (n < PRESS.down) out.active = true;
    else if (n < PRESS.down + PRESS.rise) out.y = PRESS.high * smooth((n - PRESS.down) / PRESS.rise);
    else { out.y = left < PRESS.fall ? PRESS.high * (1 - (1 - left / PRESS.fall) ** 2) : PRESS.high; out.warn = left < PRESS.warn ? 1 - left / PRESS.warn : 0; }
  } else if (h.kind === 'slab') {
    if (n < SLAB.pop) { out.y = (SLAB.high * n) / SLAB.pop; out.active = true; } else if (n < SLAB.pop + SLAB.up) out.y = SLAB.high;
    else if (n < SLAB.pop + SLAB.up + SLAB.sink) out.y = SLAB.high * (1 - smooth((n - SLAB.pop - SLAB.up) / SLAB.sink));
    else out.warn = left < SLAB.warn ? 1 - left / SLAB.warn : 0;
  } else if (h.kind === 'geyser') {
    out.active = n < GEYSER.active;
    out.y = out.active ? GEYSER.high * Math.min(1, n / 8, (GEYSER.active - n) / 14) : 0;
    out.warn = left < GEYSER.warn ? 1 - left / GEYSER.warn : 0;
  } else if (h.kind === 'rain') {
    out.active = n < RAIN.active;
    out.warn = left < RAIN.warn ? 1 - left / RAIN.warn : 0;
    out.y = out.active ? 0 : RAIN.high * Math.min(1, left / RAIN.warn);
  } else if (h.kind === 'roll') out.active = n < Math.abs(h.span) / ROLL.speed;
  else out.active = true;
  return out;
}

/** Onde cai a chuva de lava: o ponto do próximo golpe aparece antes, com a sombra. */
export function spotOf(h: Hazard, p: Pose): { s: number; d: number } {
  if (h.kind === 'rain') { const c = p.active ? p.cycle : p.cycle + 1; return { s: h.s + h.span * lot(h.id, c, 0), d: h.d + h.sway * (lot(h.id, c, 1) * 2 - 1) }; }
  if (h.kind === 'roll') { const gone = p.n * ROLL.speed; return { s: h.s + Math.sign(h.span) * gone, d: h.d + h.sway * Math.sin(gone / 260 + h.id) }; }
  return { s: h.s, d: h.d };
}
export const barAngle = (h: Hazard, t: number, arm: number) => 2 * Math.PI * (t / h.period + (h.phase ?? 0) + arm / (h as Extract<Hazard, { kind: 'bar' }>).arms);

export function bodies(h: Hazard, t: number): Body[] {
  const p = pose(h, t), at = spotOf(h, p);
  switch (h.kind) {
    case 'press': {
      const falling = p.warn > 0 && p.y < 70;
      // Só o golpe esmaga; depois de assentada, é parede.
      return p.y < 70 || p.active ? [{ ...at, rs: h.len / 2, rd: h.w / 2, y: p.y, top: PRESS.high * 2, hit: falling || p.n < 4 ? 'crush' : undefined, solid: !falling && p.y < 40 }] : [];
    }
    case 'slab': return p.y > 14 ? [{ ...at, rs: h.len / 2, rd: h.w / 2, y: 0, top: p.y, solid: true }] : [];
    case 'geyser': return p.active && p.y > 30 ? [{ ...at, rs: h.r, rd: h.r, y: 0, top: p.y, hit: 'fire' }] : [];
    case 'rain': return p.active ? [{ ...at, rs: h.r, rd: h.r, y: 0, top: 60, hit: p.n < 6 ? 'blast' : 'fire' }] : [];
    case 'roll': return p.active ? [{ ...at, rs: h.r * 0.8, rd: h.r * 0.8, y: 0, top: h.r * 1.8, hit: 'crush' }] : [];
    case 'bar': {
      const out: Body[] = [{ ...at, rs: POST, rd: POST, y: 0, top: 70, solid: true, round: true }];
      for (let a = 0; a < h.arms; a++) {
        const w = barAngle(h, t, a);
        for (let r = POST + BALL; r <= h.arm; r += BALL) out.push({ s: h.s + Math.cos(w) * r, d: h.d + Math.sin(w) * r, rs: 12, rd: 12, y: 0, top: 36, hit: 'fire' });
      }
      return out;
    }
  }
}
