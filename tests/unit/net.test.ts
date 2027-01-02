import { describe, expect, it } from 'vitest';
import { cleanName, decodeSnapshot, decodeState, encodeSnapshot, encodeState, type ServerMessage } from '../../src/net/protocol.ts';
import { type NetClient, OnlineRace } from '../../src/net/client.ts';
import { SUNFLOWER } from '../../src/sim/pistas/index.ts';
import { Track } from '../../src/sim/track.ts';
import { World } from '../../src/sim/world.ts';
import { telas } from '../../tools/rede/medir.ts';
import { type Player, Room } from '../../server/room.ts';

const track = new Track(SUNFLOWER);
function player(id: number) {
  const inbox: ServerMessage[] = [], snaps: ArrayBuffer[] = [];
  const p: Player = { id, name: `p${id}`, driver: 0, parts: [1, 1, 0], send: (m) => inbox.push(m), sendBinary: (b) => snaps.push(b) };
  return { p, inbox, snaps };
}

it('estado geral vai e volta', () => {
  const w = new World(track, Array.from({ length: 12 }, (_, i) => ({ name: '', driver: i % 6, control: 'bot' as const })), 3);
  for (let i = 0; i < 2200; i++) w.step();
  w.karts[4]!.slots = [{ item: 'turbo3', n: 2, roll: 0 }, { item: 'coin', n: 1, roll: 90 }];
  w.karts[5]!.slots = [{ item: 'disc3', n: 0b101, roll: 0, out: true }, null];
  Object.assign(w.karts[6]!, { ghost: 9, ink: 0 }); Object.assign(w.karts[7]!, { ghost: 0, ink: 9 });
  w.boxes[3] = 10;
  Object.assign(w.karts[2]!, { plant: 50, fire: 0 });
  w.karts[3]!.fire = 50;
  const s = decodeSnapshot(encodeSnapshot(w));
  expect(s.t).toBe(w.t);
  s.karts.forEach((q, i) => {
    const k = w.karts[i]!;
    expect(q.x).toBeCloseTo(k.x, 1);
    expect(q.speed).toBeCloseTo(k.speed, 2);
    expect([q.place, q.coins, q.held, q.finish]).toEqual([k.place, k.coins, k.held, k.finish]);
  });
  expect(s.karts[4]!.slots).toEqual(w.karts[4]!.slots);
  expect(s.karts[5]!.slots).toEqual(w.karts[5]!.slots);
  expect(s.karts.map((q) => [q.ghost, q.ink])).toEqual(w.karts.map((k) => [k.ghost > 0, k.ink > 0]));
  expect(s.boxes).toEqual(w.boxes.map((b) => b <= 0));
  expect(s.things.map((e) => [e.kind, e.target])).toEqual(w.things.map((e) => [e.kind, e.target]));
  expect(s.karts.map((q) => [q.plant, q.fire])).toEqual(w.karts.map((k) => [k.plant > 0, k.fire > 0]));
});

it('online, o jogador recebe o aviso de casco e vê a planta dos outros', () => {
  const entries = [0, 1, 2].map((i) => ({ name: '', driver: i, control: 'remote' as const }));
  const server = new World(track, entries, 3), local = new World(track, entries.map((e, i) => ({ ...e, control: i ? 'remote' as const : 'human' as const })), 3, { authority: false });
  server.t = 1;
  server.step();
  const a = server.karts[1]!;
  a.slots[0] = { item: 'hunter', n: 1, roll: 0 };
  a.input.item = true; server.step(); a.input.item = false; server.step();
  expect(server.things[0]!.target).toBe(0);
  server.karts[2]!.plant = 90;
  const race = new OnlineRace({ sendState() {}, send() {} } as unknown as NetClient, local, local.karts[0]!);
  race.push(decodeSnapshot(encodeSnapshot(server)));
  race.before();
  expect(local.threats(local.karts[0]!)).toMatchObject([{ kind: 'hunter' }]);
  expect(local.karts[2]!.plant).toBeGreaterThan(0);
});

