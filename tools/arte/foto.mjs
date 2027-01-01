// Fotografa o ateliê. Uso: node tools/arte/foto.mjs saida.png "m=piloto0&v=frente,costas" [largura] [altura]
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const fotos = process.argv.slice(2).join(' ').split(' -- ').map((s) => s.split(' '));
const srv = await createServer({ server: { port: 5199, hmr: false }, logLevel: 'error' });
await srv.listen();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  await Promise.all(fotos.map(async ([saida, busca, w = 1600, h = 900]) => {
    const p = await b.newPage({ viewport: { width: +w, height: +h } });
    p.on('pageerror', (e) => console.error(String(e))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error(m.text()); });
    await p.goto(`http://localhost:${srv.config.server.port}/atelie.html?${busca}`);
    await p.waitForFunction(() => document.title === 'pronto', null, { timeout: 40000 });
    await p.screenshot({ path: saida });
  }));
} finally { await b.close(); await srv.close(); }
