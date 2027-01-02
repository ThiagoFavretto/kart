// Unidades do MK8: distância em unidades, tempo em quadros (60/s). Fontes: docs/fontes.md.

export const FPS = 60;
export const LAPS = 3;
export const MAX_KARTS = 12;
export const MAX_COINS = 10;
export const KART_RADIUS = 18; // decisão nossa

/** Níveis de 1 a 20; `water` e `air` são a velocidade debaixo d'água e de asa aberta, `traction` a firmeza fora da pista. */
export interface Stats { speed: number; water: number; air: number; accel: number; weight: number; handling: number; traction: number; turbo: number }

/** Tabelas de F1, 150cc, por nível de 1 a 20. */
export const topSpeed = (lv: number, coins: number) => 7.5 + 0.025 * lv + 0.05 * Math.min(coins, MAX_COINS);
/** F1: de asa aberta a diferença entre os níveis é maior. */
export const airSpeed = (lv: number, coins: number) => 7.6 + 0.045 * lv + 0.05 * Math.min(coins, MAX_COINS);
export const accelLimit = (lv: number) => 0.03 + 0.005 * lv;
export const accelRate = (lv: number) => 0.005 + 0.0005 * lv;
export const steerRate = (lv: number) => (lv <= 10 ? 0.006 + 0.0005 * lv : 0.011 + 0.0004 * (lv - 10));
export const driftRate = (lv: number) => (lv <= 10 ? 0.014 + 0.0005 * lv : 0.019 + 0.0003 * (lv - 10));
export const massIdle = (lv: number) => 5 + lv;
export const massFull = (lv: number) => 8 + 2 * lv;
export const massBoost = (lv: number) => 30 + 15 * Math.floor((lv - 1) / 4);

const LV1 = [280, 278, 276, 274, 272, 269, 266, 263, 260, 256, 252, 248, 244, 240, 235, 230, 223, 216, 208, 200];
const LV2 = [590, 586, 582, 578, 574, 568, 562, 556, 550, 542, 534, 526, 518, 510, 500, 490, 476, 462, 446, 430];
const LV3 = [900, 894, 888, 882, 876, 867, 858, 849, 840, 828, 816, 804, 792, 780, 765, 750, 729, 708, 684, 660];
/** Limiares de carga dos três mini-turbos. */
export const turboThreshold = (lv: number, stage: 1 | 2 | 3) => (stage === 1 ? LV1 : stage === 2 ? LV2 : LV3)[lv - 1]!;
export const turboFrames = (lv: number, stage: 1 | 2 | 3) => (stage === 1 ? 20 + lv : stage === 2 ? 70 + 2 * lv : 120 + 3 * lv);
export const turboPower = (lv: number) => 1.05 + 0.005 * lv;
export const turboAccel = (lv: number) => 0.13 - 0.0005 * lv;
export const jumpFrames = (lv: number) => 15 + lv;
export const jumpPower = (lv: number) => 1.3 + 0.005 * lv;
export const jumpAccel = (lv: number) => 0.22 - 0.001 * lv;

export const CHARGE_FAST = 5; // F2
export const CHARGE_SLOW = 2; // F2
export const CHARGE_STICK = 0.5; // F2, valor do MK8 de Wii U; no Deluxe é um pouco maior
export const DRIFT_START = 0.55; // F1
export const DRIFT_KEEP = 0.5; // F1
export const GRIP_ROAD = 0.75; // F1, SlipRt
export const GRIP_DRIFT = 0.88; // decisão nossa
export const OFFROAD = 0.5; // F1, terreno médio
/** F1, SlipRt_SAND: quanto o kart escorrega fora da pista; mais tração, menos deslize. */
export const gripOff = (lv: number) => 0.925 - 0.003 * (lv - 1);

// Impulsos sem fonte numérica: decisão nossa.
export const ITEM_BOOST = { frames: 80, power: 1.35, accel: 0.15 };
export const PAD_BOOST = { frames: 55, power: 1.3, accel: 0.15 };
export const DRAFT = { near: 45, far: 170, width: 26, charge: 70, frames: 50, power: 1.12, accel: 0.08 };
/**
 * Projéteis, em unidades por quadro. Nenhuma fonte publica estes valores; a faixa vem de F27 e F28: em 200cc, cerca de
 * 1,5 vez o 150cc (uns 12), só se escapa do casco travado no alvo com impulso. Logo, travado passa de 12 e livre é mais rápido.
 */
