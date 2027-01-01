import index from './gravacoes.json';

/** Gravações livres de docs/licencas.md, juntadas por tools/som/gravacoes.mjs. */
export type Clip = keyof typeof index;
type Cut = [start: number, length: number];
const CUTS = index as unknown as Record<Clip, Cut[]>;
const URL_FILE = new URL('./gravacoes.ogg', import.meta.url).href;
/** Gravações tocando ao mesmo tempo; passou disso, as novas não entram. */
const MAX = 24;
export interface Loop { src: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode }

export class Recordings {
  readonly ready: Promise<void>;
  private buffer: AudioBuffer | null = null;
  private playing = 0;
  private readonly last = new Map<Clip, number>();
  private readonly c: BaseAudioContext;

  constructor(c: BaseAudioContext) {
    this.c = c;
    this.ready = fetch(URL_FILE).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => { this.buffer = b; })
      .catch((e: unknown) => { console.warn('Gravações não carregaram; o jogo segue só com os sons gerados.', e); });
  }

  /** Sorteia uma variação diferente da última e varia um pouco a altura. Devolve a duração, ou 0 se não tocou. */
  play(clip: Clip, out: AudioNode, vol: number, { pan = 0, rate = 1, vary = 0.06, wait = 0 } = {}): number {
    if (!this.buffer || this.playing >= MAX || vol < 0.01) return 0;
    const cuts = CUTS[clip], before = this.last.get(clip) ?? -1;
    let i = Math.floor(Math.random() * (before < 0 ? cuts.length : cuts.length - 1));
    if (before >= 0 && i >= before) i++;
    i = Math.min(i, cuts.length - 1);
    this.last.set(clip, i);
    const [start, length] = cuts[i]!, speed = rate * (1 + (Math.random() - 0.5) * vary);
    const src = new AudioBufferSourceNode(this.c, { buffer: this.buffer, playbackRate: speed });
    const gain = new GainNode(this.c, { gain: vol }), side = new StereoPannerNode(this.c, { pan });
    src.connect(gain).connect(side).connect(out);
    src.start(this.c.currentTime + wait, start, length);
    this.playing++;
    src.onended = () => { this.playing--; side.disconnect(); };
    return length / speed;
  }

  /** Som contínuo, mudo até alguém subir o volume. null enquanto o arquivo não chega. */
  loop(clip: Clip, out: AudioNode): Loop | null {
    if (!this.buffer) return null;
    const [start, length] = CUTS[clip][0]!;
    const src = new AudioBufferSourceNode(this.c, { buffer: this.buffer, loop: true, loopStart: start, loopEnd: start + length });
    const gain = new GainNode(this.c, { gain: 0 }), pan = new StereoPannerNode(this.c);
    src.connect(gain).connect(pan).connect(out);
    src.start(0, start + Math.random() * length);
    return { src, gain, pan };
  }
}
export function endLoop(l: Loop, t: number): void {
  l.gain.gain.setTargetAtTime(0, t, 0.05);
  l.src.stop(t + 0.3);
  l.src.onended = () => l.pan.disconnect();
}
