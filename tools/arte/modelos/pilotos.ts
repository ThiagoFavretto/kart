import { caixa, cap, cil, corta, elips, esfera, espelha, type F, faixa, gira, infla, inter, mistura, type Modelo, peca, type Peca, plano, rugas, toro, tubo, une, type V } from '../sdf.ts';
import { BRACO, LARGO } from '../../../src/render/art/medidas.ts';
import { type Estilo, kart } from './karts.ts';

/** Cabeças ficam em torno da origem, olhando para +z. Corpos usam as medidas do kart. */
const fino = { h: 0.01, erro: 0.0011 }, pele = { rug: 0.58, h: 0.014, erro: 0.0011 };
const TINTA = 0x1b1a24;

function olhos(x: number, y: number, z: number, r: V, iris: number, o: { giro?: number; tam?: number; olhar?: number } = {}): Peca[] {
  const giro = o.giro ?? 0.16, tam = o.tam ?? 0.62, dx = o.olhar ?? -0.012;
  const g = (f: F): F => espelha(gira(f, [0, -giro, 0], [x, y, z]));
  const branco = elips([x, y, z], r);
  const disco = (k: number, ox = 0, oy = 0): F => { const a = r[0] * k, b = r[1] * k; return (px, py) => (Math.hypot((px - x - dx - ox) / a, (py - y - oy) / b) - 1) * Math.min(a, b); };
  const frente = plano([0, 0, -1], -z);
  return [
    peca(0xffffff, g(branco), { rug: 0.12, ...fino }),
    peca((_x, py) => mistura(iris, 0xffffff, Math.max(0, (y - py) / r[1]) * 0.45), g(inter(0, infla(branco, 0.003), disco(tam), frente)), { rug: 0.1, h: 0.008, erro: 0.0008 }),
    peca(TINTA, g(inter(0, infla(branco, 0.0055), disco(tam * 0.6), frente)), { rug: 0.08, h: 0.007, erro: 0.0008 }),
    peca(0xffffff, g(inter(0, infla(branco, 0.0085), disco(tam * 0.24, r[0] * 0.2, r[1] * 0.3), frente)), { rug: 0.1, luz: 0.5, h: 0.006, erro: 0.0008 }),
  ];
}
const bochecha = (base: number, rosa: number, x: number, y: number, z: number, r: number): Peca['cor'] => (px, py, pz) =>
  mistura(rosa, base, Math.hypot(Math.abs(px) - x, py - y, pz - z) / r);
