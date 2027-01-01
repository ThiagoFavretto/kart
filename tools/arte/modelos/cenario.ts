import { caixa, cap, cil, corta, elips, esfera, espelha, type F, faixa, gira, infla, inter, mistura, type Modelo, peca, type Peca, plano, roda, rugas, toro, tubo, une, type V } from '../sdf.ts';

type O = Partial<Omit<Peca, 'f' | 'cor'>>;
const g = (h: number, erro: number, o: O = {}): O => ({ rug: 0.85, h, erro, ...o });
/** Copa em tufos: um miolo e bolas espalhadas por igual na superfície. */
const copa = (bolas: [number, number, number, number][], k = 0.16): F => {
  const fs: F[] = [];
  for (const [x, y, z, r] of bolas) {
    fs.push(elips([x, y, z], [r * 0.86, r * 0.76, r * 0.86]));
    const n = Math.round(9 + r * 5);
    for (let i = 0; i < n; i++) {
      const v = 1 - ((i + 0.5) / n) * 1.75, h = Math.sqrt(1 - v * v), a = i * 2.39996 + x * 3, q = r * (0.3 + 0.07 * Math.sin(i * 2.7 + y));
      fs.push(esfera([x + Math.cos(a) * h * r * 0.72, y + v * r * 0.64, z + Math.sin(a) * h * r * 0.72], q));
    }
  }
  return une(k, ...fs);
};
const verde = (a: number, b: number, y0: number, y1: number): Peca['cor'] => (_x, y, _z, _a, ny) => mistura(a, b, (y - y0) / (y1 - y0) * 0.75 + ny * 0.3);

