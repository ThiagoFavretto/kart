import { describe, expect, it } from 'vitest';
import { ITEM_TABLE, ITEMS } from '../../src/sim/items.ts';
import { LOB, WAVE, World } from '../../src/sim/world.ts';
import { TRACKS } from '../../src/sim/pistas/index.ts';
import { Track } from '../../src/sim/track.ts';
import { give, grid, press, put, still } from './mundo.ts';

const types = (w: World, type: string) => w.events.filter((e) => e.type === type);
const run = (w: World, n: number, each = () => {}) => { for (let i = 0; i < n; i++) { w.step(); each(); } };
/** Lança algo de outro kart contra o kart 0. */
const shoot = (w: World, kind: 'disc' | 'hunter' | 'fire', from: number) => {
  const k = w.karts[0]!, p = w.track.place(k.track.s + from, 0);
  w.add(kind, { x: p.x, z: p.z, i: p.i, dir: Math.atan2(k.x - p.x, k.z - p.z), owner: 1, target: kind === 'hunter' ? 0 : -1 });
};

describe('trios (F33 a F36)', () => {
  it.each([['disc3', 'disc'], ['hunter3', 'hunter'], ['banana3', 'banana']] as const)('%s: o primeiro toque arma, os outros três lançam um por vez', (item, thing) => {
    const w = still(2), k = w.karts[0]!;
    give(w, 0, item);
    press(w, 0); w.step();
    expect(types(w, 'deploy')).toHaveLength(1);
    expect(w.things).toHaveLength(0);
    for (let i = 1; i <= 3; i++) {
      expect(k.slots[0]!.item).toBe(item);
      press(w, 0);
      expect(types(w, 'throw').map((e) => e.item)).toEqual(Array(i).fill(thing));
      run(w, 20);
    }
    expect(k.slots[0]).toBeNull();
  });
  it.each(['disc', 'hunter', 'fire'] as const)('armado, para %s vindo de qualquer lado e gasta um casco', (kind) => {
    for (const from of [-400, 400]) {
      const w = still(2), k = w.karts[0]!;
      give(w, 0, 'disc3');
      press(w, 0);
      shoot(w, kind, from);
      run(w, 60);
      expect(types(w, 'hit')).toHaveLength(0);
      expect(types(w, 'block')).toHaveLength(1);
      expect(k.slots[0]!.n.toString(2).replaceAll('0', '')).toBe('11');
    }
  });
  it('sem armar não protege', () => {
    const w = still(2);
    give(w, 0, 'disc3');
    shoot(w, 'disc', -400);
    run(w, 60);
    expect(types(w, 'hit')).toHaveLength(1);
  });
  it('quem encosta nos cascos é atingido', () => {
    const w = still(2);
    give(w, 0, 'disc3');
    press(w, 0);
    put(w, 1, 3000, 60);
    run(w, 60);
    expect(types(w, 'hit').map((e) => e.kart)).toEqual([1]);
  });
  it('quem é atingido perde o trio', () => {
    const w = still(2);
    give(w, 0, 'disc3');
    press(w, 0);
    w.hit(w.karts[0]!, 'blast');
    expect(w.karts[0]!.slots[0]).toBeNull();
  });
  it('turbo triplo não protege, e quem encosta ganha o impulso', () => {
    const w = still(2);
    give(w, 0, 'turbo3');
    press(w, 0);
    shoot(w, 'disc', -400);
    run(w, 40);
    expect(types(w, 'hit').map((e) => e.kart)).toEqual([0]);
    const v = still(2);
    give(v, 0, 'turbo3');
    press(v, 0);
    put(v, 1, 3000, 60);
    run(v, 60);
    expect(types(v, 'gift')[0]).toMatchObject({ kart: 1, item: 'turbo' });
    expect(types(v, 'hit')).toHaveLength(0);
  });
});

describe('lula (F37)', () => {
  it('suja só quem está à frente; turbo limpa', () => {
    const w = still(3);
    w.step();
    give(w, 1, 'squid');
    press(w, 1);
    expect(types(w, 'ink').map((e) => e.kart)).toEqual([0]);
    expect(w.karts[2]!.ink).toBe(0);
    expect(w.karts[0]!.ink).toBeGreaterThan(300);
    give(w, 0, 'turbo');
    press(w, 0);
    run(w, 20);
    expect(w.karts[0]!.ink).toBe(0);
  });
  it('com tinta a direção escorrega', () => {
    const slip = (ink: number) => {
      const w = still(1), k = w.karts[0]!;
      Object.assign(k, { control: 'human', speed: 8, ink });
      k.input.gas = true; k.input.steer = 1;
      run(w, 25);
      return Math.abs(k.yaw - k.dir);
    };
    expect(slip(400)).toBeGreaterThan(slip(0) * 2);
  });
});