/** Sorriso: recorte em meia-lua sobre o rosto. */
function boca(base: F, y: number, larg: number, alt: number, z: number, lingua = 0xff7c7c): Peca[] {
  const lua: F = (px, py, pz) => Math.max((Math.hypot(px / larg, (py - y) / alt) - 1) * alt, py - y - 0.25 * (px * px) / larg, z - pz);
  return [faixa(0x6b1f2e, base, lua, { rug: 0.5, h: 0.008, erro: 0.0009 }, 0.003),
    faixa(lingua, base, (px, py, pz) => Math.max(lua(px, py, pz) + 0.008, (Math.hypot(px / (larg * 0.6), (py - y + alt) / (alt * 0.55)) - 1) * alt), { rug: 0.4, h: 0.008, erro: 0.0009 }, 0.0055)];
}
interface Roupa { roupa: number; manga: number; luva: number; calca: number; sapato: number; largo?: number; gordo?: number }
/** Corpo com enfeites e os dois pedaços do braço, que o jogo dobra: cada um nasce na origem e vai para +z. */
const veste = (o: Roupa, corpoExtra: Peca[], maoExtra: Peca[] = []): Modelo => ({ corpo: [...corpo(o), ...corpoExtra], ...braco(o, maoExtra) });
function braco(o: Roupa, extra: Peca[]): Modelo {
  const s = o.largo ?? 1, L = BRACO.baixo, l = BRACO.cima * s;
  const mao = une(0.03, elips([0, 0, L], [0.078 * s, 0.072 * s, 0.088 * s]), cap([-0.03, 0.045, L], [-0.065, 0.062, L + 0.045], 0.03 * s),
    ...[0, 1, 2].map((i) => cap([0.035, 0.03 - i * 0.042, L + 0.045], [-0.02, 0.02 - i * 0.042, L + 0.08], 0.029 * s)));
  return {
    braco: [peca(o.manga, une(0.02, esfera([0, 0, 0], 0.09 * s), cap([0, 0, 0], [0, 0, l], 0.09 * s, 0.082 * s)), { rug: 0.7, h: 0.016 })],
    mao: [peca(o.manga, cap([0, 0, 0], [0, 0, L - 0.07], 0.082 * s, 0.066 * s), { rug: 0.7, h: 0.016 }),
      peca(o.luva, mao, { rug: 0.55, h: 0.011, erro: 0.0014 }), peca(o.luva, toro([0, 0, L - 0.08], 'z', 0.06 * s, 0.022), { rug: 0.55, h: 0.011 }), ...extra],
  };
}
/** Tronco sentado e pernas. */
function corpo(o: Roupa): Peca[] {
  const s = o.largo ?? 1, g = o.gordo ?? 1;
  const tronco = une(0.09, elips([0, 0.74, -0.2], [0.24 * s * g, 0.22, 0.2 * g]), elips([0, 0.98, -0.2], [0.215 * s, 0.18, 0.165]), espelha(esfera([0.185 * s, 1.04, -0.2], 0.085 * s)));
  const perna = espelha(tubo([[0.12 * s, 0.63, -0.1], [0.17 * s, 0.73, 0.14], [0.17, 0.56, 0.38]], [0.11 * s, 0.095 * s, 0.075 * s]));
  const pe = espelha(une(0.04, elips([0.17, 0.56, 0.47], [0.075, 0.07, 0.13]), elips([0.17, 0.6, 0.55], [0.07, 0.08, 0.07])));
  return [
    peca(o.roupa, tronco, { rug: 0.7, h: 0.018 }), 
    peca(o.calca, perna, { rug: 0.75, h: 0.018 }), peca(o.sapato, pe, { rug: 0.4, h: 0.015 }),
  ];
}
const tronco0 = (s = 1, g = 1): F => une(0.09, elips([0, 0.74, -0.2], [0.24 * s * g, 0.22, 0.2 * g]), elips([0, 0.98, -0.2], [0.215 * s, 0.18, 0.165]), espelha(esfera([0.185 * s, 1.04, -0.2], 0.085 * s)));
const gola = (cor: number, r = 0.15, t = 0.04, y = 1.13): Peca => peca(cor, gira(toro([0, y, -0.18], 'y', r, t), [0.15, 0, 0], [0, y, -0.18]), { rug: 0.7, h: 0.014 });
const estrela = (n: number, R: number, r: number, c: V, t: number): F => {
  const a = Math.PI / n;
  return (x, y, z) => {
    const px = x - c[0], py = y - c[1]; const q = Math.hypot(px, py); let w = Math.atan2(px, py); w = Math.abs(w - Math.round(w / (2 * a)) * 2 * a);
    const u = q * Math.cos(w), v = q * Math.sin(w), ex = r * Math.cos(a) - R, ey = r * Math.sin(a), l = Math.hypot(ex, ey);
    return Math.max(((u - R) * ey - v * ex) / l, Math.abs(z - c[2]) - t) ;
  };
};

// ---------- Pipoca: milho estourado, balde listrado ----------
function pipoca(): Modelo {
  const rosto = une(0.1, elips([0, 0, 0], [0.37, 0.35, 0.34]), elips([0, -0.12, 0.05], [0.32, 0.22, 0.3]));
  const flocos: [V, number][] = [[[0, 0.37, 0.06], 0.2], [[0.23, 0.31, 0.1], 0.165], [[-0.24, 0.29, 0.08], 0.17], [[0.33, 0.14, -0.07], 0.155], [[-0.33, 0.13, -0.06], 0.16], [[0.13, 0.45, -0.1], 0.18], [[-0.14, 0.44, -0.08], 0.17],
    [[0.25, 0.25, -0.2], 0.19], [[-0.24, 0.26, -0.2], 0.185], [[0, 0.3, -0.28], 0.2], [[0.2, 0.05, -0.27], 0.18], [[-0.2, 0.04, -0.27], 0.18], [[0, 0.02, -0.33], 0.17], [[0.02, 0.56, 0.02], 0.13], [[0.1, 0.3, 0.27], 0.12], [[-0.11, 0.31, 0.26], 0.125]];
  const cabelo = une(0.05, ...flocos.map(([c, r]) => une(0.035, esfera(c, r * 0.82), esfera([c[0] + r * 0.45, c[1] + r * 0.4, c[2]], r * 0.55), esfera([c[0] - r * 0.4, c[1] + r * 0.45, c[2] + r * 0.2], r * 0.5), esfera([c[0], c[1] + r * 0.1, c[2] - r * 0.5], r * 0.52))));
  const t = tronco0(1.02, 1.12);
  return {
    cabeca: [
      peca(bochecha(0xffe2a0, 0xff9d6b, 0.24, -0.09, 0.27, 0.13), rosto, { ...pele, erro: 0.0008 }),
      peca((x, y, z, _a, ny) => mistura(0xffc23d, 0xfffaea, 0.45 + ny * 0.5 + Math.sin(x * 19) * Math.sin(y * 17) * Math.sin(z * 18) * 0.5), cabelo, { rug: 0.75, h: 0.016, erro: 0.0012 }),
      ...olhos(0.135, 0.045, 0.27, [0.082, 0.112, 0.07], 0x8a4b12),
      ...boca(rosto, -0.13, 0.11, 0.085, 0.1),
      peca(0xffc873, elips([0, -0.055, 0.355], [0.042, 0.034, 0.035]), { rug: 0.5, ...fino }),
      peca(0xb06a1a, espelha(tubo([[0.08, 0.195, 0.31], [0.14, 0.215, 0.29], [0.2, 0.19, 0.255]], 0.014)), { rug: 0.7, ...fino }),
    ],
    ...veste({ roupa: 0xfff7ec, manga: 0xfff7ec, luva: 0xffb627, calca: 0xd62839, sapato: 0xffb627, largo: LARGO[0]!, gordo: 1.12 }, [
      faixa(0xd62839, t, inter(0, (x, _y, z) => (Math.abs(((Math.atan2(x, z + 0.2) / (Math.PI / 6) + 100) % 1) - 0.5) - 0.25) * 0.11, plano([0, 1, 0], 1.06)), { rug: 0.7, h: 0.013 }, 0.006),
      gola(0xd62839, 0.14, 0.045), peca(0xd62839, espelha(toro([0.235, 1.03, -0.17], 'x', 0.07, 0.02)), { rug: 0.7, h: 0.012 })]),
  };
}

