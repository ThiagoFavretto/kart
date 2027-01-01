import type { ControlPoint, TrackDef } from '../track.ts';

/**
 * Ruínas dos Colossos. Estrutura lida em Thwomp Ruins (F49): largada ao ar livre, corredor com pedras que esmagam,
 * pedras que rolam, rota por fora e voo perto do fim. Traçado, medidas, nome, estátuas e visual são próprios.
 */
const at = (x: number, up: number, y = 0, extra: Partial<ControlPoint> = {}): ControlPoint => ({ x: x * 68, z: -up * 68, y, ...extra });
export const COLOSSI: TrackDef = {
  name: 'Ruínas dos Colossos',
  theme: 'ruinas',
  byPoint: true,
  water: -90,
  points: [
    /* 0 */ at(0, 0, 0, { w: 340 }), at(18, 0, 0, { w: 340 }), at(34, 3, 10), at(44, 14, 40),
    /* 4 */ at(42, 28, 80), at(30, 36, 110, { w: 340 }), at(14, 37, 120, { w: 340 }), at(-2, 36, 130, { w: 340 }),
    /* 8 */ at(-17, 40, 140, { w: 320 }), at(-31, 49, 170), at(-45, 51, 210, { w: 340 }), at(-58, 44, 260, { w: 340 }),
    /* 12 */ at(-64, 30, 320, { w: 340 }), at(-63, 16, 350, { w: 400 }), at(-62, 5, 340, { w: 900, air: true }), at(-62, -18, 90, { w: 560 }),
    /* 16 */ at(-57, -33, 60, { w: 420 }), at(-45, -43, 40), at(-29, -45, 20), at(-15, -39, 20),
    /* 20 */ at(-11, -27, 20), at(-20, -19, 20), at(-36, -18, 20), at(-45, -9.5, 10), at(-37, -0.5, 0), at(-17, 0, 0, { w: 340 }),
  ],
  branches: [
    { from: 4.45, to: 8.75, points: [at(28, 47, 130, { w: 250 }), at(12, 52, 150, { w: 250 }), at(-6, 51, 160, { w: 250 })] },
    { from: 17.3, to: 21.6, rough: true, points: [at(-30, -37, 30, { w: 240 }), at(-26, -28, 30, { w: 230, rough: true })] },
  ],
  ramps: [
    { at: 2.5, d: 60, w: 150, len: 120, h: 38 },
    { at: 12.85, d: 0, w: 400, len: 170, h: 55, glide: true },
    { at: 24.7, d: 0, w: 220, len: 130, h: 42 },
  ],
  pads: [
    { at: 3.3, d: 90, w: 80, len: 110 }, { at: 6.9, b: 1, d: 0, w: 90, len: 110 }, { at: 12.45, d: 0, w: 120, len: 110 }, { at: 16.6, d: 100, w: 80, len: 110 }, { at: 22.9, d: 90, w: 80, len: 110 },
  ],
  boxes: [
    { at: 1.3, d: [-110, -55, 0, 55, 110] },
    { at: 4.95, d: [-110, -55, 0, 55, 110] }, { at: 5.6, b: 1, d: [-50, 50], double: [50] },
    { at: 9.4, d: [-100, -50, 0, 50, 100], double: [-50] },
    { at: 15.7, d: [-130, -65, 0, 65, 130], double: [0] },
    { at: 21.8, d: [-100, -50, 0, 50, 100] },
  ],
  coins: [
    { at: 0.5, d: 0, n: 4, gap: 70 }, { at: 3.5, d: -70, n: 5, gap: 70 }, { at: 5.35, d: 0, n: 4, gap: 70 }, { at: 6.2, b: 1, d: 0, n: 5, gap: 60 },
    { at: 8.9, d: 70, n: 4, gap: 70 }, { at: 10.6, d: -110, n: 5, gap: 70 }, { at: 15.1, d: 0, n: 4, gap: 70 }, { at: 18, d: 80, n: 5, gap: 70 },
    { at: 19, b: 2, d: 0, n: 4, gap: 70 }, { at: 23.4, d: -60, n: 4, gap: 70 },
  ],
  hazards: [
    // Corredor: três fileiras. Em cada uma, duas prensas em tempos opostos, e a fileira do meio deslocada.
    { kind: 'press', at: 5.75, d: 82, w: 130, len: 130, period: 320 }, { kind: 'press', at: 5.75, d: -82, w: 130, len: 130, period: 320, phase: 0.5 },
    { kind: 'press', at: 6.5, d: 0, w: 150, len: 150, period: 280, phase: 0.3 },
    { kind: 'press', at: 7.2, d: 82, w: 130, len: 130, period: 320, phase: 0.6 }, { kind: 'press', at: 7.2, d: -82, w: 130, len: 130, period: 320, phase: 0.1 },
    // Por fora: lajes que saltam.
    { kind: 'slab', at: 6.4, b: 1, d: 55, w: 100, len: 110, period: 280 }, { kind: 'slab', at: 7.3, b: 1, d: -55, w: 100, len: 110, period: 280, phase: 0.5 },
    // Ladeira: pedras descem contra quem sobe.
    { kind: 'roll', at: 12.3, to: 9.9, d: 45, sway: 70, r: 58, period: 560 }, { kind: 'roll', at: 12.3, to: 9.9, d: -45, sway: 70, r: 58, period: 560, phase: 0.5 },
    // Ruínas de baixo.
    { kind: 'slab', at: 17.9, d: 60, w: 110, len: 120, period: 300 }, { kind: 'slab', at: 18.3, d: -60, w: 110, len: 120, period: 300, phase: 0.5 },
    { kind: 'press', at: 20.5, d: 0, w: 130, len: 130, period: 300 },
    { kind: 'press', at: 23.95, d: 78, w: 130, len: 130, period: 300, phase: 0.2 }, { kind: 'press', at: 23.95, d: -78, w: 130, len: 130, period: 300, phase: 0.7 },
  ],
};