it('quem demora a carregar não vê os outros largarem antes do JÁ', () => {
  const entries = [0, 1, 2].map((i) => ({ name: '', driver: i, control: i ? 'bot' as const : 'remote' as const }));
  const server = new World(track, entries, 3), local = new World(track, entries.map((e, i) => ({ ...e, control: i ? 'remote' as const : 'human' as const })), 3, { authority: false });
  const race = new OnlineRace({ sendState() {}, send() {} } as unknown as NetClient, local, local.karts[0]!);
  expect(race.waiting).toBe(true);
  // O navegador perde 90 quadros no meio da contagem.
  const seen: number[] = [];
  for (let i = 0; i < 400; i++) {
    server.step();
    if (server.t % 3 === 0) race.push(decodeSnapshot(encodeSnapshot(server)));
    if (i > 50 && i < 140) continue;
    if (race.waiting) continue;
    race.before();
    if (local.t < 0) expect(local.karts[1]!.speed, `t ${local.t}`).toBeLessThan(0.05);
    seen.push(local.t);
    local.step();
  }
  expect(seen).toContain(0);
  expect(local.karts[1]!.speed).toBeGreaterThan(3);
  expect(Math.abs(local.t - server.t)).toBeLessThan(6);
});

describe('mensagens ruins', () => {
  it('tamanho errado e números inválidos são recusados', () => {
    expect(decodeState(new DataView(new ArrayBuffer(5)))).toBeNull();
    const w = new World(track, [{ name: '', driver: 0, control: 'human' }]);
    const b = encodeState(w.karts[0]!, false);
    expect(decodeState(new DataView(b))).not.toBeNull();
    new DataView(b).setFloat32(0, NaN);
    expect(decodeState(new DataView(b))).toBeNull();
  });
  it('nomes são limpos e cortados', () => {
    expect(cleanName('  Ana\u0000\u202e  ')).toBe('Ana');
    expect(cleanName(12)).toBe('Piloto');
    expect(cleanName('x'.repeat(50))).toHaveLength(14);
  });
});