// ---------- Jabuti: casco grande, óculos de corrida ----------
function jabuti(): Modelo {
  const P = 0xa8b85a;
  const rosto = une(0.12, elips([0, 0.05, -0.03], [0.3, 0.3, 0.3]), elips([0, -0.07, 0.17], [0.27, 0.18, 0.22]), espelha(elips([0.13, 0.13, 0.13], [0.13, 0.14, 0.12])));
  const c: V = [0, 0.86, -0.47], R: V = [0.46, 0.46, 0.33];
  const casco = une(0.05, inter(0.06, elips(c, R), plano([0, 0, 1], -0.33)));
  const dir = (a: number, b: number): V => [Math.sin(a) * Math.sin(b), Math.cos(a) * Math.sin(b), -Math.cos(b)];
  const placas: V[] = [[0, 0, -1], ...[0, 1, 2, 3, 4, 5].map((i) => dir((i * Math.PI) / 3, 0.88))];
  const centro = (d: V): V => [c[0] + d[0] * R[0] * 0.9, c[1] + d[1] * R[1] * 0.9, c[2] + d[2] * R[2] * 0.9];
  const placa = (d: V, r: number): F => { const q = centro(d); return inter(0.03, infla(casco, 0.035), (x, y, z) => { const ux = x - q[0], uy = y - q[1], uz = z - q[2], n = ux * d[0] + uy * d[1] + uz * d[2]; return Math.hypot(ux - n * d[0], uy - n * d[1], uz - n * d[2]) - r; }); };
  return {
    cabeca: [
      peca((x, y, z) => mistura(0xd9d98a, P, (y + 0.16 + z * 0.1) * 6), rosto, pele),
      peca(0xffd23f, une(0, ...([[0.16, 0.3, -0.12], [-0.13, 0.32, -0.14], [0.02, 0.28, -0.27], [0.24, 0.1, -0.2], [-0.24, 0.12, -0.19], [0.0, 0.1, -0.34]] as V[]).map((q, i) => inter(0.004, infla(rosto, 0.004), esfera(q, i % 2 ? 0.055 : 0.07)))), { rug: 0.58, h: 0.01 }),
      ...olhos(0.12, 0.105, 0.265, [0.085, 0.105, 0.065], 0x3d6b1f),
      ...boca(rosto, -0.085, 0.15, 0.08, 0.15),
      peca(0x59662c, espelha(elips([0.035, 0.0, 0.385], [0.011, 0.014, 0.01])), { h: 0.006 }),
      // Óculos na testa
      peca(0x6b3f22, gira(inter(0.01, infla(rosto, 0.018), (_x, y) => Math.abs(y - 0.2) - 0.03), [-0.2, 0, 0]), { rug: 0.7, h: 0.012 }),
      peca(0xf5e6a8, espelha(gira(toro([0.115, 0.31, 0.17], 'z', 0.085, 0.024), [-0.95, 0.15, 0], [0.115, 0.31, 0.17])), { rug: 0.3, h: 0.01 }),
      peca(0x58c7f2, espelha(gira(elips([0.115, 0.31, 0.17], [0.085, 0.085, 0.032]), [-0.95, 0.15, 0], [0.115, 0.31, 0.17])), { rug: 0.05, met: 0.25, h: 0.01 }),
      peca(0x6b3f22, cap([-0.03, 0.325, 0.18], [0.03, 0.325, 0.18], 0.016), { h: 0.01 }),
    ],
    ...veste({ roupa: 0xe8d98c, manga: P, luva: P, calca: 0x3f7f56, sapato: 0x7a4a26, largo: LARGO[1]! }, [
      peca(0x6e4220, casco, { rug: 0.45, h: 0.018 }),
      peca((x, y, z) => { let m = 9; for (const d of placas) { const q = centro(d); m = Math.min(m, Math.hypot(x - q[0], y - q[1], z - q[2])); } return mistura(0xffcf4a, 0xa4632c, (m - 0.04) * 11); }, une(0, ...placas.map((d, i) => placa(d, i ? 0.155 : 0.17))), { rug: 0.35, h: 0.013, erro: 0.001 }),
      peca(0xf2e2ab, inter(0.02, toroElip(c, [0.475, 0.475], -0.355, 0.052), () => -1), { rug: 0.5, h: 0.016 }),
      peca(0xe4572e, une(0.03, gira(toro([0, 1.13, -0.16], 'y', 0.15, 0.05), [0.15, 0, 0], [0, 1.13, -0.16]), esfera([0.1, 1.08, -0.02], 0.055), cap([0.11, 1.06, 0], [0.16, 0.9, 0.03], 0.035, 0.05)), { rug: 0.75, h: 0.014 })]),
  };
}
const toroElip = (c: V, r: readonly [number, number], z: number, t: number): F => (x, y, pz) => { const a = Math.atan2(y - c[1], x - c[0]), rr = (r[0] * r[1]) / Math.hypot(r[1] * Math.cos(a), r[0] * Math.sin(a)); return Math.hypot(Math.hypot(x - c[0], y - c[1]) - rr, pz - z) - t; };

