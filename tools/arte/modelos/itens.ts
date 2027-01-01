import { caixa, cap, cil, corta, elips, escala, esfera, espelha, type F, faixa, gira, infla, inter, mistura, type Modelo, move, peca, type Peca, plano, roda, toro, tubo, une, type V } from '../sdf.ts';

const CREME = 0xfff1cf, OURO = { rug: 0.22, met: 0.85 };
const placasHex = (base: F, c: V, R: V, r0: number, r1: number, ang: number): F => {
  const dirs: V[] = [[0, 1, 0], ...[0, 1, 2, 3, 4, 5].map((i): V => { const a = (i * Math.PI) / 3; return [Math.sin(a) * Math.sin(ang), Math.cos(ang), Math.cos(a) * Math.sin(ang)]; })];
  return une(0, ...dirs.map((d, i) => {
    const q: V = [c[0] + d[0] * R[0], c[1] + d[1] * R[1], c[2] + d[2] * R[2]], r = i ? r1 : r0;
    return inter(0.025, infla(base, 0.03), (x, y, z) => { const u = [x - q[0], y - q[1], z - q[2]] as const, n = u[0] * d[0] + u[1] * d[1] + u[2] * d[2]; const v = [u[0] - n * d[0], u[1] - n * d[1], u[2] - n * d[2]] as const, a = (i - 1) * (Math.PI / 3);
      // Hexágono no plano tangente.
      const e1 = i ? v[0] * Math.cos(a) - v[2] * Math.sin(a) : v[0], l = Math.hypot(...v), e2 = Math.sqrt(Math.max(0, l * l - e1 * e1));
      return Math.max(Math.abs(e1), Math.abs(e1) * 0.5 + e2 * 0.866) - r * 0.95; });
  }));
};
function casco(cor: number, placa: number, crista: boolean): Peca[] {
  const c: V = [0, 0.32, 0], R: V = [0.56, 0.5, 0.56];
  const domo = inter(0.05, elips(c, R), plano([0, -1, 0], -0.27));
  const out = [
    peca((_x, y) => mistura(placa, cor, (y - 0.3) * 4), domo, { rug: 0.22, h: 0.022 }),
    peca((_x, y) => mistura(cor, 0xffffff, (y - 0.55) * 0.5), placasHex(domo, c, R, 0.17, 0.155, 0.98), { rug: 0.16, h: 0.016 }),
    peca(CREME, une(0.05, toro([0, 0.27, 0], 'y', 0.54, 0.085), cil([0, 0.2, 0], 'y', 0.05, 0.5, 0.04)), { rug: 0.4, h: 0.022 }),
    peca(0x2b2022, roda(4, 'y', elips([0, 0.25, 0.585], [0.13, 0.055, 0.06])), { rug: 0.9, h: 0.013 }),
  ];
  // O vermelho tem três barbatanas, para se distinguir sem depender da cor.
  if (crista) out.push(peca(CREME, une(0.03, ...[[0, 0.3], [-0.24, 0.22], [0.24, 0.22]].map(([z, a]) => tubo([[0, 0.66, z! + 0.1], [0, 0.72 + a! * 0.6, z!], [0, 0.72 + a!, z! - 0.16]], [0.09, 0.065, 0.01]))), { rug: 0.3, h: 0.014 }));
  return out;
}
function planta(): Modelo {
  const V1 = 0x2fa04a, L = 0x8fdd4a, M = 0xd6237f;
  const mand = (up: number): Peca[] => {
    const f = (g: F): F => (x, y, z) => g(x, y * up, z);
    const fora = corta(0.03, inter(0.04, elips([0, 0, 0.42], [0.48, 0.36, 0.5]), plano([0, -1, 0], 0.0)), elips([0, -0.03, 0.44], [0.4, 0.25, 0.42]));
    return [
      peca((_x, y) => mistura(0xc8f07a, L, Math.abs(y) * 5), f(fora), { rug: 0.4, h: 0.02 }),
      peca(0xff8fc4, f(une(0, ...([[0.2, 0.3, 0.35, 0.075], [-0.2, 0.26, 0.5, 0.085], [0.02, 0.34, 0.55, 0.06], [-0.08, 0.34, 0.25, 0.06], [0.3, 0.19, 0.58, 0.055]] as const).map(([x, y, z, r]) => inter(0.008, infla(fora, 0.01), esfera([x, y, z], r))))), { rug: 0.4, h: 0.012 }),
      peca(M, f(inter(0.02, infla(elips([0, -0.03, 0.44], [0.4, 0.25, 0.42]), 0.012), plano([0, -1, 0], -0.02), (x, y, z) => -elips([0, -0.03, 0.44], [0.4, 0.25, 0.42])(x, y, z) - 0.03)), { rug: 0.35, h: 0.018 }),
      peca(0xfff8e4, f(une(0, ...[-3, -2, -1, 0, 1, 2, 3].map((i) => { const a = i * 0.44, x = Math.sin(a) * 0.43, z = 0.42 + Math.cos(a) * 0.45; return cap([x, 0.04, z], [x * 0.97, -0.13, z * 0.98], 0.05, 0.008); }))), { rug: 0.2, h: 0.012 }),
      ...(up > 0 ? [
        peca(0xffffff, espelha(elips([0.19, 0.34, 0.5], [0.09, 0.11, 0.08])), { rug: 0.1, h: 0.012 }),
        peca(0x1b1a24, espelha(elips([0.18, 0.345, 0.555], [0.045, 0.06, 0.035])), { rug: 0.1, h: 0.01 }),
        peca(V1, espelha(cap([0.08, 0.43, 0.55], [0.28, 0.48, 0.47], 0.03)), { h: 0.012 }),
      ] : [peca(0xff6fa8, tubo([[0, 0.1, 0.25], [0, 0.06, 0.6], [0, -0.01, 0.86]], [0.1, 0.11, 0.06]), { rug: 0.3, h: 0.018 })]),
    ];
  };
  const folha = espelha(inter(0.02, gira(elips([0.42, 0.14, 0], [0.38, 0.05, 0.2]), [0, 0, 0.35], [0.1, 0.1, 0]), (x, _y, z) => 0.012 - Math.hypot(Math.abs(z) + 0.0, x * 0.02)));
  return {
    base: [
      peca(V1, une(0.05, tubo([[0, -0.05, -0.15], [0, 0.22, -0.2], [0, 0.5, -0.08], [0, 0.72, 0.1]], [0.13, 0.09, 0.085, 0.12]), move(roda(5, 'y', cap([0, 0.68, 0.02], [0, 0.8, 0.24], 0.05, 0.015)), [0, 0, 0.1])), { rug: 0.5, h: 0.018 }),
      peca((x) => mistura(V1, L, (Math.abs(x) - 0.2) * 2), folha, { rug: 0.5, h: 0.016 }),
      peca(0xb5622f, une(0.02, cil([0, -0.08, -0.15], 'y', 0.11, 0.17, 0.02, 0.24), toro([0, 0.02, -0.15], 'y', 0.23, 0.04)), { rug: 0.7, h: 0.018 }),
    ],
    cima: mand(1), baixo: mand(-1),
  };
}
const segp = (x: number, y: number, a: number, b: number, c: number, d: number, r: number) => { const h = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(x - a - (c - a) * h, y - b - (d - b) * h) - r; };
/** Cogumelo de chapéu em sino, com verrugas irregulares, saiote no pé e uma folha. Sem rosto: desenho próprio. */
function cogumelo(ouro: boolean): Peca[] {
  const sino = inter(0.05, une(0.14, elips([0, 0.72, 0], [0.6, 0.5, 0.6]), cap([0, 0.95, 0], [0, 1.16, 0], 0.2, 0.1)), plano([0, -1, 0], -0.62)), chapeu = une(0.05, sino, toro([0, 0.645, 0], 'y', 0.555, 0.065));
  const pe = inter(0.03, une(0.05, cap([0, 0.14, 0], [0, 0.6, 0], 0.27, 0.17), elips([0, 0.1, 0], [0.33, 0.14, 0.33])), plano([0, -1, 0], 0)), met = ouro ? { rug: 0.2, met: 0.4, luz: 0.12 } : { rug: 0.22 };
  const pintas = ([[0.2, 1, 0.35, 0.13], [-0.34, 0.9, 0.3, 0.11], [0.5, 0.78, 0.14, 0.09], [-0.1, 0.76, 0.56, 0.085], [0.36, 0.95, -0.3, 0.12], [-0.3, 0.98, -0.28, 0.13], [-0.56, 0.76, -0.06, 0.09], [0.04, 0.78, -0.57, 0.1], [0.36, 0.74, 0.46, 0.06]] as const).map(([x, y, z, r]) => elips([x, y, z], [r, r * 0.75, r]));
  return [
    peca((_x, y) => (ouro ? mistura(0xff9d00, 0xffe27a, (y - 0.62) * 1.5) : mistura(0xb80f1c, 0xff4038, (y - 0.6) * 1.7)), chapeu, { ...met, h: 0.022 }),
    peca(ouro ? 0xfff6cf : 0xfff3dc, inter(0.015, infla(chapeu, 0.032), une(0.01, ...pintas)), { rug: 0.55, h: 0.014 }),
    peca((x, _y, z) => mistura(0xe8c48a, 0xfff1cf, 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 26)), inter(0.02, cil([0, 0.615, 0], 'y', 0.03, 0.53, 0.02), (x, y, z) => 0.1 - Math.hypot(x, z)), { rug: 0.7, h: 0.018 }),
    peca((_x, y) => mistura(0xe9c995, 0xfff6e2, y * 1.8), pe, { rug: 0.6, h: 0.02 }),
    peca(ouro ? 0xffc61a : 0xfff6e2, une(0.02, toro([0, 0.43, 0], 'y', 0.23, 0.035), cil([0, 0.46, 0], 'y', 0.025, 0.25, 0.015, 0.2)), { ...(ouro ? OURO : { rug: 0.6 }), h: 0.014 }),
    ...(ouro ? coroa() : [peca(0x4fb83a, gira(elips([0.36, 0.1, 0.16], [0.24, 0.035, 0.12]), [0, 0.3, 0.35], [0.2, 0.08, 0.1]), { rug: 0.5, h: 0.014 })]),
  ];
}
/** Coroa de ouro com cinco pontas e pedras. */
function coroa(): Peca[] {
  const aro = corta(0.02, une(0.03, cil([0, 1.2, 0], 'y', 0.09, 0.27, 0.02, 0.3), roda(5, 'y', cap([0, 1.24, 0.27], [0, 1.52, 0.35], 0.085, 0.02))), cil([0, 1.3, 0], 'y', 0.3, 0.2, 0.02, 0.27));
  return [
    peca(0xffd23f, aro, { rug: 0.16, met: 0.5, h: 0.014, luz: 0.15 }), peca(0xffe98a, une(0, toro([0, 1.12, 0], 'y', 0.275, 0.035), roda(5, 'y', esfera([0, 1.54, 0.36], 0.05))), { rug: 0.15, met: 0.5, h: 0.012, luz: 0.15 }),
    peca(0xe5262b, roda(5, 'y', elips([0, 1.24, 0.35], [0.06, 0.075, 0.04])), { rug: 0.05, h: 0.01, luz: 0.25 }),
  ];
}
/** Estrela de cinco pontas de borda arredondada, mais clara no meio. Sem rosto. */
function estrela(): Peca[] {
  const s = Math.PI / 5, R = 0.6, r = 0.33, b = [Math.sin(s) * r, Math.cos(s) * r] as const, l = Math.hypot(b[0], b[1] - R);
  // Distância exata até a borda, para a quina sair redonda.
  const chapa: F = (x, y) => {
    const q = Math.hypot(x, y), a = Math.abs(((((Math.atan2(x, y) + s) % (2 * s)) + 2 * s) % (2 * s)) - s), u = Math.sin(a) * q, v = Math.cos(a) * q;
    const fora = (u * (R - b[1]) + (v - R) * b[0]) / l;
    return Math.sign(fora) * segp(u, v, 0, R, b[0], b[1], 0) - 0.07;
  };
  const f = move(inter(0.16, chapa, (x, y, z) => Math.abs(z) - 0.27 + Math.hypot(x, y) * 0.14), [0, 0.68, 0]);
  return [peca((x, y) => mistura(0xfff27a, 0xffa200, Math.hypot(x, y - 0.68) * 1.9 - 0.3), f, { rug: 0.14, met: 0.12, luz: 0.3, h: 0.018, erro: 0.001 })];
}
const estrela4 = (c: V, R: number, r: number, t: number): F => (x, y, z) => {
  const a = Math.abs(x - c[0]), b = Math.abs(y - c[1]), u = Math.max(a, b), v = Math.min(a, b), ex = r - R, l = Math.hypot(ex, r);
  const d = ((u - R) * r - v * ex) / l, w = Math.abs(z - c[2]) - t * (1 + Math.min(0, d) * -3);
  return Math.max(d, w) * 0.8;
};
/** Lula própria: manto pontudo de duas cores, olhos grandes e seis tentáculos enrolados. */
function lula(): Peca[] {
  const manto = une(0.1, elips([0, 0.98, -0.02], [0.33, 0.44, 0.3]), cap([0, 1.3, -0.02], [0, 1.55, -0.04], 0.12, 0.03));
  const face = une(0.06, elips([0, 0.58, 0.02], [0.31, 0.23, 0.28]), manto);
  return [
    peca((_x, y) => mistura(0xff9ec9, 0x8a3ffc, (y - 0.45) * 1.7), face, { rug: 0.2, h: 0.02 }),
    peca(0x8a3ffc, espelha(gira(elips([0.34, 1.2, -0.04], [0.24, 0.13, 0.045]), [0, 0, 0.5], [0.2, 1.2, 0])), { rug: 0.25, h: 0.016 }),
    peca(0xffd23f, une(0, ...([[0.14, 1.12, 0.24, 0.05], [-0.1, 1.2, 0.2, 0.04], [-0.17, 1.0, 0.24, 0.045], [0.05, 0.97, 0.285, 0.035]] as const).map(([x, y, z, r]) => inter(0.006, infla(manto, 0.01), esfera([x, y, z], r)))), { rug: 0.3, h: 0.011 }),
    peca((_x, y) => mistura(0xff5fa2, 0xff9ec9, y * 2), une(0.03, ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i + 0.5) * Math.PI / 3, s = Math.sin(a), c = Math.cos(a); return tubo([[s * 0.15, 0.46, c * 0.15], [s * 0.24, 0.24, c * 0.24], [s * 0.22, 0.07, c * 0.22], [s * 0.36, 0.0, c * 0.36], [s * 0.42, 0.11, c * 0.42]], [0.1, 0.08, 0.065, 0.05, 0.03]); })), { rug: 0.25, h: 0.016 }),
    peca(0xffffff, espelha(elips([0.14, 0.64, 0.24], [0.115, 0.135, 0.08])), { rug: 0.08, h: 0.012 }),
    peca(0x1b1030, espelha(elips([0.125, 0.63, 0.3], [0.055, 0.075, 0.035])), { rug: 0.08, h: 0.01 }),
    peca(0x5b1fb0, espelha(cap([0.05, 0.77, 0.3], [0.24, 0.83, 0.22], 0.026)), { h: 0.012 }),
    peca(0x1b1030, cap([-0.035, 0.475, 0.285], [0.035, 0.475, 0.285], 0.04), { rug: 0.1, h: 0.01 }),
  ];
}
/** Fantasma próprio: lençol de barra ondulada com máscara de ladrão e um saco nas costas. */
function fantasma(): Peca[] {
  const pano = corta(0.07, une(0.12, elips([0, 0.9, 0], [0.38, 0.4, 0.36]), cap([0, 0.8, 0], [0, 0.35, -0.04], 0.34, 0.42)), roda(7, 'y', esfera([0, 0.07, 0.42], 0.15)), plano([0, 1, 0], 0.03));
  return [
    peca((_x, y) => mistura(0x86e6d8, 0xf2fffb, (y - 0.1) * 1.3), pano, { rug: 0.35, luz: 0.22, h: 0.02 }),
    peca(0xeafffa, espelha(tubo([[0.34, 0.66, 0.08], [0.5, 0.62, 0.22], [0.5, 0.74, 0.4]], [0.1, 0.095, 0.085])), { rug: 0.35, luz: 0.22, h: 0.016 }),
    faixa(0x2a2350, pano, (x, y, z) => Math.max(Math.abs(y - 0.96 - Math.abs(x) * 0.12) - 0.105, -z - 0.05), { rug: 0.5, h: 0.014 }, 0.02),
    peca(0x2a2350, espelha(tubo([[0.02, 0.98, -0.36], [0.16, 1.02, -0.5], [0.24, 0.9, -0.56]], [0.05, 0.05, 0.015])), { rug: 0.5, h: 0.013 }),
    peca(0xfff6a8, espelha(elips([0.14, 0.97, 0.335], [0.08, 0.07, 0.05])), { rug: 0.1, luz: 0.7, h: 0.011 }),
    peca(0x1b1030, espelha(elips([0.125, 0.965, 0.38], [0.032, 0.045, 0.02])), { rug: 0.1, h: 0.009 }),
    peca(0x2a2350, tubo([[-0.13, 0.76, 0.335], [0, 0.7, 0.37], [0.15, 0.78, 0.33]], [0.014, 0.028, 0.014]), { h: 0.01 }),
    peca((_x, y) => mistura(0xb0713a, 0xe0a860, (y - 0.3) * 2), une(0.05, elips([-0.14, 0.52, -0.5], [0.25, 0.27, 0.22]), cap([-0.14, 0.76, -0.46], [-0.14, 0.84, -0.44], 0.07, 0.11)), { rug: 0.85, h: 0.018 }),
    peca(0xe5262b, toro([-0.14, 0.78, -0.455], 'y', 0.08, 0.024), { rug: 0.5, h: 0.011 }),
  ];
}
/** Casca aberta no chão: quatro tiras que descem do cabo, creme por dentro. */
function banana(): Peca[] {
  const tira = (r: number) => gira(roda(4, 'y', tubo([[0, 0.55, 0.02], [0, 0.52, 0.2], [0, 0.3, 0.46], [0, 0.14, 0.72], [0, 0.24, 0.98]], [0.1, 0.16, 0.19, 0.14, 0.03].map((x) => x * r))), [0, 0.35, 0]);
  return [
    peca((x, y, z) => mistura(0xffd92e, 0xf0a400, Math.hypot(x, z) * 1.1 - 0.5), tira(1), { rug: 0.35, h: 0.022 }),
    peca(0xfff6d2, inter(0.02, move(tira(0.97), [0, -0.055, 0]), plano([0, -1, 0], -0.01)), { rug: 0.7, h: 0.022 }),
    peca((_x, y) => mistura(0xe0b400, 0x5b3a1a, (y - 0.66) * 9), tubo([[0, 0.5, 0], [0.01, 0.66, 0], [0.05, 0.84, 0.02]], [0.1, 0.07, 0.075]), { rug: 0.5, h: 0.014 }),
  ];
}
/** Chifre na frente e lâminas nos lados do casco azul: abre caminho. Desenho próprio. */
function ariete(): Peca[] {
  const C = 0xffb627;
  return [
    peca((_x, _y, z) => mistura(C, 0xfff1cf, (z - 0.6) * 1.6), tubo([[0, 0.42, 0.42], [0, 0.5, 0.72], [0, 0.72, 1.02]], [0.19, 0.13, 0.012]), { rug: 0.25, met: 0.3, h: 0.016 }),
    peca((x) => mistura(C, 0xfff1cf, (Math.abs(x) - 0.6) * 1.8), espelha(une(0.02, tubo([[0.42, 0.42, 0.18], [0.68, 0.5, 0.1], [0.92, 0.68, -0.14]], [0.13, 0.09, 0.01]), tubo([[0.4, 0.42, -0.24], [0.6, 0.5, -0.36], [0.78, 0.66, -0.62]], [0.12, 0.08, 0.01]))), { rug: 0.25, met: 0.3, h: 0.016 }),
  ];
}
function bumerangue(): Peca[] {
  const braco = move(escala(tubo([[-0.66, 0, -0.34], [-0.34, 0, 0.12], [0, 0, 0.34], [0.34, 0, 0.12], [0.66, 0, -0.34]], [0.1, 0.15, 0.17, 0.15, 0.1]), [1, 0.5, 1]), [0, 0.45, 0]);
  return [
    peca((x) => mistura(0xff9d2e, 0xffc864, Math.abs(x) * 1.4), braco, { rug: 0.3, h: 0.018 }),
    faixa(0x2a62d8, braco, (x) => Math.abs(Math.abs(x) - 0.27) - 0.05, { rug: 0.3, h: 0.014 }, 0.012),
    faixa(0xfff6dd, braco, (x) => Math.abs(Math.abs(x) - 0.39) - 0.035, { rug: 0.3, h: 0.014 }, 0.012),
    faixa(0xe5262b, braco, (x) => 0.53 - Math.abs(x), { rug: 0.3, h: 0.014 }, 0.012),
    peca(0xfff6dd, move(escala(estrelaY, [1, 1, 1]), [0, 0.515, 0.27]), { rug: 0.25, luz: 0.15, h: 0.012 }),
  ];
}
/** Estrela de quatro pontas deitada. */
const estrelaY: F = (x, y, z) => estrela4([0, 0, 0], 0.15, 0.05, 0.03)(x, z, y);
export const itens = (): Record<string, Modelo> => {
  const bomba = esfera([0, 0.56, 0], 0.5);
  const fog = elips([0, 0.75, 0], [0.55, 0.55, 1.35]);
  return {
    i_verde: { tudo: casco(0x2fb84a, 0x14702c, false) },
    i_vermelho: { tudo: casco(0xea2a30, 0x8f0f1c, true) },
    i_banana: { tudo: banana() },
    i_bomba: { tudo: [
      peca(0x23252f, bomba, { rug: 0.18, met: 0.25, h: 0.024 }),
      faixa((x, _y, z) => (Math.floor((Math.atan2(x, z) / Math.PI) * 8 + 16) % 2 ? 0xff7a1a : 0xff7a1a), bomba, (_x, y) => Math.abs(y - 0.5) - 0.075, { rug: 0.35, h: 0.02 }, 0.018),
      peca(0xffe14d, roda(10, 'y', gira(cap([0, 0.45, 0.515], [0, 0.55, 0.515], 0.024), [0, 0, 0.7], [0, 0.5, 0.515])), { rug: 0.3, h: 0.012 }),
      peca(0xc3cad6, une(0.02, cil([0, 1.05, 0], 'y', 0.07, 0.15, 0.02), toro([0, 1.12, 0], 'y', 0.13, 0.03)), { rug: 0.25, met: 1, h: 0.014 }),
      peca(0xe8d3a1, tubo([[0, 1.1, 0], [0.02, 1.26, 0], [0.13, 1.36, 0.02], [0.24, 1.34, 0.02]], 0.032), { rug: 0.9, h: 0.013 }),
      peca(0xffc61a, une(0.02, esfera([0.27, 1.34, 0.02], 0.055), ...[0, 1, 2, 3, 4].map((i) => cap([0.27, 1.34, 0.02], [0.27 + Math.cos(i * 1.257) * 0.13, 1.34 + Math.sin(i * 1.257) * 0.13, 0.02], 0.035, 0.004))), { luz: 1, h: 0.012 }),
    ] },
    i_azul: { tudo: [...casco(0x2f7bff, 0x123a9e, false), ...ariete()] },
    i_fogo: { tudo: [
      peca((x, y, z) => mistura(0xffe45c, 0xff9a12, Math.hypot(x, y - 0.5, z) * 2.2 - 0.1), esfera([0, 0.5, 0.05], 0.3), { luz: 1, h: 0.022 }),
      peca((_x, _y, z) => mistura(0xff8f12, 0xe82a04, (0.1 - z) * 1.3), une(0.08, toro([0, 0.5, -0.03], 'z', 0.27, 0.075), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i * Math.PI) / 3, s = Math.sin(a), c = Math.cos(a), l = i % 2 ? 0.75 : 1.02; return tubo([[s * 0.26, 0.5 + c * 0.26, -0.03], [s * 0.27, 0.5 + c * 0.27, -0.35], [s * 0.1, 0.5 + c * 0.1, -l]], [0.12, 0.1, 0.006]); })), { luz: 0.85, h: 0.02 }),
    ] },
    i_planta: planta(), i_lula: { tudo: lula() }, i_fantasma: { tudo: fantasma() }, i_bumerangue: { tudo: bumerangue() },
    i_turbo: { tudo: cogumelo(false) }, i_ouro: { tudo: cogumelo(true) }, i_estrela: { tudo: estrela() },
    i_apagao: { tudo: [
      peca((_x, y) => mistura(0x4b4f78, 0xa9b2dc, y - 0.35), une(0.12, esfera([0, 0.95, 0], 0.42), esfera([0.42, 0.85, 0], 0.3), esfera([-0.42, 0.85, 0], 0.32), esfera([0.2, 1.12, 0.05], 0.28), esfera([0, 0.8, 0.2], 0.3)), { rug: 0.8, h: 0.026 }),
      peca(0xffe14d, inter(0.02, (x, y) => Math.min(segp(x, y, 0.14, 0.75, -0.1, 0.38, 0.09), segp(x, y, -0.1, 0.38, 0.12, 0.4, 0.07), segp(x, y, 0.12, 0.4, -0.1, -0.02, 0.07)), (_x, _y, z) => Math.abs(z - 0.25) - 0.06), { rug: 0.25, luz: 0.5, h: 0.018 })] },
    i_onda: { tudo: [
      peca(0xe5262b, cil([0, 0.45, 0], 'y', 0.42, 0.36, 0.05, 0.46), { rug: 0.3, h: 0.022 }), peca(0xffffff, une(0, toro([0, 0.06, 0], 'y', 0.35, 0.05), toro([0, 0.86, 0], 'y', 0.45, 0.06)), { rug: 0.3, h: 0.018 }),
      peca(0x23252f, elips([0, 0.84, 0], [0.42, 0.12, 0.42]), { rug: 0.7, h: 0.022 }), peca(0x7df9ff, une(0, elips([0, 0.95, 0], [0.17, 0.09, 0.17]), toro([0, 1.18, 0], 'y', 0.34, 0.035), toro([0, 1.4, 0], 'y', 0.52, 0.03)), { luz: 0.9, h: 0.016 }),
      faixa(0xffc61a, cil([0, 0.45, 0], 'y', 0.42, 0.36, 0.05, 0.46), (_x, y) => Math.abs(y - 0.45) - 0.07, { rug: 0.3, h: 0.018 }, 0.012)] },
    i_moeda: { tudo: [
      peca(0xffb400, corta(0.03, cil([0, 0, 0], 'z', 0.085, 0.55, 0.04), cil([0, 0, 0.1], 'z', 0.06, 0.42, 0.03), cil([0, 0, -0.1], 'z', 0.06, 0.42, 0.03)), { ...OURO, h: 0.014, erro: 0.001, luz: 0.08 }),
      peca(0xffdc5e, estrela4([0, 0, 0], 0.37, 0.11, 0.055), { ...OURO, h: 0.016, luz: 0.12 }),
    ] },
    i_caixa: { vidro: [peca(0xffffff, caixa([0, 0, 0], [0.72, 0.72, 0.72], 0.15), { rug: 0.05, h: 0.05, erro: 0.004 })], simbolo: [peca(0xffffff, estrela4([0, 0, 0], 0.5, 0.15, 0.1), { rug: 0.2, luz: 0.5, h: 0.022 })] },
    i_foguete: { tudo: [
      peca((_x, _y, z) => mistura(0xf4f6fb, 0xe63946, z > 0.62 ? 1 : 0), fog, { rug: 0.2, h: 0.03, erro: 0.0015 }),
      faixa(0x3d8bfd, fog, (_x, _y, z) => Math.abs(z + 0.55) - 0.07, { rug: 0.3, h: 0.022 }), faixa(0xe63946, fog, (_x, _y, z) => 0.62 - z, { rug: 0.2, h: 0.022 }),
      peca(0xe63946, move(roda(4, 'z', inter(0.03, (x) => Math.abs(x) - 0.045, tuboPlano)), [0, 0.75, 0]), { rug: 0.3, h: 0.022 }),
      peca(0xc3cad6, espelha(toro([0.5, 0.85, 0.2], 'x', 0.17, 0.045)), { rug: 0.2, met: 1, h: 0.018 }), peca(0x6fd6ff, espelha(elips([0.48, 0.85, 0.2], [0.07, 0.16, 0.16])), { rug: 0.05, h: 0.02 }),
      peca(0x3a3e4b, corta(0.02, cil([0, 0.75, -1.32], 'z', 0.14, 0.3, 0.03), cil([0, 0.75, -1.5], 'z', 0.2, 0.22, 0.02)), { rug: 0.3, met: 0.9, h: 0.02 }),
      peca(0xff8a1f, cil([0, 0.75, -1.37], 'z', 0.05, 0.24, 0.02), { luz: 1, h: 0.02 }),
    ] },
  };
};
/** Aleta do foguete, no plano yz, a partir do eixo y = 0.75. */
const tuboPlano: F = (_x, y, z) => { const a = y - 0.4; return Math.max(Math.hypot(Math.max(0, a - 0.35), 0) + (a - 0.72 + (z + 1.0) * 0.55), z + 0.35 + (a - 0.3) * 0.5, -1.45 - z + (0.5 - a) * 0.3, -a) * 0.7; };
