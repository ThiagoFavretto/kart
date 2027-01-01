import { describe, expect, it } from 'vitest';
import { type Item, ITEM_TABLE, ITEMS, rollItem } from '../../src/sim/items.ts';
import { lapOf, World } from '../../src/sim/world.ts';
import { SUNFLOWER, Track } from '../../src/sim/track.ts';

const track = new Track(SUNFLOWER);
const grid = (n = 12, control: 'bot' | 'remote' | 'human' = 'bot') => Array.from({ length: n }, (_, i) => ({ name: `k${i}`, driver: i % 6, control }));
/** Mundo na corrida, com karts parados e afastados. */
function still(n = 3) {
  const w = new World(track, grid(n, 'remote'), 5);
  w.t = 1;
  w.karts.forEach((_, i) => put(w, i, 3000 - i * 600));
  return w;
}
function put(w: World, i: number, s: number, d = 0) {
  const k = w.karts[i]!, p = track.place(s, d);
  Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading, prog: s });
  track.project(p.x, p.z, p.i, k.track);
}
const give = (w: World, i: number, item: (typeof ITEMS)[number], n = 1) => { w.karts[i]!.slots[0] = { item, n, roll: 0 }; };
const press = (w: World, i: number) => { w.karts[i]!.input.item = true; w.step(); w.karts[i]!.input.item = false; };

