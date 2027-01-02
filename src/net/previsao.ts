import { GRAVITY, SHOT } from '../sim/constants.ts';
import { noTrack, type Projection, type Track, wrapAngle } from '../sim/track.ts';
import type { Snapshot, SnapKart, SnapThing } from './protocol.ts';

/**
 * Mostra os outros onde o servidor vai tê-los quando o nosso estado chegar lá, em vez de onde estavam.
 * Sem isso, cada jogador se via de um a três karts mais à frente do que o outro o via (docs/specs/26).
 */
/** Ida e volta que se compensa, em quadros: 233 ms. Com rede pior que isso, o resto aparece como atraso. Decisão nossa. */
export const COMPENSA = 14;
/** Até quantos quadros depois do último estado os outros seguem andando; passando disso, a rede parou e eles também. */
const ADIANTE = COMPENSA + 14;
/** Quanto da correção sobra a cada quadro: some em cerca de um quarto de segundo, sem salto. Decisão nossa. */
const SOBRA = 0.86;
/** Correção maior que isso é uma volta à pista ou um teletransporte: aparece direto. */
const SALTO = 260;

interface Ponto { x: number; y: number; z: number; yaw: number }
interface Base { t: number; k: SnapKart; p: Projection; rumo: number; fora: Ponto; vs: number; vd: number; vy: number; ar: boolean }

export class Previsao {
  private base: Base | null = null;
  private readonly erro: Ponto = { x: 0, y: 0, z: 0, yaw: 0 };
  private visto = -1;
  private readonly track: Track;
  private readonly onde: Projection = noTrack();
  constructor(track: Track) { this.track = track; }

  /** Novo estado. `antigo`: o de cerca de 12 quadros antes, para tirar a direção; `anterior`: o último. */
  recebe(t: number, k: SnapKart, antigo: SnapKart, anterior: SnapKart, agora: number): void {
    const { track } = this, antes = this.base, velho = antes && this.em(agora);
    const pulou = !antes || Math.hypot(k.x - antes.k.x, k.z - antes.k.z) > 400;
    const p = track.project(k.x, k.z, this.onde.i, { ...this.onde }, pulou ? 90 : 8, k.y);
    Object.assign(this.onde, p);
    const q = track.ahead(p.s, 0, p.d, p.b), o = track.project(antigo.x, antigo.z, p.i, noTrack(), 12, antigo.y);
    const arco = Math.hypot(k.x - antigo.x, k.z - antigo.z), rel = wrapAngle(k.yaw - q.heading);
    // A direção vem do caminho andado: derrapando, o kart não aponta para onde vai. Parado ou trocando de faixa, vale o bico.
    const reto = arco > 12 && arco < 400 && o.b === p.b;
    const vs = k.speed * (reto ? Math.max(-1.3, Math.min(1.3, track.delta(o.s, p.s) / arco)) : Math.cos(rel));
    const vd = k.speed * (reto ? Math.max(-1, Math.min(1, (p.d - o.d) / arco)) : 0), ar = k.y > p.y + 8;
    const parado = k.respawn || k.finish !== null && k.speed < 0.5;
    this.base = {
      t, k, p, rumo: q.heading, fora: { x: k.x - q.x, y: k.y - p.y, z: k.z - q.z, yaw: rel },
      vs: parado ? 0 : vs, vd: parado ? 0 : vd, vy: ar && !pulou ? Math.max(-6, Math.min(6, (k.y - anterior.y) / 3)) : 0, ar,
    };
    if (pulou || !velho) { Object.assign(this.erro, { x: 0, y: 0, z: 0, yaw: 0 }); return; }
    const novo = this.em(agora);
    this.erro.x += velho.x - novo.x; this.erro.y += velho.y - novo.y; this.erro.z += velho.z - novo.z; this.erro.yaw = wrapAngle(this.erro.yaw + velho.yaw - novo.yaw);
    if (Math.hypot(this.erro.x, this.erro.z) > SALTO) Object.assign(this.erro, { x: 0, y: 0, z: 0, yaw: 0 });
  }

