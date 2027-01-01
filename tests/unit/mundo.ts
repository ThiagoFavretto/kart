import { full, type Item } from '../../src/sim/items.ts';
import { SUNFLOWER } from '../../src/sim/pistas/index.ts';
import { Track } from '../../src/sim/track.ts';
import { World } from '../../src/sim/world.ts';

export const track = new Track(SUNFLOWER);
export const grid = (n = 12, control: 'bot' | 'remote' | 'human' = 'bot') => Array.from({ length: n }, (_, i) => ({ name: `k${i}`, driver: i % 6, control }));
/** Mundo na corrida, com karts parados e afastados. */
export function still(n = 3) {
  const w = new World(track, grid(n, 'remote'), 5);
  w.t = 1;
  w.karts.forEach((_, i) => put(w, i, 3000 - i * 600));
  return w;
}
export function put(w: World, i: number, s: number, d = 0) {
  const k = w.karts[i]!, p = track.place(s, d);
  Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading, prog: s });
  track.project(p.x, p.z, p.i, k.track);
}
export const give = (w: World, i: number, item: Item, n = full(item)) => { w.karts[i]!.slots[0] = { item, n, roll: 0 }; };
export const press = (w: World, i: number) => { w.karts[i]!.input.item = true; w.step(); w.karts[i]!.input.item = false; };
