/** Tema próprio, tocado nota a nota. Seções diferentes em sequência: uma corrida inteira quase não repete trecho. */
interface Section { chords: number[][]; melody: number[]; lead: 'pulse' | 'flute' | 'bell'; drums: 0 | 1 | 2 }
const C = [60, 64, 67], Am = [57, 60, 64], F = [57, 60, 65], G = [59, 62, 67], Em = [59, 64, 67], Dm = [57, 62, 65];

const A: Section = {
  lead: 'pulse', drums: 2, chords: [C, Am, F, G, C, Em, F, G],
  melody: [
    76, 0, 79, 76, 0, 72, 74, 0, 76, 0, 72, 69, 0, 72, 0, 0, 77, 0, 81, 77, 0, 72, 77, 0, 79, 0, 78, 79, 0, 74, 0, 0,
    84, 0, 79, 76, 0, 79, 84, 0, 83, 0, 79, 76, 0, 71, 0, 0, 81, 79, 77, 0, 76, 74, 0, 77, 79, 0, 74, 76, 74, 71, 67, 0,
  ],
};
const A2: Section = {
  lead: 'pulse', drums: 2, chords: [C, Am, F, G, C, Em, G, C],
  melody: [
    76, 0, 79, 76, 0, 72, 74, 0, 76, 0, 72, 69, 0, 72, 74, 76, 77, 0, 81, 77, 0, 81, 84, 0, 83, 0, 79, 74, 0, 79, 0, 0,
    84, 0, 79, 76, 0, 79, 84, 0, 83, 0, 79, 76, 0, 71, 74, 0, 79, 0, 83, 79, 0, 74, 77, 0, 76, 0, 79, 0, 84, 0, 0, 0,
  ],
};
const B: Section = {
  lead: 'flute', drums: 1, chords: [Am, F, C, G, Am, F, Dm, G],
  melody: [
    81, 0, 76, 0, 72, 0, 76, 0, 77, 0, 81, 0, 84, 0, 81, 0, 79, 0, 0, 76, 79, 0, 84, 0, 83, 0, 81, 79, 0, 74, 0, 0,
    81, 0, 76, 0, 72, 0, 76, 81, 84, 0, 81, 0, 77, 0, 81, 0, 86, 0, 84, 81, 77, 0, 74, 77, 79, 0, 0, 0, 83, 0, 86, 0,
  ],
};
const D: Section = {
  lead: 'bell', drums: 0, chords: [F, G, Em, Am, F, G, C, C],
  melody: [
    77, 0, 0, 0, 0, 0, 81, 0, 79, 0, 0, 0, 0, 0, 83, 0, 79, 0, 0, 76, 0, 0, 71, 0, 72, 0, 0, 0, 76, 0, 0, 0,
    81, 0, 0, 77, 0, 0, 72, 0, 83, 0, 0, 79, 0, 0, 74, 0, 84, 0, 0, 79, 0, 0, 76, 0, 79, 0, 76, 0, 72, 0, 0, 0,
  ],
};
const E: Section = {
  lead: 'bell', drums: 1, chords: [Dm, G, C, Am, Dm, G, Em, G],
  melody: [
    74, 77, 0, 81, 0, 77, 0, 74, 74, 79, 0, 83, 0, 79, 0, 0, 76, 79, 0, 84, 0, 79, 0, 76, 76, 0, 81, 0, 84, 0, 0, 0,
    86, 0, 81, 0, 77, 81, 0, 0, 83, 0, 79, 0, 74, 79, 0, 0, 83, 79, 0, 76, 0, 71, 76, 0, 79, 0, 83, 0, 86, 0, 0, 0,
  ],
};
export const SONG = [A, A2, B, D, E, A, B, A2, D, B, E];
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

export class Music {
  private step = 0;
  private next = 0;
  private readonly c: BaseAudioContext;
  private readonly out: AudioNode;
  private readonly noise: AudioBuffer;
  private readonly pulse: PeriodicWave;
  private readonly bell: PeriodicWave;

