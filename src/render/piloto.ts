import * as THREE from 'three';
import { BRACO, LARGO } from './art/medidas.ts';
import { peca } from './models.ts';

/** O que o piloto está fazendo. Poses e tempos: decisão nossa. */
export type Gesto = 'lanca' | 'lancaTras' | 'ativa' | 'festeja' | 'solta' | 'giro' | 'olha';
const DURA: Record<Gesto, number> = { lanca: 0.5, lancaTras: 0.55, ativa: 0.7, festeja: 1.5, solta: 0.3, giro: 0.5, olha: 0.75 };
export interface Estado {
  /** Volante, de -1 a 1, positivo para a esquerda. */
  volante: number;
  /** Item pronto na mão; item arrastado atrás do kart. */
  segura: boolean; arrasta: boolean;
  atingido: boolean;
  /** Depois da chegada. */
  fim: 'vence' | 'perde' | null;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const suave = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/**
 * Braços em dois pedaços, dobrados para a mão chegar ao ponto pedido. Coordenadas do kart, em metros.
 * A direita do piloto fica em -x; os pontos abaixo são escritos para o lado direito.
 */
export class Bracos {
  readonly malhas: THREE.Mesh[];
  /** Fica sobre a palma direita. */
  readonly palma = new THREE.Group();
  /** Quanto a cabeça vira e inclina por causa do gesto. */
  viraCabeca = 0; baixaCabeca = 0;
  private gesto: Gesto | null = null;
  private idade = 0;
  private readonly partes: { cima: THREE.Mesh; baixo: THREE.Mesh; mao: THREE.Vector3; lado: 1 | -1 }[];
  private readonly s: number;
  /** Folga para a mão não sumir atrás das marias-chiquinhas da Lina e dos chifres do Trovão. */
  private readonly folga: number;
  private readonly t = { o: V(0, 0, 0), d: V(0, 0, 0), e: V(0, 0, 0), p: V(0, 0, 0), x: V(0, 0, 0), y: V(0, 0, 0), m: new THREE.Matrix4(), alvo: V(0, 0, 0) };

  constructor(driver: number, pai: THREE.Object3D, mat: THREE.Material) {
    this.s = LARGO[driver]!;
    this.folga = [0, 0.02, 0.24, 0.02, 0.04, 0.2][driver]!;
    this.partes = ([-1, 1] as const).map((lado) => {
      const cima = peca(`piloto${driver}.braco`, mat), baixo = peca(`piloto${driver}.mao`, mat);
      pai.add(cima, baixo);
      return { cima, baixo, lado, mao: V(lado * 0.175, 0.985, 0.31) };
    });
    this.malhas = this.partes.flatMap((p) => [p.cima, p.baixo]);
    pai.add(this.palma);
  }

  /** De 0 a 1 enquanto faz esse gesto; 0 fora dele. */
  andamento(g: Gesto): number { return this.gesto === g ? this.idade / DURA[g] : 0; }
  faz(g: Gesto): void { this.gesto = g; this.idade = 0; }
  /** Tranco do corpo no arremesso, de -1 (para trás) a 1. */
  get tranco(): number {
    if (this.gesto !== 'lanca' && this.gesto !== 'lancaTras') return 0;
    return Math.sin(Math.min(1, (this.idade / DURA[this.gesto]) * 1.6) * Math.PI) * (this.gesto === 'lanca' ? 1 : -1);
  }
  /** 0 a 1 durante o gesto de ativar; o item na mão cresce e some. */
  get ativando(): number { return this.gesto === 'ativa' ? this.idade / DURA.ativa : 0; }

