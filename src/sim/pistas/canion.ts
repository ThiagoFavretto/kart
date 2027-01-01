import type { ControlPoint, TrackDef } from '../track.ts';

/**
 * Cânion das Cachoeiras. Junta os elementos das pistas grandes lidas em F43: caminho dividido, trecho que passa por cima
 * da largada, voo de asa, lago com trecho submerso, atalho de areia e salto. Traçado, medidas e nome são próprios.
 */
const at = (x: number, up: number, y = 0, extra: Partial<ControlPoint> = {}): ControlPoint => ({ x: x * 68, z: -up * 68, y, ...extra });
export const CANYON: TrackDef = {
  name: 'Cânion das Cachoeiras',
  theme: 'canion',
  byPoint: true,
  water: -60,
  points: [
    /* 0 */ at(0, 0, 0, { w: 340 }), at(22, 0, 0, { w: 340 }), at(40, 4, 10), at(53, 16, 50),
    /* 4 */ at(55, 32, 110), at(48, 46, 170, { w: 340 }), at(36, 55, 230), at(19, 58, 280),
    /* 8 */ at(2, 53, 320, { w: 340 }), at(-5, 39, 350), at(-3, 26, 370, { w: 280, deck: true }), at(7, 13, 390, { w: 280, deck: true }),
    /* 12 */ at(14, -4, 400, { w: 280, deck: true }), at(13, -20, 410, { w: 320 }), at(3, -33, 420, { w: 380 }), at(-12, -40, 420, { w: 900, air: true }),
    /* 16 */ at(-46, -46, -250, { w: 620 }), at(-62, -46, -270, { w: 420 }), at(-77, -38, -280), at(-83, -23, -270),
    /* 20 */ at(-76, -9, -240), at(-63, -1, -150, { w: 340 }), at(-50, 1, -10), at(-30, 0, 0, { w: 340 }),
  ],
  branches: [
    { from: 4.75, to: 9, points: [at(42, 43, 190, { w: 220 }), at(33, 35, 220, { w: 210 }), at(22, 36, 250, { w: 200 }), at(13, 44, 300, { w: 210 })] },
    { from: 16.55, to: 20.5, rough: true, points: [at(-62, -42, -262, { w: 260 }), at(-67, -33, -255, { w: 240, rough: true }), at(-67, -20, -240, { w: 260 })] },
  ],
  ramps: [
    { at: 7.1, d: -60, w: 150, len: 120, h: 38 },
    { at: 14.82, d: 0, w: 380, len: 170, h: 55, glide: true },
    { at: 21.9, d: 0, w: 220, len: 130, h: 42 },
  ],
  pads: [
    { at: 2.4, d: 80, w: 80, len: 110 }, { at: 6.1, d: 90, w: 80, len: 110 }, { at: 14.45, d: 0, w: 120, len: 110 },
    { at: 18.5, d: -90, w: 80, len: 110 }, { at: 23.2, d: 90, w: 80, len: 110 },
  ],
  boxes: [
    { at: 1.55, d: [-110, -55, 0, 55, 110], double: [0] },
    { at: 7.6, d: [-100, -50, 0, 50, 100] }, { at: 7, b: 1, d: [-45, 45], double: [45] },
    { at: 13.3, d: [-100, -50, 0, 50, 100] },
    { at: 18.9, d: [-110, -55, 0, 55, 110], double: [-55] },
    { at: 22.7, d: [-110, -55, 0, 55, 110] },
  ],
  coins: [
    { at: 0.6, d: 0, n: 4, gap: 70 }, { at: 3.2, d: 80, n: 5, gap: 70 }, { at: 5.6, d: -80, n: 5, gap: 70 }, { at: 6.2, b: 1, d: 0, n: 5, gap: 60 },
    { at: 9.3, d: 60, n: 4, gap: 70 }, { at: 11, d: 0, n: 5, gap: 70 }, { at: 16.3, d: 0, n: 5, gap: 70 }, { at: 19.4, d: 70, n: 5, gap: 70 },
    { at: 18.6, b: 2, d: 0, n: 4, gap: 70 }, { at: 23.5, d: -60, n: 5, gap: 70 },
  ],
};