describe('sala', () => {
  it('só quem criou começa; vagas ficam com o computador', () => {
    const r = new Room('ABCD'), a = player(1), b = player(2);
    r.join(a.p); r.join(b.p);
    r.start(b.p, 1, 5);
    expect(r.racing).toBe(false);
    r.start(a.p, 1, 5);
    expect(r.world!.karts).toHaveLength(12);
    expect(r.world!.karts.filter((k) => k.control === 'remote')).toHaveLength(2);
    expect(r.join(player(3).p)).toBe('racing');
  });
  it('quem criou escolhe quantos o computador dirige, inclusive nenhum', () => {
    for (const [bots, total] of [[0, 2], [3, 5], [11, 12], [99, 12]] as const) {
      const r = new Room('ABCD'), a = player(1), b = player(2);
      r.join(a.p); r.join(b.p);
      r.start(a.p, 1, 5, { track: 0, bots });
      expect(r.world!.karts).toHaveLength(total);
      const m = b.inbox.findLast((x) => x.t === 'start')!;
      expect(m.t === 'start' && m.entries.filter((e) => e.player === null)).toHaveLength(total - 2);
    }
  });
  it('só quem lidera muda a pista, e todos ficam sabendo', () => {
    const r = new Room('ABCD'), a = player(1), b = player(2);
    r.join(a.p); r.join(b.p);
    const setup = () => { const m = b.inbox.findLast((x) => x.t === 'lobby')!; return m.t === 'lobby' && m.setup.track; };
    r.choose(b.p, { track: 3, bots: 0 }); expect(setup()).toBe(0);
    r.choose(a.p, { track: 4, bots: 0 }); expect(setup()).toBe(4);
    r.leave(a.p); r.choose(b.p, { track: 2, bots: 0 }); expect(setup()).toBe(2);
  });
  it('a contagem espera a pista carregar em todos, mas não para sempre', () => {
    const open = () => { const r = new Room('ABCD'), a = player(1), b = player(2); r.join(a.p); r.join(b.p); r.start(a.p, 1, 5); return { r, a, b }; };
    const x = open();
    for (let i = 0; i < 120; i++) x.r.step();
    x.r.ready(x.a.p);
    for (let i = 0; i < 120; i++) x.r.step();
    expect(x.r.world!.t).toBe(-240);
    x.r.ready(x.b.p); x.r.step();
    expect(x.r.world!.t).toBe(-239);
    const y = open();
    y.r.ready(y.a.p); y.r.leave(y.b.p); y.r.step();
    expect(y.r.world!.t).toBe(-239);
    const z = open();
    for (let i = 0; i < 1000; i++) z.r.step();
    expect(z.r.world!.t).toBeGreaterThan(-240);
  });
  it('cabem 12; o 13º é recusado', () => {
    const r = new Room('ABCD');
    for (let i = 1; i <= 12; i++) expect(r.join(player(i).p)).toBeNull();
    expect(r.join(player(13).p)).toBe('full');
  });
  it('se quem criou sai, outro assume; kart fica com o computador e a corrida acaba', () => {
    const r = new Room('ABCD'), a = player(1), b = player(2);
    r.join(a.p); r.join(b.p); r.start(a.p, 1, 5);
    r.leave(a.p);
    const last = b.inbox.findLast((m) => m.t === 'lobby')!;
    expect(last.t === 'lobby' && last.players).toMatchObject([{ id: 2, host: true }]);
    expect(r.world!.karts.filter((k) => k.control === 'remote')).toHaveLength(1);
    for (let i = 0; i < 60 * 240 && r.racing; i++) r.step();
    expect(b.inbox.some((m) => m.t === 'end')).toBe(true);
    expect(r.racing).toBe(false);
  });
  it('toque curto no item não se perde quando dois estados chegam juntos', () => {
    const r = new Room('ABCD'), a = player(1);
    r.join(a.p); r.start(a.p, 1, 5);
    while (r.world!.t < 1) r.step();
    const k = r.world!.karts.find((x) => x.control === 'remote')!;
    k.slots[0] = { item: 'coin', n: 1, roll: 0 };
    const s = (item: boolean) => r.state(a.p, decodeState(new DataView(encodeState(k, item)))!);
    s(true); s(false);
    r.step(); r.step();
    expect(k.coins).toBe(2);
  });
  it('a planta de quem joga de longe derruba quem está à frente', () => {
    const r = new Room('ABCD'), a = player(1), b = player(2);
    r.join(a.p); r.join(b.p); r.start(a.p, 1, 5);
    while (r.world!.t < 1) r.step();
    const w = r.world!, [k, o] = w.karts.filter((x) => x.control === 'remote') as [World['karts'][number], World['karts'][number]];
    w.karts.forEach((q, i) => { if (q !== k && q !== o) Object.assign(q, { x: 90000 + i * 500, respawn: 999 }); });
    for (const [q, s] of [[k, 3000], [o, 3120]] as const) { const p = w.track.place(s, 0); Object.assign(q, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading }); w.track.project(p.x, p.z, p.i, q.track); }
    k.slots[0] = { item: 'plant', n: 1, roll: 0 };
    r.state(a.p, decodeState(new DataView(encodeState(k, true)))!);
    r.step(); r.step();
    expect(o.stop).toBeGreaterThan(0);
    expect(b.inbox.some((m) => JSON.stringify(m).includes('"plant"'))).toBe(true);
  });
  it('salto impossível é ignorado', () => {
    const r = new Room('ABCD'), a = player(1);
    r.join(a.p); r.start(a.p, 1, 5);
    while (r.world!.t < 1) r.step();
    const k = r.world!.karts.find((x) => x.control === 'remote')!, x = k.x;
    r.state(a.p, { ...decodeState(new DataView(encodeState(k, false)))!, x: x + 9000 });
    expect(k.x).toBe(x);
  });
});

it('com 167 ms de ida e volta, cada um vê o outro perto de onde ele está, sem trancos', () => {
  const m = telas(1800)!;
  expect(m.erro).toBeLessThan(25);
  expect(m.pior).toBeLessThan(60);
  expect(m.tranco).toBeLessThan(3);
});
