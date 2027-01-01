import { full, type Item } from './items.ts';
import { INK_FRAMES } from './constants.ts';
import type { Kart } from './kart.ts';
import type { World } from './world.ts';

/** Ações do modo de testes, que só existe na corrida contra o computador. */
export type Rivals = 'parados' | 'correndo';

/** Entrega um item pronto, cancelando o que o kart estiver usando. */
export function give(k: Kart, item: Item): void {
  Object.assign(k, { held: null, gold: 0, fire: 0, shots: 0, plant: 0, star: 0, rocket: 0, stop: 0, ghost: 0 });
  k.slots = [{ item, n: full(item), roll: 0 }, null];
}
/** O item acabou: nada guardado, na mão nem fazendo efeito. */
export const spent = (k: Kart) => !k.slots[0] && !k.held && k.gold <= 0 && k.fire <= 0 && k.plant <= 0 && k.rocket <= 0 && k.star <= 0 && k.ghost <= 0;

/** Lança um perseguidor contra o kart, vindo de trás. */
export function chase(w: World, k: Kart, kind: 'hunter' | 'wasp' | 'squid'): void {
  if (kind === 'squid') { k.ink = INK_FRAMES; w.emit('ink', k); return; }
  const p = w.track.place(k.track.s - 1100, 60);
  w.mark = kind === 'wasp' ? k : w.mark;
  w.add(kind, { x: p.x, z: p.z, i: p.i, dir: p.heading, owner: -1, target: k.id });
}

/** Mantém adversários por perto: quem ficou para trás, ou fugiu, volta para a frente do kart. */
export function gather(w: World, me: Kart, mode: Rivals, all = false): void {
  const near = mode === 'parados' ? 250 : 1500;
  let n = 0;
  for (const k of w.karts) {
    if (k === me) continue;
    k.control = mode === 'parados' ? 'remote' : 'bot';
    // O Fantasma precisa de alguém com item.
    if (mode === 'parados') k.slots[0] ??= { item: 'disc', n: 1, roll: 0 };
    const gap = k.prog - me.prog;
    if (!all && gap > -near && gap < 4200) continue;
    const at = all ? 300 + n * 230 : 2600 + w.random() * 600;
    const p = w.track.place(me.track.s + at, ((n++ % 3) - 1) * 70);
    Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading, speed: 0, prog: me.prog + at, stop: 0, safe: 0, boost: 0, drift: 0, respawn: 0, grounded: true });
    w.track.project(p.x, p.z, p.i, k.track, 30);
  }
}