// ---------- Lina: rabos de cavalo, faixa de corrida ----------
function lina(): Modelo {
  const P = 0xffd3b3, C = 0xff4f87;
  const rosto = une(0.1, elips([0, 0.02, 0], [0.34, 0.33, 0.32]), elips([0, -0.14, 0.06], [0.24, 0.18, 0.24]));
  const cranio = elips([0, 0.07, -0.05], [0.4, 0.37, 0.37]);
  const franja = une(0.04, ...[[-0.2, 0.3, 0.2, -0.33, 0.08, 0.2], [-0.05, 0.35, 0.24, -0.2, 0.17, 0.31], [0.08, 0.36, 0.24, 0.02, 0.19, 0.345], [0.18, 0.32, 0.2, 0.2, 0.15, 0.3], [0.27, 0.25, 0.13, 0.34, 0.03, 0.17]].map(([a, b, c, d, e, f]) => cap([a!, b!, c!], [d!, e!, f!], 0.1, 0.035)));
  const cabelo = une(0.06, corta(0.05, cranio, elips([0, -0.06, 0.26], [0.33, 0.32, 0.3])), franja, espelha(cap([0.34, 0.05, 0.08], [0.33, -0.15, 0.13], 0.06, 0.022)));
  const rabo = espelha(une(0.05, tubo([[0.3, 0.27, -0.2], [0.5, 0.4, -0.3], [0.63, 0.24, -0.42], [0.62, -0.04, -0.47], [0.72, -0.2, -0.52]], [0.07, 0.145, 0.165, 0.11, 0.015]), tubo([[0.45, 0.3, -0.32], [0.52, 0.1, -0.44], [0.5, -0.12, -0.45]], [0.1, 0.1, 0.012])));
  const mecha = (f: F, n: number): F => rugas(f, 0.006, n);
  const t = tronco0(0.9);
  return {
    cabeca: [
      peca(bochecha(P, 0xff9f96, 0.215, -0.085, 0.24, 0.12), rosto, { ...pele, erro: 0.0008 }),
      peca((_x, y) => mistura(0xe0336d, C, (y + 0.25) * 2.4), mecha(cabelo, 17), { rug: 0.42, h: 0.013 }),
      peca((_x, y) => mistura(0xffa3c2, C, (y + 0.22) * 2.6), mecha(rabo, 15), { rug: 0.42, h: 0.015 }),
      peca(0xffffff, espelha(gira(toro([0.345, 0.3, -0.21], 'x', 0.072, 0.034), [0, 0.5, 0.6], [0.345, 0.3, -0.21])), { rug: 0.4, h: 0.011 }),
      peca(0xffffff, inter(0.012, infla(cranio, 0.028), gira((_x, y) => Math.abs(y - 0.25) - 0.04, [0.28, 0, 0])), { rug: 0.45, h: 0.013 }),
      peca(0xffc61a, gira(inter(0.01, estrela(5, 0.075, 0.036, [0.19, 0.32, 0.32], 0.02)), [-0.35, 0.45, 0], [0.19, 0.32, 0.32]), { rug: 0.25, met: 0.3, h: 0.007 }),
      ...olhos(0.135, 0.005, 0.255, [0.078, 0.108, 0.062], 0x2f8fd6, { tam: 0.68 }),
      peca(TINTA, espelha(tubo([[0.065, 0.095, 0.322], [0.135, 0.13, 0.31], [0.205, 0.1, 0.27], [0.235, 0.115, 0.245]], [0.008, 0.014, 0.014, 0.005])), { h: 0.007, erro: 0.0009 }),
      ...boca(rosto, -0.155, 0.08, 0.06, 0.1),
      peca(0xffbd9b, elips([0, -0.085, 0.325], [0.028, 0.022, 0.025]), { rug: 0.5, ...fino }),
      peca(P, espelha(elips([0.335, -0.02, 0.0], [0.04, 0.07, 0.05])), pele),
    ],
    ...veste({ roupa: 0xffffff, manga: C, luva: 0xffffff, calca: 0x2b3152, sapato: C, largo: LARGO[2]! }, [
      faixa(C, t, (x) => Math.abs(Math.abs(x) - 0.15) - 0.05, { rug: 0.7, h: 0.013 }), faixa(0xffc61a, t, (x) => Math.abs(x) - 0.012, { rug: 0.3, h: 0.01 }),
      faixa(0x2b3152, t, (_x, y) => Math.abs(y - 0.68) - 0.035, { rug: 0.5, h: 0.013 }, 0.01), gola(0xffffff, 0.125, 0.038),
      peca(P, cap([0, 1.08, -0.17], [0, 1.25, -0.15], 0.085), pele)]),
  };
}

