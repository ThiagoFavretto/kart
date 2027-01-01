import { describe, expect, it } from 'vitest';
import { BASE, noTrack, Track, VERGE } from '../../src/sim/track.ts';
import { CANYON, ISLANDS, TRACKS } from '../../src/sim/pistas/index.ts';
import { type Entry, World } from '../../src/sim/world.ts';
import type { Kart } from '../../src/sim/kart.ts';

const track = new Track(CANYON);
const bots = (n: number): Entry[] => Array.from({ length: n }, (_, i) => ({ name: `k${i}`, driver: i % 6, control: 'bot' }));
const solo = () => { const w = new World(track, [{ name: 'eu', driver: 2, control: 'human' }], 3); w.t = 1; return w; };
function put(k: Kart, s: number, d = 0, b = 0, speed = 8): void {
  const p = track.place(s, d, b);
  Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading, speed, grounded: true, glide: false, launched: false, vy: 0 });
  track.project(p.x, p.z, p.i, k.track);
  k.input.gas = true;
}
/** Segue o centro do caminho b. */
function follow(k: Kart, b: number): void {
  const p = track.ahead(k.track.s, 250, 0, b), a = Math.atan2(p.x - k.x, p.z - k.z) - k.dir;
  k.input.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 4));
}
const ramp = track.ramps.find((r) => r.glide)!;

describe('caminhos divididos', () => {
  it('todo ponto dos dois caminhos volta ao mesmo lugar ao projetar', () => {
    for (let b = 0; b < track.lanes.length; b++) {
      const l = track.lanes[b]!;
      l.samples.forEach((s, j) => {
        const q = track.project(s.x, s.z, b * BASE + j, noTrack());
        expect(Math.abs(q.d), `caminho ${b}, amostra ${j}`).toBeLessThan(q.w / 2 + 5);
        if (q.b === b) expect(Math.abs(track.delta(l.at[j]!, q.s))).toBeLessThan(5);
      });
    }
  });
  it.each([0, 1, 2])('quem segue o caminho %i sai dele na pista principal, sem pular nem voltar', (b) => {
    const w = solo(), k = w.karts[0]!, l = track.lanes[b || 1]!, seen = new Set<number>();
    put(k, l.s0 - 500);
    let prog = k.prog;
    const end = prog + (l.s1 - l.s0) + 1200;
    for (let t = 0; t < 1500 && k.prog < end; t++) {
      follow(k, b);
      w.step();
      // Na troca de faixa a posição se corrige em menos de 3 m.
      expect(k.prog - prog, `quadro ${t}`).toBeGreaterThan(-60);
      expect(k.prog - prog, `quadro ${t}`).toBeLessThan(60);
      prog = k.prog;
      seen.add(k.track.b);
    }
    expect(k.prog).toBeGreaterThanOrEqual(end);
    expect(k.track.b).toBe(0);
    expect(seen.has(b)).toBe(true);
  });
  it('a areia do atalho só compensa com impulso', () => {
    const run = (b: number, item: boolean) => {
      const w = solo(), k = w.karts[0]!, l = track.lanes[2]!;
      put(k, l.s0 - 200);
      const end = k.prog + (l.s1 - l.s0) + 600;
      let t = 0;
      for (; t < 2000 && k.prog < end; t++) {
        follow(k, b);
        if (item && track.at(k.track.i).rough && k.boost <= 0) { k.slots[0] = { item: 'turbo', n: 1, roll: 0 }; item = false; k.input.item = true; } else k.input.item = false;
        w.step();
      }
      return t;
    };
    const normal = run(0, false);
    expect(run(2, false)).toBeGreaterThan(normal - 30);
    expect(run(2, true)).toBeLessThan(normal - 60);
  });
});

describe('ponte por cima da pista', () => {
  const below = track.samples.findIndex((s, i) => i > 5 && i < 40 && track.samples.some((q) => q.deck && Math.hypot(q.x - s.x, q.z - s.z) < 60));
  const above = track.samples.findIndex((q) => q.deck && Math.hypot(q.x - track.samples[below]!.x, q.z - track.samples[below]!.z) < 60);
  it('há altura de sobra entre os andares', () => {
    expect(below).toBeGreaterThan(0);
    expect(track.samples[above]!.y - track.samples[below]!.y).toBeGreaterThan(200);
  });
  it('bomba embaixo não atinge quem passa em cima', () => {
    const w = new World(track, bots(2).map((e) => ({ ...e, control: 'human' as const })), 3), [a, b] = w.karts as [Kart, Kart];
    w.t = 1;
    put(a, below * track.step, 0, 0, 0);
    put(b, above * track.step, 0, 0, 0);
    a.input.gas = b.input.gas = false;
    const p = track.samples[below]!;
    w.add('bomb', { x: p.x, z: p.z, i: below, dir: 0, owner: -1, target: -1 }).age = 140;
    for (let t = 0; t < 30; t++) w.step();
    expect(a.stop).toBeGreaterThan(0);
    expect(b.stop).toBe(0);
  });
  it('na busca longa da rede, a altura decide o andar', () => {
    const s = track.samples[above]!, q = track.project(s.x, s.z, above - 60, noTrack(), 90, s.y);
    expect(Math.abs(q.i - above)).toBeLessThan(3);
  });
});

