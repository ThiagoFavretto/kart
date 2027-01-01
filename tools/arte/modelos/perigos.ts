import { caixa, cap, cil, corta, elips, esfera, espelha, type F, gira, infla, inter, mistura, move, type Modelo, peca, type Peca, roda, rugas, toro, tubo, une } from '../sdf.ts';

/** Peças do Vulcão Fornalha e das Ruínas dos Colossos. Desenho próprio. */
type O = Partial<Omit<Peca, 'f' | 'cor'>>;
const g = (h: number, erro: number, o: O = {}): O => ({ rug: 0.9, h, erro, ...o });
const PEDRA: Peca['cor'] = (x, y, z, _a, ny) => mistura(0x8d8468, 0xdccfa4, 0.45 + 0.3 * Math.sin(x * 1.3 + y * 0.7) * Math.sin(z * 1.1 + y) + ny * 0.25);
const MUSGO: Peca['cor'] = (x, _y, z) => mistura(0x2f7a35, 0x86c44a, 0.5 + 0.5 * Math.sin(x * 2.3 + z * 1.7));
const BASALTO: Peca['cor'] = (x, y, z, _a, ny) => mistura(0x2a2630, 0x6a5f6c, 0.3 + 0.25 * Math.sin(x * 1.7 + z * 2.1) + ny * 0.35 + Math.sin(y) * 0.1);
const FERRO = 0x3c4252, BRASA = 0xff6a14;

