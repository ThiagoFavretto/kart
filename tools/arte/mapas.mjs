// Fotografa as pistas para o menu. Uso: node tools/arte/mapas.mjs [pasta]. Refaça ao mudar o cenário de uma pista.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';

const pasta = process.argv[2] ?? 'src/ui/mapas';
// Por pista: fração da volta, recuo e altura da câmera em metros, desvio lateral, e para onde olhar à frente.
const PONTOS = [[0.3, 10, 9, -6, 40], [0.42, 12, 10, 5, 45], [0.3, 12, 10, 6, 45], [0.2, 12, 10, 6, 45], [0.3, 12, 10, 6, 45]];
const so = process.env.PONTO ? process.env.PONTO.split(':').map(Number) : null; // pista:fração:recuo:altura:lado:frente, para experimentar
mkdirSync(pasta, { recursive: true });
const srv = await createServer({ server: { port: 5197, hmr: false }, logLevel: 'error' });
await srv.listen();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  for (const [n, pt] of so ? [[so[0], so.slice(1)]] : PONTOS.entries()) {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } });
    await p.addInitScript((n) => localStorage.setItem('kart', JSON.stringify({ track: n })), n);
    await p.goto('http://localhost:5197/');
    await p.waitForFunction(() => window.__kart?.view.pronto && window.__kart.race.world.t > 200, null, { timeout: 40000 });
    const url = await p.evaluate(([s, tras, alto, lado, frente]) => {
      const { view: v, race } = window.__kart, { track } = race.world, E = 0.05;
      const q = track.place(s * track.length, 0), h = q.heading, a = track.ahead(s * track.length, frente / E, 0, 0);
      const c = v.camera, x = q.x * E - Math.sin(h) * tras + Math.cos(h) * lado, z = q.z * E - Math.cos(h) * tras - Math.sin(h) * lado;
      // Uma volta do laço com a câmera nossa: troca o que desenha por último.
      return new Promise((ok) => {
        const antes = v.finish.render.bind(v.finish);
        let i = 0;
        v.finish.render = (dt) => {
          c.position.set(x, q.y * E + alto, z); c.lookAt(a.x * E, a.y * E + 1, a.z * E); c.updateMatrixWorld();
          antes(dt);
          if (++i === 30) ok(v.renderer.domElement.toDataURL('image/webp', 0.86));
        };
      });
    }, pt);
    writeFileSync(`${pasta}/${n}.webp`, Buffer.from(url.split(',')[1], 'base64'));
    await p.close();
  }
} finally { await b.close(); await srv.close(); }
