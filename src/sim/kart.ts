import * as C from './constants.ts';
import { type Item, RING } from './items.ts';
import { bodies, pose, SLAB } from './perigos.ts';
import { type Montagem, montagem, niveis } from './pecas.ts';
import { HOOP, BASE, noTrack, type Projection, type Track, wrapAngle } from './track.ts';

export interface Input {
  /** -1 a 1; positivo = esquerda. */
  steer: number;
  gas: boolean;
  brake: boolean;
  drift: boolean;
  item: boolean;
  back: boolean;
  /** Lançar para a frente o que normalmente fica atrás. */
  ahead: boolean;
}
export const idleInput = (): Input => ({ steer: 0, gas: false, brake: false, drift: false, item: false, back: false, ahead: false });

/** `n` tem um bit por uso restante; `out`: as peças já giram em volta do kart. */
export interface Slot { item: Item; n: number; roll: number; out?: boolean }

/** human: dirigido aqui; remote: posição vem da rede; bot: dirigido pelo computador. */
export type Control = 'human' | 'remote' | 'bot';

export interface Kart {
  id: number;
  name: string;
  driver: number;
  /** Carro, rodas e paraquedas, e os níveis que a combinação dá. */
  parts: Montagem; stats: C.Stats;
  control: Control;
  assist: boolean;
  input: Input;
  x: number; y: number; z: number; vy: number;
  /** Para onde o kart aponta e para onde ele anda. */
  yaw: number; dir: number;
  speed: number;
  grounded: boolean;
  track: Projection;
  /** Distância total percorrida na corrida; negativa antes da largada. */
  prog: number;
  drift: number; charge: number; driftHeld: boolean; driftWanted: boolean;
  boost: number; boostPower: number; boostAccel: number;
  trick: boolean; launched: boolean;
  /** De asa aberta; debaixo d'água. */
  glide: boolean; wet: boolean;
  draft: number;
  offroad: boolean;
  coins: number;
  slots: (Slot | null)[];
  held: Item | null; itemHeld: boolean; uses: number;
  stop: number; safe: number; star: number; rocket: number; shrink: number; gold: number; fire: number; shots: number; plant: number; bite: number; ghost: number; ink: number; stall: number; respawn: number;
  /** Peça do anel que estava à frente no último toque; na corrida online, quem escolhe é o navegador do jogador. */
  pick: number;
  /** `prog` ao pegar a última caixa. */
  boxAt: number;
  /** Quadros que a Onda ainda atinge em volta. */
  wave: number;
  /** Perigo sob o qual o kart está; ele não empurra quem já estava embaixo. */
  under: number;
  /** Quadro que o jogador remoto via ao mandar a posição; -1 para usar o do mundo. */
  seen: number;
  /** Poderes ganhos nessa fileira. */
  boxGot: number;
  /** Últimos itens sorteados para ele, do mais novo para o mais velho. */
  drawn: { item: Item; t: number }[];
  gasSince: number | null;
  place: number;
  finish: number | null;
  skill: number;
  lane: number; route: number; itemWait: number; stuck: number;
}

export type Emit = (type: EventType, kart: Kart, value?: number) => void;
export type EventType =
  | 'hop' | 'drift' | 'charge' | 'boost' | 'trick' | 'pad' | 'land' | 'bump' | 'fall' | 'respawn' | 'stall'
  | 'hit' | 'block' | 'coin' | 'box' | 'use' | 'throw' | 'explode' | 'bite' | 'lap' | 'finish' | 'draft' | 'go' | 'deploy' | 'ink' | 'steal' | 'gift' | 'glide' | 'splash'
  | 'lift' | 'slam' | 'erupt' | 'impact';

export const statsOf = (k: Kart) => k.stats;
export const turboStage = (k: Kart): 0 | 1 | 2 | 3 => {
  const lv = statsOf(k).turbo;
  if (k.charge >= C.turboThreshold(lv, 3) && !k.assist) return 3;
  return k.charge >= C.turboThreshold(lv, 2) ? 2 : k.charge >= C.turboThreshold(lv, 1) ? 1 : 0;
};
export const isInvincible = (k: Kart) => k.star > 0 || k.rocket > 0 || k.safe > 0 || k.respawn > 0 || k.ghost > 0;