  constructor(c: BaseAudioContext, out: AudioNode, noise: AudioBuffer) {
    this.c = c;
    this.out = out;
    this.noise = noise;
    const wave = (h: number[]) => c.createPeriodicWave(new Float32Array(h.length), new Float32Array(h));
    // Timbres com poucos agudos: onda quadrada pura cansa.
    this.pulse = wave([0, 1, 0.35, 0.3, 0.12, 0.1, 0.03]);
    this.bell = wave([0, 1, 0.05, 0.25, 0, 0.02, 0.08]);
    this.hold();
  }
  /** Mantém o relógio em dia enquanto nada toca. */
  hold(): void { this.next = Math.max(this.next, this.c.currentTime + 0.05); }

  play(last: boolean): void {
    const beat = 60 / (last ? 166 : 146) / 2;
    while (this.next < this.c.currentTime + 0.15) {
      this.at(this.step, this.next, beat, last ? 2 : 0);
      this.next += beat;
      this.step++;
    }
  }

  private at(n: number, t: number, beat: number, up: number): void {
    const s = SONG[(n >> 6) % SONG.length]!, i = n & 63, chord = s.chords[i >> 3]!, q = i & 7;
    const note = s.melody[i]!, play = (m: number, len: number, type: OscillatorType | PeriodicWave, vol: number) => this.note(midi(m + up), t, len, type, vol);
    if (note) {
      let hold = 1;
      while (hold < 4 && i + hold < 64 && !s.melody[i + hold]) hold++;
      if (s.lead === 'pulse') play(note, beat * hold, this.pulse, 0.2);
      else if (s.lead === 'flute') { play(note, beat * (hold + 0.4), 'triangle', 0.27); play(note - 12, beat * hold, 'sine', 0.1); }
      else play(note, beat * (hold + 2), this.bell, 0.24);
    }
    // Baixo com desenho próprio em cada seção.
    const root = chord[0]! - 24, fifth = root + 7;
    if (s.drums === 2 && q % 2 === 0) play([root, root, fifth, root + 12][q >> 1]!, beat * 1.5, 'triangle', 0.42);
    if (s.drums === 1 && (q === 0 || q === 3 || q === 6)) play(q === 6 ? fifth : root, beat * 2, 'triangle', 0.42);
    if (s.drums === 0 && q === 0) play(root, beat * 7, 'sine', 0.4);
    // Acordes: contratempo nas seções cheias, arpejo na calma.
    if (s.drums && q % 2) for (const m of chord) play(m, beat * 0.55, this.pulse, 0.035);
    if (!s.drums) play(chord[i % 3]! + 12, beat * 1.6, 'sine', 0.07);
    this.drums(s.drums, i, t);
  }

  private drums(kind: number, i: number, t: number): void {
    const q = i & 7, fill = (i >> 3) === 7 && q >= 5;
    if (kind && (q === 0 || q === 4 || (kind === 2 && i % 16 === 11))) this.kick(t);
    if (kind && (q === 2 || q === 6)) this.hit(t, 0.1, 1700, 0.24);
    if (kind && fill) this.hit(t, 0.07, 1300 - q * 90, 0.18);
    if (kind || q % 4 === 0) this.hit(t, 0.03, 6200, q % 2 ? 0.03 : 0.055);
  }
  private kick(t: number): void {
    const o = new OscillatorNode(this.c, { type: 'sine', frequency: 120 });
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    this.shape(o, t, 0.14, 0.5);
  }
  private note(f: number, t: number, len: number, type: OscillatorType | PeriodicWave, vol: number): void {
    this.shape(typeof type === 'string' ? new OscillatorNode(this.c, { type: type as OscillatorType, frequency: f }) : new OscillatorNode(this.c, { type: 'custom', periodicWave: type as PeriodicWave, frequency: f }), t, len, vol);
  }
  private shape(o: OscillatorNode, t: number, len: number, vol: number): void {
    const g = new GainNode(this.c, { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(this.out);
    o.start(t); o.stop(t + len + 0.02);
    o.onended = () => g.disconnect();
  }
  private hit(t: number, len: number, f: number, vol: number): void {
    const s = new AudioBufferSourceNode(this.c, { buffer: this.noise }), b = new BiquadFilterNode(this.c, { type: 'bandpass', frequency: f, Q: 0.8 }), g = new GainNode(this.c);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(b).connect(g).connect(this.out);
    s.start(t, Math.random() * (this.noise.duration - 1), len);
    s.onended = () => g.disconnect();
  }
}
