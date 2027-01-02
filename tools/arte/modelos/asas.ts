import { caixa, cap, cil, corta, elips, esfera, espelha, type F, gira, infla, inter, type Modelo, move, peca, type Peca, une } from '../sdf.ts';
import { MARCA as M } from '../../../src/render/art/medidas.ts';

/** Paraquedas, na ordem de ASAS em src/sim/pecas.ts. A origem do modelo fica 1,6 m acima do chão do kart. */
const baixa = (f: F): F => move(f, [0, -1.6, 0]);
const METAL = 0x2b3044;
const o = (h: number, erro: number, rug: number, met = 0) => ({ h, erro, rug, met });
const hastes = (...pts: [readonly [number, number, number], readonly [number, number, number], number][]): Peca =>
  peca(METAL, baixa(espelha(une(0.02, ...pts.map(([p, q, r]) => cap(p, q, r))))), o(0.016, 0.005, 0.3, 0.7));
/** Cada cor é uma peça recortada da mesma forma: pintar por vértice borraria a emenda. */
const recorta = (cor: number, f: F, m: F, q: ReturnType<typeof o>): Peca => peca(cor, baixa(inter(0.003, f, m)), q);

/** Balão macio em forma de nuvem, preso por cordas. */
function nuvem(): Peca[] {
  const gomos = [[0, 2.95, 0, 0.5], [0.55, 2.9, 0.02, 0.44], [1.05, 2.76, 0, 0.38], [1.5, 2.56, -0.03, 0.28], [0.28, 3.12, -0.12, 0.36], [0.82, 3.02, -0.14, 0.32]] as const;
  const corpo = une(0.1, ...gomos.map(([x, y, z, r]) => espelha(elips([x, y, z], [r, r * 0.72, r * 1.25]))));
  const fundo = inter(0.03, corpo, (x, y) => 2.72 - 0.16 * x * x - y);
  return [
    peca(0xf6f9ff, baixa(fundo), o(0.03, 0.004, 0.75)),
    peca(M.base, baixa(inter(0.01, infla(corpo, 0.02), (x, y) => Math.abs(y - 2.74 + 0.16 * x * x) - 0.045)), o(0.024, 0.005, 0.5)),
    hastes([[0.28, 0.9, -0.75], [0.5, 2.7, -0.2], 0.016], [[0.28, 0.9, -0.75], [1.2, 2.52, -0.1], 0.016], [[0.3, 0.9, 0.45], [0.5, 2.7, 0.15], 0.016]),
  ];
}
/** Guarda-chuva de gomos, com cabo no meio. */
function sombrinha(): Peca[] {
  const R = 1.42, N = 10, cupula: F = (x, y, z) => {
    const q = Math.hypot(x, z), a = Math.atan2(z, x), g = Math.abs(Math.sin((a * N) / 2));
    const casca = Math.abs(Math.hypot(q, (y - 2.1) * 1.28) - R) - 0.035 - 0.03 * g;
    return Math.max(casca * 0.75, (2.35 + 0.13 * g - y) * 0.8);
  };
  return [
    ...([[M.base, 1], [M.trim, -1]] as const).map(([cor, s]) => recorta(cor, cupula, (x, _y, z) => s * Math.sin((Math.atan2(z, x) * N) / 2) * Math.hypot(x, z) * (2 / N), o(0.03, 0.004, 0.55))),
    peca(M.extra, baixa(une(0.03, esfera([0, 3.26, 0], 0.075), cap([0, 3.2, 0], [0, 3.42, 0], 0.03, 0.012))), o(0.02, 0.004, 0.3)),
    hastes([[0.28, 0.9, -0.75], [0.03, 2.5, -0.1], 0.026], [[0.3, 0.9, 0.45], [0.03, 2.5, -0.05], 0.022], [[0, 2.45, -0.07], [0, 3.2, 0], 0.03], [[0, 2.55, -0.05], [0.95, 2.78, 0.3], 0.014], [[0, 2.55, -0.05], [0.9, 2.78, -0.5], 0.014]),
  ];
}
/** Vela em arco com nervuras. */
function delta(): Peca[] {
  const meia = 2.05, vela: F = (x, y, z) => {
    const u = Math.min(1, Math.abs(x) / meia), cord = 0.95 * Math.sqrt(1 - u * u * 0.72), zc = z + 0.15 + u * u * 0.55, v = zc / cord;
    const alto = 2.95 - 0.62 * u * u + 0.16 * (1 - v * v) - 0.05 * Math.abs(Math.sin(u * 9.4));
    return Math.max((Math.abs(y - alto) - 0.045) * 0.75, (Math.abs(zc) - cord) * 0.8, Math.abs(x) - meia);
  };
  const borda: F = (x, _y, z) => Math.min(1.72 - Math.abs(x), (0.62 - x * x * 0.14 - z) * 0.9);
  return [
    recorta(M.extra, vela, borda, o(0.03, 0.004, 0.55)),
    ...([[M.base, -1], [M.trim, 1]] as const).map(([cor, s]) => recorta(cor, vela, (x, y, z) => Math.max(-borda(x, y, z), s * Math.cos((Math.PI * x) / 0.34) * (0.34 / Math.PI)), o(0.03, 0.004, 0.55))),
    hastes([[0.28, 0.9, -0.75], [0.95, 2.85, -0.1], 0.035], [[0.28, 0.9, -0.75], [0.2, 3.02, -0.55], 0.03], [[0.3, 0.9, 0.45], [0.95, 2.85, -0.05], 0.022]),
  ];
}
/** Asa rígida de avião com uma turbina de cada lado. */
function jato(): Peca[] {
  const asa: F = (x, y, z) => {
    const u = Math.min(1, Math.abs(x) / 1.9), cord = 0.62 - 0.3 * u, zc = z + 0.15 + u * 0.6, v = Math.max(-1, Math.min(1, zc / cord));
    return Math.max((Math.abs(y - 2.72 - 0.12 * u) - 0.085 * Math.sqrt(1 - v * v * 0.9) * (1 - 0.45 * u)) * 0.7, (Math.abs(zc) - cord) * 0.85, Math.abs(x) - 1.9);
  };
  const q = o(0.022, 0.0035, 0.25), frente: F = (x, _y, z) => 0.3 - Math.abs(x) * 0.17 - z, faixa = (x: number) => Math.abs(Math.abs(x) - 1.5) - 0.1;
  const turbina = espelha(corta(0.02, cap([0.86, 2.52, 0.28], [0.86, 2.52, -0.62], 0.2, 0.14), cil([0.86, 2.52, 0.45], 'z', 0.2, 0.14, 0.02), cil([0.86, 2.52, -0.78], 'z', 0.14, 0.1, 0.02)));
  const pontas = espelha(gira(caixa([1.9, 2.98, -0.82], [0.025, 0.2, 0.2], 0.02), [0.25, 0, 0], [1.9, 2.98, -0.82]));
  return [
    recorta(M.trim, asa, frente, q), recorta(M.extra, asa, (x, y, z) => Math.max(-frente(x, y, z), faixa(x)), q), recorta(M.base, asa, (x, y, z) => Math.max(-frente(x, y, z), -faixa(x)), q),
    peca(M.trim, baixa(turbina), o(0.02, 0.004, 0.25)), peca(M.extra, baixa(pontas), o(0.018, 0.004, 0.3)),
    peca(0xffa53a, baixa(espelha(esfera([0.86, 2.52, -0.62], 0.095))), { ...o(0.022, 0.005, 0.4), luz: 0.5 }),
    peca(METAL, baixa(espelha(elips([0.86, 2.52, 0.3], [0.05, 0.05, 0.12]))), o(0.016, 0.004, 0.3, 0.8)),
    hastes([[0.28, 0.9, -0.75], [0.4, 2.68, -0.25], 0.035], [[0.3, 0.9, 0.45], [0.4, 2.68, 0], 0.028]),
  ];
}
export const asas = (): Record<string, Modelo> => Object.fromEntries([nuvem, sombrinha, delta, jato].map((f, i) => [`asa${i}`, { tudo: f() }]));
