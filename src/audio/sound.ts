import { topSpeed } from '../sim/constants.ts';
import type { GameEvent, ThingKind, World } from '../sim/world.ts';
import type { Item } from '../sim/items.ts';
import { type Kart, statsOf } from '../sim/kart.ts';
import { Engine } from './engine.ts';
import { type Clip, endLoop, type Loop, Recordings } from './gravadas.ts';
import { Music } from './music.ts';

export const CHANNELS = ['motor', 'efeitos', 'vozes', 'musica'] as const;
export type Channel = (typeof CHANNELS)[number];
/** Volume de cada canal com o controle no máximo. */
const LEVEL: Record<Channel, number> = { motor: 1, efeitos: 1.6, vozes: 1.25, musica: 0.6 };

/** Falas de cada piloto. */
type Line = 'lanca' | 'acerta' | 'apanha' | 'turbo' | 'manobra' | 'passa' | 'vence';
/** Chance de falar: o que se repete muito na corrida fala menos. Decisão nossa. */
const CHANCE: Record<Line, number> = { lanca: 0.8, acerta: 1, apanha: 1, turbo: 0.45, manobra: 0.6, passa: 0.5, vence: 1 };
/** Segundos de silêncio entre duas falas do mesmo piloto. */
const PAUSE = 1.4;
/** Som de quem anda pela pista: laço, altura e volume. */
const MOVING: Partial<Record<ThingKind, [Clip, number, number]>> = {
  disc: ['giro', 1, 0.5], hunter: ['giro', 1.3, 0.6], blue: ['giro', 0.7, 1], bomb: ['pavio', 1, 0.6], fire: ['chama', 1.2, 0.5], boomerang: ['giro', 1.7, 0.45],
};
/** Ao usar: gravação e volume. */
const USE: Partial<Record<Item, [Clip, number]>> = {
  star: ['estrela', 0.7], wave: ['onda', 0.8], fire: ['fogo', 0.6], rocket: ['foguete', 0.8], squid: ['tinta', 0.5], ghost: ['fantasma', 0.8],
  banana: ['oleo', 0.7], disc: ['casco', 0.7], hunter: ['casco', 0.7], boomerang: ['bumerangue', 0.7], bomb: ['lanca', 0.8], blue: ['casco', 0.9], plant: ['mordida', 0.5],
};

