import type { ControlPoint, TrackDef } from '../track.ts';

/**
 * Vale dos Girassóis. O ritmo segue o de um circuito de campo clássico do gênero (Wii Moo Moo Meadows,
 * descrito na Mario Wiki): reta curta, curva longa, zigue-zague, rampa, área aberta e curva final.
 * Traçado, medidas, ponte, nome e visual são próprios. Volta de cerca de 40 s.
 */
const at = (x: number, up: number, y = 0, extra: Partial<ControlPoint> = {}): ControlPoint => ({ x: x * 68, z: -up * 68, y, ...extra });
export const SUNFLOWER: TrackDef = {
  name: 'Vale dos Girassóis',
  theme: 'campo',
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
