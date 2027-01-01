import { caixa, cap, cil, corta, elips, esfera, espelha, type F, gira, infla, inter, mistura, move, type Modelo, peca, type Peca, roda, rugas, toro, tubo, une } from '../sdf.ts';

type O = Partial<Omit<Peca, 'f' | 'cor'>>;
const g = (h: number, erro: number, o: O = {}): O => ({ rug: 0.88, h, erro, ...o });
/** Rocha em camadas: a cor muda com a altura, como no terreno do cânion. */
const camadas = (sol = 0.25): Peca['cor'] => (x, y, z, _a, ny) => {
  const t = Math.sin(y * 1.15 + Math.sin(x * 0.4) * 0.3) * 0.5 + Math.sin(y * 2.9 + Math.cos(z * 0.5) * 0.4) * 0.25;
  return ny > 0.75 ? mistura(0xd98a4e, 0xf0b070, 0.5 + t * 0.4) : mistura(0xa8482c, 0xe79a5c, 0.5 + t + sol * ny);
};
/** Estrias horizontais que a erosão deixa. */
const estria = (f: F, amp: number): F => (x, y, z) => f(x, y, z) + amp * (Math.sin(y * 1.15) + 0.5 * Math.sin(y * 2.9 + 1));

/** A origem do modelo fica 1,6 m acima do chão do kart. */
const baixa = (f: F): F => move(f, [0, -1.6, 0]);
function asa(): Peca[] {
  // Vela em arco com nervuras, presa ao kart por hastes.
  const meia = 2.05, vela: F = (x, y, z) => {
    const u = Math.min(1, Math.abs(x) / meia), cord = 0.95 * Math.sqrt(1 - u * u * 0.72), zc = z + 0.15 + u * u * 0.55, v = zc / cord;
    const alto = 2.95 - 0.62 * u * u + 0.16 * (1 - v * v) - 0.05 * Math.abs(Math.sin(u * 9.4));
    return Math.max((Math.abs(y - alto) - 0.045) * 0.75, (Math.abs(zc) - cord) * 0.8, Math.abs(x) - meia);
  };
  const cor: Peca['cor'] = (x, _y, z) => (Math.abs(x) > 1.72 || z > 0.62 - x * x * 0.14 ? 0xffc61a : Math.floor(Math.abs(x) / 0.34 + 0.5) % 2 ? 0xffffff : 0xe8354a);
  return [
    peca((x, y, z, a, ny) => (cor as (...q: number[]) => number)(x, y, z, a, ny), baixa(vela), g(0.035, 0.005, { rug: 0.55 })),
    peca(0x2b3044, baixa(espelha(une(0.02, cap([0.28, 0.9, -0.75], [0.95, 2.85, -0.1], 0.035), cap([0.28, 0.9, -0.75], [0.2, 3.02, -0.55], 0.03), cap([0.3, 0.9, 0.45], [0.95, 2.85, -0.05], 0.022)))), g(0.028, 0.006, { rug: 0.3, met: 0.7 })),
  ];
}
function helice(): Peca[] {
  const pa: F = (x, y, z) => gira(elips([0, 0.3, 0], [0.13, 0.27, 0.035]), [0, 0.6, 0], [0, 0.3, 0])(x, y, z);
  return [
    peca(0xffc61a, roda(4, 'z', pa), g(0.02, 0.004, { rug: 0.3, met: 0.5 })),
    peca(0xe8354a, une(0.02, elips([0, 0, -0.08], [0.11, 0.11, 0.17]), cil([0, 0, 0.12], 'z', 0.12, 0.07)), g(0.02, 0.004, { rug: 0.3 })),
  ];
}
function arco(): Peca[] {
  // Passagem de 17 m de vão e 9 m de altura.
  const vao: F = (x, y) => Math.hypot(x / 1.0, Math.max(0, y - 1) * 1.12) - 9.2 - 0.5 * Math.sin(Math.atan2(y, x) * 7);
  const massa = une(2.2, elips([0, 8.5, 0], [15, 7.5, 5.2]), elips([-12.2, 3, 0.4], [5.2, 8, 5.8]), elips([12.6, 3.4, -0.3], [5.6, 9, 5.6]), elips([4, 13.5, 0], [6, 3, 4]));
  const r = estria(rugas(corta(0.8, massa, vao), 0.35, 0.75), 0.16);
  return [peca(camadas(), inter(0, r, (_x, y) => -1.5 - y), g(0.34, 0.06)),
    peca((_x, y, z) => mistura(0x3e8a35, 0x8fcf4e, 0.5 + 0.5 * Math.sin(z * 3 + y)), inter(0.1, infla(r, 0.16), (x, y, z) => 13.2 + Math.sin(x * 0.9) * 0.9 + Math.sin(z * 1.7) * 0.5 - y), g(0.3, 0.06))];
}
function pilar(): Peca[] {
  const f = estria(rugas(une(1.1, cil([0, 5, 0], 'y', 6, 2.1, 0.8, 1.35), elips([0.2, 11.6, 0], [2.7, 1.5, 2.5]), elips([-0.1, 1, 0.2], [3.2, 2.2, 3]), elips([0, 7, 0], [1.9, 1.1, 1.9])), 0.22, 1.1), 0.14);
  return [peca(camadas(), f, g(0.2, 0.035))];
}
function rochedo(): Peca[] {
  return [peca(camadas(), estria(rugas(une(0.5, caixa([0, 0.9, 0], [1.5, 1.2, 1.2], 0.6), caixa([1.5, 0.3, 0.5], [0.9, 0.8, 0.9], 0.4), caixa([-0.7, 2.1, -0.2], [0.8, 0.7, 0.7], 0.35)), 0.14, 1.9), 0.06), g(0.12, 0.022))];
}
function cacto(): Peca[] {
  // Nervuras ao redor de cada haste.
  const haste = (f: F): F => (x, y, z) => f(x, y, z) + 0.025 * Math.cos(Math.atan2(z, x) * 10);
  const braco = (s: number, y: number, h: number): F => tubo([[0, y, 0], [s * 0.55, y + 0.05, 0], [s * 0.78, y + 0.35, 0.05], [s * 0.78, y + h, 0.05]], [0.17, 0.19, 0.2, 0.17]);
  return [peca((_x, y, z, _a, ny) => mistura(0x2f7d46, 0x7fc65a, 0.35 + y * 0.08 + ny * 0.3 + Math.sin(z * 30) * 0.05), une(0.08, haste(cap([0, -0.2, 0], [0, 3.1, 0], 0.32, 0.27)), braco(1, 1.3, 1.25), braco(-1, 1.75, 1.0)), g(0.06, 0.01)),
    peca(0xff6fa8, une(0, esfera([0, 3.4, 0], 0.13), esfera([0.78, 2.75, 0.05], 0.1), esfera([-0.78, 2.92, 0.05], 0.1)), g(0.035, 0.008, { rug: 0.6 }))];
}
function pinheiro(): Peca[] {
  const saia = (y: number, r: number, h: number): F => (x, yy, z) => { const a = Math.atan2(z, x), q = Math.hypot(x, z), t = (yy - y) / h; return Math.max((q - r * (1 - t) * (1 + 0.1 * Math.sin(a * 9 + y * 4))) * 0.62, y - yy + 0.16 * Math.sin(a * 9 + y * 4), yy - y - h); };
  return [peca(0x7a4a2c, cap([0, -0.3, 0], [0, 2.4, 0], 0.3, 0.2), g(0.09, 0.02)),
    peca((x, y, z, _a, ny) => mistura(0x1c6a44, 0x62b25a, 0.15 + Math.hypot(x, z) * 0.28 + ny * 0.25 - y * 0.01), une(0.08, saia(1.5, 1.9, 2.6), saia(2.9, 1.55, 2.4), saia(4.3, 1.15, 2.2), saia(5.6, 0.75, 1.8)), g(0.11, 0.02))];
}
function alga(): Peca[] {
  const fita = (a: number, h: number, r: number): F => { const [c, s] = [Math.cos(a) * r, Math.sin(a) * r]; return tubo([[c, -0.2, s], [c * 1.5 + 0.18, h * 0.35, s * 1.3], [c * 1.1 - 0.2, h * 0.7, s * 1.6 + 0.1], [c * 1.6 + 0.1, h, s * 1.5]], [0.13, 0.17, 0.13, 0.02]); };
  return [peca((_x, y) => mistura(0x1f7a4d, 0xb6e05a, y * 0.28), une(0.04, fita(0, 3.2, 0.25), fita(1.3, 2.5, 0.3), fita(2.5, 3.6, 0.22), fita(3.8, 2.2, 0.34), fita(5.1, 2.9, 0.28)), g(0.07, 0.014, { rug: 0.5 }))];
}
function coral(): Peca[] {
  const ramo = (a: number, h: number): F => { const [c, s] = [Math.cos(a), Math.sin(a)]; return une(0.05, tubo([[0, 0, 0], [c * 0.3, h * 0.4, s * 0.3], [c * 0.55, h, s * 0.55]], [0.17, 0.14, 0.12]), cap([c * 0.33, h * 0.45, s * 0.33], [c * 0.85, h * 0.8, s * 0.35], 0.1, 0.09), cap([c * 0.38, h * 0.55, s * 0.38], [c * 0.2, h * 0.95, s * 0.75], 0.09, 0.08)); };
  return [peca((_x, y) => mistura(0xffffff, 0xd8d8d8, y * 0.5), une(0.08, ramo(0.3, 1.3), ramo(1.7, 1.6), ramo(2.9, 1.2), ramo(4.1, 1.5), ramo(5.3, 1.15), elips([0, 0, 0], [0.5, 0.25, 0.5])), g(0.06, 0.011, { rug: 0.6 }))];
}
function peixe(): Peca[] {
  const corpo = une(0.06, elips([0, 0, 0.05], [0.13, 0.27, 0.48]), gira(elips([0, 0, -0.52], [0.035, 0.3, 0.17]), [0, 0, 0]), elips([0, 0.26, -0.05], [0.025, 0.13, 0.22]));
  return [peca((_x, y, z) => (Math.abs(Math.sin(z * 6.5 + 0.9)) < 0.28 && z < 0.3 ? 0xffffff : mistura(0xe0e0e0, 0xffffff, y + 0.5)), corpo, g(0.03, 0.006, { rug: 0.35 })),
    peca(0x14161f, espelha(esfera([0.1, 0.06, 0.34], 0.045)), g(0.02, 0.004, { rug: 0.1 }))];
}
/** Mureta de tronco dos trechos elevados, em módulo de 2 m. */
function mureta(): Peca[] {
  return [peca((_x, y, z) => mistura(0x8a5630, 0xc98a50, 0.4 + 0.3 * Math.sin(z * 9 + y * 3)), une(0.02, cap([0, 0.95, -1.05], [0, 0.95, 1.05], 0.11), cap([0, 0.5, -1.05], [0, 0.5, 1.05], 0.08), cap([0, -0.5, 0], [0, 1.15, 0], 0.13)), g(0.05, 0.012)),
    peca(0xf4e2b0, une(0, toro([0, 0.95, 0], 'z', 0.115, 0.035), toro([0, 0.5, 0], 'z', 0.085, 0.03)), g(0.03, 0.008))];
}
export const canion = (): Record<string, Modelo> => ({
  i_asa: { tudo: asa() }, i_helice: { tudo: helice() },
  c_arco: { tudo: arco() }, c_pilar: { tudo: pilar() }, c_rochedo: { tudo: rochedo() }, c_cacto: { tudo: cacto() }, c_pinheiro: { tudo: pinheiro() },
  c_alga: { tudo: alga() }, c_coral: { tudo: coral() }, c_peixe: { tudo: peixe() }, c_mureta: { tudo: mureta() },
});
