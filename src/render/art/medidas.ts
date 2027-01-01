/** Medidas que o escultor e o jogo dividem. */
export type Carroceria = 'leve' | 'media' | 'pesada';
export const CARROCERIA: readonly Carroceria[] = ['leve', 'leve', 'media', 'media', 'pesada', 'pesada'];
/** Meia distância entre rodas, eixo da frente e eixo de trás, em metros. */
export const EIXOS: Record<Carroceria, readonly [number, number, number]> = { leve: [0.66, 0.8, -0.68], media: [0.7, 0.84, -0.7], pesada: [0.74, 0.88, -0.72] };
/** Largura dos ombros de cada piloto. */
export const LARGO: readonly number[] = [1.02, 1, 0.9, 1.02, 1.08, 1.34];
/** Do ombro ao cotovelo, para largura 1, e do cotovelo à mão. */
export const BRACO = { cima: 0.235, baixo: 0.4 };
/** Altura e escala da cabeça de cada piloto. */
export const CABECA: readonly (readonly [number, number])[] = [[1.4, 1], [1.36, 1], [1.42, 1], [1.46, 1], [1.42, 1], [1.5, 1.12]];