describe('asa e água', () => {
  it('a rampa abre a asa, que plana até o lago e fecha ao entrar na água', () => {
    const w = solo(), k = w.karts[0]!, seen: string[] = [];
    put(k, ramp.s - 400);
    k.ink = 300;
    let air = 0;
    for (let t = 0; t < 900 && !(k.wet && k.grounded); t++) {
      follow(k, 0);
      w.step();
      if (k.glide) air++;
      for (const e of w.events) if (['glide', 'splash', 'fall'].includes(e.type)) seen.push(e.type);
      w.events.length = 0;
    }
    expect(seen).toEqual(['glide', 'splash']);
    expect(air).toBeGreaterThan(200);
    expect(k.glide).toBe(false);
    expect(k.ink).toBeLessThanOrEqual(15);
  });
  it('quem cai parado no vão volta do outro lado, não antes da rampa', () => {
    const w = solo(), k = w.karts[0]!, gap = track.samples.findIndex((s) => s.air);
    put(k, (gap + 3) * track.step, 0, 0, 0);
    k.input.gas = false;
    k.grounded = false;
    let fell = false;
    for (let t = 0; t < 900 && !fell; t++) { w.step(); fell = w.events.some((e) => e.type === 'fall'); w.events.length = 0; }
    expect(fell).toBe(true);
    expect(track.at(k.track.i).air).toBe(false);
    expect(track.delta(ramp.s, k.track.s)).toBeGreaterThan(500);
  });
  it('disco que rola para o vão some', () => {
    const w = solo(), p = track.place(ramp.s + 100, 0);
    put(w.karts[0]!, 2000, 0, 0, 0);
    w.add('disc', { x: p.x, z: p.z, i: p.i, dir: p.heading, owner: -1, target: -1 });
    for (let t = 0; t < 60; t++) w.step();
    expect(w.things).toHaveLength(0);
  });
});

describe.each(TRACKS.map((t) => [t.name, t] as const))('%s', (_, def) => {
  const t = new Track(def);
  it('caixas, moedas e placas ficam no asfalto do caminho delas', () => {
    for (const o of [...t.boxes, ...t.coins, ...t.pads]) {
      const p = t.at(t.place(o.s, 0, o.b).i);
      expect(Math.abs(o.d)).toBeLessThan(p.w / 2);
      expect(p.air).toBe(false);
    }
    expect(VERGE).toBe(170);
  });
  it('doze karts do computador completam a corrida, sem ninguém preso', () => {
    const w = new World(t, bots(12), 7), lanes = new Set<number>();
    while (!w.ended && w.t < 60 * 60 * 6) { w.step(); w.events.length = 0; for (const k of w.karts) lanes.add(k.track.b); }
    const times = w.karts.map((k) => k.finish);
    expect(times).not.toContain(null);
    expect(Math.max(...(times as number[])) - Math.min(...(times as number[]))).toBeLessThan(60 * 30);
    if (def.branches) expect(lanes.has(1)).toBe(true);
    if (def === CANYON) { const lap = Math.min(...(times as number[])) / 180; expect(lap).toBeGreaterThan(45); expect(lap).toBeLessThan(65); }
  });
});

describe('Ilhas do Vento (spec 21)', () => {
  const t = new Track(ISLANDS);
  const solo = () => { const w = new World(t, [{ name: 'a', driver: 2, control: 'human' }], 1); w.t = 1; return w; };
  const poe = (w: World, s: number, d: number, y: number, b = 0) => { const k = w.karts[0]!, p = t.place(s, d, b); Object.assign(k, { x: p.x, y: p.y + y, z: p.z, yaw: p.heading, dir: p.heading, prog: s, speed: 9 }); k.input.gas = true; t.project(p.x, p.z, p.i, k.track); return k; };
  it('tem duas voltas e fica na altura que cabe na mensagem da rede', () => {
    expect(t.laps).toBe(2);
    for (const l of t.lanes) for (const s of l.samples) expect(Math.abs(s.y) + 600).toBeLessThan(1600);
  });
  it('a mola joga para cima e dá para fazer manobra', () => {
    const w = solo(), p = t.pads.find((q) => q.spring && !q.b)!, k = poe(w, p.s - 20, p.d, 0);
    let alto = 0;
    for (let i = 0; i < 60; i++) { w.step(); alto = Math.max(alto, k.y - k.track.y); }
    expect(alto).toBeGreaterThan(40);
  });
  it('a argola dá impulso só a quem voa por dentro', () => {
    const passa = (d: number) => { const w = solo(), h = t.hoops[1]!, k = poe(w, h.s - 60, h.d + d, 0); Object.assign(k, { y: h.y + 10, glide: true, grounded: false }); for (let i = 0; i < 12; i++) w.step(); return k.boost > 0; };
    expect(passa(0)).toBe(true);
    expect(passa(-280)).toBe(false);
  });
  it('onde um caminho passa por cima do outro, cabe um kart com folga', () => {
    const todos = t.lanes.flatMap((l, b) => l.samples.map((s, i) => ({ s, b, i })));
    for (const a of todos) for (const c of todos) {
      const v = a.s.y - c.s.y, longe = a.b !== c.b || Math.abs(a.i - c.i) > 40;
      // Até 60 é junção: os dois estão no mesmo chão.
      if (longe && v > 130 && !a.s.air && Math.hypot(a.s.x - c.s.x, a.s.z - c.s.z) < 100) expect(v).toBeGreaterThan(150);
    }
  });
});