export function createKart(id: number, name: string, driver: number, control: Control, track: Track, parts: Montagem = montagem(null, driver)): Kart {
  // Grade de duas colunas atrás da linha.
  const back = 90 + id * 42;
  const d = id % 2 ? -55 : 55;
  const p = track.place(-back, d);
  return {
    id, name, driver, parts, stats: niveis(driver, parts), control, assist: false, input: idleInput(),
    x: p.x, y: p.y, z: p.z, vy: 0, yaw: p.heading, dir: p.heading, speed: 0, grounded: true,
    track: { ...noTrack(p.i), s: track.wrap(-back), d, y: p.y }, prog: -back,
    drift: 0, charge: 0, driftHeld: false, driftWanted: false, boost: 0, boostPower: 1, boostAccel: 0, trick: false, launched: false, glide: false, wet: false,
    draft: 0, offroad: false, coins: 0, slots: [null, null], held: null, itemHeld: false, uses: 0,
    stop: 0, safe: 0, star: 0, rocket: 0, shrink: 0, gold: 0, fire: 0, shots: 0, plant: 0, bite: 0, ghost: 0, ink: 0, pick: -1, boxAt: -Infinity, wave: 0, under: -1, seen: -1, boxGot: 0, drawn: [], stall: 0, respawn: 0, gasSince: null,
    place: id + 1, finish: null, skill: 1, lane: 0, route: 0, itemWait: 0, stuck: 0,
  };
}

export function giveBoost(k: Kart, frames: number, power: number, accel: number): void {
  if (power >= k.boostPower || k.boost <= 0) { k.boostPower = power; k.boostAccel = accel; }
  k.boost = Math.max(k.boost, frames);
}

export function hitKart(k: Kart, kind: C.HitKind): void {
  const [stop, safe] = C.HIT[kind];
  k.stop = stop;
  k.safe = stop + safe;
  k.coins = Math.max(0, k.coins - C.COINS_LOST);
  k.drift = k.charge = k.boost = k.gold = 0;
  k.held = null;
  // F33: quem é atingido perde o que estava em volta.
  if (k.slots[0]?.out) shiftSlots(k);
  if (kind === 'storm') { k.shrink = C.SHRINK_FRAMES; k.slots = [null, null]; }
}

export function shiftSlots(k: Kart): void {
  k.slots[0] = k.slots[1] ?? null;
  k.slots[1] = null;
}
/** Ângulo da peça em relação à frente do kart. Só depende do tempo, para ser igual em todos os navegadores. */
export const ringAngle = (t: number, i: number, of: number) => wrapAngle(t * C.RING.spin + (i * 2 * Math.PI) / of);
/** Peça restante mais à frente. */
export function ringFront(slot: Slot, t: number): number {
  const of = RING[slot.item]!.length;
  let best = -1;
  for (let i = 0; i < of; i++) if (slot.n & (1 << i) && (best < 0 || Math.abs(ringAngle(t, i, of)) < Math.abs(ringAngle(t, best, of)))) best = i;
  return best;
}
/** Um impulso de item ou de placa limpa a tinta (F37). */
export const wash = (k: Kart) => { k.ink = Math.min(k.ink, 15); };
/** Efeito de encostar no anel de outro kart (F35). */
export function takeGift(k: Kart, item: Item): void {
  if (item === 'turbo') { giveBoost(k, C.ITEM_BOOST.frames, C.ITEM_BOOST.power, C.ITEM_BOOST.accel); wash(k); }
  else if (item === 'squid') k.ink = C.INK_FRAMES;
}

/** Contadores que valem também para karts remotos. */
export function tickTimers(k: Kart): void {
  for (const t of ['stop', 'safe', 'star', 'rocket', 'shrink', 'gold', 'fire', 'plant', 'stall', 'boost', 'ghost', 'ink', 'wave'] as const) if (k[t] > 0) k[t]--;
  if (k.respawn > 0) k.respawn--;
  for (const s of k.slots) if (s && s.roll > 0) s.roll--;
}

