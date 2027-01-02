import { caixa, cap, cil, corta, elips, esfera, espelha, type F, faixa, gira, infla, inter, type Modelo, move, peca, type Peca, plano, roda, toro, tubo, une } from '../sdf.ts';
import { type Carroceria, CARROCERIAS, EIXOS, MARCA, RAIO } from '../../../src/render/art/medidas.ts';

const M = MARCA;
const PRETO = 0x1d1f27, CINZA = 0x3a3e4b, CROMO = 0xd5dbe4;
const cromo = { rug: 0.16, met: 1 }, pintura = { rug: 0.22, h: 0.022, erro: 0.002 }, borracha = { rug: 0.85 };

const miolo = (x: number, r = 0.04): Peca => peca(CROMO, une(0, cil([x, 0, 0], 'x', 0.02, r, 0.012), cil([-x, 0, 0], 'x', 0.02, r, 0.012)), { ...cromo, h: 0.01 });
const doisLados = (f: F): F => une(0, f, gira(f, [0, Math.PI, 0]));
/** Roda de rolimã: baixa, larga e toda colorida, com esferas à mostra. */
function rolima(): Peca[] {
  const R = RAIO[0]!, L = 0.17;
  return [
    peca(M.aro, corta(0.012, cil([0, 0, 0], 'x', L, R, 0.06), cil([L, 0, 0], 'x', 0.06, 0.19, 0.01), cil([-L, 0, 0], 'x', 0.06, 0.19, 0.01)), { rug: 0.3, h: 0.014, erro: 0.0022 }),
    peca(0xf4f6fb, une(0, toro([0.07, 0, 0], 'x', R + 0.002, 0.014), toro([-0.07, 0, 0], 'x', R + 0.002, 0.014)), { rug: 0.5, h: 0.012, erro: 0.0025 }),
    peca(CINZA, cil([0, 0, 0], 'x', 0.1, 0.19, 0.01), { rug: 0.5, met: 0.7, h: 0.025 }),
    peca(CROMO, doisLados(roda(8, 'x', esfera([0.1, 0.13, 0], 0.04))), { ...cromo, h: 0.012, erro: 0.0025 }),
    miolo(0.115, 0.06),
  ];
}
function padrao(): Peca[] {
  const larg = 0.175, R = RAIO[1]!;
  const pneu = corta(0.012,
    une(0.03, cil([0, 0, 0], 'x', larg, R, 0.075), toro([larg - 0.03, 0, 0], 'x', 0.255, 0.035), toro([-larg + 0.03, 0, 0], 'x', 0.255, 0.035)),
    cil([larg, 0, 0], 'x', 0.1, 0.205, 0.01), cil([-larg, 0, 0], 'x', 0.1, 0.205, 0.01),
    toro([0.055, 0, 0], 'x', R + 0.004, 0.016), toro([-0.055, 0, 0], 'x', R + 0.004, 0.016),
    roda(16, 'x', espelha(gira(caixa([0.13, R + 0.005, 0], [0.065, 0.022, 0.014], 0.006), [0, 0.35, 0], [0.13, R, 0]))));
  const aro = une(0.012, toro([0.085, 0, 0], 'x', 0.19, 0.022), roda(5, 'x', cap([0.08, 0.05, 0], [0.1, 0.18, 0], 0.036, 0.026)), cil([0.06, 0, 0], 'x', 0.045, 0.075, 0.02));
  return [
    peca(0x23252d, pneu, { ...borracha, h: 0.013, erro: 0.0022 }),
    peca(M.aro, doisLados(aro), { rug: 0.28, met: 0.25, h: 0.012, erro: 0.0022 }),
    peca(0x14151a, cil([0, 0, 0], 'x', 0.05, 0.2, 0.01), { rug: 0.9, h: 0.03 }), miolo(0.105),
  ];
}
/** Lisa, de asfalto: larga, sem sulcos, com uma faixa pintada no flanco e aro de raios finos. */
function lisa(): Peca[] {
  const larg = 0.205, R = RAIO[2]!;
  const pneu = corta(0.012, cil([0, 0, 0], 'x', larg, R, 0.045), cil([larg, 0, 0], 'x', 0.09, 0.235, 0.01), cil([-larg, 0, 0], 'x', 0.09, 0.235, 0.01));
  const aro = une(0.008, toro([0.12, 0, 0], 'x', 0.222, 0.018), roda(10, 'x', cap([0.1, 0.04, 0], [0.12, 0.215, 0], 0.016, 0.011)), cil([0.1, 0, 0], 'x', 0.03, 0.06, 0.015));
  return [
    peca(0x191a20, pneu, { rug: 0.45, h: 0.014, erro: 0.0022 }),
    faixa(M.aro, pneu, (x, y, z) => Math.max(Math.abs(Math.hypot(y, z) - 0.285) - 0.012, 0.15 - Math.abs(x)), { rug: 0.4, h: 0.011, erro: 0.0025 }, 0.006),
    peca(CROMO, doisLados(aro), { ...cromo, h: 0.01, erro: 0.0025 }),
    peca(0x14151a, cil([0, 0, 0], 'x', 0.07, 0.23, 0.01), { rug: 0.9, h: 0.03 }), miolo(0.135, 0.035),
  ];
}
/** De trator: alta, com garras grossas em espinha. */
function trator(): Peca[] {
  const larg = 0.21, R = RAIO[3]! - 0.045;
  const pneu = corta(0.012, une(0.03, cil([0, 0, 0], 'x', larg - 0.01, R, 0.08), toro([larg - 0.04, 0, 0], 'x', 0.27, 0.04), toro([-larg + 0.04, 0, 0], 'x', 0.27, 0.04)),
    cil([larg, 0, 0], 'x', 0.1, 0.2, 0.01), cil([-larg, 0, 0], 'x', 0.1, 0.2, 0.01));
  const garra = espelha(gira(caixa([0.1, R + 0.012, 0], [0.11, 0.035, 0.03], 0.012), [0, 0.5, 0], [0.1, R, 0]));
  const aro = une(0.02, toro([0.1, 0, 0], 'x', 0.185, 0.026), cil([0.07, 0, 0], 'x', 0.02, 0.18, 0.01), roda(6, 'x', esfera([0.095, 0.11, 0], 0.022)));
  return [
    peca(0x2a2520, une(0.015, pneu, roda(13, 'x', garra)), { ...borracha, h: 0.015, erro: 0.0026 }),
    peca(M.aro, doisLados(aro), { rug: 0.4, met: 0.2, h: 0.013, erro: 0.0024 }), miolo(0.115, 0.055),
  ];
}
export const rodas = (): Record<string, Modelo> => Object.fromEntries([rolima, padrao, lisa, trator].map((f, i) => [`roda${i}`, { tudo: f() }]));

