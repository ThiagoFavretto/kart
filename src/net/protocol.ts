import { type Item, ITEMS } from '../sim/items.ts';
import { type Kart, type Slot, turboStage } from '../sim/kart.ts';
import { type ThingKind, THINGS, type GameEvent, type World } from '../sim/world.ts';
import type { Montagem } from '../sim/pecas.ts';
import { wrapAngle } from '../sim/track.ts';

/** Aumente ao mudar qualquer mensagem. */
export const PROTOCOL = 10;
export const SNAPSHOT_EVERY = 3;
export const NAME_MAX = 14;

export interface LobbyPlayer { id: number; name: string; driver: number; parts: Montagem; host: boolean }
export interface RaceEntry { name: string; driver: number; parts: Montagem; player: number | null }
/** O que o líder escolhe; todos veem. `bots`: adversários do computador. */
export interface Setup { track: number; bots: number }

export type ClientMessage =
  | { t: 'create' | 'join'; v: number; code?: string; name: string; driver: number; parts: Montagem }
  /** Troca de piloto ou de peças dentro da sala. */
  | { t: 'kart'; driver: number; parts: Montagem }
  | { t: 'setup' } & Setup
  | { t: 'start'; level: number } & Setup
  /** A pista carregou e já está na tela. */
  | { t: 'ready' }
  /** Mede a ida e volta; `n` volta igual. */
  | { t: 'ping'; n: number };
export type ServerMessage =
  | { t: 'lobby'; code: string; you: number; players: LobbyPlayer[]; racing: boolean; setup: Setup }
  | { t: 'start'; entries: RaceEntry[]; you: number; seed: number; track: number }
  | { t: 'events'; list: GameEvent[] }
  | { t: 'pong'; n: number }
  | { t: 'end' }
  | { t: 'error'; code: 'version' | 'room' | 'full' | 'racing' | 'message' };

export interface KartState {
  x: number; y: number; z: number; yaw: number; speed: number;
  drift: number; stage: number; boost: boolean; star: boolean; rocket: boolean; shrink: boolean; stop: boolean; item: boolean; back: boolean; ahead: boolean; respawn: boolean; plant: boolean; fire: boolean; ghost: boolean; ink: boolean; pick: number;
}
export interface SnapKart extends KartState { coins: number; slots: (Slot | null)[]; held: Item | null; place: number; uses: number; prog: number; finish: number | null }
export interface SnapThing { id: number; kind: ThingKind; x: number; y: number; z: number; dir: number; target: number; owner: number }
export interface Snapshot { t: number; karts: SnapKart[]; things: SnapThing[]; boxes: boolean[]; coins: boolean[] }

const STATE_BYTES = 17;
const KART_BYTES = STATE_BYTES + 15;
const THING_BYTES = 16;
const angle = (a: number) => Math.round((wrapAngle(a) / Math.PI) * 32767);

function writeState(v: DataView, o: number, k: Kart, item: boolean): void {
  v.setFloat32(o, k.x); v.setFloat32(o + 4, k.z);
  v.setInt16(o + 8, clamp16(k.y * 20));
  v.setInt16(o + 10, angle(k.yaw));
  v.setInt16(o + 12, clamp16(k.speed * 1000));
  v.setUint8(o + 14, (k.drift + 1) | (turboStage(k) << 2) | (k.plant > 0 ? 16 : 0) | (k.fire > 0 ? 32 : 0) | (k.ghost > 0 ? 64 : 0) | (k.ink > 0 ? 128 : 0));
  v.setUint8(o + 16, (k.pick < 0 ? 15 : k.pick) | (k.input.ahead ? 16 : 0));
  v.setUint8(o + 15, bits(k.boost > 0, k.star > 0, k.rocket > 0, k.shrink > 0, k.stop > 0, item, k.input.back, k.respawn > 0));
}
function readState(v: DataView, o: number): KartState {
  const d = v.getUint8(o + 14), f = v.getUint8(o + 15);
  return {
    x: v.getFloat32(o), z: v.getFloat32(o + 4), y: v.getInt16(o + 8) / 20, yaw: (v.getInt16(o + 10) / 32767) * Math.PI, speed: v.getInt16(o + 12) / 1000,
    drift: (d & 3) - 1, stage: (d >> 2) & 3, plant: !!(d & 16), fire: !!(d & 32), ghost: !!(d & 64), ink: !!(d & 128), pick: Math.min(8, v.getUint8(o + 16) & 15), ahead: !!(v.getUint8(o + 16) & 16),
    boost: !!(f & 1), star: !!(f & 2), rocket: !!(f & 4), shrink: !!(f & 8), stop: !!(f & 16), item: !!(f & 32), back: !!(f & 64), respawn: !!(f & 128),
  };
}

