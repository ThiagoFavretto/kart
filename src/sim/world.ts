import * as C from './constants.ts';
import { assistSteer, botSkill, driveBot } from './bot.ts';
import { family, full, HOLDABLE, type Item, RING, rollItem, SAFE_FROM_GHOST, SHIELD } from './items.ts';
import {
  type Control, createKart, driveKart, type Emit, type EventType, giveBoost, hitKart, isInvincible, type Kart, rescue, ringAngle, ringFront, shiftSlots, type Slot, statsOf, takeGift, tickTimers, wash,
} from './kart.ts';
import type { Montagem } from './pecas.ts';
import { noTrack, type Projection, type Track, wrapAngle } from './track.ts';

import { bodies, pose, spotOf } from './perigos.ts';

export const THINGS = ['banana', 'disc', 'hunter', 'bomb', 'blue', 'fire', 'boomerang'] as const;
export type ThingKind = (typeof THINGS)[number];
export interface Thing {
  id: number; kind: ThingKind; owner: number;
  x: number; y: number; z: number; dir: number; speed: number;
  track: Projection; age: number; bounces: number; target: number;
  /** Bumerangue: lançamentos que ainda sobram. Bomba: 1 se foi jogada para a frente. */
  left: number;
}
export interface GameEvent { type: EventType; kart: number; value: number; x: number; y: number; z: number; item?: Item; hit?: C.HitKind }
/** Algo que persegue um kart. `side` vai de -1 (esquerda da tela) a 1. */
export interface Threat { kind: 'hunter' | 'blue'; gap: number; side: number }
export interface Entry { name: string; driver: number; control: Control; parts?: Montagem }

const THING_RADIUS = 30;
const BLAST = 130;
/** Arremesso para a frente: quadros no ar, e a distância do kart em que cada um cai, já contando o que o kart anda. Decisão nossa. */
export const FLIGHT = 30;
export const LOB = { bomb: 540, banana: 540 };
/** Quadros desde o arremesso: a bomba explode antes de quem jogou chegar nela, e a banana só derruba o dono depois. */
const FUSE = 50, MINE = 150;
/** Alcance da Onda e quadros em que ela atinge, acompanhando o kart; decisão nossa. O desenho usa os mesmos números. */
export const WAVE = { radius: 220, frames: 18 };
/** Diferença de altura que separa um andar da pista do outro. */
const FLOOR = 150;

/** Banana fica atrás, a não ser que se peça a frente; o resto vai para a frente, a não ser que se peça atrás. */
const goesBack = (k: Kart, item: Item) => (item === 'banana' ? !k.input.ahead : k.input.back);

export class World {
  readonly track: Track;
  readonly karts: Kart[];
  /** Quadros até cada caixa e moeda voltar. */
  readonly boxes: number[];
  readonly coins: number[];
  things: Thing[] = [];
  events: GameEvent[] = [];
  t = -C.COUNTDOWN;
  ended = false;
  readonly lapSeed: number;
  /** Falso no navegador durante a corrida online: itens, golpes e moedas vêm do servidor. */
  readonly authority: boolean;
  /** Modo de testes: a corrida não acaba, e o Casco azul persegue `mark` em vez do líder. */
  readonly endless: boolean;
  mark: Kart | null = null;
  /** Onde cada kart estava na última conferência de golpes. */
  private readonly was: { x: number; z: number }[];
  private seed: number;
  private nextThing = 1;
  private rareLock = 20 * C.FPS;
  private firstFinish: number | null = null;
  private readonly hitInfo: { item?: Item; hit?: C.HitKind } = {};

  constructor(track: Track, entries: Entry[], seed = 1, options: { authority?: boolean; level?: number; endless?: boolean } = {}) {
    this.track = track;
    this.seed = seed >>> 0 || 1;
    this.lapSeed = seed % 3;
    this.authority = options.authority ?? true;
    this.endless = options.endless ?? false;
    this.karts = entries.map((e, i) => createKart(i, e.name, e.driver, e.control, track, e.parts));
    for (const k of this.karts) {
      k.lane = this.random() * 2 - 1;
      if (k.control === 'bot') k.skill = botSkill(k, options.level ?? 1);
    }
    this.was = this.karts.map((k) => ({ x: k.x, z: k.z }));
    this.boxes = track.boxes.map(() => 0);
    this.coins = track.coins.map(() => 0);
  }

  /** mulberry32: mesmo resultado em qualquer máquina. */
  random(): number {
    this.seed = (this.seed + 0x6d2b79f5) >>> 0;
    let r = this.seed;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  }

  emit: Emit = (type, k, value = 0) => {
    this.events.push({ type, kart: k.id, value, x: k.x, y: k.y, z: k.z, ...this.hitInfo });
    this.hitInfo.item = this.hitInfo.hit = undefined;
  };