// ---------- Faísca: robô de tela ----------
function faisca(): Modelo {
  const B = 0x2f7df6, Y = 0xffc61a;
  const cab = une(0.05, caixa([0, 0.02, -0.02], [0.37, 0.3, 0.3], 0.15));
  const tela = inter(0.02, infla(cab, 0.012), caixa([0, 0, 0.3], [0.285, 0.205, 0.2], 0.1));
  const moldura = inter(0.012, infla(cab, 0.022), (x, y, z) => Math.abs(caixa([0, 0, 0.3], [0.305, 0.225, 0.2], 0.11)(x, y, z)) - 0.02, plano([0, 0, -1], -0.08));
  const raio = (c: V, s: number): F => { const f = une(0.006, cap([0.06, 0.16, 0], [-0.05, 0.0, 0], 0.03, 0.042), cap([-0.05, 0.0, 0], [0.05, 0.01, 0], 0.036), cap([0.05, 0.01, 0], [-0.04, -0.17, 0], 0.042, 0.012)); return (x, y, z) => f((x - c[0]) / s, (y - c[1]) / s, (z - c[2]) / s) * s; };
  const t = tronco0(1.02, 1.02), luz = 0x6ff3ff;
  return {
    cabeca: [
      peca(B, cab, { rug: 0.22, h: 0.018 }), peca(0x0d1330, tela, { rug: 0.06, h: 0.014 }), peca(0xe9eef7, moldura, { rug: 0.3, h: 0.011 }),
      peca(luz, espelha(inter(0.006, infla(tela, 0.005), (x, y) => (Math.hypot((x - 0.13) / 0.052, (y - 0.035) / 0.085) - 1) * 0.052, plano([0, 0, -1], -0.15))), { luz: 1, h: 0.008 }),
      peca(0xffffff, espelha(inter(0, infla(tela, 0.008), (x, y) => Math.hypot(x - 0.147, y - 0.075) - 0.018, plano([0, 0, -1], -0.15))), { luz: 1, h: 0.006 }),
      peca(luz, inter(0.004, infla(tela, 0.005), (x, y) => Math.max(Math.abs(Math.hypot(x, y + 0.05) - 0.075) - 0.013, y + 0.075), plano([0, 0, -1], -0.15)), { luz: 1, h: 0.007 }),
      // Faixa do topo, orelhas e antena em raio
      faixa(0xe9eef7, cab, inter(0, (x) => Math.abs(x) - 0.07, plano([0, -1, 0], -0.2)), { rug: 0.25, h: 0.013 }),
      peca(Y, espelha(une(0.01, cil([0.39, 0.02, -0.03], 'x', 0.045, 0.125, 0.03))), { rug: 0.3, h: 0.012 }),
      peca(0xe9eef7, espelha(cil([0.435, 0.02, -0.03], 'x', 0.02, 0.07, 0.015)), { rug: 0.3, h: 0.01 }),
      peca(0x9aa2b0, une(0.01, cap([0, 0.3, -0.03], [0, 0.44, -0.03], 0.022), cil([0, 0.325, -0.03], 'y', 0.025, 0.075, 0.02)), { rug: 0.25, met: 1, h: 0.01 }),
      peca(Y, raio([0, 0.58, -0.03], 1.05), { rug: 0.25, luz: 0.25, h: 0.011 }),
      // Parafusos e painel da nuca
      peca(0x1f5fd6, inter(0.01, infla(cab, 0.01), caixa([0, 0.02, -0.33], [0.2, 0.14, 0.1], 0.05)), { rug: 0.3, h: 0.014 }),
      peca(0xff5d3b, une(0, ...[-0.1, 0, 0.1].map((x) => elips([x, 0.02, -0.33], [0.03, 0.03, 0.02]))), { luz: 0.6, rug: 0.2, h: 0.008 }),
    ],
    ...veste({ roupa: B, manga: 0x9aa2b0, luva: Y, calca: 0x9aa2b0, sapato: B, largo: LARGO[3]!, gordo: 1.02 }, [
      peca(0xe9eef7, inter(0.01, infla(t, 0.012), caixa([0, 0.92, 0], [0.13, 0.12, 0.2], 0.05)), { rug: 0.3, h: 0.012 }),
      peca(luz, elips([0, 0.94, -0.025], [0.06, 0.06, 0.025]), { luz: 1, h: 0.009 }),
      peca(Y, espelha(une(0.01, esfera([0.235, 1.06, -0.2], 0.1))), { rug: 0.3, h: 0.014 }),
      peca(0x3a3e4b, une(0, ...[0, 1, 2].map((i) => toro([0, 1.12 + i * 0.045, -0.18], 'y', 0.08, 0.026))), { rug: 0.5, met: 0.5, h: 0.011 })], [peca(Y, esfera([0, 0, 0], 0.086), { rug: 0.3, h: 0.014 })]),
  };
}

