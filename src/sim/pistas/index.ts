import type { TrackDef } from '../track.ts';
import { CANYON } from './canion.ts';
import { SUNFLOWER } from './girassois.ts';

/** Pistas do jogo. A posição nesta lista é o número usado na rede: acrescente no fim. */
export const TRACKS: readonly TrackDef[] = [SUNFLOWER, CANYON];
export { CANYON, SUNFLOWER };
