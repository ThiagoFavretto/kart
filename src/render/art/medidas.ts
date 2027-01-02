/** Medidas que o escultor e o jogo dividem. */
export const CARROCERIAS = ['girino', 'bugue', 'classico', 'flecha', 'rinoceronte'] as const;
/** Na ordem de CARROS, em src/sim/pecas.ts. */
export type Carroceria = (typeof CARROCERIAS)[number];
/** Meia distância entre rodas, eixo da frente e eixo de trás, em metros. */
export const EIXOS: readonly (readonly [number, number, number])[] = [[0.66, 0.8, -0.68], [0.7, 0.8, -0.72], [0.7, 0.84, -0.7], [0.72, 0.92, -0.74], [0.74, 0.88, -0.72]];
/** Raio de cada roda, na ordem de RODAS. O eixo fica na altura da roda padrão. */
export const RAIO: readonly number[] = [0.285, 0.34, 0.335, 0.385];
export const ALTO_EIXO = 0.34;
/** Cores que o escultor usa no lugar das de cada piloto; o jogo troca ao carregar. */
export const MARCA = { base: 0xff0000, trim: 0x00ff00, extra: 0x0000ff, aro: 0xff00ff } as const;
/** Cores do kart de cada piloto. */
export const CORES: readonly Record<keyof typeof MARCA, number>[] = [
  { base: 0xffc21f, trim: 0xfff7ec, extra: 0xd62839, aro: 0xd62839 },
  { base: 0x36a364, trim: 0xf2e2ab, extra: 0xe4572e, aro: 0xf2e2ab },
  { base: 0xff4f87, trim: 0xffffff, extra: 0xffc61a, aro: 0xffffff },
  { base: 0x2f7df6, trim: 0xe9eef7, extra: 0xffc61a, aro: 0xffc61a },
  { base: 0xe02f2a, trim: 0x2b2d42, extra: 0xffb01f, aro: 0xffb01f },
  { base: 0x6d4bb0, trim: 0x8ed12f, extra: 0xffc61a, aro: 0x8ed12f },
];
/** Largura dos ombros de cada piloto. */
export const LARGO: readonly number[] = [1.02, 1, 0.9, 1.02, 1.08, 1.34];
/** Do ombro ao cotovelo, para largura 1, e do cotovelo à mão. */
export const BRACO = { cima: 0.235, baixo: 0.4 };
/** Altura e escala da cabeça de cada piloto. */
export const CABECA: readonly (readonly [number, number])[] = [[1.4, 1], [1.36, 1], [1.42, 1], [1.46, 1], [1.42, 1], [1.5, 1.12]];