/** Um passo de 1/60 s da direção. `t` é o quadro da corrida; negativo na contagem. */
export function driveKart(k: Kart, track: Track, t: number, emit: Emit): void {
  const st = statsOf(k), inp = k.input;
  const pressed = inp.drift && !k.driftHeld;
  k.driftHeld = inp.drift;

  if (t < 0) { startRev(k, t); return; }
  if (t === 0) launch(k, emit);
  if (k.respawn > 0) { k.speed = 0; return; }

  const max = (k.glide ? C.airSpeed(st.air, k.coins) : C.topSpeed(k.wet ? st.water : st.speed, k.coins)) * k.skill;
  if (k.stop > 0) {
    k.speed *= 0.93;
    k.driftWanted = false;
  } else if (k.rocket > 0) {
    k.speed += (C.ROCKET_SPEED - k.speed) * 0.1;
  } else {
    steer(k, st, pressed, emit);
    throttle(k, st, max, t);
  }

  // Aderência: a direção do movimento persegue a do kart.
  const road = k.ink > 0 ? C.GRIP_INK : k.drift ? C.GRIP_DRIFT : k.offroad ? C.gripOff(st.traction) : C.GRIP_ROAD;
  const grip = k.glide ? C.GLIDE.grip : k.wet ? Math.max(road, C.WATER.grip) : road;
  if (k.grounded || k.glide) k.dir = wrapAngle(k.dir + wrapAngle(k.yaw - k.dir) * (1 - grip));
  move(k, track, t, emit);
  if (track.hazards.length) obstruct(k, track, t, emit);
  collectPads(k, track, emit);
}

function startRev(k: Kart, t: number): void {
  if (!k.input.gas) k.gasSince = null;
  else k.gasSince ??= t;
}

function launch(k: Kart, emit: Emit): void {
  const since = k.gasSince;
  if (since === null) return;
  if (since < C.START_EARLY) { k.stall = C.STALL_FRAMES; emit('stall', k); return; }
  if (since > C.START_LATE) return;
  const q = (since - C.START_EARLY) / (C.START_LATE - C.START_EARLY);
  giveBoost(k, Math.round(C.START_BEST + (C.START_WORST - C.START_BEST) * q), C.START_POWER, 0.1);
  emit('boost', k, 2);
}

function steer(k: Kart, st: C.Stats, pressed: boolean, emit: Emit): void {
  const inp = k.input, turn = k.wet ? C.WATER.turn : 1;
  const ratio = k.speed / C.topSpeed(st.speed, 0);
  if (pressed) {
    if (k.grounded) {
      k.vy = C.HOP;
      k.grounded = false;
      k.driftWanted = true;
      emit('hop', k);
    } else if (k.launched && !k.trick) {
      k.trick = true;
      emit('trick', k);
    }
  }
  if (!inp.drift) k.driftWanted = false;

  if (!k.drift && k.driftWanted && k.grounded && ratio > C.DRIFT_START && Math.abs(inp.steer) > 0.2) {
    k.drift = Math.sign(inp.steer);
    k.charge = 0;
    k.driftWanted = false;
    emit('drift', k);
  }
  if (k.drift && (!inp.drift || ratio < C.DRIFT_KEEP || (k.offroad && k.boost <= 0))) {
    const stage = inp.drift ? 0 : turboStage(k);
    if (stage) {
      giveBoost(k, C.turboFrames(st.turbo, stage), C.turboPower(st.turbo), C.turboAccel(st.turbo));
      emit('boost', k, stage);
    }
    k.drift = k.charge = 0;
  }

  if (k.drift) {
    const inward = inp.steer * k.drift;
    // Neutro 0,7; fechado 1,2; aberto 0,2 da taxa de derrapagem: decisão nossa.
    k.yaw = wrapAngle(k.yaw + k.drift * C.driftRate(st.handling) * turn * (0.7 + 0.5 * inward));
    const before = turboStage(k);
    k.charge += inward >= C.CHARGE_STICK ? C.CHARGE_FAST : C.CHARGE_SLOW;
    const after = turboStage(k);
    if (after > before) emit('charge', k, after);
  } else {
    const bite = Math.min(1, Math.abs(k.speed) / 2.5) * (k.grounded ? 1 : k.glide ? 0.8 : 0.5) * Math.sign(k.speed || 1);
    k.yaw = wrapAngle(k.yaw + inp.steer * C.steerRate(st.handling) * turn * bite * 1.25);
  }
}