  step(): void {
    if (this.t === 0) this.events.push({ type: 'go', kart: -1, value: 0, x: 0, y: 0, z: 0 });
    for (const k of this.karts) {
      if (k.control === 'remote') { if (this.authority) { tickTimers(k); if (this.t >= 0) this.useItems(k); } continue; }
      const auto = k.control === 'bot' || k.finish !== null || k.rocket > 0;
      if (auto) driveBot(k, this);
      else if (k.assist) assistSteer(k, this);
      if (k.finish !== null && k.control === 'human') k.input.item = false;
      if (k.rocket > 0) this.pilot(k);
      driveKart(k, this.track, this.t, this.emit);
      tickTimers(k);
      if (this.t >= 0) { this.useItems(k); this.draft(k); }
    }
    if (this.t >= 0) {
      this.collide();
      if (this.authority) {
        this.pickUp();
        this.rings();
        this.stepThings();
        for (const k of this.karts) if (k.wave > 0) this.wave(k);
        this.hazards();
        if (this.rareLock > 0) this.rareLock--;
      }
    }
    this.announce();
    if (this.authority) this.rank();
    this.t++;
  }

  // Foguete: segue o centro da pista sem errar.
  private pilot(k: Kart): void {
    const p = this.track.ahead(k.track.s, 220, 0, k.track.b);
    k.yaw = k.dir = wrapAngle(k.dir + wrapAngle(Math.atan2(p.x - k.x, p.z - k.z) - k.dir) * 0.2);
    k.drift = 0;
  }

  private draft(k: Kart): void {
    let behind = false;
    if (k.speed > 5 && k.boost <= 0) {
      for (const o of this.karts) {
        if (o === k || o.speed < 4 || Math.abs(o.y - k.y) > 40) continue;
        const dx = o.x - k.x, dz = o.z - k.z;
        const ahead = dx * Math.sin(k.dir) + dz * Math.cos(k.dir);
        const side = Math.abs(dx * Math.cos(k.dir) - dz * Math.sin(k.dir));
        if (ahead > C.DRAFT.near && ahead < C.DRAFT.far && side < C.DRAFT.width) { behind = true; break; }
      }
    }
    k.draft = behind ? k.draft + 1 : Math.max(0, k.draft - 3);
    if (k.draft < C.DRAFT.charge) return;
    k.draft = 0;
    giveBoost(k, C.DRAFT.frames, C.DRAFT.power, C.DRAFT.accel);
    this.emit('draft', k);
  }

