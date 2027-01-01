import { type Kart, statsOf, turboStage } from '../sim/kart.ts';
import { endLoop, type Loop, type Recordings } from './gravadas.ts';

/** Velocidade, como fração da máxima, em que cada marcha acaba. A última sobra de propósito: em cruzeiro o motor descansa. */
const GEARS = [0.27, 0.5, 0.76, 1.3];
/** Ordens do motor: meia ordem, ordens inteiras fortes e agudos que caem rápido. */
const ORDERS = [0, 0.3, 1, 0.28, 0.5, 0.12, 0.22, 0.05, 0.09, 0, 0.04];

/**
 * Motor gravado com um reforço grave gerado, vento, chão e pneus do kart do jogador. O volume segue o esforço, não a velocidade:
 * acelerando ele aparece, em velocidade constante recua e deixa o vento e a música na frente (F29, F30).
 */
export class Engine {
  load = 0;
  /** Sobe de 0 a 1 enquanto o esforço fica baixo: motor constante some aos poucos. */
  private rest = 0;
  private gear = 0;
  private last = 0;
  private time = Math.random() * 100;
  private readonly c: BaseAudioContext;
  private readonly voices: OscillatorNode[];
  private readonly tone: BiquadFilterNode;
  private readonly body: GainNode;
  private readonly wind: { filter: BiquadFilterNode; gain: GainNode };
  private readonly ground: { filter: BiquadFilterNode; gain: GainNode };
  private readonly tires: { filter: BiquadFilterNode; gain: GainNode };
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly base: number;
  /** Motor gravado em duas cópias fora de passo e chiado de pneu; chegam quando o arquivo carrega. */
  private real: { motor: Loop[]; tires: Loop } | null = null;
  private readonly rec: Recordings;
  private readonly effects: AudioNode;

  constructor(c: BaseAudioContext, motor: AudioNode, effects: AudioNode, noise: AudioBuffer, k: Kart, rec: Recordings) {
    this.c = c;
    this.rec = rec;
    this.effects = effects;
    // Kart pesado tem motor mais grave.
    this.base = 74 - statsOf(k).weight * 1.3;
    this.body = new GainNode(c, { gain: 0 });
    this.tone = new BiquadFilterNode(c, { type: 'lowpass', frequency: 400, Q: 0.4 });
    this.tone.connect(this.body).connect(motor);
    const wave = c.createPeriodicWave(new Float32Array(ORDERS.length), new Float32Array(ORDERS));
    this.voices = [-6, 7].map((detune) => {
      const o = new OscillatorNode(c, { type: 'custom', periodicWave: wave, frequency: 30, detune });
      o.connect(new GainNode(c, { gain: 0.4 })).connect(this.tone);
      o.start();
      this.sources.push(o);
      return o;
    });
    const hiss = (type: BiquadFilterType, frequency: number, Q: number, out: AudioNode) => {
      const src = new AudioBufferSourceNode(c, { buffer: noise, loop: true });
      const filter = new BiquadFilterNode(c, { type, frequency, Q }), gain = new GainNode(c, { gain: 0 });
      src.connect(filter).connect(gain).connect(out);
      src.start(0, Math.random() * noise.duration);
      this.sources.push(src);
      return { filter, gain };
    };
    this.wind = hiss('bandpass', 500, 0.5, motor);
    this.ground = hiss('lowpass', 160, 0.7, motor);
    this.tires = hiss('bandpass', 1000, 1.1, effects);
  }

