import { describe, expect, it } from 'vitest';
import { Room, type Player } from '../../server/room.ts';
import { bodies, type Hazard, pose, PRESS, SLAB, spotOf } from '../../src/sim/perigos.ts';
import { COLOSSI, FURNACE, TRACKS } from '../../src/sim/pistas/index.ts';
import { Track } from '../../src/sim/track.ts';
import { World } from '../../src/sim/world.ts';
import type { Kart } from '../../src/sim/kart.ts';
import { decodeState, encodeState } from '../../src/net/protocol.ts';

const fogo = new Track(FURNACE), ruinas = new Track(COLOSSI);
const press = ruinas.hazards.find((h) => h.kind === 'press')!, slab = ruinas.hazards.find((h) => h.kind === 'slab')!;
/** Quadro positivo em que o ciclo do perigo está em `n`. */
const when = (h: Hazard, n: number) => { let t = 1; while (Math.round(pose(h, t).n) !== n) t++; return t; };
const world = (track: Track, t: number) => { const w = new World(track, [{ name: 'eu', driver: 2, control: 'human' }], 3); w.t = t; return w; };
function put(w: World, s: number, d: number, b = 0, speed = 0): Kart {
  const k = w.karts[0]!, p = w.track.place(s, d, b);
  Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading, speed, grounded: true, launched: false, vy: 0, safe: 0, stop: 0 });
  w.track.project(p.x, p.z, p.i, k.track);
  return k;
}
const run = (w: World, n: number) => { const seen: string[] = []; for (let i = 0; i < n; i++) { w.step(); for (const e of w.events) if (e.kart >= 0) seen.push(e.hit ?? e.type); w.events.length = 0; } return seen; };

describe('prensa', () => {
  it('avisa antes, cai depressa e fica no chão', () => {
    const at = (n: number) => pose(press, when(press, n));
    const before = press.period - PRESS.fall - 5;
    expect(at(before).warn).toBeGreaterThan(0);
    expect(at(before).y).toBe(PRESS.high);
    expect(at(0).y).toBe(0);
    expect(at(PRESS.down - 1).y).toBe(0);
  });
  it('esmaga quem está embaixo, que volta a andar sem ficar preso', () => {
    const w = world(ruinas, when(press, press.period - 25)), k = put(w, press.s, press.d);
    expect(run(w, 40)).toContain('crush');
    k.input.gas = true;
    run(w, 400);
    expect(ruinas.delta(press.s, k.track.s)).toBeGreaterThan(200);
  });
  it('no alto deixa passar; no chão é parede', () => {
    const go = (n: number) => { const w = world(ruinas, when(press, n)), k = put(w, press.s - 160, press.d, 0, 8); k.input.gas = true; const seen = run(w, 35); return { past: ruinas.delta(press.s, k.track.s), seen }; };
    const free = go(PRESS.down + PRESS.rise + 5), shut = go(1);
    expect(free.past).toBeGreaterThan(60);
    expect(free.seen).not.toContain('crush');
    expect(shut.past).toBeLessThan(-60);
    expect(shut.seen).not.toContain('crush');
  });
  it('a Estrela protege', () => {
    const w = world(ruinas, when(press, press.period - 10)), k = put(w, press.s, press.d);
    k.star = 200;
    expect(run(w, 30)).not.toContain('crush');
  });
  it('o corredor nunca fecha de todo nas fileiras de duas', () => {
    const pair = ruinas.hazards.filter((h) => h.kind === 'press' && h.s === press.s);
    expect(pair).toHaveLength(2);
    for (let t = 0; t < press.period; t++) expect(pair.every((h) => pose(h, t).y < 40), `quadro ${t}`).toBe(false);
  });
});

it('casco para na pedra assentada e passa quando ela está no alto', () => {
  const go = (n: number) => {
    const w = world(ruinas, when(press, n)), k = put(w, press.s - 300, press.d);
    k.slots[0] = { item: 'disc', n: 1, roll: 0 };
    k.input.item = true; run(w, 2); k.input.item = false; run(w, 2);
    const shot = w.things[0]!;
    expect(shot.kind).toBe('disc');
    run(w, 36);
    return w.things.includes(shot);
  };
  expect(go(1)).toBe(false);
  expect(go(PRESS.down + PRESS.rise + 5)).toBe(true);
});

