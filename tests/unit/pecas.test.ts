import { expect, it } from 'vitest';
import { airSpeed, DRIVERS, gripOff, topSpeed } from '../../src/sim/constants.ts';
import { ASAS, CARROS, DE_FABRICA, type Montagem, montagem, niveis, PONTOS, RODAS } from '../../src/sim/pecas.ts';

const todas: Montagem[] = CARROS.flatMap((_, c) => RODAS.flatMap((_, r) => ASAS.map((_, a): Montagem => [c, r, a])));

it('o nível é a soma dos pontos das quatro escolhas, de 1 a 20 (F1)', () => {
  for (const [d] of DRIVERS.entries()) for (const m of todas) for (const p of PONTOS) {
    const n = niveis(d, m)[p];
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(20);
  }
});
it('nenhuma peça é melhor em tudo que outra do mesmo tipo', () => {
  for (const lista of [CARROS, RODAS, ASAS]) for (const a of lista) for (const b of lista)
    if (a !== b) expect(a.pontos.every((v, i) => v >= b.pontos[i]!), `${a.nome} e ${b.nome}`).toBe(false);
});
it('a escolha muda o kart de verdade', () => {
  const veloz = niveis(5, [4, 2, 3]), ligeiro = niveis(0, [0, 0, 0]);
  expect(topSpeed(veloz.speed, 0)).toBeGreaterThan(topSpeed(ligeiro.speed, 0));
  expect(ligeiro.accel).toBeGreaterThan(veloz.accel);
  expect(ligeiro.turbo).toBeGreaterThan(veloz.turbo);
  expect(airSpeed(20, 0)).toBeGreaterThan(airSpeed(1, 0));
  // Quanto menor, menos o kart escorrega fora da pista.
  expect(gripOff(niveis(2, [1, 3, 0]).traction)).toBeLessThan(gripOff(niveis(2, [1, 2, 0]).traction));
});
it('montagem inválida vinda da rede ou do navegador vira a de fábrica', () => {
  for (const x of [null, 'oi', [1], [9, 0, 0], [0, -1, 0], [0.5, 0, 0], [0, 0, 0, 0]]) expect(montagem(x, 2)).toEqual(DE_FABRICA[2]);
  expect(montagem([4, 3, 1], 2)).toEqual([4, 3, 1]);
});
