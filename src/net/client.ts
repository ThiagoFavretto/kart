import type { World } from '../sim/world.ts';
import { hitKart, isInvincible, isWet, type Kart, takeGift, turboStage } from '../sim/kart.ts';
import type { Montagem } from '../sim/pecas.ts';
import { noTrack } from '../sim/track.ts';
import {
  type ClientMessage, decodeSnapshot, encodeState, PROTOCOL, type ServerMessage, type Snapshot, SNAPSHOT_EVERY,
} from './protocol.ts';
import { COMPENSA, Objetos, Previsao } from './previsao.ts';

/** De quantos em quantos quadros se mede a ida e volta até o servidor. */
const PING = 30;
const OWN_FROM_SERVER = new Set(['hit', 'block', 'coin', 'box', 'finish', 'explode', 'ink', 'steal', 'gift']);

export type NetStatus = 'connecting' | 'waking' | 'open' | 'closed';

export class NetClient {
  onMessage: (m: ServerMessage) => void = () => {};
  onStatus: (s: NetStatus) => void = () => {};
  private ws: WebSocket | null = null;
  private race: OnlineRace | null = null;
  private stopped = false;
  private readonly url: string;

  constructor(url: string) { this.url = url; }

  /** O servidor grátis dorme: tenta de novo por até 2 minutos. */
  async connect(hello: { t: 'create' | 'join'; code?: string; name: string; driver: number; parts: Montagem }): Promise<void> {
    const started = Date.now();
    this.onStatus('connecting');
    while (!this.stopped) {
      // Ao acordar, o Render segura a conexão aberta em vez de recusá-la.
      const slow = setTimeout(() => { if (!this.stopped) this.onStatus('waking'); }, 4000);
      const ws = await this.open();
      clearTimeout(slow);
      if (this.stopped) { ws?.close(); return; }
      if (ws) {
        this.ws = ws;
        ws.onmessage = (e) => this.receive(e.data);
        ws.onclose = () => { if (!this.stopped) this.onStatus('closed'); };
        this.onStatus('open');
        this.send({ ...hello, v: PROTOCOL });
        return;
      }
      if (Date.now() - started > 120_000) { this.onStatus('closed'); return; }
      this.onStatus('waking');
      await new Promise((r) => setTimeout(r, 2500));
    }
  }

  private open(): Promise<WebSocket | null> {
    return new Promise((resolve) => {
      let ws: WebSocket;
      try { ws = new WebSocket(this.url); } catch { resolve(null); return; }
      ws.binaryType = 'arraybuffer';
      const timer = setTimeout(() => { ws.close(); resolve(null); }, 70_000);
      ws.onopen = () => { clearTimeout(timer); resolve(ws); };
      ws.onerror = () => { clearTimeout(timer); resolve(null); };
    });
  }

  private receive(data: string | ArrayBuffer): void {
    if (typeof data !== 'string') { this.race?.push(decodeSnapshot(data)); return; }
    const m = JSON.parse(data) as ServerMessage;
    if (m.t === 'events') this.race?.events(m.list);
    else if (m.t === 'pong') this.race?.pong(m.n);
    else this.onMessage(m);
  }

  send(m: ClientMessage): void { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  sendState(b: ArrayBuffer): void { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(b); }
  attach(world: World, me: Kart): OnlineRace { this.race = new OnlineRace(this, world, me); return this.race; }
  detach(): void { this.race = null; }
  close(): void { this.stopped = true; this.ws?.close(); }
}

export class OnlineRace {
  private snaps: Snapshot[] = [];
  private frame = 0;
  private draws = 0;
  private offset: number | null = null;
  /** Ida e volta até o servidor, em quadros. */
  private volta = 6;
  private voltas: number[] = [];
  private readonly vistas: Previsao[];
  private readonly soltos = new Objetos();
  private readonly nasceu = new Map<number, number>();
  private itemLatch = false;
  private usesSeen = 0;
  private usesWait = 0;
  private readonly net: NetClient;
  private readonly world: World;
  private readonly me: Kart;

  constructor(net: NetClient, world: World, me: Kart) { this.net = net; this.world = world; this.me = me; this.vistas = world.karts.map(() => new Previsao(world.track)); }

  push(s: Snapshot): void {
    this.snaps.push(s);
    if (this.snaps.length > 30) this.snaps.shift();
    const o = s.t - this.frame;
    // Sobe rápido e desce devagar: segue o pacote menos atrasado.
    this.offset = this.offset === null ? o : o > this.offset ? o : this.offset + (o - this.offset) * 0.02;
    const la = this.frame + this.offset + this.volta, { length } = this.snaps, velho = this.snaps[Math.max(0, length - 5)]!, antes = this.snaps[length - 2];
    s.karts.forEach((q, i) => { if (i !== this.me.id) this.vistas[i]!.recebe(s.t, q, velho.karts[i]!, (antes ?? s).karts[i]!, la); });
    for (const e of s.things) if (!this.nasceu.has(e.id)) this.nasceu.set(e.id, this.frame);
    this.soltos.recebe(la, s, antes);
    const { world, me } = this;
    s.boxes.forEach((up, i) => { world.boxes[i] = up ? 0 : 1; });
    s.coins.forEach((up, i) => { world.coins[i] = up ? 0 : 1; });
    for (const k of world.karts) {
      const q = s.karts[k.id];
      if (!q) continue;
      // Colocação e chegada valem na hora; o fim da corrida vem junto com o último estado.
      k.place = q.place;
      k.finish ??= q.finish;
      // Os acontecimentos chegam na hora: o lado do arremesso vem do estado mais novo.
      if (k !== me) { k.input.back = q.back; k.input.ahead = q.ahead; continue; }
      k.coins = q.coins;
      // Ignora os itens do servidor enquanto ele não souber do último uso.
      if (me.uses !== this.usesSeen) { this.usesSeen = me.uses; this.usesWait = 20; }
      if (q.uses === (me.uses & 255) || this.usesWait-- <= 0) {
        k.slots = q.slots;
        if (q.uses !== (me.uses & 255)) { me.uses = this.usesSeen = q.uses; me.held = q.held; }
      }
    }
  }