  /** `dt` em segundos desde a última chamada. */
  update(k: Kart, top: number, counting: boolean, quiet: boolean, dt: number): void {
    if (!this.real) {
      const a = this.rec.loop('motor', this.tone), b = this.rec.loop('motor', this.tone), tires = this.rec.loop('pneu', this.effects);
      if (a && b && tires) this.real = { motor: [a, b], tires };
    }
    const now = this.c.currentTime, v = Math.abs(k.speed), r = v / top;
    const set = (p: AudioParam, x: number, t = 0.05) => p.setTargetAtTime(x, now, t);
    this.time += dt;
    const gain = dt > 0 ? (v - this.last) / (dt * 60) : 0;
    this.last = v;

    while (this.gear < GEARS.length - 1 && r > GEARS[this.gear]!) { this.gear++; this.load *= 0.35; }
    while (this.gear > 0 && r < GEARS[this.gear - 1]! - 0.07) this.gear--;
    const pushing = k.boost > 0 || k.rocket > 0;
    const effort = counting ? (k.input.gas ? 0.75 : 0.1)
      : pushing ? 1
      : !k.input.gas && k.control === 'human' ? 0.04
      : Math.min(1, 0.2 + Math.max(0, gain) * 13 + Math.abs(k.input.steer) * 0.1 + (k.drift ? 0.28 : 0) + (k.offroad ? 0.35 : 0));
    // Sobe rápido e relaxa devagar.
    this.load += (effort - this.load) * (1 - Math.exp(-dt / (effort > this.load ? 0.09 : 0.7)));

    this.rest += ((this.load < 0.35 ? 1 : 0) - this.rest) * (1 - Math.exp(-dt / (this.load < 0.35 ? 3 : 0.25)));

    const spin = counting ? (k.input.gas ? 0.72 : 0.22) : 0.3 + 0.7 * (r / GEARS[this.gear]!);
    const rpm = k.grounded || counting ? spin : spin * 1.18;
    // Oscilações lentas e sem múltiplo comum: a nota nunca fica parada.
    const t = this.time, drift = Math.sin(t * 1.7) * 8 + Math.sin(t * 0.41 + 2) * 45 + Math.sin(t * 0.17) * 50 + k.input.steer ** 2 * 50 - (1 - this.load) * 130;
    for (const [i, o] of this.voices.entries()) {
      set(o.frequency, (this.base * (0.62 + rpm * 1.15 + (pushing ? 0.22 : 0))) / 2, 0.06);
      set(o.detune, (i ? 7 : -6) + drift + (i ? Math.sin(t * 1.3) * 8 : 0), 0.08);
    }
    for (const [i, l] of (this.real?.motor ?? []).entries()) {
      set(l.src.playbackRate, (this.base / 74) * (0.55 + rpm * 1.05 + (pushing ? 0.22 : 0)) * (i ? 1.007 : 0.994), 0.06);
      set(l.src.detune, drift + (i ? Math.sin(t * 1.3) * 12 : 0), 0.08);
      set(l.gain.gain, 0.9 + Math.sin(t * (i ? 0.9 : 0.63)) * 0.2);
    }
    set(this.tone.frequency, 420 + rpm * 700 + this.load * 1300);
    set(this.body.gain, quiet ? 0 : (0.05 + this.load * 0.16) * (1 - this.rest * 0.4) * (k.finish === null ? 1 : 0.4));

    const gust = 1 + Math.sin(t * 0.53) * 0.25 + Math.sin(t * 1.9 + 1) * 0.15;
    set(this.wind.gain.gain, quiet ? 0 : Math.min(1.5, r * r) * 0.05 * gust, 0.2);
    set(this.wind.filter.frequency, 320 + r * 330 + (pushing ? 380 : 0) + Math.sin(t * 0.37) * 70, 0.2);
    set(this.ground.gain.gain, quiet || !k.grounded ? 0 : Math.min(1, r * 1.5) * (k.offroad ? 0.55 : 0.1));
    const stage = turboStage(k);
    set(this.tires.gain.gain, !quiet && k.drift && k.grounded ? (0.012 + stage * 0.004) * gust : 0);
    if (this.real) {
      const { tires } = this.real;
      set(tires.gain.gain, !quiet && k.grounded && !k.offroad ? (k.drift ? 0.085 + stage * 0.015 : Math.max(0, Math.abs(k.input.steer) * r - 0.75) * 0.12) * gust : 0, 0.09);
      set(tires.src.playbackRate, 0.86 + r * 0.14 + stage * 0.05 + Math.sin(t * 2.3) * 0.03);
    }
    set(this.tires.filter.frequency, 780 + stage * 240 + Math.abs(k.input.steer) * 200 + Math.sin(t * 7.3) * 60);
  }

  stop(): void {
    for (const s of this.sources) s.stop();
    if (this.real) for (const l of [...this.real.motor, this.real.tires]) endLoop(l, this.c.currentTime);
    for (const g of [this.body, this.wind.gain, this.ground.gain, this.tires.gain]) g.disconnect();
  }
}