it('a laje lança quem está em cima, com direito a manobra', () => {
  const w = world(ruinas, when(slab, slab.period - 3)), k = put(w, slab.s, slab.d, slab.b);
  let top = 0;
  const seen: string[] = [];
  for (let i = 0; i < 90; i++) { k.input.drift = i === 15; seen.push(...run(w, 1)); top = Math.max(top, k.y - k.track.y); }
  expect(seen).toContain('lift');
  expect(seen).toContain('trick');
  expect(seen).toContain('boost');
  expect(top).toBeGreaterThan(SLAB.high * 0.8);
});

it('gêiser queima só enquanto jorra', () => {
  const g = fogo.hazards.find((h) => h.kind === 'geyser' && !h.b)!;
  const hit = (n: number) => { const w = world(fogo, when(g, n)); put(w, g.s, g.d); return run(w, 20).includes('fire'); };
  expect(hit(20)).toBe(true);
  expect(hit(120)).toBe(false);
});

it('a sombra da chuva aparece onde ela cai', () => {
  const r = fogo.hazards.find((h) => h.kind === 'rain')!, a = when(r, r.period - 40), b = a + 42;
  const before = spotOf(r, pose(r, a)), after = spotOf(r, pose(r, b));
  expect(pose(r, a).warn).toBeGreaterThan(0);
  expect(after).toEqual(before);
  expect(bodies(r, b)[0]!.hit).toBeDefined();
});

it('a posição depende só do relógio: dois mundos com histórias diferentes concordam', () => {
  const a = world(ruinas, 0), b = new World(new Track(COLOSSI), [0, 1, 2].map((i) => ({ name: '', driver: i, control: 'bot' as const })), 77);
  b.t = 0;
  run(a, 500); run(b, 500);
  for (const h of ruinas.hazards) expect(bodies(h, a.t)).toEqual(bodies(b.track.hazards[h.id]!, b.t));
});

describe('online', () => {
  const race = () => {
    const r = new Room('ABCD'), inbox: unknown[] = [], p: Player = { id: 1, name: 'eu', driver: 2, parts: [2, 1, 2], send: (m) => { inbox.push(m); }, sendBinary() {} };
    r.join(p); r.start(p, 1, 5, { track: 3, bots: 0 }); r.ready(p);
    while (r.world!.t < when(press, 2) + press.period) r.step();
    return { r, p, w: r.world! };
  };
  it('vale o que o jogador via: para ele a pedra ainda estava no alto', () => {
    const { r, p, w } = race(), k = w.karts[0]!, at = ruinas.place(press.s, press.d);
    const send = (late: number) => { Object.assign(k, { x: at.x, z: at.z, y: at.y, stop: 0, safe: 0 }); ruinas.project(at.x, at.z, at.i, k.track); r.state(p, decodeState(new DataView(encodeState(k, false, w.t - late)))!); w.events.length = 0; r.step(); return k.stop > 0; };
    expect(send(40)).toBe(false);
    expect(send(w.t - when(press, 2) - press.period)).toBe(true);
  });
  it('relógio absurdo é ignorado', () => {
    const { r, p, w } = race(), k = w.karts[0]!;
    r.state(p, { ...decodeState(new DataView(encodeState(k, false, 0)))!, t: 9e8 });
    expect(k.seen).toBe(w.t);
  });
});

it.each([2, 3])('na pista %i todos os adversários terminam', (n) => {
  const w = new World(new Track(TRACKS[n]!), Array.from({ length: 12 }, (_, i) => ({ name: '', driver: i % 6, control: 'bot' as const })), 7, { level: 1 });
  while (!w.ended && w.t < 14000) { w.step(); w.events.length = 0; }
  expect(w.karts.filter((k) => k.finish === null)).toHaveLength(0);
  // F43 e spec 08: volta de 45 a 65 s.
  const lap = Math.min(...w.karts.map((k) => k.finish!)) / 180;
  expect(lap).toBeGreaterThan(45);
  expect(lap).toBeLessThan(65);
});