function throttle(k: Kart, st: C.Stats, max: number, t: number): void {
  const inp = k.input;
  if (k.stall > 0) { k.speed *= 0.9; return; }
  let limit = max;
  if (k.star > 0) limit *= C.STAR_POWER;
  else if (k.offroad && k.boost <= 0) limit *= C.OFFROAD;
  if (k.shrink > 0) limit *= 0.75;
  if (k.wet) limit *= C.WATER.speed;
  // Curva fechada sem derrapar custa velocidade: decisão nossa.
  if (!k.drift && k.grounded) limit *= 1 - 0.06 * Math.abs(inp.steer);

  if (k.boost > 0) {
    const target = limit * k.boostPower;
    if (k.speed < target) { k.speed += (target - k.speed) * k.boostAccel; return; }
  }
  if (inp.brake && !inp.gas) {
    k.speed = k.speed > 0 ? Math.max(0, k.speed - 0.16) : Math.max(-2.5, k.speed - 0.04);
  } else if (inp.brake) {
    k.speed = Math.max(max * 0.45, k.speed - 0.12);
  } else if (inp.gas && t >= 0) {
    if (k.speed > limit) k.speed += (limit - k.speed) * 0.05;
    else k.speed = Math.min(limit, k.speed + Math.max(0.004, Math.min(C.accelLimit(st.accel), (limit * 1.05 - k.speed) * C.accelRate(st.accel) * 1.6)));
  } else {
    k.speed += -k.speed * 0.02;
  }
}

function move(k: Kart, track: Track, t: number, emit: Emit): void {
  k.x += Math.sin(k.dir) * k.speed;
  k.z += Math.cos(k.dir) * k.speed;
  const before = k.track.s;
  const was = track.rampAt(before, k.track.d, k.track.b);
  track.project(k.x, k.z, k.track.i, k.track);
  k.prog += track.delta(before, k.track.s);

  const half = k.track.w / 2, over = Math.abs(k.track.d) - half - k.track.verge;
  if (over > 0 && !k.track.fall) wall(k, track, over, emit);

  const ramp = track.rampHeight(k.track.s, k.track.d, k.track.b), { air, rough } = track.at(k.track.i);
  const slab = slabUnder(k, track, t);
  let floor = k.track.y + ramp + slab.h;
  // O Foguete passa voando sobre o vão.
  const gone = (k.track.fall && over > 10) || (air && k.rocket <= 0);
  if (gone) floor = -Infinity;
  if (k.grounded) {
    if (was && was.h > 15 && ramp === 0 && k.speed > 3) {
      k.grounded = false;
      k.launched = true;
      k.trick = false;
      k.vy = C.RAMP_JUMP;
      if (was.glide && k.rocket <= 0) { openGlider(k, emit); k.vy = C.GLIDE.jump; }
    } else if (gone) {
      k.grounded = false;
      k.vy = 0;
      if (air && k.stop <= 0 && k.speed > 3) openGlider(k, emit);
    } else if (slab.pop) {
      // A laje salta e joga o kart para cima: vale manobra, como numa rampa.
      Object.assign(k, { grounded: false, launched: true, trick: false, vy: SLAB.jump, y: floor });
      emit('lift', k);
    } else if (k.y - floor > 20) { k.grounded = false; k.vy = 0; } else k.y = floor;
  }
  if (!k.grounded) {
    if (k.glide) k.vy = Math.max(C.GLIDE.sink, k.vy - C.GLIDE.fall * (k.vy > 0 ? 2 : 1));
    else if (k.wet) k.vy = Math.max(C.WATER.sink, k.vy - C.WATER.gravity);
    else k.vy -= C.GRAVITY;
    k.y += k.vy;
    if (k.y <= floor && k.vy <= 0) {
      k.y = floor;
      k.grounded = true;
      if (k.launched) {
        emit('land', k);
        if (k.trick) {
          const lv = statsOf(k).turbo;
          giveBoost(k, C.jumpFrames(lv), C.jumpPower(lv), C.jumpAccel(lv));
          emit('boost', k, 1);
        }
      }
      k.launched = k.trick = k.glide = false;
      k.vy = 0;
    }
  }
  const wet = isWet(k, track);
  if (wet !== k.wet) {
    k.wet = wet;
    emit('splash', k, wet ? 1 : 0);
    // F41: a água fecha a asa e limpa a tinta.
    if (wet) { k.glide = false; wash(k); }
  }
  k.offroad = k.grounded && (rough || Math.abs(k.track.d) > half) && k.star <= 0 && k.rocket <= 0 && k.ghost <= 0;
  if (k.y < k.track.y - 160) { emit('fall', k); rescue(k, track); }
}