/** `t`: quadro da corrida na tela de quem manda. */
export function encodeState(k: Kart, item: boolean, t = 0): ArrayBuffer {
  const b = new ArrayBuffer(STATE_BYTES + 4), v = new DataView(b);
  writeState(v, 0, k, item);
  v.setInt32(STATE_BYTES, t);
  return b;
}
/** null quando a mensagem não é um estado válido. */
export function decodeState(v: DataView): (KartState & { t: number }) | null {
  if (v.byteLength !== STATE_BYTES + 4) return null;
  const s = { ...readState(v, 0), t: v.getInt32(STATE_BYTES) };
  const ok = Number.isFinite(s.x) && Number.isFinite(s.z) && Math.abs(s.x) < 1e5 && Math.abs(s.z) < 1e5 && Math.abs(s.speed) < 20 && Math.abs(s.drift) <= 1;
  return ok ? s : null;
}

export function encodeSnapshot(w: World): ArrayBuffer {
  const nb = Math.ceil(w.boxes.length / 8), nc = Math.ceil(w.coins.length / 8);
  const b = new ArrayBuffer(8 + w.karts.length * KART_BYTES + w.things.length * THING_BYTES + nb + nc);
  const v = new DataView(b);
  v.setInt32(0, w.t); v.setUint8(4, w.karts.length); v.setUint8(5, w.things.length); v.setUint8(6, w.boxes.length); v.setUint8(7, w.coins.length);
  let o = 8;
  for (const k of w.karts) {
    writeState(v, o, k, k.input.item);
    let p = o + STATE_BYTES;
    v.setUint8(p++, k.coins | (k.place << 4));
    v.setUint8(p++, k.uses & 255);
    for (const s of k.slots) { v.setUint8(p++, s ? (ITEMS.indexOf(s.item) + 1) | (s.out ? 128 : 0) : 0); v.setUint8(p++, s ? s.n : 0); v.setUint8(p++, s ? s.roll : 0); }
    v.setUint8(p++, k.held ? ITEMS.indexOf(k.held) + 1 : 0);
    v.setFloat32(p, k.prog);
    v.setInt16(p + 4, k.finish === null ? -1 : Math.min(32767, k.finish));
    o += KART_BYTES;
  }
  for (const e of w.things) {
    v.setUint16(o, e.id & 65535); v.setUint8(o + 2, THINGS.indexOf(e.kind));
    v.setFloat32(o + 3, e.x); v.setFloat32(o + 7, e.z); v.setInt16(o + 11, clamp16(e.y * 20)); v.setInt16(o + 13, angle(e.dir)); v.setUint8(o + 15, (e.target + 1) | (e.owner << 4));
    o += THING_BYTES;
  }
  w.boxes.forEach((x, i) => { if (x <= 0) v.setUint8(o + (i >> 3), v.getUint8(o + (i >> 3)) | (1 << (i & 7))); });
  o += nb;
  w.coins.forEach((x, i) => { if (x <= 0) v.setUint8(o + (i >> 3), v.getUint8(o + (i >> 3)) | (1 << (i & 7))); });
  return b;
}

export function decodeSnapshot(b: ArrayBuffer): Snapshot {
  const v = new DataView(b);
  const nk = v.getUint8(4), nt = v.getUint8(5), nb = v.getUint8(6), nc = v.getUint8(7);
  const karts: SnapKart[] = [], things: SnapThing[] = [];
  let o = 8;
  for (let i = 0; i < nk; i++, o += KART_BYTES) {
    let p = o + STATE_BYTES;
    const cp = v.getUint8(p++), uses = v.getUint8(p++);
    const slots = [0, 1].map(() => {
      const code = v.getUint8(p++), item = ITEMS[(code & 127) - 1], n = v.getUint8(p++), roll = v.getUint8(p++);
      return item ? { item, n, roll, ...(code & 128 ? { out: true } : {}) } : null;
    });
    const held = ITEMS[v.getUint8(p++) - 1] ?? null;
    const fin = v.getInt16(p + 4);
    karts.push({ ...readState(v, o), coins: cp & 15, place: cp >> 4, uses, slots, held, prog: v.getFloat32(p), finish: fin < 0 ? null : fin });
  }
  for (let i = 0; i < nt; i++, o += THING_BYTES) {
    things.push({ id: v.getUint16(o), kind: THINGS[v.getUint8(o + 2)]!, x: v.getFloat32(o + 3), z: v.getFloat32(o + 7), y: v.getInt16(o + 11) / 20, dir: (v.getInt16(o + 13) / 32767) * Math.PI, target: (v.getUint8(o + 15) & 15) - 1, owner: v.getUint8(o + 15) >> 4 });
  }
  const flags = (n: number) => {
    const out = Array.from({ length: n }, (_, i) => !!(v.getUint8(o + (i >> 3)) & (1 << (i & 7))));
    o += Math.ceil(n / 8);
    return out;
  };
  return { t: v.getInt32(0), karts, things, boxes: flags(nb), coins: flags(nc) };
}

export const cleanName = (s: unknown) => (typeof s === 'string' ? s.replace(/\p{C}/gu, '').trim().slice(0, NAME_MAX) : '') || 'Piloto';

const clamp16 = (n: number) => Math.max(-32768, Math.min(32767, Math.round(n)));
const bits = (...f: boolean[]) => f.reduce((a, x, i) => a | (x ? 1 << i : 0), 0);
