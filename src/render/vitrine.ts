import * as THREE from 'three';
import type { Montagem } from '../sim/pecas.ts';
import { ajusta, ambiente } from './art/luz.ts';
import { type KartModel, kartModel } from './models.ts';

/** Kart girando na tela de escolha. Só desenha enquanto está à mostra. */
export class Vitrine {
  private readonly r: THREE.WebGLRenderer;
  private readonly cena = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  private kart: KartModel | null = null;
  private giro = 0.6;
  private ultimo = 0;
  private asa = 0;
  private girando = false;

  constructor(tela: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas: tela, alpha: true, antialias: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    ajusta(this.r);
    const sol = new THREE.DirectionalLight(0xfff0d8, 2.8);
    sol.position.set(-2, 4, 5);
    this.cena.environment = ambiente(this.r);
    this.cena.add(sol);
  }

  mostra(piloto: number, pecas: Montagem, comAsa: boolean): void {
    if (this.kart) { this.cena.remove(this.kart.root); this.kart.tint.dispose(); }
    this.kart = kartModel(piloto, pecas);
    for (const f of this.kart.flames) f.mesh.visible = false;
    this.asa = comAsa ? 1 : 0;
    this.kart.glider.visible = comAsa;
    this.cena.add(this.kart.root);
    if (!this.girando) { this.girando = true; requestAnimationFrame(this.quadro); }
  }

  private readonly quadro = (agora: number): void => {
    const c = this.r.domElement, w = c.clientWidth, h = c.clientHeight, dt = agora - this.ultimo;
    // Fora da tela de escolha o laço para: nada disso pesa na corrida.
    if (!w || !h) { this.girando = false; return; }
    requestAnimationFrame(this.quadro);
    // Trinta quadros por segundo bastam para um giro lento.
    if (!this.kart || dt < 30) return;
    this.ultimo = agora;
    const q = this.r.getSize(new THREE.Vector2());
    if (q.x !== w || q.y !== h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    this.giro += Math.min(dt, 100) * 0.0007;
    this.kart.root.rotation.y = this.giro;
    const longe = this.asa ? 11.5 : 7.6, y = this.asa ? 1.65 : 0.85;
    this.cam.position.set(0, y + longe * 0.24, longe);
    this.cam.lookAt(0, y, 0);
    this.r.render(this.cena, this.cam);
  };
}
