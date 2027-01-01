import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const index = JSON.parse(readFileSync('src/audio/gravacoes.json', 'utf8')) as Record<string, [number, number][]>;
it('cada piloto tem pelo menos duas falas por situação', () => {
  for (let i = 0; i < 6; i++) for (const s of ['lanca', 'acerta', 'apanha', 'turbo', 'manobra', 'passa', 'vence']) expect(new Set(index[`voz${i}.${s}`]!.map((c) => c[0])).size, `${i} ${s}`).toBeGreaterThanOrEqual(2);
});
it('nenhum piloto usa a voz de outro', () => {
  const owner = new Map<number, string>();
  for (const [k, cuts] of Object.entries(index)) if (k.startsWith('voz')) for (const [start] of cuts) { expect(owner.get(start) ?? k[3]).toBe(k[3]); owner.set(start, k[3]!); }
});