describe('fantasma (F38)', () => {
  it('rouba o item de quem está à frente, inteiro, e deixa imune', () => {
    const w = still(3);
    w.step();
    give(w, 0, 'disc3', 0b001); give(w, 2, 'star'); give(w, 1, 'ghost');
    press(w, 1);
    expect(types(w, 'steal')[0]).toMatchObject({ kart: 1, value: 0, item: 'disc3' });
    expect(w.karts[0]!.slots[0]).toBeNull();
    expect(w.karts[1]!.slots[0]).toMatchObject({ item: 'disc3', n: 0b111 });
    expect(w.karts[2]!.slots[0]!.item).toBe('star');
    expect(w.hit(w.karts[1]!, 'disc')).toBe(false);
    run(w, 301);
    expect(w.hit(w.karts[1]!, 'disc')).toBe(true);
  });
  it('não traz repetido para quem já tem o mesmo item', () => {
    const w = still(2);
    w.step();
    give(w, 0, 'turbo3'); give(w, 1, 'ghost');
    w.karts[1]!.slots[1] = { item: 'turbo', n: 1, roll: 0 };
    press(w, 1);
    expect(w.karts[1]!.slots.map((s) => s?.item)).toEqual(['turbo', 'coin']);
  });
  it.each(['plant', 'rocket', 'ghost'] as const)('não leva %s e dá um turbo no lugar', (item) => {
    const w = still(2);
    w.step();
    give(w, 0, item); give(w, 1, 'ghost');
    press(w, 1);
    expect(w.karts[0]!.slots[0]!.item).toBe(item);
    expect(w.karts[1]!.slots[0]!.item).toBe('turbo');
  });
});

describe('bumerangue (F39)', () => {
  it('três lançamentos; volta para a mão e o espaço fica livre enquanto voa', () => {
    const w = still(1), k = w.karts[0]!;
    give(w, 0, 'boomerang');
    for (let i = 0; i < 3; i++) {
      expect(k.slots[0]!.item).toBe('boomerang');
      press(w, 0);
      expect(k.slots[0]).toBeNull();
      run(w, 200);
      expect(w.things).toHaveLength(0);
    }
    expect(k.slots[0]).toBeNull();
  });
  it('some se não houver espaço na volta', () => {
    const w = still(1), k = w.karts[0]!;
    give(w, 0, 'boomerang');
    press(w, 0);
    k.slots = [{ item: 'coin', n: 1, roll: 0 }, { item: 'coin', n: 1, roll: 0 }];
    run(w, 200);
    expect(k.slots.map((s) => s!.item)).toEqual(['coin', 'coin']);
  });
  it.each([[300, false], [-300, true]])('acerta quem está a %i na ida', (at, back) => {
    const w = still(2);
    put(w, 1, 3000 + at);
    w.karts[0]!.input.back = back;
    give(w, 0, 'boomerang');
    press(w, 0);
    run(w, 40);
    expect(types(w, 'hit').map((e) => e.kart)).toEqual([1]);
  });
  it('acerta na volta quem entrou no caminho', () => {
    const w = still(2);
    give(w, 0, 'boomerang');
    press(w, 0);
    run(w, 41);
    put(w, 1, 3300);
    run(w, 60);
    expect(types(w, 'hit').map((e) => e.kart)).toEqual([1]);
  });
});

describe('planta (F26)', () => {
  it.each([[0, 70], [0, 100], [0, 130], [60, 80], [-60, 80]])('sozinha, derruba quem está %i de lado e %i à frente', (d, s) => {
    const w = still(2);
    put(w, 1, 3000); put(w, 0, 3000 + s, d);
    w.step();
    give(w, 1, 'plant');
    press(w, 1);
    run(w, 30);
    expect(types(w, 'hit')[0]).toMatchObject({ kart: 0, hit: 'plant' });
  });
  it('não alcança quem está atrás nem quem está longe', () => {
    const w = still(3);
    put(w, 1, 3000); put(w, 0, 2920); put(w, 2, 3200);
    w.step();
    give(w, 1, 'plant');
    press(w, 1);
    run(w, 30);
    expect(types(w, 'hit')).toEqual([]);
  });
});

it('cada linha da tabela até 3300 soma 200, sem contar o Fantasma; 195 onde a fonte traz o Oito, que não existe aqui (F3)', () => {
  expect(ITEM_TABLE.slice(0, 4).map(([, w]) => w.reduce((a, b) => a + b, 0) - w[ITEMS.indexOf('ghost')]!)).toEqual([200, 200, 195, 195]);
  for (const [, w] of ITEM_TABLE) expect(w).toHaveLength(ITEMS.length);
});

