import { type Track, VERGE } from '../sim/track.ts';
import { SCALE } from './models.ts';
import { mix, type Relevo, smooth } from './scenery.ts';

/** Ruído suave de 0 a 1, igual em toda máquina. */
const acaso = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export function ruido(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return mix(mix(acaso(i, j), acaso(i + 1, j), u), mix(acaso(i, j + 1), acaso(i + 1, j + 1), u), v);
}

interface P { x: number; y: number; z: number; w: number; v: number }
/** Terreno que segue a pista por perto, tem forma livre longe dela e afunda sob passarelas e voos. */
export class Encosta implements Relevo {
  readonly nivel: number;
  private readonly chao: P[] = [];
  private readonly vazio: P[] = [];
  private readonly livre: (x: number, z: number) => number;
  /** `livre`: altura do terreno solto; `vao`: largura da transição em volta do vazio, em metros. */
  private readonly vao: number;
  constructor(track: Track, nivel: number, livre: (x: number, z: number) => number, vao: number) {
    this.nivel = nivel; this.livre = livre; this.vao = vao;
    for (const l of track.lanes) l.samples.forEach((s, i) => {
      if (i % 2) return;
      (s.fall || s.air ? this.vazio : this.chao).push({ x: s.x * SCALE, y: s.y * SCALE, z: s.z * SCALE, w: (s.w * SCALE) / 2, v: s.verge * SCALE });
    });
  }
  private beira(l: P[], x: number, z: number): number { let d = Infinity; for (const s of l) d = Math.min(d, Math.hypot(x - s.x, z - s.z) - s.w); return d; }
  /** Distância até o asfalto mais próximo, com ou sem chão em volta. */
  perto(x: number, z: number): number { return Math.min(this.beira(this.chao, x, z), this.beira(this.vazio, x, z)); }
  altura(x: number, z: number): number {
    let d = Infinity, soma = 0, y = 0, v = VERGE * SCALE;
    for (const s of this.chao) {
      const r = Math.hypot(x - s.x, z - s.z), e = r - s.w, k = 1 / (1 + r * r * r * r);
      if (e < d) { d = e; v = s.v; }
      soma += k; y += k * s.y;
    }
    y /= soma;
    const n = ruido(x * 0.08 + 9, z * 0.08) - 0.5;
    let h = this.livre(x, z);
    h = mix(this.nivel - 5, h, smooth(this.vao, this.vao + 16, this.beira(this.vazio, x, z) + n * 10));
    const solo = mix(y - 0.12 - 0.5 * smooth(v, v + 5, d), h, smooth(v + 1, v + 9 + n * 5, d));
    return solo - 0.6 * (1 - smooth(v - 1.5, v + 1.5, d));
  }
}
