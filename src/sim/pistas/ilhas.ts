import type { ControlPoint, TrackDef } from '../track.ts';

/**
 * Ilhas do Vento. Estrutura lida em F53 a F56: pista comprida com menos voltas, caminhos que se separam e correm um por cima
 * do outro, vários voos de asa com argolas, pouso perto da largada. Traçado, medidas, nome, ilhas e visual são próprios.
 */
const at = (x: number, up: number, y = 0, extra: Partial<ControlPoint> = {}): ControlPoint => ({ x: x * 68, z: -up * 68, y, ...extra });
const deck = { deck: true, w: 300 }, voo = { air: true, w: 900 };
export const ISLANDS: TrackDef = {
  name: 'Ilhas do Vento',
  theme: 'ilhas',
  byPoint: true,
  laps: 2,
  points: [
    /* 0 largada */ at(14, -50, 0, { w: 360 }), at(30, -50, 0, { w: 360 }), at(46, -46, 10), at(58, -35, 40),
    /* 4 */ at(62, -20, 80), at(55, -6, 100, { w: 340 }),
    /* 6 vila dos moinhos, por baixo */ at(38, -3, 100, { w: 330 }), at(22, -8, 90, { w: 330 }), at(6, -3, 90, { w: 330 }), at(-10, -7, 110, { w: 340 }),
    /* 10 caracol: sobe e passa por cima de si mesmo */ at(-28, -6, 150, { w: 340 }), at(-46, -3, 200), at(-58, 9, 260), at(-56, 24, 330),
    /* 14 */ at(-43, 32, 410, deck), at(-28, 27, 490, deck), at(-23, 13, 560, deck), at(-25, 0, 600, { deck: true, w: 320 }),
    /* 18 voo 1, por cima da largada */ at(-26, -14, 620, { ...voo, w: 440 }), at(-26, -32, 420, voo), at(-27, -62, 0, { w: 560 }),
    /* 21 */ at(-33, -76, -20, { w: 420 }), at(-47, -83, -40), at(-63, -79, -40), at(-73, -67, -20, { w: 340 }),
    /* 25 aqueduto */ at(-76, -51, 100, { w: 340 }), at(-71, -36, 240, deck), at(-77, -20, 330, deck), at(-71, -4, 370, { deck: true, w: 320 }),
    /* 29 voo 2, curto */ at(-73, 8, 380, { ...voo, w: 420 }), at(-77, 24, 210, { w: 520 }),
    /* 31 */ at(-75, 42, 200, { w: 360 }), at(-62, 54, 240), at(-45, 55, 300), at(-30, 48, 360),
    /* 35 */ at(-13, 46, 420), at(2, 53, 490, { w: 320 }), at(15, 54, 540, { w: 340 }),
    /* 38 voo 3, o mais longo */ at(25, 52, 570, { ...voo, w: 460 }), at(45, 42, 300, voo), at(64, 32, -10, { w: 560 }),
    /* 41 */ at(76, 20, 20, { w: 400 }), at(82, 6, 130, { w: 340 }), at(75, -8, 290, deck), at(82, -22, 380, deck),
    /* 45 */ at(82, -36, 410, { deck: true, w: 320 }),
    /* 46 voo 4 */ at(77, -48, 420, { ...voo, w: 420 }), at(64, -62, 84, { w: 560 }), at(50, -69, 60, { w: 420 }),
    /* 49 */ at(32, -71, 30), at(14, -69, 10), at(1, -63, 0, { w: 340 }), at(1, -53, 0, { w: 340 }),
  ],
  branches: [
    // Por cima da vila: cruza duas vezes o caminho de baixo e pousa de asa.
    { from: 4.3, to: 9.3, points: [at(52, -18, 130, { w: 260 }), at(41, -13, 270, { deck: true, w: 250 }), at(28, 1, 350, { deck: true, w: 250 }), at(15, -5, 370, { air: true, w: 320 }), at(1, -11, 150, { w: 360 })] },
    // Por baixo do aqueduto: gruta aberta, com molas.
    { from: 24.3, to: 30.5, points: [at(-82, -58, 0, { w: 260 }), at(-80, -42, 0, { w: 260 }), at(-70, -28, 20, { w: 260 }), at(-77, -10, 50, { w: 260 }), at(-70, 6, 110, { w: 260 }), at(-69, 18, 170, { w: 280 })] },
    // Por baixo das passarelas do leste, sem voar.
    { from: 41.2, to: 47.5, points: [at(75, 8, 30, { w: 260 }), at(80, -7, 40, { w: 260 }), at(77, -22, 50, { w: 260 }), at(84, -35, 64, { w: 260 }), at(77, -50, 82, { w: 260 })] },
    // Corta a curva da subida pelas dunas de nuvem.
    { from: 10.6, to: 13.2, rough: true, points: [at(-45, 4, 215, { w: 240, rough: true }), at(-49, 13, 250, { w: 240, rough: true })] },
  ],
  ramps: [
    { at: 2.5, d: -60, w: 150, len: 120, h: 38 },
    { at: 17.8, d: 0, w: 320, len: 170, h: 55, glide: true },
    { at: 23.5, d: 60, w: 150, len: 120, h: 38 },
    { at: 28.8, d: 0, w: 320, len: 170, h: 55, glide: true },
    { at: 33.5, d: -50, w: 160, len: 120, h: 38 },
    { at: 37.8, d: 0, w: 340, len: 170, h: 55, glide: true },
    { at: 45.8, d: 0, w: 320, len: 170, h: 55, glide: true },
  ],
  pads: [
    { at: 3.3, d: 80, w: 80, len: 110 }, { at: 17.3, d: 0, w: 120, len: 110 }, { at: 21.6, d: -90, w: 80, len: 110 }, { at: 28.3, d: 0, w: 120, len: 110 },
    { at: 31.5, d: 90, w: 80, len: 110 }, { at: 37.3, d: 0, w: 120, len: 110 }, { at: 41.3, d: -80, w: 80, len: 110 }, { at: 45.2, d: 0, w: 120, len: 110 }, { at: 49.5, d: 80, w: 80, len: 110 },
    { at: 8.1, d: -70, w: 110, len: 90, spring: true }, { at: 14.5, d: 60, w: 100, len: 90, spring: true }, { at: 26.1, b: 2, d: 0, w: 110, len: 90, spring: true }, { at: 28.2, b: 2, d: 0, w: 110, len: 90, spring: true },
    { at: 34.5, d: 70, w: 110, len: 90, spring: true }, { at: 43.7, b: 3, d: 0, w: 110, len: 90, spring: true }, { at: 45, b: 3, d: 0, w: 80, len: 110 },
  ],
  hoops: [
    { at: 18.5, d: 0, y: 720 }, { at: 19.1, d: 120, y: 525 }, { at: 19.6, d: -60, y: 275 },
    { at: 29.4, d: 0, y: 518 },
    { at: 38.4, d: 0, y: 600 }, { at: 39, d: -120, y: 400 }, { at: 39.5, d: 80, y: 235 },
    { at: 46.4, d: 0, y: 540 },
  ],
  boxes: [
    { at: 1.4, d: [-120, -60, 0, 60, 120], double: [0] },
    { at: 7.4, d: [-110, -55, 0, 55, 110] },
    { at: 10.6, d: [-110, -55, 0, 55, 110] },
    { at: 15.5, d: [-90, -45, 0, 45, 90], double: [45] },
    { at: 21.2, d: [-120, -60, 0, 60, 120] },
    { at: 26.5, d: [-90, -45, 0, 45, 90] },
    { at: 31.9, d: [-110, -55, 0, 55, 110], double: [-55] },
    { at: 36.4, d: [-100, -50, 0, 50, 100] },
    { at: 41, d: [-120, -60, 0, 60, 120], double: [60] },
    { at: 48.5, d: [-110, -55, 0, 55, 110] },
  ],
  coins: [
    { at: 0.5, d: 0, n: 4, gap: 70 }, { at: 3.6, d: -80, n: 5, gap: 70 }, { at: 8.4, d: 60, n: 4, gap: 70 }, { at: 12.3, d: -90, n: 6, gap: 70 },
    { at: 16.3, d: 0, n: 5, gap: 70 }, { at: 22.3, d: 80, n: 5, gap: 70 }, { at: 27.3, d: 0, n: 5, gap: 70 }, { at: 32.5, d: 70, n: 5, gap: 70 },
    { at: 35.3, d: -70, n: 5, gap: 70 }, { at: 42.3, d: 60, n: 4, gap: 70 }, { at: 44.2, d: 0, n: 5, gap: 70 }, { at: 50.3, d: -60, n: 4, gap: 70 },
  ],
};
