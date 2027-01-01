import { describe, expect, it } from 'vitest';
import * as C from '../../src/sim/constants.ts';
import { createKart, driveKart, type EventType, type Kart, tickTimers, turboStage } from '../../src/sim/kart.ts';
import { Track } from '../../src/sim/track.ts';

/** Oval com retas longas, para isolar a direção. */
const oval = new Track({
  name: 'teste', ramps: [{ at: 0.1, d: 0, w: 200, len: 120, h: 40 }], pads: [{ at: 0.16, d: 0, w: 80, len: 100 }], boxes: [], coins: [],
  points: [{ x: 0, z: 0 }, { x: 6000, z: 0 }, { x: 12000, z: 0 }, { x: 14000, z: -2000 }, { x: 12000, z: -4000 }, { x: 6000, z: -4000 }, { x: 0, z: -4000 }, { x: -2000, z: -2000 }],
});
function rig(driver = 2) {
  const k = createKart(0, 'x', driver, 'human', oval);
  const log: [EventType, number][] = [];
  let t = 1;
  return {
    k, log,
    run(frames: number, each?: (k: Kart) => void) {
      for (let i = 0; i < frames; i++) { each?.(k); driveKart(k, oval, t++, (e, _, v = 0) => log.push([e, v])); tickTimers(k); }
    },
    countdown(press: number) {
      for (let c = -C.COUNTDOWN; c <= 0; c++) { k.input.gas = c >= press; driveKart(k, oval, c, (e, _, v = 0) => log.push([e, v])); tickTimers(k); }
    },
  };
}
const putAt = (k: Kart, s: number, d: number, speed: number) => {
  const p = oval.place(s, d);
  Object.assign(k, { x: p.x, y: p.y, z: p.z, yaw: p.heading, dir: p.heading, speed, grounded: true });
  oval.project(p.x, p.z, p.i, k.track);
};

describe('números de F1 no nível 10', () => {
  it('velocidade, aceleração, curva e mini-turbo', () => {
    expect(C.topSpeed(10, 0)).toBeCloseTo(7.75);
    expect(C.topSpeed(10, 10)).toBeCloseTo(8.25);
    expect(C.accelLimit(10)).toBeCloseTo(0.08);
    expect(C.accelRate(10)).toBeCloseTo(0.01);
    expect([C.steerRate(10), C.driftRate(10)].map((n) => +n.toFixed(4))).toEqual([0.011, 0.019]);
    expect([1, 2, 3].map((s) => C.turboThreshold(10, s as 1))).toEqual([256, 542, 828]);
    expect([1, 2, 3].map((s) => C.turboFrames(10, s as 1))).toEqual([30, 90, 150]);
    expect(C.turboPower(10)).toBeCloseTo(1.1);
    expect([C.jumpFrames(10), C.jumpPower(10)]).toEqual([25, 1.35]);
  });
  it('extremos das tabelas', () => {
    expect([C.turboFrames(1, 1), C.turboFrames(20, 1), C.turboFrames(20, 3)]).toEqual([21, 40, 180]);
    expect([C.turboThreshold(1, 1), C.turboThreshold(20, 3)]).toEqual([280, 660]);
    expect([C.massIdle(1), C.massFull(1), C.massBoost(5)]).toEqual([6, 10, 45]);
    expect(C.steerRate(13)).toBeCloseTo(0.0122);
    expect(C.driftRate(13)).toBeCloseTo(0.0199);
  });
});

describe('acelerar', () => {
  it('chega à velocidade máxima e não passa', () => {
    const r = rig();
    r.k.input.gas = true;
    putAt(r.k, oval.length * 0.2, 0, 0);
    r.run(500);
    expect(r.k.speed).toBeCloseTo(7.75, 1);
    expect(r.k.speed).toBeLessThanOrEqual(7.76);
  });
  it('moedas aumentam a máxima', () => {
    const r = rig();
    r.k.input.gas = true; r.k.coins = 10;
    putAt(r.k, oval.length * 0.2, 0, 7);
    r.run(400);
    expect(r.k.speed).toBeGreaterThan(8.1);
  });
  it('fora da pista anda pela metade; com impulso, não', () => {
    const r = rig();
    r.k.input.gas = true;
    putAt(r.k, oval.length * 0.2, 250, 7.5);
    r.run(200);
    expect(r.k.offroad).toBe(true);
    expect(r.k.speed).toBeCloseTo(7.75 * 0.5, 0);
    r.k.boost = 60; r.k.boostPower = 1.35; r.k.boostAccel = 0.15;
    r.run(50);
    expect(r.k.speed).toBeGreaterThan(9);
  });
  it('freia e dá ré', () => {
    const r = rig();
    putAt(r.k, oval.length * 0.2, 0, 7);
    r.k.input.brake = true;
    r.run(200);
    expect(r.k.speed).toBeLessThan(-2);
  });
});

