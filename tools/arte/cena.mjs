// Fotografa o jogo em pontos da pista. Uso: node tools/arte/cena.mjs pasta nome:fração:desvio:velocidade[:código] ...
// PISTA=1 no ambiente escolhe a pista pelo número.
// O código, opcional, roda com k = kart do jogador e w = mundo.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const [pasta, ...pontos] = process.argv.slice(2);
const srv = await createServer({ server: { port: 5198, hmr: false }, logLevel: 'error' });
await srv.listen();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on('pageerror', (e) => console.error(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error(m.text().slice(0, 1500)); });
  await p.addInitScript((n) => localStorage.setItem('kart', JSON.stringify({ track: n })), +(process.env.PISTA ?? 0));
  await p.goto(`http://localhost:${srv.config.server.port}/`);
  await p.waitForFunction(() => window.__kart, null, { timeout: 40000 });
  await p.waitForTimeout(600);
  await p.screenshot({ path: pasta + '/menu.png' });
  await p.click('#solo');
  await p.click('#race');
  await p.waitForFunction(() => !window.__kart.demo && window.__kart.race.world.t > -200);
  for (const ponto of pontos) {
    const [nome, s, d = '0', v = '7', ...cod] = ponto.split(':');
    if (s !== '') await p.evaluate(([s, d, speed, cod]) => {
      const { me: k, world: w } = window.__kart.race, q = w.track.place(s * w.track.length, d);
      Object.assign(k, { x: q.x, y: q.y, z: q.z, yaw: q.heading, dir: q.heading, speed, prog: s * w.track.length, stop: 0, safe: 0, drift: 0, charge: 0, boost: 0, respawn: 0 });
      k.glide = k.launched = false; k.grounded = true; w.track.project(q.x, q.z, q.i, k.track);
      if (cod) new Function('k', 'w', cod)(k, w);
    }, [+s, +d, +v, cod.join(':')]);
    await p.waitForTimeout(450);
    await p.screenshot({ path: `${pasta}/${nome}.png` });
  }
  console.log(JSON.stringify(await p.evaluate(async () => {
    const v = window.__kart.view, r = v.renderer; r.info.autoReset = false; r.info.reset();
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const q = { desenhos: r.info.render.calls, triangulos: r.info.render.triangles };
    const t = []; let a = performance.now(); for (let i = 0; i < 90; i++) { await new Promise((ok) => requestAnimationFrame(ok)); const n = performance.now(); t.push(n - a); a = n; }
    t.sort((x, y) => x - y); return { ...q, quadroMediano: t[45].toFixed(1), quadro95: t[85].toFixed(1), nivel: v.finish.nivel };
  })));
} finally { await b.close(); await srv.close(); }
