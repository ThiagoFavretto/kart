import type { GameEvent, World } from '../sim/world.ts';
import type { Kart } from '../sim/kart.ts';
import { turboStage } from '../sim/kart.ts';

/** Todo som é gerado aqui, sem arquivos. Música própria. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private engine: { osc: OscillatorNode; sub: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private skid: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private noise!: AudioBuffer;
  private voices = 0;
  private bar = 0;
  private nextNote = 0;
  private playing = false;
  private fast = false;
  muted = localStorage.getItem('kart.mudo') === '1';

  /** O navegador só libera som depois de um clique ou tecla. */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    this.master = new GainNode(c, { gain: this.muted ? 0 : 0.55 });
    this.master.connect(new DynamicsCompressorNode(c, { threshold: -14, ratio: 6 })).connect(c.destination);
    this.music = new GainNode(c, { gain: 0.3 });
    this.music.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    document.addEventListener('visibilitychange', () => { void (document.hidden ? c.suspend() : c.resume()); });
  }

  toggle(): boolean {
    this.muted = !this.muted;
    localStorage.setItem('kart.mudo', this.muted ? '1' : '0');
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.03);
    return this.muted;
  }

  startRace(): void {
    const c = this.ctx;
    if (!c) return;
    this.stopRace();
    const filter = new BiquadFilterNode(c, { type: 'lowpass', frequency: 500, Q: 2 });
    const gain = new GainNode(c, { gain: 0 });
    const osc = new OscillatorNode(c, { type: 'sawtooth', frequency: 60 }), sub = new OscillatorNode(c, { type: 'square', frequency: 30 });
    osc.connect(filter); sub.connect(filter);
    filter.connect(gain).connect(this.master);
    osc.start(); sub.start();
    this.engine = { osc, sub, gain, filter };
    const src = new AudioBufferSourceNode(c, { buffer: this.noise, loop: true });
    const sf = new BiquadFilterNode(c, { type: 'bandpass', frequency: 1400, Q: 3 }), sg = new GainNode(c, { gain: 0 });
    src.connect(sf).connect(sg).connect(this.master);
    src.start();
    this.skid = { gain: sg, filter: sf };
    this.stopLoops = () => { osc.stop(); sub.stop(); src.stop(); gain.disconnect(); sg.disconnect(); };
  }
  private stopLoops: () => void = () => {};
  stopRace(): void {
    this.stopLoops();
    this.stopLoops = () => {};
    this.engine = this.skid = null;
    this.playing = false;
  }
  startMusic(): void { if (this.ctx) { this.playing = true; this.bar = 0; this.fast = false; this.nextNote = this.ctx.currentTime + 0.05; } }

  /** Chamado a cada quadro de tela. */
  update(k: Kart, world: World, paused: boolean): void {
    const c = this.ctx;
    if (!c || !this.engine || !this.skid) return;
    const now = c.currentTime, v = Math.abs(k.speed), set = (p: AudioParam, x: number) => p.setTargetAtTime(x, now, 0.05);
    const rev = world.t < 0 && k.input.gas ? 5 : v;
    // Três marchas fingidas dão vida ao motor.
    const f = 48 + ((rev % 3.4) / 3.4) * 50 + rev * 9 + (k.boost > 0 ? 35 : 0);
    set(this.engine.osc.frequency, f); set(this.engine.sub.frequency, f / 2);
    set(this.engine.filter.frequency, 300 + rev * 110);
    set(this.engine.gain.gain, paused ? 0 : 0.07 + Math.min(rev, 9) * 0.006);
    set(this.skid.gain.gain, !paused && k.drift && k.grounded ? 0.07 + turboStage(k) * 0.02 : 0);
    set(this.skid.filter.frequency, 1200 + turboStage(k) * 700);
    this.fast = k.finish === null && k.prog > world.track.length * 2;
    if (this.playing && !paused) this.compose(c);
    else this.nextNote = now + 0.05;
  }

  event(e: GameEvent, me: number): void {
    const mine = e.kart === me;
    if (e.type === 'go') { this.tone(880, 0.6, 'square', 0.2); this.startMusic(); return; }
    if (e.type === 'explode') { this.hiss(0.7, 300, 0.45); this.tone(90, 0.6, 'sine', 0.5, 30); return; }
    if (e.type === 'use' && e.item === 'storm') { this.hiss(0.9, 2500, 0.3); this.tone(1200, 0.7, 'sawtooth', 0.12, 80); return; }
    if (!mine) return;
    switch (e.type) {
      case 'hop': this.tone(240, 0.1, 'sine', 0.2, 420); break;
      case 'charge': this.tone([0, 520, 700, 930][e.value]!, 0.14, 'triangle', 0.25, [0, 700, 950, 1400][e.value]!); break;
      case 'boost': this.hiss(0.35 + e.value * 0.12, 900 + e.value * 500, 0.22); this.tone(200, 0.3, 'sawtooth', 0.12, 500 + e.value * 120); break;
      case 'pad': case 'draft': this.hiss(0.45, 1300, 0.22); break;
      case 'trick': this.tone(600, 0.2, 'triangle', 0.25, 1300); break;
      case 'coin': this.tone(1320, 0.07, 'square', 0.1); this.tone(1760, 0.18, 'square', 0.1, 0, 0.07); break;
      case 'bite': this.tone(180, 0.12, 'sawtooth', 0.3, 520); this.tone(95, 0.1, 'square', 0.3, 50, 0.13); break;
      case 'box': for (let i = 0; i < 5; i++) this.tone(500 + i * 160, 0.09, 'triangle', 0.17, 0, i * 0.05); break;
      case 'use': case 'throw':
        if (e.item === 'star') for (let i = 0; i < 8; i++) this.tone(660 * 1.122 ** i, 0.12, 'square', 0.1, 0, i * 0.06);
        else if (e.item === 'wave') this.tone(140, 0.5, 'sawtooth', 0.4, 60);
        else if (e.item === 'fire') { this.hiss(0.25, 700, 0.35); this.tone(420, 0.2, 'triangle', 0.25, 140); }
        else if (e.type === 'throw') this.tone(700, 0.18, 'sine', 0.25, 250);
        break;
      case 'hit': this.tone(500, 0.6, 'sawtooth', 0.25, 90); this.hiss(0.3, 800, 0.3); break;
      case 'block': this.tone(900, 0.15, 'square', 0.2, 300); break;
      case 'bump': this.tone(110, 0.1, 'sine', 0.35, 60); break;
      case 'fall': this.tone(700, 0.8, 'sine', 0.25, 100); break;
      case 'stall': this.tone(120, 0.7, 'sawtooth', 0.3, 40); break;
      case 'finish': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'square', 0.14, 0, i * 0.13)); this.playing = false; break;
    }
  }
  /** Alarme de perseguição: agudo e curto no casco vermelho, sirene na Vespa. */
  alarm(kind: 'hunter' | 'wasp'): void {
    if (kind === 'hunter') this.tone(1480, 0.07, 'square', 0.16);
    else this.tone(620, 0.16, 'sawtooth', 0.17, 980);
  }
  beep(): void { this.tone(440, 0.25, 'square', 0.2); }
  lap(last: boolean): void { (last ? [784, 988, 1175, 1568] : [784, 1175]).forEach((f, i) => this.tone(f, 0.16, 'square', 0.13, 0, i * 0.1)); }

  private tone(f: number, len: number, type: OscillatorType, vol: number, to = 0, wait = 0, out: AudioNode = this.master): void {
    const c = this.ctx;
    if (!c || (this.voices > 28 && out === this.master)) return;
    const t = Math.max(c.currentTime, out === this.music ? wait : c.currentTime + wait);
    const o = new OscillatorNode(c, { type, frequency: f }), g = new GainNode(c, { gain: 0 });
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + len + 0.02);
    this.voices++;
    o.onended = () => { this.voices--; g.disconnect(); };
  }
  private hiss(len: number, f: number, vol: number, at = 0, out: AudioNode = this.master): void {
    const c = this.ctx;
    if (!c) return;
    const t = at || c.currentTime;
    const s = new AudioBufferSourceNode(c, { buffer: this.noise }), b = new BiquadFilterNode(c, { type: 'bandpass', frequency: f, Q: 0.8 }), g = new GainNode(c);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(b).connect(g).connect(out);
    s.start(t, Math.random() * 0.3, len);
    s.onended = () => g.disconnect();
  }

  // Tema próprio em dó maior, 8 compassos, mais rápido na última volta.
  private compose(c: AudioContext): void {
    const beat = 60 / (this.fast ? 172 : 148) / 2;
    while (this.nextNote < c.currentTime + 0.15) {
      const i = this.bar % 64, chord = CHORDS[i >> 3]!, t = this.nextNote;
      const n = MELODY[i]!;
      if (n) this.tone(midi(n), beat * 1.7, 'square', 0.16, 0, t, this.music);
      if (i % 2 === 0) this.tone(midi(chord[0]! - 24 + (i % 4 ? 7 : 0)), beat * 1.6, 'triangle', 0.5, 0, t, this.music);
      if (i % 2) for (const x of chord) this.tone(midi(x), beat * 0.7, 'sawtooth', 0.045, 0, t, this.music);
      if (i % 4 === 0) this.tone(120, 0.12, 'sine', 0.7, 45, t, this.music);
      if (i % 4 === 2) this.hiss(0.1, 1900, 0.35, t, this.music);
      this.hiss(0.03, 7000, 0.14, t, this.music);
      this.nextNote += beat;
      this.bar++;
    }
  }
}
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74], [60, 64, 67], [64, 67, 71], [65, 69, 72], [67, 71, 74]];
const MELODY = [
  76, 0, 79, 76, 0, 72, 74, 0, 76, 0, 72, 69, 0, 72, 0, 0, 77, 0, 81, 77, 0, 74, 77, 0, 79, 0, 78, 79, 0, 74, 0, 0,
  84, 0, 79, 76, 0, 79, 84, 0, 83, 0, 79, 76, 0, 71, 0, 0, 81, 79, 77, 0, 76, 74, 0, 77, 79, 0, 74, 76, 74, 71, 67, 0,
];
