import { $ } from './hud.ts';

/** Tinta da Lula na tela: manchas que escorrem e somem. Desenha só enquanto dura. */
export class Ink {
  private blots: { x: number; y: number; r: number; seed: number; drop: number }[] = [];
  private left = 0;

  show(frames: number): void {
    if (frames <= 0 && this.left <= 0) return;
    const el = $<HTMLCanvasElement>('ink');
    if (frames > this.left) {
      // Uma mancha grande no meio e outras em volta; a pista ainda aparece entre elas.
      const spots = [[0.5, 0.36, 0.2], [0.27, 0.27, 0.13], [0.74, 0.3, 0.14], [0.36, 0.6, 0.1], [0.66, 0.62, 0.11], [0.14, 0.5, 0.08], [0.87, 0.55, 0.08], [0.5, 0.1, 0.09]] as const;
      this.blots = spots.map(([x, y, r]) => ({ x: x + (Math.random() - 0.5) * 0.08, y: y + (Math.random() - 0.5) * 0.08, r: r * (0.85 + Math.random() * 0.3), seed: Math.random() * 9, drop: 0.1 + Math.random() * 0.2 }));
    }
    const was = this.left;
    this.left = frames;
    el.hidden = frames <= 0;
    if (frames <= 0 || (frames === was)) return;
    if (el.width !== 640) { el.width = 640; el.height = 360; }
    const c = el.getContext('2d')!, age = 420 - frames;
    c.clearRect(0, 0, 640, 360);
    c.globalAlpha = Math.min(1, frames / 50);
    for (const b of this.blots) {
      const grow = Math.min(1, 0.4 + age / 10), R = b.r * 360 * grow, x = b.x * 640, y = b.y * 360 + age * 0.035;
      const g = c.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.1, x, y, R * 1.2);
      g.addColorStop(0, '#4a2a7a'); g.addColorStop(0.35, '#1d0f38'); g.addColorStop(1, '#0d0620');
      c.fillStyle = g;
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2, n = 1 + 0.16 * Math.sin(a * 3 + b.seed) + 0.11 * Math.sin(a * 7 + b.seed * 2) + 0.06 * Math.sin(a * 13 + b.seed * 3);
        c.lineTo(x + Math.cos(a) * R * n, y + Math.sin(a) * R * n);
      }
      c.fill();
      for (let i = 0; i < 3; i++) {
        const dx = x + (i - 1) * R * 0.55, w = R * (0.1 + 0.04 * i), len = R * 0.7 + age * b.drop * (0.6 + i * 0.3);
        c.beginPath(); c.moveTo(dx - w * 1.6, y + R * 0.5); c.quadraticCurveTo(dx - w * 0.6, y + R * 0.9, dx - w * 0.7, y + len); c.arc(dx, y + len, w, Math.PI, 0, true); c.quadraticCurveTo(dx + w * 0.6, y + R * 0.9, dx + w * 1.6, y + R * 0.5); c.fill();
      }
      for (let i = 0; i < 5; i++) { const a = b.seed + i * 1.3, d = R * (1.25 + 0.3 * Math.sin(i * 2 + b.seed)); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, R * 0.09, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(190,160,255,.35)';
      c.beginPath(); c.ellipse(x - R * 0.35, y - R * 0.45, R * 0.24, R * 0.1, -0.6, 0, 7); c.fill();
    }
  }
}
