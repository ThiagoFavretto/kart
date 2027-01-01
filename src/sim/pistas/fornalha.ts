import type { ControlPoint, TrackDef } from '../track.ts';

/**
 * Vulcão Fornalha. Estrutura lida em Grumble Volcano e Bowser's Castle do 8 (F47, F48): salto logo depois da largada,
 * passarela sobre a lava que se divide, voo de asa para fora da montanha e curva longa com lava caindo do céu.
 * Traçado, medidas, nome e visual são próprios.
 */
const at = (x: number, up: number, y = 0, extra: Partial<ControlPoint> = {}): ControlPoint => ({ x: x * 68, z: -up * 68, y, ...extra });
export const FURNACE: TrackDef = {
  name: 'Vulcão Fornalha',
  theme: 'fogo',
  byPoint: true,
  lava: -70,
  points: [
    /* 0 */ at(0, 0, 0, { w: 340 }), at(20, 0, 0, { w: 340 }), at(37, -3, 10), at(50, -12, 30),
    /* 4 */ at(57, -25, 40, { w: 320, fall: true }), at(56, -40, 30, { w: 320, fall: true }), at(46, -52, 20), at(31, -56, 10),
    /* 8 */ at(17, -50, 30), at(7, -39, 80), at(-5, -32, 140), at(-18, -35, 190),
    /* 12 */ at(-27, -46, 240), at(-38, -56, 290, { w: 340 }), at(-52, -58, 310, { w: 400 }), at(-64, -54, 300, { w: 900, air: true }),
    /* 16 */ at(-86, -42, 50, { w: 560 }), at(-96, -30, 40, { w: 440 }), at(-96, -15, 40, { w: 400 }), at(-86, -4, 30, { w: 380 }),
    /* 20 */ at(-71, 1, 20, { w: 360 }), at(-48, 1, 0, { w: 340 }), at(-24, 0, 0, { w: 340 }),
  ],
  branches: [
    { from: 3.1, to: 6.75, points: [at(45, -25, 40, { w: 210, fall: true }), at(43, -38, 30, { w: 210, fall: true })] },
    { from: 16.5, to: 20.35, rough: true, points: [at(-87, -31, 40, { w: 250 }), at(-81, -21, 40, { w: 240, rough: true }), at(-73, -11, 30, { w: 260, rough: true })] },
  ],
  ramps: [
    { at: 1.75, d: 0, w: 220, len: 130, h: 42 },
    { at: 10.9, d: 70, w: 140, len: 120, h: 38 },
    { at: 14.8, d: 0, w: 400, len: 170, h: 55, glide: true },
  ],
  pads: [
    { at: 2.9, d: -90, w: 80, len: 110 }, { at: 7.4, d: 90, w: 80, len: 110 }, { at: 14.4, d: 0, w: 120, len: 110 },
    { at: 17.5, d: 130, w: 80, len: 110 }, { at: 21.3, d: -100, w: 80, len: 110 },
  ],
  boxes: [
    { at: 1.1, d: [-110, -55, 0, 55, 110] },
    { at: 7.1, d: [-100, -50, 0, 50, 100], double: [0] }, { at: 4.9, b: 1, d: [-45, 45], double: [-45] },
    { at: 13.3, d: [-100, -50, 0, 50, 100] },
    { at: 17, d: [-130, -65, 0, 65, 130], double: [65] },
    { at: 20.9, d: [-110, -55, 0, 55, 110] },
  ],
  coins: [
    { at: 0.5, d: 0, n: 4, gap: 70 }, { at: 2.4, d: 60, n: 4, gap: 70 }, { at: 4.4, d: 0, n: 5, gap: 70 }, { at: 4, b: 1, d: 0, n: 5, gap: 60 },
    { at: 8.2, d: -80, n: 5, gap: 70 }, { at: 11.6, d: 80, n: 4, gap: 70 }, { at: 16.1, d: 0, n: 4, gap: 70 }, { at: 19, d: -90, n: 5, gap: 70 },
    { at: 18.2, b: 2, d: 0, n: 4, gap: 70 }, { at: 22.1, d: 60, n: 5, gap: 70 },
  ],
  hazards: [
    // Passarela larga: barras de fogo dos dois lados, girando ao contrário.
    { kind: 'bar', at: 4.35, d: -90, arm: 90, arms: 2, period: 200 }, { kind: 'bar', at: 5.2, d: 90, arm: 90, arms: 2, period: -200, phase: 0.25 },
    // Passarela estreita: gêiseres alternados.
    { kind: 'geyser', at: 4.1, b: 1, d: 55, r: 42, period: 300 }, { kind: 'geyser', at: 4.9, b: 1, d: -55, r: 42, period: 300, phase: 0.5 }, { kind: 'geyser', at: 5.6, b: 1, d: 55, r: 42, period: 300, phase: 0.25 },
    // Garganta da subida: um par de prensas que nunca cai junto.
    { kind: 'press', at: 9.5, d: 75, w: 120, len: 120, period: 300 }, { kind: 'press', at: 9.5, d: -75, w: 120, len: 120, period: 300, phase: 0.5 },
    { kind: 'geyser', at: 12.3, d: -80, r: 48, period: 260 }, { kind: 'geyser', at: 12.7, d: 70, r: 48, period: 260, phase: 0.5 },
    // Curva longa: lava caindo em pontos sorteados.
    ...[0, 0.17, 0.33, 0.5, 0.67, 0.83].map((phase) => ({ kind: 'rain' as const, at: 17.15, to: 19.9, d: 0, sway: 150, r: 46, period: 260, phase })),
    // Reta final.
    { kind: 'bar', at: 20.55, d: 85, arm: 90, arms: 2, period: 220 },
    { kind: 'geyser', at: 21.8, d: 90, r: 48, period: 280 }, { kind: 'geyser', at: 21.95, d: -20, r: 48, period: 280, phase: 0.5 },
  ],
};