describe('quem acertou e voo da bomba', () => {
  it('o golpe traz o autor, para ele comemorar', () => {
    const w = still(2);
    shoot(w, 'disc', -300);
    run(w, 60);
    expect(types(w, 'hit').map((e) => [e.kart, e.value])).toEqual([[0, 1]]);
  });
  it('a bomba jogada para a frente só explode depois de tocar o chão', () => {
    const w = still(2), k = w.karts[0]!;
    give(w, 0, 'bomb');
    const at = w.track.project(k.x + Math.sin(k.yaw) * LOB.bomb, k.z + Math.cos(k.yaw) * LOB.bomb, k.track.i, { ...k.track }, 40);
    put(w, 1, at.s, at.d);
    press(w, 0);
    run(w, 20);
    expect(types(w, 'explode')).toHaveLength(0);
    run(w, 30);
    expect(types(w, 'explode')).toHaveLength(1);
    expect(types(w, 'hit').map((e) => e.kart)).toContain(1);
  });
});

describe('arremesso para a frente (spec 19)', () => {
  it.each([['parado', 0], ['velocidade máxima', 8], ['turbo', 10.8]] as const)('bomba e banana caem à mesma distância do kart: %s', (_, speed) => {
    for (const item of ['bomb', 'banana'] as const) {
      const w = still(1), k = w.karts[0]!;
      k.speed = speed; k.input.ahead = true;
      give(w, 0, item); press(w, 0); w.step();
      const e = w.things[0]!, x = k.x + Math.sin(k.yaw) * speed * 30, z = k.z + Math.cos(k.yaw) * speed * 30;
      expect(Math.hypot(e.x - x, e.z - z)).toBeCloseTo(LOB[item], -1);
    }
  });
  it('a banana fica atrás sem pedir a frente, na mão e no trio', () => {
    for (const ahead of [false, true]) for (const item of ['banana', 'banana3'] as const) {
      const w = still(1), k = w.karts[0]!;
      k.input.ahead = ahead;
      give(w, 0, item); press(w, 0); w.step();
      if (item === 'banana3') { press(w, 0); w.step(); }
      const e = w.things[0]!;
      expect((e.x - k.x) * Math.sin(k.yaw) + (e.z - k.z) * Math.cos(k.yaw) > 0, item).toBe(ahead);
    }
  });
  it.each(TRACKS.map((t, i) => [t.name, i] as const))('quem joga nunca é atingido, correndo em qualquer ponto: %s', (_, i) => {
    const own: string[] = [], track = new Track(TRACKS[i]!);
    for (const item of ['bomb', 'banana'] as const) for (const fast of [false, true]) {
      const w = new World(track, grid(1), 3), k = w.karts[0]!;
      while (k.finish === null && w.t < 22000) {
        k.slots = [null, null];
        // Banana velha, de outra volta, derruba qualquer um: aqui só interessa a recém-jogada.
        w.things = w.things.filter((e) => e.age < 150);
        if (w.t > 0 && w.t % 170 === 0) { k.input.ahead = true; (w as unknown as { spawn(k: unknown, i: string, b: boolean): void }).spawn(k, item, false); if (fast) k.boost = 60; }
        w.step();
        for (const e of w.events) if (e.type === 'hit' && e.hit === (item === 'bomb' ? 'blast' : 'banana')) own.push(`${item} ${fast} ${Math.round(k.track.s)}`);
        w.events = [];
      }
      expect(w.t).toBeLessThan(22000);
    }
    expect(own).toEqual([]);
  });
});

describe('Onda (spec 19)', () => {
  it('atinge dentro do raio, no instante e nos quadros seguintes, e não fora dele', () => {
    const w = still(3), k = w.karts[0]!;
    put(w, 1, k.track.s + WAVE.radius - 15); put(w, 2, k.track.s + WAVE.radius + 25);
    give(w, 0, 'wave'); press(w, 0);
    expect(types(w, 'hit').map((e) => e.kart)).toEqual([1]);
    put(w, 2, k.track.s + WAVE.radius - 15);
    run(w, 3);
    expect(types(w, 'hit').map((e) => e.kart)).toEqual([1, 2]);
    put(w, 1, k.track.s + 9000); run(w, WAVE.frames);
    w.karts[1]!.safe = w.karts[1]!.stop = 0; put(w, 1, k.track.s + 100); run(w, 3);
    expect(types(w, 'hit')).toHaveLength(2);
  });
});
