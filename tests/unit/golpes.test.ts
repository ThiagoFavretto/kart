import { describe, expect, it } from 'vitest';
import type { World } from '../../src/sim/world.ts';
import { give, press, put, still, track } from './mundo.ts';

/** Põe o kart `i` a `frente` unidades do ponto de partida do kart 0, em linha reta. */
function reta(w: World, i: number, frente: number, lado = 0) {
  const p = track.place(3000, 0), k = w.karts[i]!, s = Math.sin(p.heading), c = Math.cos(p.heading);
  Object.assign(k, { x: p.x + s * frente + c * lado, z: p.z + c * frente - s * lado, y: p.y });
  track.project(k.x, k.z, k.track.i, k.track, 30);
}
/** Os dois correm a 8 por quadro. Como na rede, a posição de cada um chega a cada 3 quadros, em saltos de 24. */
function atras(item: 'disc' | 'banana' | 'boomerang' | 'hunter', gap: number, fase: number, lado = 0) {
  const w = still(2);
  put(w, 0, 3000); put(w, 1, 3000);
  let n = 0;
  const anda = () => { const s = 24 * Math.floor(n / 3), t = 24 * Math.floor((n + fase) / 3) - 8 * fase; if (!w.karts[1]!.stop) reta(w, 1, t - gap, lado); reta(w, 0, s); n++; };
  anda(); w.step();
  give(w, 0, item);
  w.karts[0]!.input.back = true;
  anda(); press(w, 0);
  for (let i = 0; i < 12; i++) { anda(); w.step(); }
  return w;
}
describe('item para trás com alguém colado', () => {
  for (const item of ['disc', 'banana', 'boomerang', 'hunter'] as const) for (const gap of [45, 52, 60, 76, 100])
    it(`${item} a ${gap} acerta`, () => { for (const fase of [0, 1, 2]) expect(atras(item, gap, fase).karts[1]!.stop, `fase ${fase}`).toBeGreaterThan(0); });
  it('quem está do lado, encostado, não é atingido', () => { expect(atras('disc', 0, 0, 40).karts[1]!.stop).toBe(0); });
  it('quem jogou não se atinge', () => { expect(atras('disc', 48, 0).karts[0]!.stop).toBe(0); });
});
it('casco não atravessa quem vem de frente aos saltos da rede', () => {
  for (let fase = 0; fase < 24; fase += 3) for (const lado of [0, 15, 26]) {
    const w = still(2);
    reta(w, 1, 300 + fase, lado);
    w.karts[1]!.yaw += Math.PI;
    give(w, 0, 'disc');
    press(w, 0);
    for (let i = 0; i < 20 && !w.karts[1]!.stop; i++) { if (i % 3 === 0) reta(w, 1, 300 + fase - 8 * i, lado); w.step(); }
    expect(w.karts[1]!.stop, `fase ${fase}, lado ${lado}`).toBeGreaterThan(0);
  }
});
