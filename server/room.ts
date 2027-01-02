import { DRIVERS, MAX_KARTS } from '../src/sim/constants.ts';
import { type EventType, isWet, type Kart } from '../src/sim/kart.ts';
import { type Montagem, montagem } from '../src/sim/pecas.ts';
import { TRACKS } from '../src/sim/pistas/index.ts';
import { Track } from '../src/sim/track.ts';
import { World } from '../src/sim/world.ts';
import { encodeSnapshot, type KartState, type RaceEntry, type ServerMessage, type Setup, SNAPSHOT_EVERY } from '../src/net/protocol.ts';

export interface Player {
  id: number; name: string; driver: number; parts: Montagem;
  send(msg: ServerMessage): void;
  sendBinary(data: ArrayBuffer): void;
}
interface Seat { player: Player; kart: Kart; itemQueue: boolean[] }

const SHARED: ReadonlySet<EventType> = new Set(['hit', 'block', 'coin', 'box', 'use', 'throw', 'explode', 'bite', 'finish', 'boost', 'trick', 'fall', 'deploy', 'ink', 'steal', 'gift']);
const tracks = TRACKS.map((t) => new Track(t));
/** Maior salto aceito entre dois estados; cobre a volta à pista depois de cair. */
const MAX_JUMP = 3000;
/** Passos que a contagem espera quem ainda carrega a pista: 15 s. Decisão nossa. */
const PATIENCE = 900;

export class Room {
  readonly code: string;
  players: Player[] = [];
  world: World | null = null;
  private seats: Seat[] = [];
  private loading = new Set<Player>();
  private patience = 0;
  private setup: Setup = { track: 0, bots: MAX_KARTS };

  constructor(code: string) { this.code = code; }

  get racing(): boolean { return this.world !== null; }

  join(p: Player): 'full' | 'racing' | null {
    if (this.racing) return 'racing';
    if (this.players.length >= MAX_KARTS) return 'full';
    this.players.push(p);
    this.lobby();
    return null;
  }

  leave(p: Player): void {
    this.players = this.players.filter((o) => o !== p);
    this.loading.delete(p);
    const seat = this.seats.find((s) => s.player === p);
    if (seat) {
      seat.kart.seen = -1;
      // O computador assume o kart.
      seat.kart.control = 'bot';
      seat.kart.skill = 0.97;
      seat.kart.dir = seat.kart.yaw;
      this.seats = this.seats.filter((s) => s !== seat);
    }
    if (this.seats.length === 0) this.world = null;
    this.lobby();
  }

  lobby(): void {
    const players = this.players.map((p, i) => ({ id: p.id, name: p.name, driver: p.driver, parts: p.parts, host: i === 0 }));
    for (const p of this.players) p.send({ t: 'lobby', code: this.code, you: p.id, players, racing: this.racing, setup: this.setup });
  }

  /** Só quem lidera a sala muda a pista e os adversários. */
  choose(by: Player, setup: Setup): void {
    if (this.racing || this.players[0] !== by) return;
    this.setup = setup;
    this.lobby();
  }

  ready(p: Player): void { this.loading.delete(p); }

  start(by: Player, level: number, seed: number, setup: Setup = { track: 0, bots: MAX_KARTS }): void {
    if (this.racing || this.players[0] !== by) return;
    this.setup = setup;
    const { track, bots } = setup;
    const humans: RaceEntry[] = this.players.map((p) => ({ name: p.name, driver: p.driver, parts: p.parts, player: p.id }));
    const rivals: RaceEntry[] = Array.from({ length: Math.min(bots, MAX_KARTS - humans.length) }, (_, i) => {
      const driver = (i + seed) % DRIVERS.length;
      return { name: DRIVERS[driver]!.name, driver, parts: montagem(null, driver), player: null };
    });
    // Computador larga na frente, como em uma primeira corrida.
    const entries = [...rivals, ...humans];
    this.world = new World(tracks[track]!, entries.map((e) => ({ name: e.name, driver: e.driver, parts: e.parts, control: e.player === null ? 'bot' : 'remote' })), seed, { level });
    this.seats = this.players.map((player, i) => ({ player, kart: this.world!.karts[rivals.length + i]!, itemQueue: [] }));
    this.loading = new Set(this.players);
    this.patience = PATIENCE;
    for (const s of this.seats) s.player.send({ t: 'start', entries, you: s.kart.id, seed, track });
  }

  state(p: Player, s: KartState & { t?: number }): void {
    const seat = this.seats.find((o) => o.player === p);
    const w = this.world;
    if (!seat || !w || w.t < 0) return;
    const k = seat.kart;
    if (seat.itemQueue.length < 8) seat.itemQueue.push(s.item);
    k.input.back = s.back;
    k.input.ahead = s.ahead;
    k.pick = s.pick;
    k.seen = s.t !== undefined && s.t <= w.t + 10 && s.t > w.t - 90 ? Math.max(0, s.t) : w.t;
    const jump = Math.hypot(s.x - k.x, s.z - k.z), { track } = w;
    if (jump > MAX_JUMP) return;
    const before = k.track.s;
    Object.assign(k, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, dir: s.yaw, speed: s.speed, drift: s.drift });
    k.charge = [0, 300, 600, 901][s.stage]!;
    k.boost = s.boost ? Math.max(k.boost, 6) : 0;
    k.respawn = s.respawn ? 6 : 0;
    track.project(k.x, k.z, k.track.i, k.track, jump > 400 ? 90 : 12, k.y);
    k.wet = isWet(k, track);
    k.prog += track.delta(before, k.track.s);
  }

  step(): void {
    const w = this.world;
    if (!w) return;
    // A contagem só começa com a pista na tela de todos.
    if (this.loading.size && this.patience-- > 0) return;
    for (const s of this.seats) if (s.itemQueue.length) s.kart.input.item = s.itemQueue.shift()!;
    w.step();
    const list = w.events.filter((e) => SHARED.has(e.type));
    w.events = [];
    if (list.length) for (const s of this.seats) s.player.send({ t: 'events', list });
    if (w.t % SNAPSHOT_EVERY === 0 || w.ended) {
      const data = encodeSnapshot(w);
      for (const s of this.seats) s.player.sendBinary(data);
    }
    if (w.ended) {
      for (const s of this.seats) s.player.send({ t: 'end' });
      this.world = null;
      this.seats = [];
      this.lobby();
    }
  }
}