/** Cabeça de colosso: bloco de 6,5 m com máscara de olhos em anel. A origem é o meio da base; o rosto olha para +z. */
function colosso(): Peca[] {
  const bloco = une(0.25, caixa([0, 2.9, 0], [3.1, 2.9, 3.1], 0.35), caixa([0, 6.1, -0.1], [2.5, 0.55, 2.5], 0.2), caixa([0, 7.0, -0.2], [1.7, 0.5, 1.8], 0.2));
  const olho = espelha(toro([1.45, 3.9, 3.05], 'z', 0.85, 0.2)), nariz = une(0.15, caixa([0, 3.2, 3.2], [0.38, 1.25, 0.45], 0.12), caixa([0, 2.1, 3.25], [0.75, 0.28, 0.5], 0.12));
  const testa = caixa([0, 5.25, 3.0], [2.75, 0.32, 0.5], 0.12), orelha = espelha(une(0.1, caixa([3.25, 3.3, 0.6], [0.3, 1.2, 0.8], 0.15), toro([3.45, 1.6, 0.6], 'x', 0.5, 0.17)));
  const boca: F = caixa([0, 0.95, 3.2], [2.1, 0.55, 0.45], 0.08), sulco: F = (x, y, z) => Math.min(Math.abs(y - 5.75) - 0.06, Math.max(Math.abs(Math.abs(x) - 2.75) - 0.05, z - 2));
  const corpo = corta(0.05, rugas(une(0.08, bloco, olho, nariz, testa, orelha), 0.05, 1.7), boca, inter(0, infla(bloco, 0.1), sulco));
  const dente: F = (x, y, z) => caixa([0, 0.95, 2.95], [0.26, 0.42, 0.22], 0.06)(x - Math.round(Math.max(-3, Math.min(3, x / 0.62))) * 0.62, y, z);
  return [
    peca(PEDRA, corpo, g(0.11, 0.018)),
    peca(0xf1e6c2, dente, g(0.07, 0.014)),
    peca(0x3fffc8, espelha(esfera([1.45, 3.9, 2.9], 0.42)), g(0.07, 0.014, { luz: 1, rug: 0.4 })),
    peca(MUSGO, inter(0.08, infla(rugas(bloco, 0.05, 1.7), 0.09), (x, y, z) => 6.35 + 0.5 * Math.sin(x * 1.6) + 0.35 * Math.sin(z * 2.1) - y), g(0.14, 0.03)),
  ];
}
/** Martelo de forja: cabeça de ferro com a base em brasa. */
function martelo(): Peca[] {
  const cabeca = une(0.1, caixa([0, 2.1, 0], [2.95, 1.7, 2.95], 0.3), caixa([0, 4.3, 0], [2.2, 0.7, 2.2], 0.25)), cinta = une(0, caixa([0, 1.5, 0], [3.1, 0.26, 3.1], 0.1), caixa([0, 3.1, 0], [3.1, 0.26, 3.1], 0.1));
  const rebite: F = (x, y, z) => { const a = Math.abs(x), c = Math.abs(z), [u, v] = a > c ? [c, a] : [a, c]; return Math.min(...[0.5, 1.5, 2.5].flatMap((k) => [1.5, 3.1].map((h) => Math.hypot(u - k, y - h, v - 3.1) - 0.17))); };
  return [
    peca((x, y, z, _a, ny) => mistura(0x3a3540, 0x757082, 0.35 + ny * 0.3 + 0.15 * Math.sin(x * 2 + z * 3 + y)), rugas(cabeca, 0.04, 2.1), g(0.12, 0.02, { rug: 0.55, met: 0.6 })),
    peca(0xc07a2a, cinta, g(0.1, 0.02, { rug: 0.4, met: 0.8 })), peca(0xffd27a, rebite, g(0.06, 0.014, { rug: 0.35, met: 0.8 })),
    peca((_x, y) => mistura(0xffd25a, 0xff3c08, y * 1.1), caixa([0, 0.32, 0], [2.8, 0.34, 2.8], 0.15), g(0.12, 0.02, { luz: 1 })),
    peca(FERRO, une(0.1, cil([0, 8.5, 0], 'y', 4, 0.85, 0.1), cil([0, 5.2, 0], 'y', 0.35, 1.25, 0.1), cil([0, 12.3, 0], 'y', 0.35, 1.25, 0.1)), g(0.13, 0.025, { rug: 0.4, met: 0.8 })),
  ];
}
/** Pedra redonda de raio 1, com faixa entalhada. */
function bola(): Peca[] {
  const e = rugas(esfera([0, 0, 0], 1), 0.05, 4.2), faixa: F = (x) => Math.abs(x) - 0.2;
  const glifo = roda(8, 'x', caixa([0, 1, 0], [0.1, 0.12, 0.13], 0.03));
  return [peca(PEDRA, corta(0.03, e, inter(0, infla(e, 0.05), (x) => Math.abs(Math.abs(x) - 0.27) - 0.035)), g(0.045, 0.007)), peca(0xa04a2c, inter(0.01, infla(e, 0.012), faixa), g(0.045, 0.008)), peca(0xe8c860, glifo, g(0.03, 0.007))];
}
/** Cone do gêiser, com 2,6 m de raio e boca acesa. */
function fumarola(): Peca[] {
  const cone: F = (x, y, z) => { const a = Math.atan2(z, x), r = Math.hypot(x, z); return Math.max((Math.abs(r - 1.55) - 0.75 + y * 1.1 + 0.1 * Math.sin(a * 7) + 0.06 * Math.sin(a * 13 + 1)) * 0.6, -0.3 - y); };
  return [peca((x, y, z) => mistura(0x3a2a2c, 0x7a5a50, y * 0.8 + 0.2 * Math.sin(Math.atan2(z, x) * 7)), cone, g(0.08, 0.014)), peca((x, _y, z) => mistura(0xffd25a, 0xff4a0a, Math.hypot(x, z) * 0.7), cil([0, 0.08, 0], 'y', 0.06, 1.35, 0.03), g(0.09, 0.02, { luz: 1 }))];
}
function basalto(): Peca[] {
  const hex = (x0: number, z0: number, r: number, h: number): F => (x, y, z) => { const a = Math.abs(x - x0), b = Math.abs(z - z0); return Math.max(a * 0.866 + b * 0.5 - r, b - r, y - h, -1.5 - y) * 0.9; };
  const f = une(0, hex(0, 0, 0.72, 3.6), hex(1.66, 0.1, 0.72, 2.5), hex(-1.66, 0, 0.72, 2.9), hex(0.83, 1.5, 0.72, 1.7), hex(-0.83, 1.5, 0.72, 2.2), hex(0.83, -1.5, 0.72, 3.0), hex(-0.83, -1.5, 0.72, 4.4), hex(2.5, 1.5, 0.72, 0.9), hex(-2.5, -1.4, 0.72, 1.6));
  return [peca(BASALTO, infla(f, 0.03), g(0.11, 0.02))];
}
/** Lasca vulcânica com veios acesos. */
function lasca(): Peca[] {
  const f = rugas(une(0.3, gira(caixa([0, 1.5, 0], [0.9, 2.1, 0.8], 0.3), [0.1, 0.3, 0.25]), gira(caixa([1.2, 0.6, 0.3], [0.7, 1.1, 0.6], 0.25), [0, 0.8, -0.35]), caixa([-0.9, 0.2, 0.3], [0.9, 0.7, 0.9], 0.3)), 0.16, 2.1);
  const veio: F = (x, y, z) => Math.abs(Math.sin(x * 1.9 + Math.sin(y * 2.3) * 0.8 + z * 1.2)) * 0.5 - 0.055;
  return [peca(BASALTO, f, g(0.1, 0.018)), peca(BRASA, inter(0.01, infla(f, 0.03), veio, (_x, y) => y - 2.6), g(0.09, 0.02, { luz: 0.85 }))];
}
function tocoQueimado(): Peca[] {
  const f = une(0.1, tubo([[0, -0.3, 0], [0.1, 1.6, 0.05], [-0.15, 3.2, 0], [0.25, 4.9, 0.1]], [0.38, 0.28, 0.2, 0.06]), tubo([[0, 1.9, 0], [0.9, 2.7, 0.2], [1.2, 3.9, 0.1]], [0.15, 0.1, 0.03]), tubo([[-0.1, 2.7, 0], [-0.9, 3.4, -0.3], [-1.0, 4.5, -0.2]], [0.13, 0.09, 0.03]), tubo([[0, 3.4, 0], [0.3, 4.0, 0.8], [0.2, 4.8, 1.0]], [0.1, 0.06, 0.02]));
  return [peca((x, y, z) => mistura(0x1d1a20, 0x4a3f42, 0.4 + 0.4 * Math.sin(y * 5 + x * 4 + z * 3)), f, g(0.07, 0.014))];
}
/** Braseiro de pedra com fogo; serve às duas pistas. */
function braseiro(): Peca[] {
  const lingua = (a: number, h: number): F => elips([Math.cos(a) * 0.22, 1.75 + h * 0.5, Math.sin(a) * 0.22], [0.2, h * 0.62, 0.2]);
  return [peca((x, y, z) => mistura(0x5b5563, 0x9b92a0, 0.4 + 0.3 * Math.sin(y * 4 + x * 3 + z * 2)), une(0.06, caixa([0, 0.05, 0], [0.55, 0.3, 0.55], 0.08), cil([0, 0.75, 0], 'y', 0.6, 0.26, 0.05), cil([0, 1.4, 0], 'y', 0.24, 0.4, 0.05, 0.72)), g(0.06, 0.012)),
    peca((_x, y) => mistura(0xff4a0a, 0xffe070, (y - 1.6) * 0.75), une(0.12, lingua(0, 1.0), lingua(2.1, 0.75), lingua(4.2, 0.85), elips([0, 1.7, 0], [0.5, 0.25, 0.5])), g(0.06, 0.014, { luz: 1 }))];
}

