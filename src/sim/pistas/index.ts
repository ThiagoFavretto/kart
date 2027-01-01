import type { TrackDef } from '../track.ts';
import { CANYON } from './canion.ts';
import { COLOSSI } from './colossos.ts';
import { FURNACE } from './fornalha.ts';
import { ISLANDS } from './ilhas.ts';
import { SUNFLOWER } from './girassois.ts';

/** Pistas do jogo. A posição nesta lista é o número usado na rede: acrescente no fim. */
export const TRACKS: readonly TrackDef[] = [SUNFLOWER, CANYON, FURNACE, COLOSSI, ISLANDS];
export { CANYON, COLOSSI, FURNACE, ISLANDS, SUNFLOWER };