// ---------- Brasa: ave de crista em chamas ----------
function brasa(): Modelo {
  const V1 = 0xe63329, L = 0xff8c1a, A = 0xffd23f;
  const rosto = une(0.1, elips([0, 0.02, 0], [0.34, 0.34, 0.33]), elips([0, -0.12, 0.02], [0.33, 0.24, 0.3]), espelha(cap([0.26, -0.1, -0.05], [0.4, -0.2, -0.16], 0.1, 0.02)));
  const chama = une(0.07,
    tubo([[0, 0.25, 0.13], [0, 0.46, 0.13], [0, 0.62, 0.02], [0, 0.72, -0.14]], [0.13, 0.115, 0.07, 0.008]),
    tubo([[0, 0.27, -0.08], [0, 0.5, -0.16], [0, 0.62, -0.32], [0, 0.7, -0.5]], [0.15, 0.13, 0.08, 0.008]),
    tubo([[0, 0.1, -0.24], [0, 0.26, -0.4], [0, 0.32, -0.56], [0, 0.42, -0.72]], [0.16, 0.12, 0.07, 0.008]),
    espelha(tubo([[0.13, 0.24, -0.05], [0.22, 0.4, -0.13], [0.25, 0.52, -0.27]], [0.1, 0.075, 0.008])), espelha(tubo([[0.17, 0.1, -0.22], [0.24, 0.2, -0.38], [0.24, 0.27, -0.53]], [0.1, 0.07, 0.008])));
  const mascara = inter(0.02, infla(rosto, 0.012), espelha(elips([0.13, 0.02, 0.27], [0.17, 0.2, 0.2])));
  const pena = (c: V, d: V, r: number): F => gira(elips([c[0], c[1], c[2]], [r * 0.5, r * 0.18, r]), d, c);
  return {
    cabeca: [
      peca((_x, y, z) => mistura(V1, 0xb81d22, (-y - 0.05) * 2 - z), rosto, pele),
      peca((_x, y, z) => mistura(V1, mistura(L, A, (y - z * 0.7 - 0.62) * 2.4), (y - z * 0.7 - 0.3) * 2.6), chama, { rug: 0.45, luz: 0.12, h: 0.014 }),
      peca(0xfff0d6, mascara, { rug: 0.6, h: 0.012 }),
      ...olhos(0.135, 0.05, 0.285, [0.078, 0.1, 0.06], 0xd97706, { tam: 0.58 }),
      peca(0x7c1016, espelha(tubo([[0.045, 0.12, 0.36], [0.13, 0.17, 0.345], [0.225, 0.185, 0.285]], [0.022, 0.026, 0.01])), { rug: 0.6, h: 0.009 }),
      // Bico
      peca((_x, _y, z) => mistura(0xffb01f, 0xff7a00, (z - 0.36) * 7), une(0.04, elips([0, -0.06, 0.32], [0.13, 0.085, 0.1]), tubo([[0, -0.03, 0.34], [0, -0.05, 0.46], [0, -0.13, 0.52]], [0.085, 0.06, 0.012])), { rug: 0.3, ...fino }),
      peca(0xd95f00, une(0.03, elips([0, -0.135, 0.31], [0.1, 0.045, 0.1]), cap([0, -0.135, 0.34], [0, -0.16, 0.42], 0.045, 0.02)), { rug: 0.3, ...fino }),
      peca(0x7c1016, espelha(elips([0.035, -0.03, 0.432], [0.012, 0.009, 0.01])), { h: 0.006 }),
    ],
    ...veste({ roupa: 0x2b2d42, manga: V1, luva: L, calca: 0x2b2d42, sapato: L, largo: LARGO[4]!, gordo: 1.02 }, [
      faixa(0xfff0d6, tronco0(1.08, 1.02), (x, y, z) => Math.max((Math.hypot(x / 0.11, (y - 1.0) / 0.19) - 1) * 0.11, -0.2 - z), { rug: 0.8, h: 0.013 }),
      faixa(A, tronco0(1.08, 1.02), (_x, y) => Math.abs(y - 0.7) - 0.022, { rug: 0.4, h: 0.012 }, 0.008),
      gola(0xfff0d6, 0.15, 0.06),
      // Cauda por cima do encosto
      peca((_x, y, z) => mistura(L, V1, (z + 1.12) * 3.2), une(0.02, pena([0, 0.98, -0.72], [0.55, 0, 0], 0.3), espelha(pena([0.15, 0.95, -0.7], [0.5, 0.35, 0], 0.27)), espelha(pena([0.27, 0.9, -0.66], [0.45, 0.65, 0], 0.22))), { rug: 0.55, h: 0.013 }),
      // Penas nos ombros
      peca(L, espelha(une(0.02, ...[0, 1, 2].map((i) => cap([0.25, 1.05 - i * 0.05, -0.2], [0.42 - i * 0.02, 1.02 - i * 0.07, -0.33], 0.06, 0.008)))), { rug: 0.55, h: 0.013 })]),
  };
}