function carroceria(tipo: Carroceria): Peca[] {
  const e = M, L = tipo === 'girino', P = tipo === 'rinoceronte', B = tipo === 'bugue', S = tipo === 'flecha', k = P ? 1.12 : L ? 0.94 : B ? 1.04 : 1;
  const [ex, ef, et] = EIXOS[CARROCERIAS.indexOf(tipo)]!;
  const cava: F = une(0.1, elips([0, 0.9, 0.0], [0.36 * k, 0.5, 0.6]), caixa([0, 0.95, -0.28], [0.32 * k, 0.45, 0.25], 0.12));
  const nariz: F = B
    ? une(0.16, elips([0, 0.47, 0.86], [0.42, 0.25, 0.5]), esfera([0, 0.44, 1.08], 0.26))
    : S
    ? une(0.12, elips([0, 0.4, 0.85], [0.27, 0.16, 0.8]), elips([0, 0.33, 1.3], [0.16, 0.09, 0.36]))
    : L
    ? une(0.16, elips([0, 0.42, 0.95], [0.31, 0.19, 0.5]), esfera([0, 0.4, 1.28], 0.17))
    : P
      ? une(0.12, caixa([0, 0.46, 0.95], [0.38, 0.19, 0.42], 0.15), elips([0, 0.62, 0.8], [0.24, 0.12, 0.4]))
      : une(0.14, elips([0, 0.42, 0.9], [0.36, 0.2, 0.6]), cap([-0.2, 0.33, 1.25], [0.2, 0.33, 1.25], 0.11));
  const lados: F = espelha(S
    ? une(0.06, caixa([0.54, 0.38, -0.12], [0.15, 0.14, 0.42], 0.1), caixa([0.54, 0.5, -0.3], [0.13, 0.12, 0.26], 0.08))
    : L
    ? elips([0.5, 0.36, 0.02], [0.17, 0.15, 0.46])
    : P
      ? une(0.1, caixa([0.58, 0.42, 0.03], [0.17, 0.18, 0.42], 0.11), elips([0.56, 0.58, -0.1], [0.14, 0.12, 0.34]))
      : une(0.12, elips([0.55, 0.39, 0], [0.19, 0.16, 0.5]), elips([0.56, 0.52, -0.25], [0.13, 0.13, 0.3])));
  const tras: F = une(0.14, elips([0, 0.5, -0.72], [0.4 * k, 0.27, 0.4]), elips([0, 0.68, -0.72], [0.24 * k, 0.2, 0.3]));
  const lama: F | null = L || S ? null : B ? espelha(une(0, ...[ef, et].map((z) => corta(0.03, inter(0.05, cil([ex, 0.34, z], 'x', 0.17, 0.47, 0.06), plano([0, -1, 0], -0.42)), cil([ex, 0.34, z], 'x', 0.4, 0.405, 0.02))))) : espelha(corta(0.03,
    inter(0.05, cil([ex, 0.34, ef], 'x', 0.15, 0.455, 0.05), plano([0, -1, -0.25], -0.34)),
    cil([ex, 0.34, ef], 'x', 0.4, 0.395, 0.02)));
  const casco = corta(0.05, une(0.13, caixa([0, 0.29, 0], [0.4 * k, 0.09, 0.95], 0.07), nariz, lados, tras), cava,
    espelha(cil([ex + 0.05, 0.34, ef], 'x', 0.25, 0.4, 0.02)), espelha(cil([ex + 0.05, 0.34, et], 'x', 0.25, 0.4, 0.02)));
  const borda = inter(0.02, infla(casco, 0.012), (x, y, z) => Math.abs(cava(x, y, z)) - 0.035);

  const out: Peca[] = [
    peca(e.base, casco, pintura),
    peca(e.trim, borda, { rug: 0.35, h: 0.016, erro: 0.002 }),
    // Faixas de corrida no nariz e filete lateral.
    faixa(e.trim, casco, inter(0, (x) => Math.abs(Math.abs(x) - 0.085) - 0.045, plano([0, 0, -1], -0.52), plano([0, -1, 0], -0.34)), { rug: 0.25, h: 0.014, erro: 0.0022 }),
    faixa(e.extra, casco, espelha(inter(0, (x, y, z) => Math.abs(y - 0.37 - z * 0.12) - 0.03, (x, _y, z) => Math.max(0.45 - x, Math.abs(z) - 0.37))), { rug: 0.3, h: 0.014, erro: 0.0022 }),
    // Assoalho, eixos e suspensão
    peca(PRETO, une(0.03, caixa([0, 0.21, 0], [0.46 * k, 0.03, 1.0], 0.025), espelha(caixa([0.5 * k, 0.24, 0], [0.16, 0.03, 0.42], 0.025))), { rug: 0.7, h: 0.025 }),
    peca(0x8d95a3, une(0.02, cil([0, 0.34, et], 'x', ex, 0.04), cil([0, 0.34, ef], 'x', ex, 0.035),
      espelha(cap([0.28, 0.42, ef - 0.02], [ex - 0.1, 0.36, ef + 0.02], 0.03)), espelha(cap([0.28, 0.3, ef + 0.12], [ex - 0.1, 0.32, ef], 0.022))), { rug: 0.35, met: 0.9 }),
    // Banco
    peca(0x2b2e39, une(0.06, caixa([0, 0.5, -0.2], [0.25 * k, 0.06, 0.26], 0.05), gira(caixa([0, 0.78, -0.5], [0.26 * k, 0.32, 0.06], 0.055), [-0.2, 0, 0], [0, 0.5, -0.5])), { rug: 0.6, h: 0.02 }),
    peca(e.trim, espelha(gira(cap([0.17 * k, 0.55, -0.435], [0.15 * k, 1.0, -0.435], 0.022), [-0.2, 0, 0], [0, 0.5, -0.5])), { rug: 0.5 }),
    // Volante
    peca(PRETO, gira(une(0.02, toro([0, 0.93, 0.34], 'z', 0.17, 0.028), cap([0, 0.93, 0.34], [-0.16, 0.95, 0.34], 0.022), cap([0, 0.93, 0.34], [0.16, 0.95, 0.34], 0.022), cap([0, 0.93, 0.36], [0, 0.78, 0.36], 0.02)), [0.55, 0, 0], [0, 0.93, 0.34]), { rug: 0.55, h: 0.011 }),
    peca(e.extra, gira(cil([0, 0.93, 0.33], 'z', 0.03, 0.05, 0.015), [0.55, 0, 0], [0, 0.93, 0.34]), { rug: 0.3, h: 0.01 }),
    peca(0x8d95a3, cap([0, 0.9, 0.38], [0, 0.55, 0.72], 0.028), { rug: 0.3, met: 1 }),
    // Faróis
    ...(S ? [peca(0xfff6d8, espelha(gira(elips([0.155, 0.43, 1.33], [0.035, 0.022, 0.1]), [0, -0.3, 0], [0.155, 0.43, 1.33])), { rug: 0.08, luz: 0.35, h: 0.009 })] : B ? [
      peca(CROMO, espelha(toro([0.25, 0.68, 1.17], 'z', 0.115, 0.024)), { ...cromo, h: 0.01 }),
      peca(0xfff6d8, espelha(elips([0.25, 0.68, 1.16], [0.115, 0.115, 0.06])), { rug: 0.08, luz: 0.35, h: 0.012 }),
      peca(e.base, espelha(elips([0.25, 0.67, 1.05], [0.14, 0.135, 0.15])), { ...pintura, h: 0.015 })] : [
    peca(CROMO, espelha(toro([0.215 * k, 0.5, P ? 1.43 : L ? 1.2 : 1.34], 'z', 0.085, 0.022)), { ...cromo, h: 0.009 }),
    peca(0xfff6d8, espelha(elips([0.215 * k, 0.5, P ? 1.42 : L ? 1.19 : 1.33], [0.085, 0.085, 0.05])), { rug: 0.08, luz: 0.35, h: 0.011 }),
    peca(e.base, espelha(elips([0.215 * k, 0.495, P ? 1.31 : L ? 1.08 : 1.21], [0.115, 0.11, 0.13])), { ...pintura, h: 0.014 })]),
  ];
  if (lama) out.push(peca(e.trim, lama, { ...pintura, h: 0.018 }));
  if (lama && !B) out.push(peca(0x8d95a3, espelha(cap([ex - 0.12, 0.74, ef], [0.3, 0.45, ef - 0.05], 0.025)), { rug: 0.35, met: 0.9 }));
  // Flecha: asa na frente e entradas de ar nas laterais.
  if (S) {
    const frente = une(0.02, caixa([0, 0.25, 1.42], [0.58, 0.018, 0.13], 0.016), espelha(caixa([0.58, 0.3, 1.4], [0.018, 0.08, 0.16], 0.015)));
    out.push(peca(e.trim, frente, { ...pintura, h: 0.014 }), faixa(e.extra, frente, (x) => Math.abs(Math.abs(x) - 0.46) - 0.05, { rug: 0.3, h: 0.014 }, 0.004),
      peca(PRETO, espelha(caixa([0.54, 0.45, 0.28], [0.095, 0.085, 0.05], 0.03)), { rug: 0.9, h: 0.014 }),
      peca(e.trim, espelha(corta(0.01, caixa([0.54, 0.45, 0.29], [0.125, 0.115, 0.03], 0.04), caixa([0.54, 0.45, 0.29], [0.095, 0.085, 0.1], 0.03))), { rug: 0.35, h: 0.013 }));
  }
  // Bugue: santantônio atrás do banco, faróis em cima e estepe na traseira.
  if (B) out.push(peca(CROMO, une(0.02, tubo([[-0.4, 0.5, -0.66], [-0.4, 1.0, -0.66], [-0.31, 1.22, -0.66], [0, 1.27, -0.66], [0.31, 1.22, -0.66], [0.4, 1.0, -0.66], [0.4, 0.5, -0.66]], 0.035), espelha(cap([0.37, 1.05, -0.66], [0.42, 0.56, -1.02], 0.026))), { ...cromo, h: 0.014 }),
    peca(0x23252d, toro([0, 0.8, -1.13], 'z', 0.2, 0.09), { ...borracha, h: 0.017 }), peca(e.aro, une(0.01, cil([0, 0.8, -1.15], 'z', 0.06, 0.13, 0.02), roda5()), { rug: 0.3, h: 0.013 }));
  // Para-choque
  const pz = P ? 1.5 : L ? 1.43 : B ? 1.45 : 1.47, pw = P ? 0.56 : L ? 0.4 : 0.5;
  if (!S) out.push(peca(P ? CROMO : e.extra, une(0.02, tubo([[-pw, 0.34, pz - 0.28], [-pw * 0.85, 0.33, pz - 0.05], [0, 0.32, pz], [pw * 0.85, 0.33, pz - 0.05], [pw, 0.34, pz - 0.28]], P ? 0.055 : 0.042), espelha(cap([0.2, 0.33, pz - 0.02], [0.2, 0.32, pz - 0.35], 0.035))), P ? { ...cromo, h: 0.014 } : { rug: 0.3, h: 0.014 }));
  if (P) out.push(peca(PRETO, inter(0.01, infla(nariz, 0.006), caixa([0, 0.43, 1.37], [0.115, 0.1, 0.2], 0.04)), { rug: 0.7, h: 0.012 }),
    peca(CROMO, une(0, ...[-0.07, 0, 0.07].map((x) => cap([x, 0.35, 1.385], [x, 0.51, 1.385], 0.013))), { ...cromo, h: 0.009 }));
  // Motor com aletas, filtro e escapes curvos
  if (!B) out.push(
    peca(CINZA, une(0.02, caixa([0, 0.5, -1.03], [0.2 * k, 0.15, 0.14], 0.04), cil([0, 0.72, -1.0], 'y', 0.1, 0.12, 0.02)), { rug: 0.5, met: 0.6, h: 0.018 }),
    peca(0x9aa2b0, une(0, ...[0, 1, 2, 3].map((i) => cil([0, 0.64 + i * 0.05, -1.0], 'y', 0.012, 0.155, 0.01))), { rug: 0.35, met: 0.9, h: 0.011, erro: 0.0025 }),
    peca(e.extra, cil([0, 0.86, -1.0], 'y', 0.035, 0.1, 0.025), { rug: 0.25, h: 0.013 }));
  const bocas: [number, number, number][] = P ? [[0.24, 0.66, -1.32], [0.4, 0.6, -1.28]] : [[0.27, 0.6, -1.32]];
  for (const [x, y, z] of bocas) {
    const r = P ? 0.065 : 0.078;
    out.push(peca(CROMO, espelha(corta(0.008, une(0.02, tubo([[x * 0.55, 0.42, -0.85], [x * 0.95, 0.42, -1.02], [x, y - 0.06, z + 0.16], [x, y, z]], r * 0.78), cap([x, y - 0.035, z + 0.1], [x, y, z], r, r * 1.15)), cap([x, y - 0.02, z + 0.06], [x, y + 0.03, z - 0.14], r * 0.78))), { ...cromo, h: 0.012, erro: 0.002 }));
    out.push(peca(0x15161b, espelha(cap([x, y - 0.03, z + 0.08], [x, y - 0.02, z + 0.05], r * 0.85)), { rug: 1, h: 0.016 }));
  }
  // Traseira: luzes e aerofólio
  out.push(peca(0xff3b30, espelha(elips([0.33 * k, 0.5, -1.03], [0.055, 0.045, 0.04])), { rug: 0.15, luz: 0.5, h: 0.01 }));
  if (!L && !B) {
    const ya = P ? 1.0 : S ? 1.1 : 0.98, la = S ? 0.64 : 0.52 * k;
    const asa = gira(une(0.02, caixa([0, ya, -1.1], [la, 0.022, S ? 0.18 : 0.15], 0.02), espelha(caixa([la, ya + (S ? -0.04 : 0.02), -1.1], [0.022, S ? 0.17 : 0.1, S ? 0.21 : 0.17], 0.02))), [0.16, 0, 0], [0, ya, -1.1]);
    out.push(peca(e.base, asa, { ...pintura, h: 0.014 }),
      faixa(e.trim, asa, (x) => Math.abs(Math.abs(x) - 0.34 * k) - 0.05, { rug: 0.3, h: 0.014 }, 0.004),
      peca(PRETO, espelha(tubo([[0.24, 0.6, -0.88], [0.25, 0.8, -1.0], [0.25, ya, -1.08]], 0.028)), { rug: 0.5, h: 0.014 }));
  } else if (L) {
    // O leve leva uma bandeirinha em vez de aerofólio.
    out.push(peca(CROMO, tubo([[-0.3, 0.55, -0.95], [-0.31, 1.1, -1.02], [-0.3, 1.72, -1.16]], 0.012), { ...cromo, h: 0.009 }),
      peca(e.extra, inter(0.008, (x, y, z) => Math.abs(x + 0.3 - 0.02 * Math.sin(z * 14)) - 0.012, (_x, y, z) => Math.max(z + 1.16, -z - 1.5, Math.abs(y - 1.62) - 0.1 - (z + 1.16) * 0.28)), { rug: 0.6, h: 0.01 }));
  }
  return out;
}
export const carros = (): Record<string, Modelo> => Object.fromEntries(CARROCERIAS.map((t, i) => [`carro${i}`, { tudo: carroceria(t) }]));
/** Cinco furos no aro do estepe. */
const roda5 = (): F => move(roda(5, 'z', cap([0, 0.05, 0], [0, 0.11, 0], 0.03, 0.022)), [0, 0.8, -1.21]);