// ---------- ruínas ----------
/** Colosso sentado, com 15 m, para se ver de longe. */
function estatua(): Peca[] {
  const tronco = une(0.5, caixa([0, 6.2, -0.8], [2.6, 3.2, 1.7], 0.6), caixa([0, 2.0, -0.6], [3.2, 2.2, 2.6], 0.4)), perna = espelha(une(0.25, caixa([1.45, 4.0, 2.0], [1.05, 0.95, 2.4], 0.4), caixa([1.5, 1.8, 3.7], [0.95, 2.1, 0.9], 0.3), caixa([1.5, 0.2, 4.4], [1.0, 0.5, 1.4], 0.25)));
  const braco = espelha(une(0.3, caixa([3.2, 7.3, -0.5], [0.8, 1.9, 1.0], 0.4), caixa([2.7, 5.2, 1.6], [0.7, 0.65, 2.3], 0.3), caixa([2.0, 5.1, 3.7], [0.75, 0.4, 0.7], 0.2)));
  const cara = une(0.12, caixa([0, 11.3, -0.3], [1.95, 1.9, 1.7], 0.4), caixa([0, 13.4, -0.4], [2.35, 0.45, 1.9], 0.15), caixa([0, 14.2, -0.5], [1.5, 0.5, 1.3], 0.15), espelha(toro([0.9, 11.8, 1.35], 'z', 0.5, 0.14)), caixa([0, 11.3, 1.5], [0.22, 0.7, 0.3], 0.08), espelha(caixa([2.1, 11.2, -0.2], [0.25, 0.9, 0.5], 0.1)));
  const f = corta(0.05, rugas(une(0.15, tronco, perna, braco, cara), 0.14, 0.9), caixa([0, 10.1, 1.5], [1.1, 0.22, 0.35], 0.05));
  return [peca(PEDRA, f, g(0.26, 0.045)), peca(0x3fffc8, espelha(esfera([0.9, 11.8, 1.38], 0.3)), g(0.07, 0.02, { luz: 0.9 })),
    peca(MUSGO, inter(0.1, infla(f, 0.14), (x, y, z) => 1.2 + 0.6 * Math.sin(x * 1.1 + z * 0.7) - Math.max(y - 13.0, 1.2 - Math.abs(y - 8.9), 0.9 - Math.abs(y - 4.9))), g(0.28, 0.06))];
}
function coluna(): Peca[] {
  const canal: F = (x, _y, z) => 0.05 * Math.cos(Math.atan2(z, x) * 12);
  const fuste: F = (x, y, z) => cil([0, 2.6, 0], 'y', 2.8, 0.72, 0.1, 0.62)(x, y, z) + canal(x, y, z), quebra: F = (x, y, z) => 4.9 + 0.5 * Math.sin(x * 2.5) + 0.35 * Math.sin(z * 3.1) - y;
  const f = rugas(une(0.08, corta(0, fuste, quebra), caixa([0, 0.15, 0], [1.1, 0.35, 1.1], 0.1), gira(cil([2.0, 0.45, 0.6], 'x', 1.0, 0.6, 0.1), [0, 0.5, 0.05], [2, 0.45, 0.6])), 0.05, 2.3);
  return [peca(PEDRA, f, g(0.1, 0.018)), peca(MUSGO, inter(0.05, infla(f, 0.06), (x, y, z) => y - 0.55 - 0.25 * Math.sin(x * 3 + z * 2)), g(0.12, 0.03))];
}
/** Parede baixa de blocos, em módulo de 2 m, no lugar da mureta de madeira. */
function murete(): Peca[] {
  const bloco = (y: number, z: number, h: number): F => caixa([0, y, z], [0.34, 0.27, h], 0.07);
  return [peca(PEDRA, rugas(une(0, bloco(0.1, -0.5, 0.49), bloco(0.1, 0.5, 0.49), bloco(0.66, -0.86, 0.16), bloco(0.66, 0, 0.66), bloco(0.66, 0.86, 0.16), caixa([0, 1.02, 0], [0.42, 0.11, 1.03], 0.05)), 0.02, 3), g(0.07, 0.016)),
    peca(MUSGO, inter(0.03, infla(caixa([0, 1.02, 0], [0.42, 0.11, 1.03], 0.05), 0.035), (x, _y, z) => 0.3 + Math.sin(z * 4.5) * 0.5 + x), g(0.08, 0.02))];
}
function palmeira(): Peca[] {
  const folha: F = (x, y, z) => { const t = Math.max(0, Math.min(1, z / 3.6)), alto = 6.4 + 0.9 * Math.sin(t * 2.2) - 2.3 * t * t, larga = 0.62 * Math.sin(Math.min(1, t * 1.02 + 0.06) * Math.PI) * (0.82 + 0.18 * Math.sin(z * 16)); return Math.max((Math.abs(y - alto + Math.abs(x) * 0.45) - 0.1) * 0.7, Math.abs(x) - larga, -z, z - 3.6) * 0.8; };
  const copa = une(0, roda(5, 'y', folha), gira(move(roda(4, 'y', folha), [0, 0.35, 0]), [0, 0.5, 0]));
  return [peca((_x, y) => mistura(0x7b5a36, 0xb08a55, 0.5 + 0.5 * Math.sin(y * 9)), tubo([[0, -0.4, 0], [0.25, 2, 0.1], [0.15, 4.3, 0], [0, 6.5, 0]], [0.36, 0.26, 0.21, 0.22]), g(0.08, 0.016)),
    peca((x, y, z, _a, ny) => mistura(0x1f7a3a, 0x8fd14f, 0.3 + Math.hypot(x, z) * 0.13 + ny * 0.2 - (6.5 - y) * 0.02), copa, g(0.1, 0.03, { rug: 0.6 })), peca(0xa3622c, une(0.02, esfera([0.3, 6.2, 0.15], 0.21), esfera([-0.2, 6.15, 0.28], 0.2), esfera([0, 6.18, -0.3], 0.21)), g(0.07, 0.016))];
}
/** Árvore de copa larga, com raízes e cipós. */
function figueira(): Peca[] {
  const raiz = roda(5, 'y', cap([0, 1.2, 0.3], [0, -0.3, 1.7], 0.32, 0.14));
  const copa = rugas(une(0.5, elips([0, 8.6, 0], [3.9, 1.9, 3.7]), elips([2.6, 7.6, 1.1], [2.3, 1.4, 2.2]), elips([-2.5, 7.9, -0.8], [2.4, 1.5, 2.3]), elips([0.2, 10.2, -0.3], [2.3, 1.3, 2.2])), 0.32, 1.8);
  const cipo = une(0, ...[[2.6, 1.6], [-2.4, 0.6], [1.2, -2.4], [-1.5, 2.3]].map(([x, z]) => cap([x!, 7.2, z!], [x! * 1.05, 3.6 + x! * 0.3, z!], 0.06, 0.04)));
  return [peca((x, y, z) => mistura(0x5d452f, 0x9a7a52, 0.45 + 0.35 * Math.sin(Math.atan2(z, x) * 9 + y)), une(0.35, tubo([[0, -0.3, 0], [0.2, 3, 0], [0, 7.5, 0]], [0.8, 0.55, 0.5]), raiz, cap([0, 4.6, 0], [2.3, 7.2, 1], 0.35, 0.2), cap([0, 5, 0], [-2.2, 7.4, -0.7], 0.33, 0.2)), g(0.17, 0.03)),
    peca((_x, y, _z, _a, ny) => mistura(0x17602e, 0x74bd48, 0.15 + ny * 0.4 + (y - 7) * 0.1), copa, g(0.24, 0.05)), peca(0x4c9440, cipo, g(0.08, 0.03))];
}
function samambaia(): Peca[] {
  const ramo: F = (x, y, z) => { const t = z / 1.5, alto = 0.15 + 1.5 * t - 1.35 * t * t, larga = 0.3 * (1 - t) * (0.6 + 0.4 * Math.sin(z * 24)) + 0.02; return Math.max((Math.abs(y - alto) - 0.03) * 0.6, Math.abs(x) - larga, -z, z - 1.45) * 0.8; };
  return [peca((x, y, z) => mistura(0x1d7536, 0x9be05a, 0.2 + Math.hypot(x, z) * 0.45 + y * 0.1), une(0, roda(7, 'y', ramo), gira(move(roda(4, 'y', ramo), [0, 0.25, 0]), [0, 0.4, 0])), g(0.05, 0.014, { rug: 0.6 }))];
}
export const perigos = (): Record<string, Modelo> => ({
  c_colosso: { tudo: colosso() }, c_martelo: { tudo: martelo() }, c_bola: { tudo: bola() }, c_fumarola: { tudo: fumarola() }, c_basalto: { tudo: basalto() }, c_lasca: { tudo: lasca() }, c_queimada: { tudo: tocoQueimado() }, c_braseiro: { tudo: braseiro() },
  c_estatua: { tudo: estatua() }, c_coluna: { tudo: coluna() }, c_murete: { tudo: murete() }, c_palmeira: { tudo: palmeira() }, c_figueira: { tudo: figueira() }, c_samambaia: { tudo: samambaia() },
});