// ---------- Trovão: touro grande ----------
function trovao(): Modelo {
  const P = 0x6d4bb0, M = 0xc9b3ef;
  const rosto = une(0.12, elips([0, 0.07, -0.04], [0.37, 0.33, 0.33]), elips([0, -0.09, 0.14], [0.28, 0.24, 0.26]), espelha(elips([0.17, 0.2, 0.17], [0.14, 0.07, 0.1])));
  const focinho = une(0.06, elips([0, -0.15, 0.31], [0.265, 0.165, 0.16]), espelha(elips([0.11, -0.1, 0.38], [0.11, 0.1, 0.1])));
  const chifre = espelha(tubo([[0.27, 0.25, -0.03], [0.47, 0.3, -0.02], [0.6, 0.43, 0.03], [0.58, 0.62, 0.08]], [0.105, 0.095, 0.065, 0.01]));
  const topete = une(0.05, ...([[0, 0.4, 0.16, 0, 0.52, 0.3, 0.11], [0.09, 0.4, 0.06, 0.12, 0.6, 0.12, 0.11], [-0.09, 0.4, 0.06, -0.1, 0.58, 0.14, 0.11], [0, 0.38, -0.08, 0, 0.64, -0.12, 0.13], [0, 0.28, -0.24, 0, 0.5, -0.38, 0.13], [0, 0.1, -0.33, 0, 0.24, -0.52, 0.12], [0, -0.08, -0.33, 0, -0.02, -0.52, 0.1]] as const).map(([a, b, c, d, e, f, r]) => cap([a, b, c], [d, e, f], r, 0.012)));
  return {
    cabeca: [
      peca((_x, y) => mistura(0x553893, P, (y + 0.3) * 2.2), rosto, { ...pele, h: 0.017 }),
      peca((_x, y) => mistura(0xb096de, M, (y + 0.32) * 4), focinho, { ...pele, h: 0.014 }),
      peca((x, y) => mistura(0xfff4dc, 0xc79a5e, 1 - (Math.abs(x) - 0.28) * 5 - Math.max(0, y - 0.4) * 4), chifre, { rug: 0.3, h: 0.014 }),
      peca(0xffc61a, espelha(gira(toro([0.36, 0.275, -0.025], 'x', 0.1, 0.028), [0, 0, 0.25], [0.36, 0.275, -0.025])), { rug: 0.2, met: 1, h: 0.011 }),
      peca(0x8ed12f, topete, { rug: 0.6, h: 0.015 }),
      peca(P, espelha(une(0.03, gira(elips([0.46, 0.1, -0.1], [0.16, 0.08, 0.05]), [0, 0.4, -0.35], [0.46, 0.1, -0.1]))), pele),
      peca(M, espelha(gira(elips([0.47, 0.1, -0.072], [0.11, 0.045, 0.035]), [0, 0.4, -0.35], [0.46, 0.1, -0.1])), { h: 0.01 }),
      ...olhos(0.145, 0.1, 0.27, [0.072, 0.08, 0.055], 0x6fae1e, { tam: 0.6 }),
      peca(0x3d2670, espelha(tubo([[0.05, 0.15, 0.345], [0.14, 0.195, 0.33], [0.24, 0.235, 0.26]], [0.032, 0.036, 0.016])), { rug: 0.7, h: 0.01 }),
      peca(0x3d2670, espelha(gira(elips([0.1, -0.085, 0.475], [0.036, 0.024, 0.02]), [0, 0.3, 0.3], [0.1, -0.085, 0.475])), { h: 0.008 }),
      peca(0xffc61a, inter(0.01, toro([0, -0.16, 0.47], 'z', 0.06, 0.018), plano([0, 1, 0], -0.13)), { rug: 0.2, met: 1, h: 0.008 }),
      faixa(0x4d1b3d, focinho, (x, y, z) => Math.max(Math.abs(y + 0.235 - x * x * 0.9) - 0.012, Math.abs(x) - 0.17, 0.2 - z), { h: 0.007 }, 0.002),
    ],
    ...veste({ roupa: 0x8ed12f, manga: P, luva: P, calca: 0x2b2d42, sapato: 0x2b2d42, largo: LARGO[5]!, gordo: 1.0 }, [
      faixa(0x2b2d42, tronco0(1.34), (x) => Math.abs(Math.abs(x) - 0.17) - 0.04, { rug: 0.5, h: 0.015 }, 0.012),
      faixa(0xffe14d, tronco0(1.34), (x, y, z) => raioPlano(x, y - 0.95) + (z > -0.2 ? 9 : 0), { rug: 0.4, h: 0.011 }, 0.008),
      peca(0xffc61a, espelha(cil([0.165, 0.9, -0.005], 'z', 0.03, 0.035, 0.012)), { rug: 0.2, met: 1, h: 0.01 }),
      peca(P, cap([0, 1.05, -0.2], [0, 1.28, -0.12], 0.19, 0.17), pele)], [peca(0x2b2d42, toro([0, 0, 0.24], 'z', 0.1, 0.03), { rug: 0.5, h: 0.012 })]),
  };
}
/** Raio em duas dimensões, para pintar nas costas. */
const raioPlano = (x: number, y: number) => Math.min(
  seg(x, y, 0.06, 0.16, -0.04, 0.0) - 0.035, seg(x, y, -0.04, 0.0, 0.05, 0.01) - 0.03, seg(x, y, 0.05, 0.01, -0.05, -0.16) - 0.022);