/** Motor, batidas, poderes e vozes vêm de gravações livres; avisos e melodias são gerados. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bus!: Record<Channel, GainNode>;
  /** Baixa motor e música por um instante para o golpe ou a explosão aparecer. */
  private duck!: GainNode;
  /** Abafa motor e música debaixo d'água. */
  private sea!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private rec!: Recordings;
  private readonly moving = new Map<string, Loop>();
  private readonly spoke = new Map<number, number>();
  private crowd = -9;
  private place = 0;
  private placeFor = 0;
  private engine: Engine | null = null;
  private music: Music | null = null;
  private voices = 0;
  private before = 0;
  private lastCoin = -9;
  private lastBump = -9;
  private run = 0;
  muted = localStorage.getItem('kart.mudo') === '1';
  readonly volume: Record<Channel, number> = { motor: 0.7, efeitos: 0.8, vozes: 0.8, musica: 0.8, ...(JSON.parse(localStorage.getItem('kart.volume') ?? '{}') as object) };

  /** O navegador só libera som depois de um clique ou tecla. */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    this.master = new GainNode(c, { gain: this.muted ? 0 : 0.7 });
    // Reto até 0,6 e curvo daí em diante: golpe e explosão juntos não estouram a caixa de som.
    const curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = (i / 1024 - 1) * 2, a = Math.abs(x); return Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36)); });
    this.master.connect(new DynamicsCompressorNode(c, { threshold: -12, ratio: 5, attack: 0.004, release: 0.18 }))
      .connect(new GainNode(c, { gain: 0.5 })).connect(new WaveShaperNode(c, { curve })).connect(c.destination);
    this.duck = new GainNode(c);
    this.sea = new BiquadFilterNode(c, { type: 'lowpass', frequency: 20000, Q: 0.3 });
    this.duck.connect(this.sea).connect(this.master);
    this.rec = new Recordings(c);
    const make = (ch: Channel) => {
      const g = new GainNode(c, { gain: this.volume[ch] * LEVEL[ch] });
      g.connect(ch === 'efeitos' || ch === 'vozes' ? this.master : this.duck);
      return g;
    };
    this.bus = { motor: make('motor'), efeitos: make('efeitos'), vozes: make('vozes'), musica: make('musica') };
    // Ruído longo: com 1 s, a emenda vira um pulso que o ouvido reconhece.
    this.noise = c.createBuffer(1, c.sampleRate * 9, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    document.addEventListener('visibilitychange', () => { void (document.hidden ? c.suspend() : c.resume()); });
  }

  toggle(): boolean {
    this.muted = !this.muted;
    localStorage.setItem('kart.mudo', this.muted ? '1' : '0');
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.03);
    return this.muted;
  }
  setVolume(ch: Channel, v: number): void {
    this.volume[ch] = v;
    localStorage.setItem('kart.volume', JSON.stringify(this.volume));
    if (this.ctx) this.bus[ch].gain.setTargetAtTime(v * LEVEL[ch], this.ctx.currentTime, 0.03);
  }

  startRace(k: Kart): void {
    if (!this.ctx) return;
    this.stopRace();
    this.engine = new Engine(this.ctx, this.bus.motor, this.bus.efeitos, this.noise, k, this.rec);
    this.place = 0;
    this.spoke.clear();
    this.before = this.ctx.currentTime;
  }
  stopRace(): void {
    this.engine?.stop();
    for (const l of this.moving.values()) endLoop(l, this.ctx!.currentTime);
    this.moving.clear();
    this.engine = this.music = null;
  }

  /** Chamado a cada quadro de tela. */
  update(k: Kart, world: World, paused: boolean): void {
    const c = this.ctx;
    if (!c || !this.engine) return;
    const dt = Math.min(0.1, c.currentTime - this.before);
    this.before = c.currentTime;
    this.engine.update(k, topSpeed(statsOf(k).speed, 0), world.t < 0, paused, paused ? 0 : dt);
    this.follow(k, world, paused);
    this.sea.frequency.setTargetAtTime(k.wet ? 650 : 20000, c.currentTime, k.wet ? 0.06 : 0.12);
    // Ultrapassagem: a colocação nova precisa durar meio segundo para valer uma fala.
    if (k.place >= this.place || world.t < 120) { if (k.place > this.place || world.t < 120) this.place = k.place; this.placeFor = 0; }
    else if (!paused && (this.placeFor += dt) > 0.5) { this.place = k.place; this.placeFor = 0; if (k.finish === null) this.say(k.id, k.driver, 'passa', 1, 0); }
    if (paused) this.music?.hold();
    else this.music?.play(k.finish === null && k.prog > world.track.length * (world.track.laps - 1));
  }

  /** Sons contínuos no lugar de quem os faz: objetos na pista e motores vizinhos, os seis mais altos. */
  private follow(me: Kart, world: World, paused: boolean): void {
    const c = this.ctx!, now = c.currentTime, want: { key: string; clip: Clip; out: Channel; vol: number; rate: number; pan: number }[] = [];
    if (!paused) {
      for (const t of world.things) {
        const m = MOVING[t.kind], { near, pan } = this.where(t.x, t.z, me);
        if (m && t.age >= 0) want.push({ key: `t${t.id}`, clip: m[0], out: 'efeitos', vol: m[2] * near, rate: m[1], pan });
      }
      for (const k of world.karts) {
        if (k === me || k.respawn > 0) continue;
        const { near, pan } = this.where(k.x, k.z, me);
        want.push({ key: `k${k.id}`, clip: 'motor', out: 'motor', vol: 0.17 * near ** 1.5, rate: (0.6 + Math.min(1.3, Math.abs(k.speed) / 9) * 0.75) * (1 + (k.id % 5) * 0.02), pan });
      }
    }
    want.sort((a, b) => b.vol - a.vol);
    const keep = new Set<string>();
    for (const w of want.slice(0, 6)) {
      if (w.vol < 0.02) break;
      let l = this.moving.get(w.key);
      if (!l) { const n = this.rec.loop(w.clip, this.bus[w.out]); if (!n) break; this.moving.set(w.key, (l = n)); }
      keep.add(w.key);
      l.gain.gain.setTargetAtTime(w.vol, now, 0.06);
      l.pan.pan.setTargetAtTime(w.pan, now, 0.06);
      l.src.playbackRate.setTargetAtTime(w.rate, now, 0.08);
    }
    for (const [key, l] of this.moving) if (!keep.has(key)) { endLoop(l, now); this.moving.delete(key); }
  }
  /** Quanto se ouve (0 a 1) e de que lado, para quem dirige. */
  private where(x: number, z: number, me: Kart): { near: number; pan: number } {
    const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz);
    const left = dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw);
    return { near: 1 / (1 + (d / 380) ** 2), pan: Math.max(-0.85, Math.min(0.85, -left / (d + 120))) };
  }
  /** Fala de um piloto: respeita o intervalo, e os outros não falam todos juntos. */
  private say(id: number, driver: number, line: Line, near: number, pan: number, mine = true): void {
    const now = this.ctx!.currentTime;
    if (near < 0.25 || now - (this.spoke.get(id) ?? -9) < PAUSE || (!mine && now - this.crowd < 0.5) || Math.random() > CHANCE[line]) return;
    // O golpe vem antes; o grito, logo depois.
    const wait = line === 'apanha' ? 0.1 : line === 'acerta' ? 0.45 : 0;
    const length = this.rec.play(`voz${driver}.${line}` as Clip, this.bus.vozes, mine ? 0.9 : 0.55 * near, { pan, wait, vary: 0.05 });
    if (!length) return;
    this.spoke.set(id, now + wait + length);
    if (!mine) this.crowd = now;
  }
  /** Uma fala para ouvir o volume escolhido. */
  sample(): void { if (this.ctx) this.rec.play('voz0.manobra', this.bus.vozes, 0.9); }

  event(e: GameEvent, me: Kart, karts: readonly Kart[] = []): void {
    const c = this.ctx;
    if (!c) return;
    const mine = e.kart === me.id;
    // O que acontece longe chega mais baixo; muito longe, não chega.
    const { near, pan } = this.where(e.x, e.z, me), at = { pan: mine ? 0 : pan }, out = this.bus.efeitos;
    const play = (clip: Clip, vol: number, o = {}) => this.rec.play(clip, out, mine ? vol : vol * near * 0.7, { ...at, ...o });
    const driver = karts[e.kart]?.driver;
    if (driver !== undefined) {
      const say = (line: Line) => this.say(e.kart, driver, line, mine ? 1 : near, at.pan, mine);
      if (e.type === 'throw') say('lanca');
      else if (e.type === 'boost' && e.value > 1) say('turbo');
      else if (e.type === 'trick') say('manobra');
      else if (e.type === 'finish') { if (e.kart !== me.id || me.place <= 6) say('vence'); }
      else if (e.type === 'hit') {
        say('apanha');
        const by = karts[e.value];
        if (by && e.value !== e.kart) { const w = this.where(by.x, by.z, me); this.say(by.id, by.driver, 'acerta', by === me ? 1 : w.near, by === me ? 0 : w.pan, by === me); }
      }
    }
    if (e.type === 'go') { this.tone(784, 0.5, 'triangle', 0.3); this.tone(1175, 0.5, 'sine', 0.14); this.music = new Music(c, this.bus.musica, this.noise); return; }
    if (e.type === 'explode') {
      if (near < 0.04) return;
      this.dip(0.5 * near);
      this.rec.play('explosao', out, 1.1 * near, at);
      this.tone(80, 0.5, 'sine', 0.4 * near, 32);
      return;
    }
    if (e.type === 'use' && e.item === 'storm') { this.dip(0.5); this.rec.play('raio', out, 0.95); return; }
    if (e.type === 'steal' && (mine || e.value === me.id)) { this.rec.play('fantasma', out, 0.9); return; }
    // Golpes, lançamentos e poderes dos outros chegam do lado de onde vêm.
    if (near > 0.08) switch (e.type) {
      case 'use': case 'throw': {
        const u = e.item && USE[e.item];
        if (u) play(...u);
        else if (e.type === 'throw') play('lanca', 0.7);
        break;
      }
      case 'boost': play('turbo', 0.4 + e.value * 0.12, { rate: 0.94 + e.value * 0.05 }); break;
      case 'hit': play('golpe', 0.95); if (e.hit === 'crush') play('pouso', 1.2, { rate: 0.5 }); break;
      case 'block': play('bloqueio', 0.8); break;
      case 'deploy': play('arma', 0.7); break;
      case 'bite': play('mordida', 0.8); break;
      case 'box': play('caixa', 0.45); break;
      case 'splash': play('agua', e.value ? 1 : 0.7); break;
      case 'slam': play('pouso', 1.3, { rate: 0.6 }); this.tone(70, 0.25, 'sine', 0.35 * near, 36); break;
      case 'erupt': play('fogo', 1, { rate: 0.75 }); break;
      case 'impact': play('fogo', 0.8, { rate: 1.1 }); play('pouso', 0.7, { rate: 0.8 }); break;
      case 'lift': play('pouso', 0.9, { rate: 1.3 }); break;
      case 'glide': play('lanca', 0.55, { rate: 0.7 }); break;
    }
    if (!mine) return;
    switch (e.type) {
      case 'hop': this.tone(300, 0.1, 'triangle', 0.2, 520); break;
      case 'charge': this.chord([0, 523, 659, 784][e.value]!, 0.16, 0.16); break;
      case 'boost': this.tone(110, 0.3, 'sine', 0.3, 190 + e.value * 30); break;
      case 'pad': case 'draft': play('turbo', 0.5); break;
      case 'trick': this.tone(520, 0.16, 'triangle', 0.18, 880); this.tone(1046, 0.14, 'sine', 0.1, 0, 0.09); break;
      case 'coin': {
        // Moedas em sequência sobem a escala em vez de repetir a mesma nota.
        this.run = c.currentTime - this.lastCoin < 1.2 ? Math.min(7, this.run + 1) : 0;
        this.lastCoin = c.currentTime;
        const f = 880 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][this.run]! / 12);
        this.tone(f, 0.06, 'triangle', 0.15); this.tone(f * 1.5, 0.22, 'sine', 0.13, 0, 0.055);
        break;
      }
      case 'box': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.11, 'sine', 0.09, 0, i * 0.05)); break;
      case 'land': play('pouso', 0.5); break;
      case 'ink': this.rec.play('tinta', out, 1, { wait: 0.5 }); break;
      case 'gift': this.chord(784, 0.2, 0.16); break;
      case 'use': case 'throw':
        if (e.item === 'star') for (let i = 0; i < 6; i++) this.tone(523 * 2 ** ([0, 4, 7, 12, 16, 19][i]! / 12), 0.16, 'sine', 0.08, 0, i * 0.07);
        else if (e.item === 'wave') this.tone(150, 0.5, 'sine', 0.5, 45);
        else if (e.item === 'coin') { this.tone(1046, 0.07, 'triangle', 0.14); this.tone(1568, 0.25, 'sine', 0.13, 0, 0.06); }
        break;
      case 'hit': this.dip(0.55); this.tone(110, 0.2, 'sine', 0.45, 45); break;
      case 'bump':
        // Encostado no muro o golpe se repete a cada passo; o som, não.
        if (c.currentTime - this.lastBump < 0.3) break;
        this.lastBump = c.currentTime;
        play('batida', 0.75); break;
      case 'fall': this.tone(560, 0.8, 'sine', 0.22, 110); break;
      case 'stall': this.tone(240, 0.6, 'triangle', 0.35, 60); this.hiss(0.4, 300, 0.2); break;
      case 'finish': (me.place <= 3 ? [523, 659, 784, 1046, 784, 1046] : [523, 587, 659, 784]).forEach((f, i) => this.chord(f, 0.34, 0.16, i * 0.14)); if (me.place <= 3) play('festa', 0.6, { wait: 0.3 }); this.music = null; break;
    }
  }
  /** Alarme de perseguição: duas batidas curtas no casco vermelho, sirene grave no azul. `near` de 0 a 1. */
  alarm(kind: 'hunter' | 'blue', near: number): void {
    const v = 0.1 + near * 0.12;
    if (kind === 'hunter') { this.tone(988, 0.07, 'triangle', v); this.tone(784, 0.07, 'triangle', v, 0, 0.08); }
    else this.tone(466, 0.2, 'triangle', v * 1.3, 698);
  }
  beep(): void { this.tone(392, 0.22, 'triangle', 0.3); }
  lap(last: boolean): void { (last ? [659, 784, 988, 1319] : [659, 988]).forEach((f, i) => this.chord(f, 0.2, 0.13, i * 0.11)); }

  private dip(amount: number): void {
    const g = this.duck.gain, t = this.ctx!.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - amount, t, 0.02);
    g.setTargetAtTime(1, t + 0.25, 0.25);
  }
  /** Nota com a oitava bem baixa por cima: brilha sem ficar áspera. */
  private chord(f: number, len: number, vol: number, wait = 0): void {
    this.tone(f, len, 'triangle', vol, 0, wait);
    this.tone(f * 2, len * 0.7, 'sine', vol * 0.35, 0, wait);
  }
  private tone(f: number, len: number, type: OscillatorType, vol: number, to = 0, wait = 0): void {
    const c = this.ctx;
    if (!c || this.voices > 28) return;
    // Nota de melodia fica afinada; efeito que desliza varia um pouco a cada vez.
    const vary = to ? 1 + (Math.random() - 0.5) * 0.1 : 1, t = c.currentTime + wait;
    const o = new OscillatorNode(c, { type, frequency: f * vary }), g = new GainNode(c, { gain: 0 });
    if (to) { o.frequency.setValueAtTime(f * vary, t); o.frequency.exponentialRampToValueAtTime(to * vary, t + len); }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(this.bus.efeitos);
    o.start(t); o.stop(t + len + 0.02);
    this.voices++;
    o.onended = () => { this.voices--; g.disconnect(); };
  }
  private hiss(len: number, f: number, vol: number, to = 0, wait = 0): void {
    const c = this.ctx;
    if (!c || this.voices > 28) return;
    const t = c.currentTime + wait;
    const s = new AudioBufferSourceNode(c, { buffer: this.noise }), b = new BiquadFilterNode(c, { type: 'bandpass', frequency: f, Q: 0.7 }), g = new GainNode(c, { gain: 0 });
    if (to) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len); }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(b).connect(g).connect(this.bus.efeitos);
    s.start(t, Math.random() * 7, len);
    this.voices++;
    s.onended = () => { this.voices--; g.disconnect(); };
  }
}
