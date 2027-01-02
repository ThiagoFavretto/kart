import type { Stats } from './constants.ts';

/** Peças do kart. Pontos de F1, na ordem de PONTOS; a soma das quatro escolhas é o nível, de 0 a 20. Nomes e formas próprios. */
export const PONTOS = ['speed', 'water', 'air', 'accel', 'weight', 'handling', 'traction', 'turbo'] as const;
type Pontos = readonly [speed: number, water: number, air: number, accel: number, weight: number, handling: number, traction: number, turbo: number];
export interface Peca { nome: string; nota: string; pontos: Pontos }

/** Na ordem de DRIVERS. Linhas de F1: Mario Bebê, Koopa, Peach, Mario, Donkey Kong e Bowser. */
export const PILOTOS: readonly Pontos[] = [
  [2, 2, 2, 5, 1, 8, 4, 5],
  [3, 3, 3, 4, 2, 8, 5, 4],
  [6, 6, 6, 3, 4, 5, 3, 4],
  [7, 7, 7, 2, 6, 4, 2, 3],
  [9, 9, 9, 1, 8, 2, 0, 1],
  [10, 10, 10, 0, 10, 0, 0, 0],
];
/** Linhas de F1: Biddybuggy, Teddy Buggy, kart padrão, Mach 8 e Badwagon. */
export const CARROS: readonly Peca[] = [
  { nome: 'Girino', nota: 'arranca e turbina como nenhum outro, mas corre pouco', pontos: [0, 1, 2, 7, 0, 5, 4, 7] },
  { nome: 'Bugue', nota: 'bom em quase tudo, com turbo longo', pontos: [2, 2, 3, 5, 2, 4, 3, 6] },
  { nome: 'Clássico', nota: 'equilibrado', pontos: [3, 3, 3, 4, 2, 3, 3, 5] },
  { nome: 'Flecha', nota: 'rápido no ar e ainda com bom turbo', pontos: [3, 3, 5, 3, 3, 2, 4, 5] },
  { nome: 'Rinoceronte', nota: 'pesado e veloz, demora a arrancar', pontos: [5, 2, 3, 0, 4, 0, 5, 3] },
];
/** Linhas de F1: Roller, padrão, Slick e Monster. */
export const RODAS: readonly Peca[] = [
  { nome: 'Rolimã', nota: 'aceleração e turbo no máximo', pontos: [0, 3, 0, 6, 0, 4, 4, 6] },
  { nome: 'Padrão', nota: 'servem para tudo', pontos: [2, 3, 2, 4, 2, 3, 5, 4] },
  { nome: 'Lisas', nota: 'as mais velozes no asfalto, escorregam na grama', pontos: [4, 0, 4, 1, 3, 2, 0, 2] },
  { nome: 'Trator', nota: 'pesadas e firmes fora da pista', pontos: [3, 2, 2, 2, 4, 0, 7, 3] },
];
/** Linhas de F1: Cloud Glider, Peach Parasol, Super Glider e Wario Wing. */
export const ASAS: readonly Peca[] = [
  { nome: 'Nuvem', nota: 'mais aceleração e turbo', pontos: [0, 1, 1, 2, 0, 1, 1, 2] },
  { nome: 'Sombrinha', nota: 'turbo, com um pouco de peso', pontos: [0, 0, 1, 2, 1, 1, 0, 2] },
  { nome: 'Delta', nota: 'mais velocidade no chão', pontos: [1, 1, 0, 1, 1, 1, 1, 1] },
  { nome: 'Jato', nota: 'velocidade e peso', pontos: [1, 0, 1, 1, 2, 1, 0, 1] },
];

/** Carro, rodas e paraquedas, pelo número na lista. */
export type Montagem = readonly [carro: number, rodas: number, asa: number];
const LISTAS = [CARROS, RODAS, ASAS] as const;
/** Montagem de quem não escolheu, e a dos pilotos do computador: decisão nossa, perto dos níveis que cada um já tinha. */
export const DE_FABRICA: readonly Montagem[] = [[1, 1, 0], [1, 1, 1], [2, 1, 2], [3, 1, 2], [3, 2, 3], [4, 3, 3]];

/** Aceita o que vier da rede ou do navegador; o que não servir vira a montagem de fábrica. */
export function montagem(x: unknown, piloto: number): Montagem {
  const ok = Array.isArray(x) && x.length === 3 && LISTAS.every((l, i) => Number.isInteger(x[i]) && x[i] >= 0 && x[i] < l.length);
  return ok ? [x[0], x[1], x[2]] as Montagem : DE_FABRICA[piloto] ?? DE_FABRICA[2]!;
}
/** Soma dos pontos. As tabelas de F1 começam no nível 1, e o 0 usa os números do 1. */
export function niveis(piloto: number, m: Montagem): Stats {
  const soma = (i: number) => PILOTOS[piloto]![i]! + LISTAS.reduce((s, l, j) => s + l[m[j]!]!.pontos[i]!, 0);
  return Object.fromEntries(PONTOS.map((n, i) => [n, Math.max(1, Math.min(20, soma(i)))])) as unknown as Stats;
}