export const SHOT = { disc: 15, hunter: 15, hunterLocked: 13, blue: 24, blueLocked: 15, fire: 14.5, lock: 420, boomerang: 16 };
/** Casco azul: distância em que derruba quem está no caminho, altura e subida por quadro no golpe final. Decisão nossa. */
export const BLUE = { touch: 42, top: 70, rise: 5 };
/** Bumerangue: quadros de ida e folga sobre a velocidade do dono na volta. Decisão nossa. */
export const BOOMERANG = { out: 42, extra: 7, life: 420 };
/** Distância a andar depois de uma caixa para poder pegar outra; separa uma fileira da seguinte. Decisão nossa. */
export const BOX_ROW = 200;
/** Itens em volta do kart: raio, giro por quadro, ângulo que cada peça cobre e distância de toque. Decisão nossa. */
export const RING = { radius: 42, spin: 0.062, cover: 1.06, reach: 56, touch: 30 };
export const FIRE_FRAMES = 10 * FPS; // F25, valor do Mario Kart 7
export const FIRE_SHOTS = 10; // F25, valor do Mario Kart 7
/** F26: morde sozinha de tempos em tempos, mais rápido com o botão, e cada mordida gasta o tempo dela. Quadros e alcance: decisão nossa. */
export const PLANT = { frames: 480, auto: 100, again: 28, cost: 24, open: 24, reach: 75, radius: 72 };
/** Por quanto tempo, e até quantos sorteios, um item conta como recente para o mesmo piloto: decisão nossa. */
export const RECENT = { frames: 25 * 60, count: 4 };
export const GOLD_FRAMES = 450;

/** Largada: F7. Quadros em relação ao "JÁ". */
export const COUNTDOWN = 240;
export const START_EARLY = -120;
export const START_LATE = -60;
export const START_BEST = 180;
export const START_WORST = 30;
export const START_POWER = 1.2; // decisão nossa
export const STALL_FRAMES = 70; // decisão nossa

export const STAR_FRAMES = 452; // F10: 7,54 s
export const STAR_POWER = 1.1; // decisão nossa
export const ROCKET_FRAMES = 260; // decisão nossa
export const ROCKET_SPEED = 13; // decisão nossa
export const INK_FRAMES = 7 * FPS; // decisão nossa
/** F37: com tinta a direção escorrega. Aderência: decisão nossa. */
export const GRIP_INK = 0.93;
export const GHOST_FRAMES = 5 * FPS; // F38, valor do Super Circuit
export const SHRINK_FRAMES = 300; // decisão nossa
export const ROLL_FRAMES = 150; // decisão nossa
export const FINISH_WAIT = 30 * FPS; // F5

export const GRAVITY = 0.18; // decisão nossa
export const HOP = 1.6; // decisão nossa
export const RAMP_JUMP = 4.2; // decisão nossa
export const COINS_LOST = 3; // F8

/** Asa (F42): salto na rampa de voo, queda máxima, quanto a queda muda por quadro e aderência. Números: decisão nossa. */
export const GLIDE = { jump: 5.2, sink: -1.75, fall: 0.07, grip: 0.9 };
/** Debaixo d'água (F41): velocidade, curva, aderência, gravidade e queda máxima. Números: decisão nossa. */
export const WATER = { speed: 0.94, turn: 0.88, grip: 0.84, gravity: 0.07, sink: -2.4 };

export type HitKind = 'disc' | 'banana' | 'blast' | 'storm' | 'wave' | 'star' | 'rocket' | 'fire' | 'plant' | 'crush';
/** F1: quadros parado e, depois, invencível. */
export const HIT: Record<HitKind, readonly [stop: number, safe: number]> = {
  disc: [90, 91], banana: [90, 90], blast: [90, 90], storm: [60, 90], wave: [65, 56], star: [60, 60], rocket: [63, 56],
  fire: [63, 56], plant: [60, 60],
  // Esmagado por pedra: decisão nossa, igual à explosão.
  crush: [90, 90],
};

export interface Driver { name: string; color: number; accent: number }
/** Personagens próprios. Os pontos de cada um ficam em pecas.ts. */
export const DRIVERS: readonly Driver[] = [
  { name: 'Pipoca', color: 0xffc93c, accent: 0xff6b35 },
  { name: 'Jabuti', color: 0x4fb477, accent: 0xf5e6a8 },
  { name: 'Lina', color: 0xff5d8f, accent: 0xffffff },
  { name: 'Faísca', color: 0x3d8bfd, accent: 0xffe066 },
  { name: 'Brasa', color: 0xe63946, accent: 0x2b2d42 },
  { name: 'Trovão', color: 0x6a4c93, accent: 0x8ac926 },
];