  /** Resposta a um `ping`. Vale a mediana das últimas: um pacote preso não muda a conta. */
  pong(n: number): void {
    this.voltas.push(Math.max(0, Math.min(COMPENSA, this.frame - n)));
    if (this.voltas.length > 7) this.voltas.shift();
    const meio = [...this.voltas].sort((a, b) => a - b)[this.voltas.length >> 1]!;
    // Muda aos poucos, para ninguém saltar na tela.
    this.volta += this.voltas.length < 3 ? meio - this.volta : Math.max(-1, Math.min(1, meio - this.volta));
  }

  events(list: World['events']): void {
    for (const e of list) {
      if (e.kart === this.me.id) {
        if (!OWN_FROM_SERVER.has(e.type)) continue;
        if (e.type === 'hit' && e.hit) { hitKart(this.me, e.hit); }
        if (e.type === 'block') this.me.held = null;
        if (e.type === 'ink') takeGift(this.me, 'squid');
        if (e.type === 'gift' && e.item) takeGift(this.me, e.item);
      }
      this.world.events.push(e);
    }
  }

  /** O servidor ainda espera alguém carregar a pista. */
  get waiting(): boolean { return this.offset === null; }
  /** Chamado a cada imagem: avisa quando a pista já está na tela. */
  drawn(): void { if (++this.draws === 3) this.net.send({ t: 'ready' }); }

  /** Chamado antes de cada passo local. */
  before(): void {
    this.frame++;
    if (this.frame % PING === 1) this.net.send({ t: 'ping', n: this.frame });
    this.itemLatch ||= this.me.input.item;
    if (this.offset === null) return;
    // Na contagem, o relógio daqui acompanha o do servidor: senão os outros largariam antes do JÁ.
    const { world } = this, now = Math.min(-1, Math.round(this.frame + this.offset));
    if (world.t < now) world.t = now;
    // Depois, um quadro por vez: os perigos da pista precisam estar na mesma posição para todos.
    else if (world.t > 0) {
      const late = this.frame + this.offset - world.t;
      if (Math.abs(late) > 90) world.t = Math.max(1, Math.round(world.t + late));
      else if (Math.abs(late) > 2) world.t += Math.sign(late);
    }
    // Quando o que mandamos agora chegar ao servidor, lá já serão estes quadros a mais.
    const la = this.frame + this.offset + this.volta;
    for (const k of world.karts) if (k !== this.me) this.apply(k, la);
    world.things = this.soltos.mostra(la, Math.round(this.volta) + 9, (x, y, z, e) => world.karts.some((k) => !isInvincible(k) && Math.abs(k.y - y) < 30 && Math.hypot(k.x - x, k.z - z) < 30 && (k.id !== e.owner || this.frame - (this.nasceu.get(e.id) ?? 0) > 30)))
      .map((e) => ({ ...e, speed: 0, age: 0, bounces: 0, left: 0, track: NO_TRACK }));
  }

  after(): void {
    if (this.frame % SNAPSHOT_EVERY) return;
    this.net.sendState(encodeState(this.me, this.itemLatch, this.world.t));
    this.itemLatch = false;
  }

  private apply(k: Kart, la: number): void {
    const q = this.snaps.at(-1)!.karts[k.id]!, v = this.vistas[k.id]?.mostra(la);
    if (!v) return;
    const far = Math.hypot(v.x - k.x, v.z - k.z) > 400;
    k.x = v.x; k.y = v.y; k.z = v.z;
    k.yaw = k.dir = v.yaw;
    k.speed = q.speed;
    k.drift = q.drift;
    if (q.stage !== turboStage(k)) k.charge = [0, 300, 600, 901][q.stage]!;
    k.boost = q.boost ? 2 : 0;
    k.star = q.star ? 2 : 0;
    k.rocket = q.rocket ? 2 : 0;
    k.shrink = q.shrink ? 2 : 0;
    k.plant = q.plant ? 2 : 0;
    k.fire = q.fire ? 2 : 0;
    k.stop = q.stop ? 2 : 0;
    k.respawn = q.respawn ? 2 : 0;
    k.ghost = q.ghost ? 2 : 0;
    k.ink = q.ink ? 2 : 0;
    k.held = q.held;
    k.slots = q.slots;
    k.prog = q.prog;
    const { track } = this.world;
    track.project(k.x, k.z, k.track.i, k.track, far ? 80 : 8, k.y);
    k.wet = isWet(k, track);
    // A asa não vem na mensagem: abre sobre o vão e fecha na água ou no chão.
    k.glide = !k.wet && k.rocket <= 0 && (track.at(k.track.i).air || (k.glide && k.y > k.track.y + 6));
  }
}
const NO_TRACK = noTrack();