describe('corrida completa', () => {
  it.each([1, 7, 42])('12 do computador terminam três voltas (semente %i)', (seed) => {
    const w = new World(track, grid(), seed, { level: 2 });
    while (!w.ended && w.t < 60 * 240) { w.step(); w.events.length = 0; }
    expect(w.karts.every((k) => k.finish !== null)).toBe(true);
    expect(w.karts.map((k) => k.place).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const first = Math.min(...w.karts.map((k) => k.finish!)) / 60;
    expect(first).toBeGreaterThan(90);
    expect(first).toBeLessThan(140);
  });
  it('mesma semente, mesma corrida', () => {
    const run = () => { const w = new World(track, grid(), 9); for (let i = 0; i < 2500; i++) w.step(); return w.karts.map((k) => [k.x, k.z, k.prog]); };
    expect(run()).toEqual(run());
  });
  it('voltar pela linha não conta volta', () => {
    const w = still(1), k = w.karts[0]!;
    put(w, 0, 50);
    Object.assign(k, { control: 'human', speed: -2.5 });
    k.prog = 50;
    k.input.brake = true;
    for (let i = 0; i < 200; i++) w.step();
    expect(k.prog).toBeLessThan(0);
    expect(lapOf(k, track)).toBe(1);
  });
  it('termina 30 s após o primeiro (F5)', () => {
    const w = still(2);
    w.karts[0]!.prog = track.length * 3 + 1;
    let n = 0;
    while (!w.ended && n < 5000) { w.step(); n++; }
    expect(n).toBeGreaterThanOrEqual(1800);
    expect(n).toBeLessThan(1805);
  });
});

describe('sorteio', () => {
  const ctx = { distance: 0, idle: false, other: null as Item | null, rareLocked: false, plantOut: false };
  const many = (c: Partial<typeof ctx>) => {
    let s = 1;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const n = new Map<string, number>();
    for (let i = 0; i < 20000; i++) { const it = rollItem({ ...ctx, ...c }, r); n.set(it, (n.get(it) ?? 0) + 1); }
    return n;
  };
  it('na frente só vem item fraco, na proporção de F3', () => {
    const n = many({ distance: 0 });
    for (const x of ['star', 'rocket', 'storm', 'gold', 'turbo3', 'wasp', 'bomb']) expect(n.has(x)).toBe(false);
    expect(n.get('coin')! / n.get('disc')!).toBeCloseTo(70 / 50, 1);
  });
  it('longe do líder vem item forte', () => {
    const n = many({ distance: 20000 });
    expect(n.has('coin')).toBe(false);
    expect(n.get('rocket')! / 20000).toBeCloseTo(85 / 200, 1);
  });
  it('parado não recebe item forte (F11)', () => {
    const n = many({ distance: 20000, idle: true });
    for (const x of ['star', 'rocket', 'storm', 'gold', 'turbo3']) expect(n.has(x)).toBe(false);
  });
  it('com moeda guardada não vem outra (F13)', () => expect(many({ other: 'coin' }).has('coin')).toBe(false));
  it('bola de fogo e planta saem no meio do pelotão; só uma planta por vez (F3, F5)', () => {
    const n = many({ distance: 1500 });
    expect(n.get('fire')! / n.get('plant')!).toBeCloseTo(10 / 15, 1);
    expect(many({ distance: 1500, plantOut: true }).has('plant')).toBe(false);
  });
  it('a tabela cobre todas as distâncias', () => {
    expect(ITEM_TABLE.at(-1)![0]).toBe(Infinity);
    for (const [, w] of ITEM_TABLE) expect(w).toHaveLength(ITEMS.length);
  });
});

describe('itens', () => {
  it('disco para a frente atinge e tira 3 moedas (F8); parado 90 quadros (F1)', () => {
    const w = still(2);
    w.karts[0]!.coins = 5;
    const [a, b] = [w.karts[1]!, w.karts[0]!];
    a.yaw = a.dir = Math.atan2(b.x - a.x, b.z - a.z);
    give(w, 1, 'disc');
    press(w, 1);
    for (let i = 0; i < 90 && !w.events.some((e) => e.type === 'hit'); i++) w.step();
    const k = w.karts[0]!;
    expect(k.coins).toBe(2);
    expect(k.stop).toBe(90);
    expect(k.safe).toBe(181);
  });
  it('invencível depois do golpe', () => {
    const w = still(1), k = w.karts[0]!;
    expect(w.hit(k, 'oil')).toBe(true);
    expect(w.hit(k, 'disc')).toBe(false);
  });
  it('item segurado bloqueia o caçador por trás (F6)', () => {
    const w = still(2);
    give(w, 0, 'oil');
    w.karts[0]!.input.item = true;
    w.step();
    expect(w.karts[0]!.held).toBe('oil');
    give(w, 1, 'hunter');
    press(w, 1);
    for (let i = 0; i < 120; i++) w.step();
    expect(w.events.some((e) => e.type === 'block')).toBe(true);
    expect(w.events.some((e) => e.type === 'hit')).toBe(false);
  });
  it('casco vermelho avisa o alvo, com distância e lado, e o atinge', () => {
    const w = still(3);
    w.step();
    give(w, 1, 'hunter');
    press(w, 1); w.step();
    const [t] = w.threats(w.karts[0]!);
    expect(t).toMatchObject({ kind: 'hunter' });
    expect(w.threats(w.karts[2]!)).toEqual([]);
    const gap = t!.gap;
    for (let i = 0; i < 20; i++) w.step();
    expect(w.threats(w.karts[0]!)[0]!.gap).toBeLessThan(gap - 200);
    for (let i = 0; i < 60; i++) w.step();
    expect(w.events.filter((e) => e.type === 'hit').map((e) => e.kart)).toEqual([0]);
    expect(w.threats(w.karts[0]!)).toEqual([]);
  });
  it('travado no alvo, o casco alcança quem está em velocidade máxima', () => {
    const w = new World(track, [{ name: 'a', driver: 5, control: 'bot' }, { name: 'b', driver: 2, control: 'remote' }], 3);
    w.t = 1;
    const a = w.karts[0]!;
    put(w, 0, 3000); put(w, 1, 2200);
    a.speed = 7.9; a.coins = 10;
    w.step();
    give(w, 1, 'hunter');
    press(w, 1);
    let n = 0;
    while (!w.events.some((e) => e.type === 'hit') && n < 400) { w.step(); n++; }
    expect(n).toBeGreaterThan(60);
    expect(n).toBeLessThan(200);
  });
  it('bola de fogo: dez tiros (F25); parado 63 quadros (F1)', () => {
    const w = still(2), [a, b] = [w.karts[1]!, w.karts[0]!];
    put(w, 1, 2700);
    a.yaw = a.dir = Math.atan2(b.x - a.x, b.z - a.z);
    give(w, 1, 'fire');
    press(w, 1);
    for (let i = 0; i < 60 && b.stop === 0; i++) w.step();
    expect(b.stop).toBe(63);
    for (let i = 0; i < 9; i++) { expect(a.fire).toBeGreaterThan(0); w.step(); press(w, 1); }
    expect(a.fire).toBe(0);
    expect(w.events.filter((e) => e.type === 'throw')).toHaveLength(10);
  });
  it('planta morde kart, óleo e moeda à frente, dá impulso e acaba', () => {
    const w = still(2), [a, b] = [w.karts[1]!, w.karts[0]!];
    put(w, 1, 2940);
    give(w, 1, 'plant');
    press(w, 1); w.step();
    expect(b.stop).toBeGreaterThan(55);
    expect(a.boost).toBeGreaterThan(0);
    let n = 0;
    while (a.plant > 0 && n < 1000) { w.step(); n++; }
    expect(n).toBeLessThan(480);
    expect(w.events.filter((e) => e.type === 'bite').length).toBeGreaterThan(2);
    const c = track.coins[0]!, w2 = still(1), k = w2.karts[0]!;
    put(w2, 0, c.s - 60, c.d);
    give(w2, 0, 'plant');
    press(w2, 0);
    w2.step();
    expect(k.coins).toBeGreaterThan(0);
  });
  it('vespa chega ao líder; a onda a destrói', () => {
    const run = (defend: boolean) => {
      const w = still(3);
      w.step();
      give(w, 2, 'wasp');
      press(w, 2);
      for (let i = 0; i < 400; i++) {
        const e = w.things[0];
        if (defend && e && Math.hypot(e.x - w.karts[0]!.x, e.z - w.karts[0]!.z) < 60 && w.karts[0]!.slots[0] === null) { give(w, 0, 'wave'); w.karts[0]!.input.item = true; }
        w.step();
      }
      return w.events.filter((e) => e.type === 'hit').map((e) => e.kart);
    };
    expect(run(false)).toContain(0);
    expect(run(true)).not.toContain(0);
  });
  it('apagão atinge só quem está à frente', () => {
    const w = still(3);
    w.step();
    give(w, 1, 'storm');
    press(w, 1);
    expect(w.events.filter((e) => e.type === 'hit').map((e) => e.kart)).toEqual([0]);
  });
  it('turbo triplo tem três usos; o segundo item passa à frente', () => {
    const w = still(1), k = w.karts[0]!;
    give(w, 0, 'turbo3', 3);
    k.slots[1] = { item: 'coin', n: 1, roll: 0 };
    for (let i = 0; i < 3; i++) { expect(k.slots[0]!.item).toBe('turbo3'); press(w, 0); w.step(); }
    expect(k.slots[0]!.item).toBe('coin');
    press(w, 0);
    expect(k.coins).toBe(2);
  });
  it('prisma dura 7,54 s (F10)', () => {
    const w = still(1);
    give(w, 0, 'star');
    press(w, 0);
    expect(w.karts[0]!.star / 60).toBeCloseTo(7.54, 1);
  });
  it('caixa enche um espaço e volta', () => {
    const w = still(1), b = track.boxes[0]!;
    put(w, 0, b.s, b.d);
    w.step();
    expect(w.karts[0]!.slots.filter(Boolean)).toHaveLength(1);
    expect(w.boxes[0]).toBeGreaterThan(0);
  });
});

it('andar atrás de outro kart dá o impulso do vácuo (F6)', () => {
  const w = still(2);
  for (let n = 0; n < 400 && !w.events.some((e) => e.type === 'draft'); n++) {
    put(w, 0, 3000 + n * 7.5); put(w, 1, 2900 + n * 7.5);
    for (const k of w.karts) { k.speed = 7.5; k.control = 'human'; k.input.gas = true; }
    w.step();
  }
  expect(w.events.filter((e) => e.type === 'draft').map((e) => e.kart)).toEqual([1]);
  expect(w.karts[1]!.boost).toBeGreaterThan(0);
});

it('cair da ponte recoloca antes dela', () => {
  const w = still(1), k = w.karts[0]!;
  const i = track.samples.findIndex((s) => s.fall) + 6;
  put(w, 0, i * track.step, track.at(i).w / 2 + 40);
  Object.assign(k, { control: 'human', speed: 1 });
  for (let n = 0; n < 150; n++) w.step();
  expect(w.events.some((e) => e.type === 'fall')).toBe(true);
  expect(k.track.fall).toBe(false);
  expect(Math.abs(k.track.d)).toBeLessThan(5);
});
