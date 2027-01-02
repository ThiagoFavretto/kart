// Mede o jogo construído, sempre com a mesma corrida, quadro a quadro, para comparar versões.
// Uso: node tools/desempenho/medir.mjs DIST SAIDA.json [pistas=0,1,2,3,4] [cpu=1] [tela=1920x1080@1] [fotos=pasta] [nivel=0] [gpu=d3d11]
// gpuMin e cpuMin são o melhor quadro de cada ponto: servem mesmo com outro programa usando a placa.
// gpu=swiftshader desenha pelo processador: lento, mas não depende da placa nem de outros jogos abertos. Use tela=640x360@1 quadros=6.
// O relógio e o sorteio são fixos: duas versões com as mesmas regras dão as mesmas posições e as mesmas fotos.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { setPriority } from 'node:os';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright-core';

// Sem atrapalhar o que mais estiver aberto no computador.
setPriority(10);
const [dist, saida, ...resto] = process.argv.slice(2);
const o = { pistas: '0,1,2,3,4', cpu: '1', tela: '1920x1080@1', fotos: '', nivel: '0', gpu: 'd3d11', pontos: '8', quadros: '40', ...Object.fromEntries(resto.map((r) => r.split('='))) };
const [, w, h, dpr] = o.tela.match(/(\d+)x(\d+)@([\d.]+)/).map(Number);
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = createServer((q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  try { const d = readFileSync(join(dist, p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': TIPOS[extname(p === '/' ? '.html' : p) || '.html'] ?? 'application/octet-stream' }).end(d); } catch { r.writeHead(404).end(); }
}).listen(0);
const b = await chromium.launch({ channel: 'chrome', args: [`--use-angle=${o.gpu}`, '--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-swiftshader', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
const fim = [];
try {
  for (const pista of o.pistas.split(',').map(Number)) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }), p = await c.newPage();
    p.on('pageerror', (e) => console.error(String(e)));
    await p.addInitScript(({ pista, nivel }) => {
      localStorage.setItem('kart', JSON.stringify({ track: pista }));
      if (nivel) localStorage.setItem('kart-nivel', String(nivel));
      let s = 12345, agora = 1000, fila = [];
      Math.random = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x80000000; };
      window.__real = performance.now.bind(performance);
      performance.now = () => agora; Date.now = () => 1.7e12 + agora;
      window.requestAnimationFrame = (f) => { fila.push(f); return 1; };
      window.__tic = (ms = 1000 / 60 + 1e-6) => { agora += ms; const l = fila; fila = []; for (const f of l) f(agora); };
      window.__semente = (n) => { s = n; };
    }, { pista, nivel: +o.nivel });
    await p.goto(`http://localhost:${srv.address().port}/`);
    await p.waitForFunction(() => window.__kart, null, { timeout: 60000, polling: 50 });
    const cdp = await c.newCDPSession(p);
    const carga = await p.evaluate((nivel) => {
      const t = __real(); __tic(); __semente(99); document.getElementById('solo').click(); document.getElementById('race')?.click();
      const k = window.__kart; k.race.me.control = 'bot';
      if (nivel && k.view.finish.nivel !== nivel) { k.view.finish.nivel = nivel; dispatchEvent(new Event('resize')); }
      return __real() - t;
    }, +o.nivel);
    await p.waitForFunction(() => window.__kart.view.pronto !== false, null, { polling: 20, timeout: 60000 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: +o.cpu });
    const r = { pista, carga: +carga.toFixed(0), cpu: [], gpu: [], passo: [], desenhos: [], triangulos: [], marca: '' }, marca = createHash('sha1');
    for (let i = 0; i < +o.pontos; i++) {
      const q = await p.evaluate(async ({ i, quadros, soft }) => {
        const k = window.__kart, { view } = k, gl = view.renderer.getContext(), ext = (soft ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2')), pixel = new Uint8Array(4), inf = view.renderer.info;
        const dorme = () => new Promise((ok) => { const m = new MessageChannel(); m.port1.onmessage = ok; m.port2.postMessage(0); });
        const passos = i ? 12 * 60 : 200, t0 = __real();
        for (let n = 0; n < passos; n++) k.step();
        const passo = (__real() - t0) / passos;
        for (let n = 0; n < (soft ? 3 : 20); n++) { __tic(); await dorme(); }
        const cpu = [], gpu = [], espera = []; inf.autoReset = false; inf.reset();
        for (let n = 0; n < quadros; n++) {
          const z = ext && gl.createQuery(); if (z) gl.beginQuery(ext.TIME_ELAPSED_EXT, z);
          const a = __real(); __tic(); if (soft) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); cpu.push(__real() - a);
          if (z) { gl.endQuery(ext.TIME_ELAPSED_EXT); gl.flush(); let v = 0; while (!gl.getQueryParameter(z, gl.QUERY_RESULT_AVAILABLE) && v++ < 20000) await dorme(); gpu.push(gl.getQueryParameter(z, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(z); } else await dorme();
        }
        const d = inf.render.calls / quadros, t = inf.render.triangles / quadros; inf.autoReset = true;
        const e = k.race.world.karts.map((q) => [q.x, q.y, q.z, q.yaw, q.speed, q.coins, q.place].map((v) => v.toFixed(4)).join()).join('|');
        return { cpu, gpu, passo, d, t, e, png: view.renderer.domElement.toDataURL('image/png') };
      }, { i, quadros: +o.quadros, soft: o.gpu === 'swiftshader' });
      marca.update(q.e); r.cpu.push(...q.cpu); r.gpu.push(...q.gpu); (r.limpo ??= []).push(Math.min(...q.gpu, 1e9)); (r.cpuLimpo ??= []).push(Math.min(...q.cpu)); r.passo.push(q.passo); r.desenhos.push(Math.round(q.d)); r.triangulos.push(Math.round(q.t));
      if (o.fotos) {
        // Desenha de novo sem avançar o tempo, para a foto sair do mesmo instante em toda versão.
        mkdirSync(o.fotos, { recursive: true });
        const png = await p.evaluate(() => { __semente(7); __tic(0.001); return window.__kart.view.renderer.domElement.toDataURL('image/png'); });
        writeFileSync(join(o.fotos, `p${pista}-${i}.png`), Buffer.from(png.split(',')[1], 'base64'));
        if (i === 3) await p.screenshot({ path: join(o.fotos, `p${pista}-tela.png`) });
      }
    }
    r.marca = marca.digest('hex').slice(0, 10);
    const med = (v, f = 0.5) => +([...v].sort((x, y) => x - y)[Math.floor(v.length * f)] ?? 0).toFixed(2), media = (v) => Math.round(v.reduce((x, y) => x + y, 0) / v.length);
    const linha = { pista, cpu: med(r.cpu), cpu95: med(r.cpu, 0.95), gpu: med(r.gpu), cpuMin: +(r.cpuLimpo.reduce((x, y) => x + y, 0) / r.cpuLimpo.length).toFixed(2), gpuMin: +(r.limpo.reduce((x, y) => x + y, 0) / r.limpo.length).toFixed(2), passo: med(r.passo), desenhos: media(r.desenhos), triangulos: media(r.triangulos), carga: r.carga, marca: r.marca };
    console.log(JSON.stringify(linha)); fim.push(linha);
    await c.close();
  }
  writeFileSync(saida, JSON.stringify({ o, fim }, null, 1));
} finally { await b.close(); srv.close(); }