  atualiza(e: Estado, tempo: number, dt: number): void {
    if (this.gesto && (this.idade += dt) >= DURA[this.gesto]) this.gesto = null;
    const g = this.gesto, u = g ? this.idade / DURA[g] : 0;
    this.viraCabeca = this.baixaCabeca = 0;
    for (const p of this.partes) {
      const direita = p.lado < 0, q = this.t.alvo;
      // Mãos no volante: sobem e descem com a direção.
      const a = e.volante * 0.9 * p.lado;
      q.set(0.175 * Math.cos(a), 0.985 + 0.15 * Math.sin(a), 0.31 - 0.09 * Math.sin(a));
      let rapido = 14;
      const w = this.folga;
      if (e.atingido) { q.set(0.55 + w, 1.5 + Math.sin(tempo * 26 + p.lado) * 0.12, 0.1 + Math.cos(tempo * 23 + p.lado) * 0.15); this.baixaCabeca = 0.25; }
      else if (g === 'festeja' || g === 'giro' || g === 'olha' || e.fim === 'vence') {
        const b = Math.sin(tempo * 11 + (direita ? 0 : 1.6));
        q.set(0.56 + w - b * 0.05, 1.56 + b * 0.16, 0.08);
        this.baixaCabeca = -0.16;
        // Olha para trás, para a câmera, e volta.
        if (g === 'olha') this.viraCabeca = suave(Math.min(u, 1 - u) * 4) * 2.6;
      } else if (e.fim === 'perde') { q.set(0.16, 0.9, 0.24); this.baixaCabeca = 0.42; }
      else if (direita && g === 'lanca') {
        // Recua um instante e chicoteia para a frente.
        const k = suave((u - 0.08) / 0.3);
        q.set(0.56 + w - k * 0.14, 1.5 + Math.sin(k * Math.PI) * 0.22 - k * 0.32, -0.32 + k * 0.98);
        if (u > 0.55) q.lerp(V(0.175, 0.985, 0.31), suave((u - 0.55) / 0.45));
        rapido = 45;
      } else if (direita && g === 'lancaTras') {
        const k = suave((u - 0.05) / 0.35);
        q.set(0.5 + w + k * 0.05, 1.45 - k * 0.3, 0.15 - k * 0.85);
        if (u > 0.6) q.lerp(V(0.175, 0.985, 0.31), suave((u - 0.6) / 0.4));
        this.viraCabeca = Math.sin(Math.min(1, u * 1.15) * Math.PI) * 1.2;
        rapido = 45;
      } else if (direita && g === 'ativa') {
        q.set(0.44 + w, 1.35 + suave(u / 0.3) * 0.42, 0.05);
        this.baixaCabeca = -0.1;
        rapido = 30;
      } else if (direita && e.arrasta) { q.set(0.42 + w * 0.5, 0.92, -0.72); rapido = 20; }
      else if (direita && e.segura) q.set(0.62 + w, 1.48 + w * 0.5 + Math.sin(tempo * 5) * 0.02, -0.08);
      q.x *= p.lado;
      p.mao.lerp(q, 1 - Math.exp(-dt * rapido));
      this.dobra(p);
      if (direita) this.palma.position.copy(p.mao).add(this.t.o.set(0, 0.13, 0.02));
    }
  }

  private dobra(p: Bracos['partes'][number]): void {
    const { o, d, e, x, y, m } = this.t, { s } = this, lado = p.lado;
    o.set(lado * 0.2 * s, 1.05, -0.2);
    const l1 = BRACO.cima * s, l2 = BRACO.baixo;
    d.subVectors(p.mao, o);
    const longe = Math.max(0.05, d.length());
    // Braço de desenho animado: estica um pouco quando o alvo passa do alcance.
    const k = Math.max(1, (longe * 1.01) / (l1 + l2)), a1 = l1 * k, a2 = l2 * k;
    const dist = Math.max(longe, Math.abs(a1 - a2) * 1.02);
    d.normalize();
    const ao = (a1 * a1 - a2 * a2 + dist * dist) / (2 * dist), alt = Math.sqrt(Math.max(0, a1 * a1 - ao * ao));
    // O cotovelo abre para fora e para baixo.
    e.set(lado * 0.9, -0.55, -0.1);
    e.addScaledVector(d, -e.dot(d)).normalize();
    const cot = this.t.p.copy(o).addScaledVector(d, ao).addScaledVector(e, alt);
    const poe = (peca: THREE.Mesh, de: THREE.Vector3, ate: THREE.Vector3, comp: number) => {
      const z = d.subVectors(ate, de), c = z.length();
      z.normalize();
      y.set(0, 0.35, -1); if (Math.abs(y.dot(z)) > 1.03) y.set(0, 1, 0);
      x.crossVectors(y, z).normalize(); y.crossVectors(z, x);
      m.makeBasis(x, y, z);
      peca.quaternion.setFromRotationMatrix(m);
      peca.position.copy(de);
      // O modelo é o da mão direita; o da esquerda é o espelho dele.
      peca.scale.set(lado, 1, c / comp);
    };
    const mao = p.mao;
    poe(p.cima, o, cot, l1);
    poe(p.baixo, cot, mao, l2);
  }
}