  private em(agora: number): Ponto {
    const b = this.base!, h = Math.max(0, Math.min(ADIANTE, agora - b.t));
    // O desvio para o lado perde força: ninguém anda de lado para sempre, e a cerca segura.
    const lado = b.vd * h * (1 - h / (ADIANTE * 2)), beira = Math.max(Math.abs(b.p.d), b.p.w / 2);
    const d = Math.max(-beira, Math.min(beira, b.p.d + lado)), q = this.track.ahead(b.p.s, b.vs * h, d, b.p.b);
    const giro = wrapAngle(q.heading - b.rumo), c = Math.cos(giro), s = Math.sin(giro);
    const alto = b.ar ? Math.max(0, b.fora.y + b.vy * h - (b.vy > 0 ? (GRAVITY * h * h) / 2 : 0)) : b.fora.y;
    return { x: q.x + b.fora.x * c + b.fora.z * s, y: q.y + alto, z: q.z - b.fora.x * s + b.fora.z * c, yaw: wrapAngle(q.heading + b.fora.yaw) };
  }

  /** Posição na tela neste quadro. */
  mostra(agora: number): Ponto | null {
    if (!this.base) return null;
    const q = this.em(agora), { erro } = this;
    if (this.visto >= 0) { erro.x *= SOBRA; erro.y *= SOBRA; erro.z *= SOBRA; erro.yaw *= SOBRA; }
    this.visto = agora;
    return { x: q.x + erro.x, y: q.y + erro.y, z: q.z + erro.z, yaw: wrapAngle(q.yaw + erro.yaw) };
  }
}

interface Solto { e: SnapThing; t: number; vx: number; vz: number; vy: number; ex: number; ez: number; some: number }
/** O mesmo para cascos, bolas de fogo e o resto que anda pela pista. */
export class Objetos {
  private readonly mapa = new Map<number, Solto>();

  recebe(agora: number, novo: Snapshot, antes: Snapshot | undefined): void {
    const vivos = new Set<number>();
    for (const e of novo.things) {
      vivos.add(e.id);
      const o = antes?.things.find((x) => x.id === e.id), v = this.mapa.get(e.id), n = o ? novo.t - antes!.t : 1;
      const rapidez = e.kind === 'banana' || e.kind === 'bomb' ? 0 : SHOT[e.kind];
      const s: Solto = { e, t: novo.t, vx: o ? (e.x - o.x) / n : Math.sin(e.dir) * rapidez, vz: o ? (e.z - o.z) / n : Math.cos(e.dir) * rapidez, vy: o ? (e.y - o.y) / n : 0, ex: 0, ez: 0, some: v?.some ?? 0 };
      // Bateu na cerca entre dois estados: vale a direção nova.
      if (o && rapidez && Math.abs(wrapAngle(e.dir - o.dir)) > 0.5) { s.vx = Math.sin(e.dir) * rapidez; s.vz = Math.cos(e.dir) * rapidez; }
      const h = this.passou(s, agora), q = v ? this.em(v, agora) : { x: e.x, z: e.z };
      s.ex = q.x - e.x - s.vx * h; s.ez = q.z - e.z - s.vz * h;
      if (Math.hypot(s.ex, s.ez) > SALTO) s.ex = s.ez = 0;
      this.mapa.set(e.id, s);
    }
    for (const id of this.mapa.keys()) if (!vivos.has(id)) this.mapa.delete(id);
  }
  private passou(s: Solto, agora: number): number { return Math.max(0, Math.min(ADIANTE, agora - s.t)); }
  private em(s: Solto, agora: number): { x: number; z: number } { const h = this.passou(s, agora); return { x: s.e.x + s.vx * h + s.ex, z: s.e.z + s.vz * h + s.ez }; }

  /** `toca`: há um kart ali? O objeto some ao encostar, sem esperar o aviso do servidor; se era engano, volta. */
  mostra(agora: number, espera: number, toca: (x: number, y: number, z: number, e: SnapThing) => boolean): SnapThing[] {
    const out: SnapThing[] = [];
    for (const s of this.mapa.values()) {
      s.ex *= SOBRA; s.ez *= SOBRA;
      const h = this.passou(s, agora), q = this.em(s, agora), y = s.e.y + s.vy * h;
      if (s.some <= 0 && (s.vx || s.vz) && s.e.kind !== 'boomerang' && s.e.kind !== 'blue' && toca(q.x, y, q.z, s.e)) s.some = espera;
      // Passado o prazo sem o servidor confirmar, ele reaparece e não some de novo no mesmo toque.
      if (s.some > 0) { if (--s.some === 0) s.some = -40; else continue; }
      if (s.some < 0) s.some++;
      out.push({ ...s.e, x: q.x, y, z: q.z });
    }
    return out;
  }
}