  private collide(): void {
    const ks = this.karts, min = C.KART_RADIUS * 2;
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i]!, b = ks[j]!;
      if (!this.authority && a.control === 'remote' && b.control === 'remote') continue;
      const dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz;
      if (q >= min * min || q === 0 || Math.abs(a.y - b.y) > 30 || a.respawn > 0 || b.respawn > 0 || a.ghost > 0 || b.ghost > 0) continue;
      const dist = Math.sqrt(q), nx = dx / dist, nz = dz / dist, push = min - dist;
      const ma = mass(a), mb = mass(b), share = mb / (ma + mb);
      if (a.control !== 'remote') { a.x -= nx * push * share; a.z -= nz * push * share; }
      if (b.control !== 'remote') { b.x += nx * push * (1 - share); b.z += nz * push * (1 - share); }
      if (push > 3) this.emit('bump', a);
      if (!this.authority) continue;
      if (a.star > 0 || a.rocket > 0) this.hit(b, a.star > 0 ? 'star' : 'rocket', a.id);
      if (b.star > 0 || b.rocket > 0) this.hit(a, b.star > 0 ? 'star' : 'rocket', b.id);
    }
  }

  /** Golpes dos perigos. De quem joga longe, vale o quadro que estava na tela dele. */
  private hazards(): void {
    const { track } = this;
    for (const k of this.karts) {
      if (isInvincible(k)) continue;
      const t = k.seen >= 0 ? k.seen : this.t, up = k.y - k.track.y;
      for (const h of track.hazards) {
        const far = track.delta(h.s, k.track.s), lo = Math.min(0, h.span) - 200, hi = Math.max(0, h.span) + 200;
        if ((h.b ?? 0) !== k.track.b || far < lo || far > hi) continue;
        // Raio menor que o do desenho: só acerta quem encostou de verdade.
        const o = bodies(h, t).find((q) => q.hit && up < q.top && up + 24 > q.y && Math.abs(track.delta(q.s, k.track.s)) < q.rs + 8 && Math.abs(k.track.d - q.d) < q.rd + 8);
        if (o && this.hit(k, o.hit!)) break;
      }
    }
  }

  /** Avisa o som e o desenho no instante de cada golpe. Cada navegador calcula os seus. */
  private announce(): void {
    for (const h of this.track.hazards) {
      if (h.kind === 'bar' || h.kind === 'roll') continue;
      const p = pose(h, this.t);
      if (p.n >= 1) continue;
      const type = h.kind === 'rain' ? 'impact' : h.kind === 'geyser' ? 'erupt' : 'slam', at = spotOf(h, p), q = this.track.place(at.s, at.d, h.b);
      this.events.push({ type, kart: -1, value: h.id, x: q.x, y: q.y, z: q.z });
    }
  }

  private pickUp(): void {
    const { track } = this;
    for (let i = 0; i < this.boxes.length; i++) if (this.boxes[i]! > 0) this.boxes[i]!--;
    for (let i = 0; i < this.coins.length; i++) if (this.coins[i]! > 0) this.coins[i]!--;
    for (const k of this.karts) {
      if (k.respawn > 0 || k.y > k.track.y + 60) continue;
      for (let i = 0; i < track.boxes.length; i++) {
        const b = track.boxes[i]!;
        if ((b.b ?? 0) !== k.track.b || this.boxes[i]! > 0 || Math.abs(track.delta(b.s, k.track.s)) > 26 || Math.abs(b.d - k.track.d) > 34) continue;
        this.boxes[i] = 60;
        // F45: a segunda caixa da mesma fileira some, mas não dá nada; encostar também na dupla completa os dois.
        if (Math.abs(k.prog - k.boxAt) >= C.BOX_ROW) { k.boxAt = k.prog; k.boxGot = 0; }
        const more = (b.double ? 2 : 1) - k.boxGot;
        if (more <= 0) continue;
        k.boxGot += more;
        for (let n = 0; n < more; n++) this.fill(k);
        this.emit('box', k);
      }
      for (let i = 0; i < track.coins.length; i++) {
        const c = track.coins[i]!;
        if ((c.b ?? 0) !== k.track.b || this.coins[i]! > 0 || Math.abs(track.delta(c.s, k.track.s)) > 24 || Math.abs(c.d - k.track.d) > 28) continue;
        this.takeCoin(k, i);
      }
    }
  }

  private fill(k: Kart): void {
    const free = k.slots.indexOf(null);
    if (free < 0 || k.rocket > 0) return;
    const lead = Math.max(...this.karts.filter((o) => o.finish === null).map((o) => o.prog), k.prog);
    const have = k.slots.flatMap((s) => (s ? [s.item] : []));
    if (k.held) have.push(k.held);
    // O bumerangue no ar ainda volta para ele.
    if (this.things.some((e) => e.kind === 'boomerang' && e.owner === k.id)) have.push('boomerang');
    k.drawn = k.drawn.filter((d) => this.t - d.t < C.RECENT.frames).slice(0, C.RECENT.count);
    const item = rollItem(
      { distance: lead - k.prog, idle: k.speed < 1, have, recent: k.drawn.map((d) => d.item), rareLocked: this.rareLock > 0, plantOut: this.karts.some((o) => o.plant > 0 || o.slots.some((s) => s?.item === 'plant')),
        ghostOut: this.karts.some((o) => o.ghost > 0 || o.slots.some((s) => s?.item === 'ghost')) },
      () => this.random(),
    );
    k.drawn.unshift({ item, t: this.t });
    k.slots[free] = { item, n: full(item), roll: C.ROLL_FRAMES };
  }

  private useItems(k: Kart): void {
    const down = k.input.item, pressed = down && !k.itemHeld;
    k.itemHeld = down;
    if (k.plant > 0) { this.chomp(k, down); return; }
    if (k.held && !down) { this.release(k); return; }
    if (!pressed || k.stop > 0 || k.respawn > 0 || k.rocket > 0 || k.held) return;
    if (k.gold > 0) { this.turbo(k, 'gold'); return; }
    if (k.fire > 0) { this.shoot(k); return; }
    const slot = k.slots[0];
    if (!slot || slot.roll > 0) return;
    k.uses++;
    const { item } = slot;
    if (HOLDABLE.has(item)) { k.held = item; shiftSlots(k); return; }
    if (RING[item]) { this.ring(k, slot); return; }
    shiftSlots(k);
    if (item === 'boomerang') { this.boomerang(k, slot.n >> 1); return; }
    if (item === 'gold') k.gold = C.GOLD_FRAMES;
    this.apply(k, item);
  }

  /** O primeiro toque põe as peças em volta do kart; os outros usam uma por vez. */
  private ring(k: Kart, slot: Slot): void {
    if (!slot.out) { slot.out = true; this.hitInfo.item = slot.item; this.emit('deploy', k); return; }
    if (k.control !== 'remote' || !(slot.n & (1 << k.pick))) k.pick = ringFront(slot, this.t);
    const item = RING[slot.item]![k.pick]!;
    this.spend(k, slot, k.pick);
    if (!HOLDABLE.has(item)) { this.apply(k, item); return; }
    if (this.authority) this.spawn(k, item as ThingKind, goesBack(k, item));
    this.hitInfo.item = item;
    this.emit('throw', k);
  }
  private spend(k: Kart, slot: Slot, i: number): void {
    slot.n &= ~(1 << i);
    if (!slot.n && k.slots[0] === slot) shiftSlots(k);
  }

  private boomerang(k: Kart, left: number): void {
    if (this.authority) this.spawn(k, 'boomerang', k.input.back).left = left;
    this.hitInfo.item = 'boomerang';
    this.emit('throw', k);
  }

  private receive(k: Kart, item: Item, n = full(item)): boolean {
    const free = k.slots.indexOf(null);
    if (free < 0) return false;
    k.slots[free] = { item, n, roll: 0 };
    return true;
  }

  /** F38: leva o item principal de alguém à frente, sorteado. Sem alvo, dá um turbo. */
  private haunt(k: Kart): void {
    k.ghost = C.GHOST_FRAMES;
    if (!this.authority) return;
    // O que ele já tem não conta como alvo.
    const has = k.slots[0] && family(k.slots[0].item);
    const prey = this.karts.filter((o) => o.place < k.place && o.finish === null && o.slots[0] && o.slots[0].roll <= 0 && family(o.slots[0].item) !== has && !SAFE_FROM_GHOST.has(o.slots[0].item));
    const from = prey[Math.floor(this.random() * prey.length)];
    if (!from) { this.receive(k, has === 'turbo' ? 'coin' : 'turbo'); return; }
    const { item } = from.slots[0]!;
    shiftSlots(from);
    this.receive(k, item);
    this.hitInfo.item = item;
    this.emit('steal', k, from.id);
  }

  /** F37: tinta em todos à frente. */
  private ink(k: Kart): void {
    for (const o of this.karts) {
      if (o.place >= k.place || o.finish !== null || o.star > 0 || o.rocket > 0 || o.ghost > 0 || o.respawn > 0) continue;
      o.ink = C.INK_FRAMES;
      this.emit('ink', o);
    }
  }

  /** Peças em volta de um kart atingem quem encosta nelas. */
  private rings(): void {
    for (const k of this.karts) {
      const slot = k.slots[0];
      if (!slot?.out || k.ghost > 0 || k.respawn > 0) continue;
      const list = RING[slot.item]!;
      for (let i = 0; i < list.length && k.slots[0] === slot; i++) {
        if (!(slot.n & (1 << i))) continue;
        const a = k.yaw + ringAngle(this.t, i, list.length), x = k.x + Math.sin(a) * C.RING.radius, z = k.z + Math.cos(a) * C.RING.radius;
        const o = this.karts.find((q) => q !== k && !isInvincible(q) && Math.abs(q.y - k.y) < 30 && Math.hypot(q.x - x, q.z - z) < C.RING.touch);
        if (!o) continue;
        this.spend(k, slot, i);
        const item = list[i]!;
        if (!HOLDABLE.has(item)) { takeGift(o, item); this.hitInfo.item = item; this.emit('gift', o); }
        // F33: dois escudos se gastam juntos.
        else if (!this.guard(o, x, z)) this.hit(o, item === 'banana' ? 'banana' : 'disc', k.id);
      }
    }
  }

  /** Uma peça do anel virada para esse ponto para o golpe? Gasta a peça. */
  private guard(k: Kart, x: number, z: number): boolean {
    const slot = k.slots[0];
    if (!slot?.out) return false;
    const list = RING[slot.item]!, from = Math.atan2(x - k.x, z - k.z) - k.yaw;
    let best = -1, gap = C.RING.cover;
    list.forEach((item, i) => {
      const g = Math.abs(wrapAngle(ringAngle(this.t, i, list.length) - from));
      if (slot.n & (1 << i) && SHIELD.has(item) && g < gap) { best = i; gap = g; }
    });
    if (best < 0) return false;
    this.spend(k, slot, best);
    this.emit('block', k);
    return true;
  }

  private turbo(k: Kart, item: Item): void {
    giveBoost(k, C.ITEM_BOOST.frames, C.ITEM_BOOST.power, C.ITEM_BOOST.accel);
    wash(k);
    this.hitInfo.item = item;
    this.emit('use', k);
  }

  private apply(k: Kart, item: Item): void {
    switch (item) {
      case 'turbo': case 'turbo3': case 'gold': this.turbo(k, item); return;
      case 'coin': if (this.authority) k.coins = Math.min(C.MAX_COINS, k.coins + 2); break;
      case 'star': k.star = C.STAR_FRAMES; k.ink = 0; break;
      case 'squid': if (this.authority) this.ink(k); break;
      case 'ghost': this.haunt(k); break;
      case 'rocket': k.rocket = C.ROCKET_FRAMES; k.drift = k.stop = k.ink = 0; break;
      case 'fire': k.fire = C.FIRE_FRAMES; k.shots = C.FIRE_SHOTS; this.shoot(k); return;
      case 'plant': k.plant = C.PLANT.frames; k.bite = 0; break;
      case 'wave': k.wave = WAVE.frames; if (this.authority) this.wave(k); break;
      case 'storm': if (this.authority) this.storm(k); break;
      case 'blue': if (this.authority) { this.rareLock = 25 * C.FPS; this.spawn(k, 'blue', false); } break;
    }
    this.hitInfo.item = item;
    this.emit('use', k);
  }

  private shoot(k: Kart): void {
    if (--k.shots <= 0) k.fire = 0;
    if (this.authority) this.spawn(k, 'fire', k.input.back);
    this.hitInfo.item = 'fire';
    this.emit('throw', k);
  }

  private chomp(k: Kart, down: boolean): void {
    const P = C.PLANT;
    if (k.bite > 0) k.bite--;
    if (k.stop > 0 || k.respawn > 0) return;
    const x = k.x + Math.sin(k.yaw) * P.reach, z = k.z + Math.cos(k.yaw) * P.reach;
    const near = (o: { x: number; z: number }) => Math.hypot(o.x - x, o.z - z) < P.radius;
    const prey = this.karts.filter((o) => o !== k && o.respawn <= 0 && o.ghost <= 0 && Math.abs(o.y - k.y) < 40 && near(o));
    // Dá o bote sozinha em quem chega perto (decisão nossa), no botão, ou de tempos em tempos (F26).
    if (k.bite <= (down || prey.some((o) => !isInvincible(o)) ? P.auto - P.again : 0)) {
      k.bite = P.auto;
      k.plant = Math.max(1, k.plant - P.cost);
      // F1: o impulso da mordida usa os números do mini-turbo.
      const lv = statsOf(k).turbo;
      giveBoost(k, C.turboFrames(lv, 1), C.turboPower(lv), C.ITEM_BOOST.accel);
      this.emit('bite', k);
    }
    if (!this.authority || k.bite <= P.auto - P.open) return;
    for (const o of prey) this.hit(o, 'plant', k.id);
    this.things = this.things.filter((e) => e.kind === 'blue' || !near(e));
    this.track.coins.forEach((c, i) => { if (this.coins[i]! <= 0 && Math.abs(this.track.delta(c.s, k.track.s)) < 200 && (c.b ?? 0) === k.track.b && near(this.track.place(c.s, c.d, c.b))) this.takeCoin(k, i); });
  }

  private takeCoin(k: Kart, i: number): void {
    this.coins[i] = 240;
    k.coins = Math.min(C.MAX_COINS, k.coins + 1);
    this.emit('coin', k);
  }

  private release(k: Kart): void {
    const item = k.held as ThingKind;
    k.held = null;
    if (k.stop > 0) return;
    if (this.authority) this.spawn(k, item, goesBack(k, item));
    this.hitInfo.item = item;
    this.emit('throw', k);
  }

  private spawn(k: Kart, kind: ThingKind, back: boolean): Thing {
    if (!back && (kind === 'bomb' || kind === 'banana')) return this.lob(k, kind);
    const dir = back ? k.yaw + Math.PI : k.yaw, reach = 48;
    const x = k.x + Math.sin(dir) * reach, z = k.z + Math.cos(dir) * reach;
    const target = kind === 'hunter' && !back ? (this.karts.find((o) => o.place === k.place - 1)?.id ?? -1) : -1;
    return this.add(kind, { x, z, i: k.track.i, dir, owner: k.id, target });
  }
  /** Joga para a frente em arco. Soma a velocidade do kart: sem isso, ele alcançaria o que acabou de jogar. */
  private lob(k: Kart, kind: 'bomb' | 'banana'): Thing {
    const { track } = this, run = Math.max(0, k.speed) * FLIGHT, way = k.control === 'remote' ? k.yaw : k.dir;
    let x = k.x + Math.sin(k.yaw) * LOB[kind] + Math.sin(way) * run, z = k.z + Math.cos(k.yaw) * LOB[kind] + Math.cos(way) * run, { i } = k.track;
    const at = track.project(x, z, i, noTrack(i), 12 + Math.ceil((LOB[kind] + run) / track.step)), edge = at.w / 2 + (at.fall ? -20 : at.verge - 20);
    // Numa curva, a linha reta sairia da pista: cai na beira.
    if (Math.abs(at.d) > edge) ({ x, z, i } = track.place(at.s, Math.sign(at.d) * edge, at.b)); else ({ i } = at);
    const e = this.add(kind, { x, z, i, dir: k.yaw, owner: k.id, target: -1 });
    e.left = 1;
    return e;
  }
  /** Põe um objeto na pista; `i` é o trecho onde procurar a altura do chão. */
  add(kind: ThingKind, at: { x: number; z: number; i: number; dir: number; owner: number; target: number }): Thing {
    const { x, z, dir, owner, target } = at;
    const track = this.track.project(x, z, at.i, noTrack(at.i), 10);
    const speed = kind === 'banana' || kind === 'bomb' ? 0 : C.SHOT[kind];
    const e: Thing = { id: this.nextThing++, kind, owner, x, y: track.y, z, dir, speed, track, age: 0, bounces: 0, target, left: 0 };
    this.things.push(e);
    if (this.things.length > 60) this.things.shift();
    return e;
  }

  /** Há algo perigoso chegando perto? */
  threatened(k: Kart): boolean {
    return this.things.some((e) => e.target === k.id && Math.hypot(e.x - k.x, e.z - k.z) < 300);
  }

  /** O perseguidor mais próximo de cada tipo, do mais perto ao mais longe. */
  threats(k: Kart): Threat[] {
    const best = new Map<string, Threat>();
    for (const e of this.things) {
      if (e.target !== k.id || (e.kind !== 'hunter' && e.kind !== 'blue')) continue;
      const dx = e.x - k.x, dz = e.z - k.z, gap = Math.hypot(dx, dz);
      if (gap >= (best.get(e.kind)?.gap ?? Infinity)) continue;
      const left = dx * Math.cos(k.yaw) - dz * Math.sin(k.yaw);
      best.set(e.kind, { kind: e.kind, gap, side: Math.max(-1, Math.min(1, -left / 200)) });
    }
    return [...best.values()].sort((a, b) => a.gap - b.gap);
  }

  private wave(k: Kart): void {
    this.things = this.things.filter((e) => Math.hypot(e.x - k.x, e.z - k.z) > WAVE.radius || Math.abs(e.y - k.y) > FLOOR);
    for (const o of this.karts) if (o !== k && Math.hypot(o.x - k.x, o.z - k.z) < WAVE.radius && Math.abs(o.y - k.y) < FLOOR) this.hit(o, 'wave', k.id);
  }

  private storm(k: Kart): void {
    this.rareLock = 30 * C.FPS;
    for (const o of this.karts) if (o.place < k.place && o.finish === null) this.hit(o, 'storm', k.id);
  }

  /** `by`: quem acertou, ou -1. */
  hit(k: Kart, kind: C.HitKind, by = -1): boolean {
    if (isInvincible(k)) return false;
    hitKart(k, kind);
    this.hitInfo.hit = kind;
    this.emit('hit', k, by);
    return true;
  }

  private stepThings(): void {
    const keep: Thing[] = [];
    for (const e of this.things) if (this.stepThing(e)) keep.push(e);
    this.things = keep;
    this.karts.forEach((k, i) => { const w = this.was[i]!; w.x = k.x; w.z = k.z; });
  }

  /**
   * Quanto falta para encostar, no instante em que os dois mais se aproximaram neste quadro. Conferir só o fim do quadro
   * deixava passar: um casco e um kart de frente andam 23 por quadro, e o kart de quem joga longe anda 24 de uma vez.
   */
  private closest(k: Kart, e: Thing, x0: number, z0: number): number {
    const w = this.was[k.id]!;
    let wx = w.x, wz = w.z;
    if (Math.hypot(k.x - wx, k.z - wz) > 100) { wx = k.x; wz = k.z; } // voltou à pista ou saltou
    const ax = wx - x0, az = wz - z0, bx = k.x - e.x - ax, bz = k.z - e.z - az, q = bx * bx + bz * bz;
    const f = q ? Math.max(0, Math.min(1, -(ax * bx + az * bz) / q)) : 0;
    return Math.hypot(ax + bx * f, az + bz * f);
  }

  private blocked(e: Thing): boolean {
    const { track, t } = this, { s, d, b } = e.track;
    return track.hazards.some((h) => (h.kind === 'press' || h.kind === 'slab') && (h.b ?? 0) === b && Math.abs(track.delta(h.s, s)) < h.len / 2 && Math.abs(d - h.d) < h.w / 2 && bodies(h, t).some((o) => o.solid));
  }
  private stepThing(e: Thing): boolean {
    const { track } = this;
    e.age++;
    // No primeiro quadro a conta começa no kart que jogou: quem está colado nele também é atingido.
    const o = e.age === 1 && !e.left ? this.karts[e.owner] : undefined, from = o && Math.hypot(o.x - e.x, o.z - e.z) < 80 ? o : e, x0 = from.x, z0 = from.z;
    if (e.kind === 'blue') return this.stepBlue(e);
    if (e.kind === 'boomerang') return this.stepBoomerang(e, x0, z0);
    if (e.speed > 0) {
      if (e.target >= 0) this.home(e);
      e.x += Math.sin(e.dir) * e.speed;
      e.z += Math.cos(e.dir) * e.speed;
      track.project(e.x, e.z, e.track.i, e.track);
      // O que rola cai no vão de voo; o Caçador atravessa.
      if (track.at(e.track.i).air && e.kind !== 'hunter') return false;
      const over = Math.abs(e.track.d) - e.track.w / 2 - e.track.verge;
      if (over > 0) {
        if (e.track.fall || e.kind === 'hunter' || ++e.bounces > 5) return false;
        const p = track.at(e.track.i);
        e.dir = 2 * p.heading - e.dir;
        e.x -= p.tz * Math.sign(e.track.d) * (over + 4);
        e.z += p.tx * Math.sign(e.track.d) * (over + 4);
      }
      e.y = e.track.y;
      // Pedra no chão para o que rola; o casco azul não passa por aqui.
      if (this.blocked(e)) { if (e.kind === 'bomb') this.explode(e); return false; }
      if (e.age > (e.kind === 'fire' ? 150 : 720)) return false;
    }
    if (!e.speed && e.age > FLIGHT && track.at(e.track.i).air) return false;
    if (e.kind === 'bomb' && e.age > (e.left ? FUSE : 150)) { this.explode(e); return false; }

    // O que foi jogado para a frente voa meio segundo antes de tocar o chão.
    if ((e.kind === 'bomb' || e.kind === 'banana') && e.left && e.age < FLIGHT) return e.age > -Infinity; // -Infinity: destruída por outro objeto
    for (const k of this.karts) {
      if ((e.owner === k.id && e.age < (e.kind === 'banana' && e.left ? MINE : 30)) || k.ghost > 0) continue;
      const near = this.closest(k, e, x0, z0), w = this.was[k.id]!, dx = w.x - x0, dz = w.z - z0;
      if (k.slots[0]?.out && e.kind !== 'bomb' && near < (e.speed ? C.RING.reach : 40) && Math.abs(k.y - e.y) < 30 && this.guard(k, e.x, e.z)) return false;
      if (near > THING_RADIUS || Math.abs(k.y - e.y) > 30 || k.respawn > 0) continue;
      if (e.kind === 'bomb') { this.explode(e); return false; }
      // Item segurado atrás bloqueia o que vem por trás (F6).
      const fromBehind = -(Math.sin(k.yaw) * -dx + Math.cos(k.yaw) * -dz) > 0;
      if (k.held && e.speed > 0 && fromBehind) { k.held = null; this.emit('block', k); return false; }
      this.hit(k, e.kind === 'banana' || e.kind === 'fire' ? e.kind : 'disc', e.owner);
      return false;
    }
    // Discos destroem bananas e outros discos.
    if (e.speed > 0) {
      const other = this.things.find((o) => o !== e && o.age >= 0 && !(o.kind === 'fire' && e.kind === 'fire') && o.kind !== 'blue' && Math.abs(o.y - e.y) < 30 && Math.hypot(o.x - e.x, o.z - e.z) < 24);
      if (other) { other.age = -Infinity; if (other.kind === 'bomb') this.explode(other); return false; }
    }
    return e.age > -Infinity;
  }

  /** F39: vai, volta para a mão do dono e acerta nos dois sentidos. `bounces` vira 1 na volta. */
  private stepBoomerang(e: Thing, x0: number, z0: number): boolean {
    const o = this.karts[e.owner]!;
    if (e.age > C.BOOMERANG.out) e.bounces = 1;
    if (e.bounces) {
      const gap = Math.hypot(o.x - e.x, o.z - e.z);
      e.speed = Math.max(C.SHOT.boomerang - 2, Math.abs(o.speed) + C.BOOMERANG.extra);
      e.dir = Math.atan2(o.x - e.x, o.z - e.z);
      if (gap < e.speed + 15) { if (e.left && o.finish === null) this.receive(o, 'boomerang', e.left); return false; }
      if (e.age > C.BOOMERANG.life) return false;
    }
    e.x += Math.sin(e.dir) * e.speed;
    e.z += Math.cos(e.dir) * e.speed;
    this.track.project(e.x, e.z, e.track.i, e.track);
    // No muro, dá meia-volta.
    if (!e.track.fall && Math.abs(e.track.d) > e.track.w / 2 + e.track.verge) e.bounces = 1;
    e.y = e.track.y;
    for (const k of this.karts) {
      if (k === o || k.ghost > 0 || k.respawn > 0 || Math.abs(k.y - e.y) > 30) continue;
      const near = this.closest(k, e, x0, z0);
      if (near > C.RING.reach) continue;
      if (this.guard(k, e.x, e.z)) { e.bounces = 1; continue; }
      if (near < THING_RADIUS) this.hit(k, 'disc', e.owner);
    }
    for (const q of this.things) if (q.speed < 20 && q.kind !== 'bomb' && q.kind !== 'boomerang' && Math.abs(q.y - e.y) < 30 && Math.hypot(q.x - e.x, q.z - e.z) < 26) q.age = -Infinity;
    return true;
  }

  private home(e: Thing): void {
    const k = this.karts[e.target]!;
    const close = Math.hypot(k.x - e.x, k.z - e.z) < C.SHOT.lock && Math.abs(k.y - e.y) < FLOOR;
    e.speed = close ? C.SHOT.hunterLocked : C.SHOT.hunter;
    const p = close ? k : this.track.ahead(e.track.s, 200, 0, e.track.b);
    e.dir = wrapAngle(e.dir + Math.max(-0.09, Math.min(0.09, wrapAngle(Math.atan2(p.x - e.x, p.z - e.z) - e.dir))));
  }

  /** F44: corre pelo chão, no meio da pista, e derruba quem encontra até o líder. */
  private stepBlue(e: Thing): boolean {
    const lead = this.mark ?? this.karts.find((k) => k.place === 1 + this.karts.filter((o) => o.finish !== null).length);
    if (!lead || e.age > 1800) return false;
    e.target = lead.id;
    const gap = Math.hypot(lead.x - e.x, lead.z - e.z);
    const p = gap < 500 && Math.abs(lead.y - e.y) < 2 * FLOOR ? lead : this.track.ahead(e.track.s, 260, 0, e.track.b);
    e.dir = Math.atan2(p.x - e.x, p.z - e.z);
    const speed = Math.min(gap < C.SHOT.lock ? C.SHOT.blueLocked : e.speed, gap);
    e.x += Math.sin(e.dir) * speed;
    e.z += Math.cos(e.dir) * speed;
    this.track.project(e.x, e.z, e.track.i, e.track);
    const { s, d, b } = e.track;
    e.y = e.track.y + this.track.rampHeight(s, d, b) + Math.min(C.BLUE.top, e.bounces * C.BLUE.rise);
    for (const k of this.karts) {
      if (k === lead || k.id === e.owner || k.respawn > 0 || Math.abs(k.y - e.y) > 30 || Math.hypot(k.x - e.x, k.z - e.z) > C.BLUE.touch) continue;
      this.hit(k, 'disc', e.owner);
    }
    if (gap > 25) return true;
    // Sobe e paira um instante sobre o líder: é a janela para usar a Onda.
    e.bounces++;
    if (e.bounces < 50) return true;
    this.explode(e);
    this.mark = null;
    return false;
  }

  private explode(e: { owner: number; x: number; y: number; z: number }): void {
    this.events.push({ type: 'explode', kart: e.owner, value: 0, x: e.x, y: e.y, z: e.z });
    for (const k of this.karts) if (Math.hypot(k.x - e.x, k.z - e.z) < BLAST && Math.abs(k.y - e.y) < FLOOR) this.hit(k, 'blast', e.owner);
  }

  private rank(): void {
    const goal = this.track.laps * this.track.length;
    for (const k of this.karts) {
      if (k.finish === null && k.prog >= goal && !this.endless) {
        k.finish = this.t;
        this.firstFinish ??= this.t;
        this.emit('finish', k);
      }
    }
    const order = [...this.karts].sort((a, b) =>
      (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.prog - a.prog || a.id - b.id);
    order.forEach((k, i) => { k.place = i + 1; });
    const racing = this.karts.some((k) => k.finish === null);
    const waited = this.firstFinish !== null && this.t - this.firstFinish > C.FINISH_WAIT;
    if (!this.ended && (!racing || waited)) this.ended = true;
  }

  rescue(k: Kart): void { rescue(k, this.track); }
}

export const lapOf = (k: Kart, track: Track) => Math.max(1, Math.min(track.laps, Math.floor(k.prog / track.length) + 1));

function mass(k: Kart): number {
  const lv = statsOf(k).weight;
  if (k.boost > 0) return C.massBoost(lv);
  return C.massIdle(lv) + (C.massFull(lv) - C.massIdle(lv)) * Math.min(1, Math.abs(k.speed) / C.topSpeed(statsOf(k).speed, 0));
}