const seg = (x: number, y: number, a: number, b: number, c: number, d: number) => { const h = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(x - a - (c - a) * h, y - b - (d - b) * h); };

const ESTILOS: Estilo[] = [
  { base: 0xffc21f, trim: 0xfff7ec, extra: 0xd62839, aro: 0xd62839, tipo: 'leve' },
  { base: 0x36a364, trim: 0xf2e2ab, extra: 0xe4572e, aro: 0xf2e2ab, tipo: 'leve' },
  { base: 0xff4f87, trim: 0xffffff, extra: 0xffc61a, aro: 0xffffff, tipo: 'media' },
  { base: 0x2f7df6, trim: 0xe9eef7, extra: 0xffc61a, aro: 0xffc61a, tipo: 'media' },
  { base: 0xe02f2a, trim: 0x2b2d42, extra: 0xffb01f, aro: 0xffb01f, tipo: 'pesada' },
  { base: 0x6d4bb0, trim: 0x8ed12f, extra: 0xffc61a, aro: 0x8ed12f, tipo: 'pesada' },
];
export const pilotos = (): Record<string, Modelo> => Object.fromEntries([pipoca, jabuti, lina, faisca, brasa, trovao].map((f, i) => {
  const m = f(), k = kart(ESTILOS[i]!);
  return [`piloto${i}`, { corpo: [...k.corpo!, ...m.corpo!], cabeca: m.cabeca!, braco: m.braco!, mao: m.mao!, roda: k.roda! }];
}));
