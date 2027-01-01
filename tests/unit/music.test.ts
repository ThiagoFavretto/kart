import { expect, it } from 'vitest';
import { SONG } from '../../src/audio/music.ts';

it('cada seção da música tem 8 compassos completos e a sequência não repete seção seguida', () => {
  for (const s of SONG) { expect(s.chords).toHaveLength(8); expect(s.melody).toHaveLength(64); }
  SONG.forEach((s, i) => expect(s).not.toBe(SONG[(i + 1) % SONG.length]));
});