/** Laje debaixo do kart: altura dela e se está saltando agora. Quem chega de lado com ela levantada não sobe. */
function slabUnder(k: Kart, track: Track, t: number): { h: number; pop: boolean } {
  for (const h of track.hazards) {
    if (h.kind !== 'slab' || (h.b ?? 0) !== k.track.b || Math.abs(track.delta(h.s, k.track.s)) > h.len / 2 || Math.abs(k.track.d - h.d) > h.w / 2) continue;
    const p = pose(h, t);
    if (p.y > 0 && k.y - k.track.y > p.y - SLAB.high / SLAB.pop - 6) return { h: p.y, pop: p.active };
  }
  return { h: 0, pop: false };
}

/** Pedra assentada é parede: empurra o kart para fora pelo lado mais perto. */
function obstruct(k: Kart, track: Track, t: number, emit: Emit): void {
  if (k.respawn > 0) return;
  let under = -1;
  for (const h of track.hazards) {
    if (h.kind === 'geyser' || h.kind === 'rain' || h.kind === 'roll' || (h.b ?? 0) !== k.track.b || Math.abs(track.delta(h.s, k.track.s)) > 200) continue;
    const up = k.y - k.track.y, R = C.KART_RADIUS;
    for (const o of bodies(h, t)) {
      const a = track.delta(o.s, k.track.s), e = k.track.d - o.d, ps = o.rs + R - Math.abs(a), pd = o.rd + R - Math.abs(e);
      if (ps <= 0 || pd <= 0 || up > o.top - 12) continue;
      if (!o.solid) { if (o.hit === 'crush') under = h.id; continue; }
      if (k.under === h.id) { under = h.id; k.speed *= 0.9; continue; }
      if (k.ghost > 0 || k.rocket > 0) { under = h.id; continue; }
      if (o.round) {
        // Poste: desvia para o lado, sem prender.
        const far = Math.hypot(a, e), into = o.rs + R - far;
        if (into <= 0) continue;
        const q = track.at(k.track.i), ua = a / (far || 1), ue = Math.abs(e) < 6 ? 1 : e / far;
        k.x += (q.tx * ua + q.tz * ue) * into; k.z += (q.tz * ua - q.tx * ue) * into;
        if (Math.abs(k.speed) > 3) emit('bump', k);
        k.speed *= 0.85;
        track.project(k.x, k.z, k.track.i, k.track);
        continue;
      }
      const p = track.at(k.track.i), side = pd < ps, push = (side ? Math.sign(e) || 1 : Math.sign(a) || -1) * (side ? pd : ps);
      if (side) { k.x += p.tz * push; k.z -= p.tx * push; } else { k.x += p.tx * push; k.z += p.tz * push; }
      if (Math.abs(k.speed) > 3) emit('bump', k);
      k.speed *= side ? 0.94 : Math.abs(k.speed) > 2 ? -0.3 : 0;
      k.drift = k.charge = 0;
      track.project(k.x, k.z, k.track.i, k.track);
    }
  }
  k.under = under;
}

