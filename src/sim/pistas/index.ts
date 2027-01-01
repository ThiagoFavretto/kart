import type { TrackDef } from '../track.ts';
import { CANYON } from './canion.ts';
import { COLOSSI } from './colossos.ts';
import { FURNACE } from './fornalha.ts';
import { SUNFLOWER } from './girassois.ts';

/** Pistas do jogo. A posição nesta lista é o número usado na rede: acrescente no fim. */
export const TRACKS: readonly TrackDef[] = [SUNFLOWER, CANYON, FURNACE, COLOSSI];
export { CANYON, COLOSSI, FURNACE, SUNFLOWER };
