import * as THREE from 'three';

/** Distância, em metros, em que o nome começa a sumir e em que some de vez. Decisão nossa. */
const SOME = [70, 120] as const;
/** Mais perto da câmera do que isso, em metros, o nome taparia a pista. */
const PERTO = 5;

/** Nome que flutua sobre o kart. Só jogadores têm; os do computador ficam sem. */
export class Placa {
  readonly sprite: THREE.Sprite;
  private readonly larga: number;

  constructor(nome: string, cor: number) {
    const c = document.createElement('canvas'), g = c.getContext('2d')!, fonte = '900 44px "Trebuchet MS", "Segoe UI", sans-serif';
    g.font = fonte;
    const w = Math.ceil(g.measureText(nome).width) + 52;
    c.width = w; c.height = 84;
    g.font = fonte; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(20,35,63,.78)'; g.beginPath(); g.roundRect(2, 2, w - 4, 64, 22); g.fill();
    // Seta na cor do piloto, apontando para o kart.
    g.fillStyle = `#${cor.toString(16).padStart(6, '0')}`;
    g.beginPath(); g.moveTo(w / 2 - 15, 64); g.lineTo(w / 2 + 15, 64); g.lineTo(w / 2, 83); g.fill();
    g.fillRect(20, 58, w - 40, 5);
    g.fillStyle = '#fff'; g.fillText(nome, w / 2, 33);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.larga = w / 84;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
    this.sprite.center.set(0.5, 0);
    this.sprite.renderOrder = 5;
  }

  /** Cresce com a distância para continuar legível. */
  atualiza(x: number, y: number, z: number, longe: number, visivel: boolean): void {
    const some = Math.max(0, Math.min(1, (SOME[1] - longe) / (SOME[1] - SOME[0])));
    this.sprite.visible = visivel && some > 0 && longe > PERTO;
    if (!this.sprite.visible) return;
    const h = Math.max(0.4, longe * 0.05);
    this.sprite.position.set(x, y, z);
    this.sprite.scale.set(h * this.larga, h, 1);
    this.sprite.material.opacity = some;
  }
  solta(): void { this.sprite.material.map?.dispose(); this.sprite.material.dispose(); }
}