export const isWet = (k: Kart, track: Track) => track.water !== null && k.y < track.water - 10;

function openGlider(k: Kart, emit: Emit): void {
  k.glide = k.launched = true;
  k.drift = k.charge = 0;
  emit('glide', k);
}

/** Recoloca no meio da pista, parado por um instante. */
export function rescue(k: Kart, track: Track): void {
  // Antes do trecho sem proteção, para não cair de novo.
  let { i, b } = k.track, steps = 0;
  while (track.at(i).fall && steps++ < 80) i--;
  // De um vão de voo, segue do outro lado: dali não daria para tomar impulso de novo.
  while (track.at(i).air && steps++ < 120) i++;
  const lane = track.lanes[b]!, j = i - b * BASE;
  if (j < 0 || j >= lane.samples.length) b = 0;
  const s = b ? track.wrap(lane.at[j]!) : track.wrap(i * track.step);
  k.prog += track.delta(k.track.s, s);
  const p = track.place(s, 0, b);
  Object.assign(k, { x: p.x, z: p.z, y: p.y + 60, vy: 0, yaw: p.heading, dir: p.heading, speed: 0, grounded: false, launched: false, glide: false });
  Object.assign(k, { drift: 0, charge: 0, boost: 0, respawn: 50, stuck: 0, coins: Math.max(0, k.coins - C.COINS_LOST) });
  k.track.i = p.i;
  track.project(k.x, k.z, p.i, k.track);
}

function wall(k: Kart, track: Track, over: number, emit: Emit): void {
  const p = track.at(k.track.i);
  const side = Math.sign(k.track.d);
  k.x -= p.tz * side * over;
  k.z += p.tx * side * over;
  track.project(k.x, k.z, k.track.i, k.track);
  const into = Math.sin(wrapAngle(k.dir - p.heading)) * side;
  if (into <= 0) return;
  if (into * Math.abs(k.speed) > 1.5) emit('bump', k);
  // Desliza ao longo do muro, perdendo velocidade conforme o ângulo.
  const forward = Math.cos(k.dir - p.heading) >= 0 ? p.heading : p.heading + Math.PI;
  k.speed *= 1 - 0.5 * into;
  k.dir = wrapAngle(forward - side * 0.08 * (forward === p.heading ? 1 : -1));
  k.yaw = wrapAngle(k.yaw + wrapAngle(k.dir - k.yaw) * 0.25);
  k.drift = k.charge = 0;
}

function collectPads(k: Kart, track: Track, emit: Emit): void {
  if (k.glide) for (const h of track.hoops) {
    // Folga de um passo para cada lado, para ninguém atravessar sem contar.
    if ((h.b ?? 0) !== k.track.b || Math.abs(track.delta(h.s, k.track.s)) > 14 || Math.hypot(k.track.d - h.d, k.y + 20 - h.y) > HOOP || k.boost >= C.PAD_BOOST.frames - 15) continue;
    emit('pad', k);
    giveBoost(k, C.PAD_BOOST.frames, C.PAD_BOOST.power, C.PAD_BOOST.accel);
  }
  if (!k.grounded || k.stop > 0) return;
  for (const p of track.pads) {
    if ((p.b ?? 0) !== k.track.b) continue;
    const a = track.delta(p.s, k.track.s);
    if (a < 0 || a > p.len || Math.abs(k.track.d - p.d) > p.w / 2) continue;
    if (p.spring) { if (k.speed > 2) { Object.assign(k, { grounded: false, launched: true, trick: false, vy: SLAB.jump }); emit('lift', k); } return; }
    if (k.boost < C.PAD_BOOST.frames - 15) emit('pad', k);
    wash(k);
    giveBoost(k, C.PAD_BOOST.frames, C.PAD_BOOST.power, C.PAD_BOOST.accel);
  }
}
