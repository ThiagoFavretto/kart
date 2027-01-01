import { type Kart, statsOf, turboStage } from './kart.ts';
import { HOLDABLE, RING } from './items.ts';
import { type Track, wrapAngle } from './track.ts';
import type { World } from './world.ts';

/** Preenche a entrada do kart dirigido pelo computador. */
export function driveBot(k: Kart, world: World): void {
  const { track, t } = world;
  const inp = k.input;
  inp.back = false;
  if (t < 0) {
    // Cada um acerta a largada com uma folga diferente.
    inp.gas = t >= -115 + ((k.id * 37) % 70);
    return;
  }
  inp.gas = true;
  inp.brake = false;

  const look = 150 + Math.abs(k.speed) * 22;
  const ahead = bend(track, k.track.s, 750);
  const target = track.place(k.track.s + look, lane(k, world, ahead));
  const want = wrapAngle(Math.atan2(target.x - k.x, target.z - k.z) - k.dir);

  if (k.drift) {
    const turning = ahead * k.drift;
    // O volante dentro da derrapagem controla o raio em torno da curva neutra.
    inp.steer = Math.max(-1, Math.min(1, want * 5 - k.drift * 0.35));
    const wide = want * k.drift < -0.22;
    inp.drift = !(wide || (turning < 0.25 && (turboStage(k) > 0 || turning < 0.1)));
  } else {
    inp.steer = Math.max(-1, Math.min(1, want * 5));
    const start = k.grounded && Math.abs(ahead) > 0.55 && Math.sign(want) === Math.sign(ahead) && Math.abs(want) > 0.06 && !k.offroad;
    // Na rampa, um toque no ar faz a manobra.
    inp.drift = k.launched ? !k.driftHeld && (k.id + world.lapSeed) % 3 !== 0 : start || (inp.drift && !k.grounded && !k.launched);
  }

  if (k.speed < 1 && k.stop <= 0 && k.respawn <= 0 && k.stall <= 0) k.stuck++;
  else k.stuck = 0;
  if (k.stuck > 60) { inp.gas = false; inp.brake = true; inp.steer = -inp.steer; }
  if (k.stuck > 130) k.stuck = 0;

  items(k, world);
}

/** Quanto a pista vira, em radianos, na distância à frente. */
function bend(track: Track, s: number, dist: number): number {
  const i = Math.floor(s / track.step);
  return wrapAngle(track.at(i + Math.round(dist / track.step)).heading - track.at(i + 2).heading);
}

function lane(k: Kart, world: World, ahead: number): number {
  const { track } = world;
  const room = k.track.w / 2 - 45;
  let d = k.lane * room * 0.6 + Math.max(-1, Math.min(1, ahead)) * room * 0.45;
  if (k.slots.includes(null)) {
    let best = Infinity;
    for (let i = 0; i < track.boxes.length; i++) {
      const b = track.boxes[i]!;
      const a = track.delta(k.track.s, b.s);
      if (a < 60 || a > 800 || world.boxes[i]! > 0) continue;
      const cost = Math.abs(b.d - k.track.d);
      if (cost < best) { best = cost; d = b.d; }
    }
  }
  for (const e of world.things) {
    if (e.kind !== 'oil' && e.kind !== 'bomb') continue;
    const a = track.delta(k.track.s, e.track.s);
    if (a > 0 && a < 420 && Math.abs(e.track.d - d) < 48) d = e.track.d + (e.track.d > 0 ? -60 : 60);
  }
  return Math.max(-room, Math.min(room, d));
}

function items(k: Kart, world: World): void {
  const inp = k.input;
  const slot = k.slots[0];
  if (k.held) {
    // Segura como escudo e solta quando há alvo ou depois de um tempo.
    k.itemWait--;
    inp.item = k.itemWait > 0;
    return;
  }
  inp.item = false;
  if (k.plant > 0) { inp.item = ahead(k, world, 110, 0.6); return; }
  if (k.fire > 0) {
    if (k.itemWait-- <= 0 && ahead(k, world, 500, 0.12)) { inp.item = true; k.itemWait = 15 + Math.floor(world.random() * 25); }
    return;
  }
  if (!slot || slot.roll > 0) { k.itemWait = 40 + Math.floor(world.random() * 160); return; }
  if (k.itemWait-- > 0 || k.stop > 0) return;
  const straight = Math.abs(bend(world.track, k.track.s, 700)) < 0.5;
  if ((slot.item === 'turbo' || slot.item === 'turbo3' || slot.item === 'gold') && (!straight || k.boost > 0)) return;
  if (slot.item === 'squid' && k.place === 1) return;
  if (slot.item === 'boomerang' && !ahead(k, world, 420, 0.3) && world.random() < 0.99) return;
  if (slot.item === 'wave' && !world.threatened(k) && world.random() < 0.998) return;
  inp.item = true;
  // Com o anel armado, guarda as peças como escudo entre um uso e outro.
  k.itemWait = slot.item !== 'turbo3' && (HOLDABLE.has(slot.item) || RING[slot.item]) ? 90 + Math.floor(world.random() * 240) : 25;
}

/** Há alguém na mira, até essa distância e esse ângulo? */
function ahead(k: Kart, world: World, far: number, angle: number): boolean {
  return world.karts.some((o) => o !== k && Math.hypot(o.x - k.x, o.z - k.z) < far && Math.abs(wrapAngle(Math.atan2(o.x - k.x, o.z - k.z) - k.yaw)) < angle);
}

export function assistSteer(k: Kart, world: World): void {
  // Direção assistida: só corrige perto da borda e impede cair.
  const half = k.track.w / 2;
  if (Math.abs(k.track.d) < half - 50 || k.drift) return;
  const t = world.track.place(k.track.s + 260, 0);
  const want = wrapAngle(Math.atan2(t.x - k.x, t.z - k.z) - k.dir);
  k.input.steer = Math.max(-1, Math.min(1, k.input.steer * 0.3 + want * 4));
}

export const botSkill = (k: Kart, level: number) => [0.93, 0.97, 1][level]! - (k.id % 4) * 0.008 + statsOf(k).accel * 0.0005;
