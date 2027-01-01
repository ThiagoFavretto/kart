import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

export const OUT = new URL('./out/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
mkdirSync(OUT, { recursive: true });
const SITE = 4173, ROOMS = 8787;
/** SITE_URL testa o endereço publicado em vez de subir o jogo aqui. */
export const URL_SITE = process.env.SITE_URL ?? `http://localhost:${SITE}/`;

/** Sobe o site já empacotado e o servidor de salas; devolve como encerrar só esses dois. */
export async function serve() {
  if (process.env.SITE_URL) return () => {};
  const run = (...a) => spawn(process.execPath, a, { stdio: 'ignore', env: { ...process.env, PORT: String(ROOMS) } });
  const kids = [run('node_modules/vite/bin/vite.js', 'preview', '--port', String(SITE), '--strictPort'), run('server/index.ts')];
  for (const port of [SITE, ROOMS]) {
    for (let i = 0; ; i++) {
      if (await fetch(`http://localhost:${port}/`).then((r) => r.ok, () => false)) break;
      if (i > 100) { kids.forEach((k) => k.kill()); throw new Error(`porta ${port} não respondeu`); }
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  return () => kids.forEach((k) => k.kill());
}
export const launch = () => chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });

export async function open(browser, path = '') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  await page.goto(URL_SITE + path);
  await page.waitForFunction(() => window.__kart);
  return { page, errors };
}
export const info = (page) => page.evaluate(() => {
  const { world: w, me: k } = window.__kart.race;
  return { t: w.t, ended: w.ended, x: k.x, z: k.z, speed: k.speed, prog: k.prog, place: k.place, coins: k.coins, drift: k.drift, charge: k.charge, boost: k.boost, held: k.held, finish: k.finish, slots: k.slots.map((s) => s && { ...s }), offroad: k.offroad };
});
