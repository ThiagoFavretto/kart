import { LAPS, topSpeed } from '../sim/constants.ts';
import type { GameEvent, World } from '../sim/world.ts';
import { type Kart, statsOf } from '../sim/kart.ts';
import { Engine } from './engine.ts';
import { Music } from './music.ts';

export const CHANNELS = ['motor', 'efeitos', 'musica'] as const;
export type Channel = (typeof CHANNELS)[number];
/** Volume de cada canal com o controle no máximo. */
const LEVEL: Record<Channel, number> = { motor: 1, efeitos: 1.6, musica: 0.6 };

/** Todo som é gerado aqui, sem arquivos. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bus!: Record<Channel, GainNode>;
  /** Baixa motor e música por um instante para o golpe ou a explosão aparecer. */
  private duck!: GainNode;
  private noise!: AudioBuffer;
  private engine: Engine | null = null;
  private music: Music | null = null;
  private voices = 0;
  private before = 0;
  private lastCoin = -9;
  private lastBump = -9;
  private run = 0;
  muted = localStorage.getItem('kart.mudo') === '1';
  readonly volume: Record<Channel, number> = { motor: 0.7, efeitos: 0.8, musica: 0.8, ...(JSON.parse(localStorage.getItem('kart.volume') ?? '{}') as object) };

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
    this.duck.connect(this.master);
    const make = (ch: Channel) => {
      const g = new GainNode(c, { gain: this.volume[ch] * LEVEL[ch] });
      g.connect(ch === 'efeitos' ? this.master : this.duck);
      return g;
    };
    this.bus = { motor: make('motor'), efeitos: make('efeitos'), musica: make('musica') };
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
    this.engine = new Engine(this.ctx, this.bus.motor, this.bus.efeitos, this.noise, k);
    this.before = this.ctx.currentTime;
  }
  stopRace(): void {
    this.engine?.stop();
    this.engine = this.music = null;
  }

  /** Chamado a cada quadro de tela. */
  update(k: Kart, world: World, paused: boolean): void {
    const c = this.ctx;
    if (!c || !this.engine) return;
    const dt = Math.min(0.1, c.currentTime - this.before);
    this.before = c.currentTime;
    this.engine.update(k, topSpeed(statsOf(k).speed, 0), world.t < 0, paused, paused ? 0 : dt);
    if (paused) this.music?.hold();
    else this.music?.play(k.finish === null && k.prog > world.track.length * (LAPS - 1));
  }

  event(e: GameEvent, me: Kart): void {
    const c = this.ctx;
    if (!c) return;
    const mine = e.kart === me.id;
    // O que acontece longe chega mais baixo; muito longe, não chega.
    const near = 1 / (1 + (Math.hypot(e.x - me.x, e.z - me.z) / 380) ** 2);
    if (e.type === 'go') { this.tone(784, 0.5, 'triangle', 0.3); this.tone(1175, 0.5, 'sine', 0.14); this.music = new Music(c, this.bus.musica, this.noise); return; }
    if (e.type === 'explode') {
      if (near < 0.04) return;
      this.dip(0.5 * near);
      this.hiss(0.8, 420, 0.5 * near, 90);
      this.tone(95, 0.6, 'sine', 0.6 * near, 32);
      return;
    }
    if (e.type === 'use' && e.item === 'storm') { this.dip(0.4); this.hiss(1, 1200, 0.22, 200); this.tone(520, 0.8, 'triangle', 0.2, 70); return; }
    if (e.type === 'steal' && (mine || e.value === me.id)) { for (let i = 0; i < 3; i++) this.tone(300 + i * 90, 0.35, 'sine', 0.2, 520 - i * 60, i * 0.16); return; }
    if (!mine) return;
    switch (e.type) {
      case 'hop': this.tone(300, 0.1, 'triangle', 0.2, 520); break;
      case 'charge': this.chord([0, 523, 659, 784][e.value]!, 0.16, 0.16); break;
      case 'boost': this.hiss(0.4 + e.value * 0.1, 500, 0.4, 1400 + e.value * 200); this.tone(220, 0.3, 'triangle', 0.28, 480 + e.value * 80); break;
      case 'pad': case 'draft': this.hiss(0.45, 500, 0.34, 1400); this.tone(260, 0.25, 'triangle', 0.14, 520); break;
      case 'trick': this.tone(520, 0.16, 'triangle', 0.18, 880); this.tone(1046, 0.14, 'sine', 0.1, 0, 0.09); break;
      case 'coin': {
        // Moedas em sequência sobem a escala em vez de repetir a mesma nota.
        this.run = c.currentTime - this.lastCoin < 1.2 ? Math.min(7, this.run + 1) : 0;
        this.lastCoin = c.currentTime;
        const f = 880 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][this.run]! / 12);
        this.tone(f, 0.06, 'triangle', 0.15); this.tone(f * 1.5, 0.22, 'sine', 0.13, 0, 0.055);
        break;
      }
      case 'box': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.11, 'triangle', 0.13, 0, i * 0.05)); this.hiss(0.15, 2600, 0.07); break;
      case 'deploy': [0, 1, 2].forEach((i) => this.hiss(0.14, 700 + i * 300, 0.22, 1500, i * 0.07)); break;
      case 'ink': this.hiss(0.5, 900, 0.5, 160, 0.5); this.tone(240, 0.35, 'sine', 0.35, 70, 0.5); break;
      case 'gift': this.chord(784, 0.2, 0.16); break;
      case 'bite': this.tone(260, 0.1, 'triangle', 0.36, 620); this.tone(95, 0.1, 'sine', 0.4, 55, 0.12); this.hiss(0.05, 900, 0.14, 0, 0.12); break;
      case 'use': case 'throw':
        if (e.item === 'star') for (let i = 0; i < 6; i++) this.tone(523 * 2 ** ([0, 4, 7, 12, 16, 19][i]! / 12), 0.16, 'triangle', 0.13, 0, i * 0.07);
        else if (e.item === 'wave') { this.tone(190, 0.5, 'triangle', 0.5, 60); this.hiss(0.4, 900, 0.25, 200); }
        else if (e.item === 'fire') { this.hiss(0.22, 900, 0.34, 300); this.tone(620, 0.18, 'triangle', 0.24, 240); }
        else if (e.item === 'coin') { this.tone(1046, 0.07, 'triangle', 0.14); this.tone(1568, 0.25, 'sine', 0.13, 0, 0.06); }
        else if (e.type === 'throw') { this.hiss(0.16, 700, 0.24, 1400); this.tone(760, 0.15, 'triangle', 0.24, 380); }
        break;
      case 'hit': this.dip(0.55); this.tone(520, 0.5, 'triangle', 0.38, 120); this.tone(120, 0.18, 'sine', 0.5, 50); this.hiss(0.25, 700, 0.3); break;
      case 'block': this.tone(660, 0.12, 'triangle', 0.25, 440); this.tone(990, 0.2, 'sine', 0.12); break;
      case 'bump':
        // Encostado no muro o golpe se repete a cada passo; o som, não.
        if (c.currentTime - this.lastBump < 0.3) break;
        this.lastBump = c.currentTime;
        this.tone(190, 0.1, 'triangle', 0.35, 80); break;
      case 'fall': this.tone(560, 0.8, 'sine', 0.22, 110); break;
      case 'stall': this.tone(240, 0.6, 'triangle', 0.35, 60); this.hiss(0.4, 300, 0.2); break;
      case 'finish': (me.place <= 3 ? [523, 659, 784, 1046, 784, 1046] : [523, 587, 659, 784]).forEach((f, i) => this.chord(f, 0.34, 0.16, i * 0.14)); this.music = null; break;
    }
  }
  /** Alarme de perseguição: duas batidas curtas no casco vermelho, sirene grave na Vespa. `near` de 0 a 1. */
  alarm(kind: 'hunter' | 'wasp', near: number): void {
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