function girassol(): Peca[] {
  const c: V = [0, 2.1, 0.12];
  const petala = (r: number, w: number): F => { const e = elips([0, 2.1 + r, 0.1], [w, r * 0.55, 0.035]); return e; };
  return [
    peca(0x3f9a3a, tubo([[0, 0, 0], [0.05, 0.9, -0.03], [0, 1.9, -0.05], [0, 2.1, 0.03]], [0.07, 0.055, 0.05, 0.08]), g(0.035, 0.012)),
    peca(0x56b848, une(0, gira(elips([0.34, 0.85, 0], [0.34, 0.035, 0.18]), [0, 0.3, 0.45], [0, 0.8, 0]), gira(elips([-0.34, 1.15, 0], [0.32, 0.035, 0.17]), [0, -0.4, -0.45], [0, 1.1, 0])), g(0.03, 0.01)),
    peca((x, y) => mistura(0xff9a0a, 0xffd426, (Math.hypot(x, y - 2.1) - 0.3) * 3), (x, y, z) => une(0, roda(13, 'z', (a, b, d) => petala(0.48, 0.135)(a, b + 2.1, d)))(x, y - 2.1, z), g(0.032, 0.008, { rug: 0.6 })),
    peca((x, y) => mistura(0x3b1f10, 0x8a5222, Math.hypot(x, y - 2.1) * 3), elips(c, [0.34, 0.34, 0.14]), g(0.035, 0.008)),
  ];
}
function vaca(): Peca[] {
  const corpo = une(0.25, elips([0, 1.15, 0], [0.52, 0.5, 0.85]), elips([0, 1.3, 0.75], [0.3, 0.34, 0.35]), elips([0, 1.62, 1.1], [0.3, 0.3, 0.32]));
  const o = (h = 0.035) => g(h, 0.006, { rug: 0.7 });
  return [
    peca(0xfffaf2, une(0.1, corpo, espelha(une(0, cap([0.28, 0.9, 0.5], [0.3, 0.2, 0.52], 0.15, 0.12), cap([0.28, 0.9, -0.5], [0.3, 0.2, -0.52], 0.16, 0.12)))), o()),
    faixa(0x6b4226, corpo, une(0.05, esfera([0.45, 1.3, 0.25], 0.32), esfera([-0.5, 1.15, -0.35], 0.38), esfera([0.35, 1.5, -0.6], 0.28), esfera([-0.25, 1.85, 1.0], 0.2)), o(0.03), 0.012),
    peca(0xffb3b8, une(0.05, elips([0, 1.48, 1.36], [0.24, 0.17, 0.15]), elips([0, 0.72, -0.35], [0.22, 0.16, 0.22])), o(0.03)),
    peca(0x5a3a2a, espelha(une(0, cap([0.3, 0.12, 0.52], [0.3, 0.05, 0.53], 0.135), cap([0.3, 0.12, -0.52], [0.3, 0.05, -0.53], 0.135), elips([0.09, 1.5, 1.5], [0.035, 0.03, 0.02]))), o(0.025)),
    peca(0x1b1a24, espelha(elips([0.19, 1.72, 1.32], [0.045, 0.065, 0.05])), { rug: 0.1, h: 0.018, erro: 0.003 }),
    peca(0xfff1cf, espelha(tubo([[0.14, 1.85, 1.05], [0.24, 2.0, 1.05], [0.22, 2.12, 1.1]], [0.07, 0.05, 0.01])), o(0.02)),
    peca(0x6b4226, espelha(gira(elips([0.4, 1.72, 1.02], [0.17, 0.07, 0.1]), [0, 0, -0.2], [0.3, 1.7, 1])), o(0.025)),
    peca(0xffc61a, une(0.02, elips([0, 1.18, 1.16], [0.1, 0.11, 0.1]), cil([0, 1.08, 1.16], 'y', 0.02, 0.11)), { rug: 0.25, met: 0.8, h: 0.02, erro: 0.004 }),
    peca(0xd62839, gira(toro([0, 1.35, 0.98], 'z', 0.28, 0.045), [0.7, 0, 0], [0, 1.35, 0.98]), o(0.025)),
    peca(0xfffaf2, tubo([[0, 1.45, -0.82], [0.1, 1.2, -1.05], [0.05, 0.85, -1.1]], 0.035), o(0.025)), peca(0x6b4226, elips([0.05, 0.75, -1.1], [0.08, 0.15, 0.08]), o(0.025)),
  ];
}
function celeiro(): Peca[] {
  const V1 = 0xc8402f, B = 0xfff4e0;
  const perfil: F = (x, y) => { const ax = Math.abs(x); return Math.max(ax - 5, (ax * 0.62 + y - 9.6) / 1.18, (ax * 1.9 + y - 16.1) / 2.15, -y); };
  const corpo = inter(0.1, perfil, (_x, _y, z) => Math.abs(z) - 7);
  const telha: F = inter(0.05, (x, y, z) => Math.abs(perfil(x, y, z) - 0.25) - 0.16, (_x, y) => 6.1 - y, (_x, _y, z) => Math.abs(z) - 7.5);
  const tabuas: F = (x, y, z) => corpo(x, y, z) + 0.03 * Math.max(0, Math.cos((Math.abs(x) > 4.9 ? z : x) * 7) - 0.9) * 10;
  const moldura = (c: V, w: number, h: number): F => inter(0, (x, y) => Math.abs(Math.max(Math.abs(x - c[0]) - w, Math.abs(y - c[1]) - h)) - 0.14, (_x, _y, z) => Math.abs(z - 7.05) - 0.16);
  const xis = (c: V, w: number, h: number): F => inter(0, une(0, (x, y) => Math.abs((x - c[0]) * h - (y - c[1]) * w) / Math.hypot(w, h) - 0.12, (x, y) => Math.abs((x - c[0]) * h + (y - c[1]) * w) / Math.hypot(w, h) - 0.12), (x, y, z) => Math.max(Math.abs(x - c[0]) - w, Math.abs(y - c[1]) - h, Math.abs(z - 7.05) - 0.13));
  return [
    peca(V1, tabuas, g(0.14, 0.02)), peca(0x6d7b8c, telha, g(0.12, 0.02, { rug: 0.5 })),
    peca(B, une(0, moldura([-1.25, 2.1, 0], 1.15, 2.0), moldura([1.25, 2.1, 0], 1.15, 2.0), xis([-1.25, 2.1, 0], 1.1, 1.95), xis([1.25, 2.1, 0], 1.1, 1.95), moldura([0, 6.4, 0], 0.9, 0.9)), g(0.07, 0.015)),
    peca(0x3b2a22, caixa([0, 6.4, 7.0], [0.85, 0.85, 0.08], 0.02), g(0.1, 0.02)),
    peca(0xd9dfe6, cil([8.6, 6, -2], 'y', 6, 2.3, 0.1), g(0.16, 0.012, { rug: 0.5 })),
    peca(0xaeb9c6, une(0, ...[1, 2, 3, 4, 5].map((i) => toro([8.6, i * 2, -2], 'y', 2.3, 0.12))), g(0.1, 0.02, { rug: 0.45 })),
    peca(0xe4572e, inter(0.05, elips([8.6, 12, -2], [2.45, 1.9, 2.45]), plano([0, -1, 0], -11.9)), g(0.13, 0.025, { rug: 0.4 })),
  ];
}
function moinho(): Modelo {
  const torre = une(0.1, cil([0, 7, 0], 'y', 7, 3.6, 0.2, 2.3));
  const pa: F = une(0, caixa([0, 2.9, 0], [0.11, 2.9, 0.09], 0.05), ...[0, 1, 2, 3, 4].map((i) => caixa([0.55, 1.7 + i * 0.85, 0], [0.55, 0.09, 0.1], 0.04)), caixa([1.08, 3.4, 0], [0.09, 1.78, 0.1], 0.04));
  return { torre: [
    peca((_x, y) => mistura(0xd9b98a, 0xfff6e4, y * 0.5), torre, g(0.14, 0.02)),
    peca(0xe4572e, une(0.1, cil([0, 15.4, 0], 'y', 1.6, 2.85, 0.15, 0.4), toro([0, 13.9, 0], 'y', 2.6, 0.22)), g(0.12, 0.02, { rug: 0.5 })),
    peca(0x8a5a33, une(0, caixa([0, 1.4, 3.35], [0.8, 1.5, 0.35], 0.3), toro([0, 7.5, 0], 'y', 3.1, 0.13), caixa([0, 13.1, 2.7], [0.25, 0.25, 0.9], 0.08)), g(0.08, 0.015)),
    peca(0x5b9bd5, espelha(une(0, caixa([1.1, 9.6, 2.45], [0.4, 0.55, 0.35], 0.2))), g(0.07, 0.012, { rug: 0.2 })),
    peca(0xa8988a, rugas(cil([0, 0.4, 0], 'y', 0.5, 3.85, 0.2), 0.06, 3), g(0.14, 0.03)),
  ], pas: [
    peca(0x8a5a33, roda(4, 'z', pa), g(0.06, 0.012)), peca(0xfff8ea, roda(4, 'z', caixa([0.58, 3.4, 0.05], [0.48, 1.75, 0.07], 0.03)), g(0.06, 0.012)),
    peca(0xffc61a, elips([0, 0, 0.1], [0.42, 0.42, 0.35]), g(0.05, 0.01, { rug: 0.3, met: 0.5 })),
  ] };
}
function placa(): Peca[] {
  const seta = (x0: number): F => (x, y) => { const a = x - x0 + Math.abs(y - 1.35) * 0.85; return Math.max(Math.abs(a) - 0.2, Math.abs(y - 1.35) - 0.5) * 0.75; };
  const base = caixa([0, 1.35, 0], [1.45, 0.66, 0.07], 0.06);
  return [peca(0xfffaf0, infla(base, 0.05), g(0.04, 0.008, { rug: 0.5 })), faixa(0xe5262b, infla(base, 0.05), (x, y, z) => Math.max(caixa([0, 1.35, 0], [1.42, 0.63, 2], 0.05)(x, y, z), -z), g(0.04, 0.006, { rug: 0.4 }), 0.012),
    faixa(0xffffff, infla(base, 0.05), inter(0, une(0, seta(-0.75), seta(0.05), seta(0.85)), (_x, _y, z) => -z), g(0.018, 0.005, { rug: 0.4, luz: 0.12 }), 0.026),
    peca(0x6a7280, espelha(cap([1.0, 0, -0.08], [1.0, 1.9, -0.08], 0.07)), g(0.03, 0.008, { rug: 0.4, met: 0.7 }))];
}
function arquibancada(): Peca[] {
  const degraus = une(0, ...[0, 1, 2, 3, 4].map((i) => caixa([0, 0.5 + i * 0.45, -i * 1.15], [7.5, 0.5 + i * 0.45, 0.62], 0.05)));
  const teto: F = (x, y, z) => caixa([0, 6.7 - (z + 2.3) * 0.16, -2.3], [8.2, 0.1, 3.6], 0.06)(x, y + 0.07 * Math.cos(x * 3.83), z) * 0.85;
  return [
    peca(0xdfe6ee, degraus, g(0.1, 0.015)),
    peca(0xffffff, teto, g(0.08, 0.012, { rug: 0.6 })), faixa(0xe5262b, teto, (x) => Math.abs(((x / 0.82 + 101) % 2) - 1) * 0.82 - 0.41, g(0.07, 0.012, { rug: 0.6 }), 0.02),
    peca(0x2f6fe0, une(0, ...[0, 1, 2, 3, 4].map((i) => caixa([0, 1.1 + i * 0.9, -0.1 - i * 1.15], [7.3, 0.09, 0.28], 0.05))), g(0.08, 0.015, { rug: 0.4 })),
    peca(0x1f5fd6, caixa([0, 0.6, 0.72], [7.7, 0.75, 0.1], 0.05), g(0.1, 0.015, { rug: 0.5 })),
    peca(0xffc61a, caixa([0, 1.32, 0.74], [7.75, 0.07, 0.13], 0.05), g(0.08, 0.015)),
    peca(0xc3cad6, espelha(une(0, cap([7.6, 0, 0.5], [7.6, 6.3, 0.5], 0.13), cap([7.6, 0, -5.2], [7.6, 7.1, -5.2], 0.13))), g(0.07, 0.015, { rug: 0.3, met: 0.8 })),
  ];
}
export const cenario = (): Record<string, Modelo> => {
  const tronco = une(0.3, tubo([[0, -0.2, 0], [0.06, 1.1, 0], [0, 2.4, 0.05], [0, 3.4, 0]], [0.5, 0.33, 0.29, 0.25]), roda(5, 'y', cap([0, 0.15, 0.3], [0, -0.1, 0.75], 0.17, 0.05)), cap([0, 2.2, 0], [0.9, 3.2, 0.2], 0.2, 0.12), cap([0, 2.3, 0], [-0.85, 3.3, -0.1], 0.19, 0.12));
  const copa1 = copa([[0, 4.7, 0, 2.05], [1.3, 3.9, 0.2, 1.3], [-1.35, 4.0, -0.1, 1.35], [0, 3.9, 1.2, 1.15], [0, 3.9, -1.25, 1.2]]);
  const copa2 = copa([[0, 3.0, 0, 1.5], [0, 4.6, 0, 1.25], [0, 6.0, 0, 0.95], [0, 7.1, 0, 0.6]]);
  const balao = une(0.8, elips([0, 0, 0], [6, 6.4, 6]), cil([0, -6.4, 0], 'y', 0.8, 1.2, 0.2, 2.2));
  const pneu = (y: number, x = 0): F => une(0.03, toro([x, y, 0], 'y', 0.42, 0.19));
  return {
    c_arvore: { tudo: [peca((_x, y) => mistura(0x6b4327, 0x9a6a3e, y * 0.5), tronco, g(0.1, 0.02)), peca(verde(0x1f7a35, 0x7fd24a, 2.9, 6.6), copa1, g(0.13, 0.018))] },
    c_alamo: { tudo: [peca(0x7a4f2e, tubo([[0, -0.2, 0], [0, 1.2, 0], [0, 3, 0]], [0.36, 0.25, 0.2]), g(0.1, 0.02)), peca(verde(0x1c6e4a, 0x5cc46a, 2, 7.2), copa2, g(0.12, 0.018))] },
    c_arbusto: { tudo: [peca(verde(0x247f38, 0x8bdb52, 0, 1.3), copa([[0, 0.45, 0, 0.75], [0.7, 0.35, 0.1, 0.55], [-0.65, 0.35, 0, 0.58], [0.1, 0.35, 0.5, 0.5]], 0.1), g(0.08, 0.015))] },
    c_girassol: { tudo: girassol() },
    c_capim: { tudo: [peca((_x, y) => mistura(0x63b832, 0xc6f070, y * 2), roda(5, 'y', tubo([[0, -0.02, 0.07], [0, 0.25, 0.12], [0, 0.48, 0.27]], [0.05, 0.04, 0.006], 3)), g(0.022, 0.012))] },
    c_flor: { tudo: [peca(0x4aa83f, cap([0, 0, 0], [0, 0.3, 0], 0.02), g(0.022, 0.012)), peca(0xffffff, roda(5, 'y', elips([0, 0.32, 0.09], [0.06, 0.025, 0.08])), g(0.02, 0.008, { rug: 0.6 })), peca(0xffc61a, elips([0, 0.335, 0], [0.05, 0.035, 0.05]), g(0.018, 0.006))] },
    c_pedra: { tudo: [peca((_x, y, _z, _a, ny) => mistura(0x8b8577, 0xc9c6b8, y * 0.7 + ny * 0.3), rugas(une(0.15, caixa([0, 0.35, 0], [0.75, 0.55, 0.6], 0.25), caixa([0.75, 0.15, 0.2], [0.4, 0.35, 0.4], 0.18)), 0.08, 3.4), g(0.08, 0.015)), peca(0x79b94c, inter(0.03, infla(rugas(caixa([0, 0.35, 0], [0.75, 0.55, 0.6], 0.25), 0.08, 3.4), 0.03), (_x, y, z) => 0.78 - y - z * 0.15), g(0.07, 0.015))] },
    c_cerca: { tudo: [peca(0xfffaf0, une(0.01, caixa([0, 0.5, 0], [0.11, 0.62, 0.11], 0.05), caixa([0, 0.82, 0], [0.05, 0.1, 2.02], 0.04), caixa([0, 0.42, 0], [0.05, 0.1, 2.02], 0.04)), g(0.035, 0.012, { rug: 0.7 }))] },
    c_feno: { tudo: [peca((_x, y, _z, nx) => mistura(0xd9a63a, 0xf6d675, y * 0.6 + Math.abs(nx) * 0.2), rugas(cil([0, 0.95, 0], 'x', 0.85, 0.95, 0.12), 0.03, 9), g(0.06, 0.01)), peca(0xe4572e, une(0, toro([0.45, 0.95, 0], 'x', 0.955, 0.035), toro([-0.45, 0.95, 0], 'x', 0.955, 0.035)), g(0.035, 0.008)), peca(0xb98426, espelha(une(0, toro([0.84, 0.95, 0], 'x', 0.62, 0.035), toro([0.84, 0.95, 0], 'x', 0.32, 0.035))), g(0.035, 0.008))] },
    c_pneus: { tudo: [peca(0x2a2c35, une(0, pneu(0.19), pneu(0.95)), g(0.04, 0.01)), peca(0xffffff, pneu(0.57), g(0.04, 0.01, { rug: 0.6 })), peca(0xe5262b, pneu(1.33), g(0.04, 0.01, { rug: 0.6 }))] },
    c_direita: { tudo: placa() }, c_esquerda: { tudo: placa().map((p) => ({ ...p, f: (x, y, z) => p.f(-x, y, z) })) }, c_vaca: { tudo: vaca() }, c_celeiro: { tudo: celeiro() }, c_moinho: moinho(), c_arquibancada: { tudo: arquibancada() },
    c_torcedor: { tudo: [
      peca(0xffffff, une(0.1, elips([0, 0.42, 0], [0.23, 0.36, 0.19]), espelha(tubo([[0.17, 0.62, 0], [0.38, 0.82, 0.04], [0.36, 1.12, 0.06]], [0.075, 0.06, 0.065]))), g(0.035, 0.008)),
      peca(0xffdcb8, esfera([0, 1.02, 0], 0.23), g(0.035, 0.008)), peca(0x1b1a24, espelha(elips([0.08, 1.03, 0.215], [0.022, 0.035, 0.02])), g(0.014, 0.004)), peca(0xf2f2f2, inter(0.02, une(0.03, esfera([0, 1.05, -0.02], 0.235), elips([0, 1.14, 0.17], [0.15, 0.03, 0.14])), plano([0, -1, 0], -1.12)), g(0.03, 0.007))] },
    c_nuvem: { tudo: [peca(0xffffff, inter(1.0, copa([[0, 0.6, 0, 4.2], [5, -0.6, 0.4, 2.9], [-5, -0.4, -0.3, 3.1], [2.2, 2.6, -0.3, 2.6], [8.4, -1.3, 0, 1.8], [-8.6, -1.2, 0, 2]], 0.7), plano([0, -1, 0], 1.9)), { rug: 1, h: 0.3, erro: 0.03 })] },
    c_balao: { tudo: [
      peca(0xfff4e0, balao, g(0.2, 0.025, { rug: 0.45 })),
      faixa(0xff4f87, balao, (x, _y, z) => (Math.abs((((Math.atan2(x, z) / Math.PI) * 6 + 12) % 2) - 1) - 0.5) * Math.max(0.3, Math.hypot(x, z)) * 0.5, g(0.14, 0.02, { rug: 0.45 }), 0.05),
      peca(0xffc61a, inter(0.05, infla(balao, 0.06), (_x, y) => Math.abs(y + 0.6) - 0.5), g(0.18, 0.02, { rug: 0.45 })),
      peca((_x, y) => mistura(0x8a5a33, 0xb9803f, Math.sin(y * 14) * 0.5 + 0.5), corta(0.1, caixa([0, -10.2, 0], [1.1, 0.85, 1.1], 0.25), caixa([0, -9.5, 0], [0.9, 0.9, 0.9], 0.15)), g(0.07, 0.012)),
      peca(0x5b3a1e, roda(4, 'y', cap([0, -9.4, 1.25], [0, -7, 1.35], 0.05)), g(0.06, 0.015))] },
    c_poste: { tudo: [
      peca(0xffffff, une(0.05, cil([0, 4, 0], 'y', 4.1, 0.55, 0.1, 0.45), cil([0, 0.45, 0], 'y', 0.5, 0.95, 0.15)), g(0.07, 0.01, { rug: 0.35 })),
      peca(0xe5262b, (x, y, z) => Math.max(infla(cil([0, 4, 0], 'y', 4, 0.55, 0.1, 0.45), 0.015)(x, y, z), (Math.abs(((Math.atan2(x, z) / Math.PI / 2 + y * 0.32 + 50) % 1) - 0.5) - 0.24) * 1.6) * 0.8, g(0.05, 0.008, { rug: 0.3 })),
      peca(0xffc61a, une(0.05, esfera([0, 8.5, 0], 0.62), toro([0, 8.0, 0], 'y', 0.5, 0.13)), { rug: 0.25, met: 0.6, h: 0.06, erro: 0.008 })] },
  };
};