describe('largada (F7)', () => {
  it.each([[-200, 'stall'], [-119, 'boost'], [-70, 'boost'], [-30, null]] as const)('acelerar no quadro %i', (press, want) => {
    const r = rig();
    r.countdown(press);
    expect(r.log.find(([e]) => e === 'stall' || e === 'boost')?.[0] ?? null).toBe(want);
  });
  it('mais perto do início do 2, impulso maior', () => {
    const early = rig(), late = rig();
    early.countdown(-119); late.countdown(-65);
    expect(early.k.boost).toBeGreaterThan(170);
    expect(late.k.boost).toBeLessThan(45);
  });
});

describe('derrapagem', () => {
  const start = (steer: number, assist = false) => {
    const r = rig();
    putAt(r.k, oval.length * 0.2, 0, 7.7);
    r.k.assist = assist;
    Object.assign(r.k.input, { gas: true, drift: true, steer });
    r.run(25);
    // Mantém no meio da pista para isolar a carga.
    const hold = (n: number, s: number) => r.run(n, (k) => { const { charge, drift } = k; putAt(k, oval.length * 0.2, 0, 7.7); k.charge = charge; k.drift = drift; k.input.steer = s; });
    return { ...r, hold };
  };
  it('pula e começa ao tocar o chão', () => {
    const r = start(1);
    expect(r.log.map(([e]) => e)).toEqual(expect.arrayContaining(['hop', 'drift']));
    expect(r.k.drift).toBe(1);
  });
  it('carrega 5 por quadro fechada e 2 aberta (F2)', () => {
    const r = start(1);
    let c = r.k.charge; r.hold(10, 1); expect(r.k.charge - c).toBe(50);
    c = r.k.charge; r.hold(10, 0); expect(r.k.charge - c).toBe(20);
  });
  it('três níveis e impulso ao soltar', () => {
    const r = start(1);
    const lv = C.DRIVERS[2]!.stats.turbo;
    for (const n of [1, 2, 3] as const) {
      while (r.k.charge < C.turboThreshold(lv, n)) { expect(turboStage(r.k)).toBe(n - 1); r.hold(1, 1); }
      expect(turboStage(r.k)).toBe(n);
    }
    r.k.input.drift = false;
    r.run(1);
    expect(r.k.boost).toBe(C.turboFrames(lv, 3) - 1);
    expect(r.k.drift).toBe(0);
  });
  it('direção assistida não chega ao terceiro nível', () => {
    const r = start(1, true);
    r.hold(400, 1);
    expect(turboStage(r.k)).toBe(2);
  });
  it('não começa abaixo de 55% da velocidade', () => {
    const r = rig();
    putAt(r.k, oval.length * 0.2, 0, 3.5);
    Object.assign(r.k.input, { drift: true, steer: 1 });
    r.run(30);
    expect(r.k.drift).toBe(0);
  });
});

describe('pista', () => {
  it('rampa lança; manobra dá impulso no pouso', () => {
    const r = rig();
    putAt(r.k, oval.length * 0.095, 0, 7.7);
    r.k.input.gas = true;
    r.run(400, (k) => { k.input.drift = k.launched && !k.trick && !k.driftHeld; if (r.log.some(([e]) => e === 'land')) return; });
    const types = r.log.map(([e]) => e);
    expect(types.indexOf('trick')).toBeGreaterThan(-1);
    expect(types.indexOf('land')).toBeGreaterThan(types.indexOf('trick'));
    expect(types).toContain('boost');
    expect(types).toContain('pad');
  });
  it('projeção e posição são inversas', () => {
    for (const [s, d] of [[500, 40], [oval.length * 0.45, -120], [oval.length - 5, 0]] as const) {
      const p = oval.place(s, d);
      const q = oval.project(p.x, p.z, p.i, { i: 0, s: 0, d: 0, y: 0, w: 0, fall: false });
      expect(Math.abs(oval.delta(s, q.s))).toBeLessThan(8);
      expect(q.d).toBeCloseTo(d, 0);
    }
  });
  it('o muro segura o kart', () => {
    const r = rig();
    putAt(r.k, oval.length * 0.2, 200, 7.7);
    Object.assign(r.k.input, { gas: true, steer: 1 });
    r.run(600);
    expect(Math.abs(r.k.track.d)).toBeLessThan(150 + 170 + 1);
  });
});
