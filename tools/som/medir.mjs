// Toca uma corrida inteira fora do tempo real e mede o som. Uso: npm run som [arquivo de som em src/audio]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const file = process.argv[2] ?? 'sound.ts', OUT = 'tests/e2e/out/';
mkdirSync(OUT, { recursive: true });
const site = await createServer({ server: { port: 5199 }, logLevel: 'error' });
await site.listen();
const browser = await chromium.launch({ channel: 'chrome' });
try {
  await Promise.all(['motor', 'tudo', 'musica'].map(async (mode) => {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log(String(e)));
    await page.goto('http://localhost:5199/atelie.html');
    const r = await page.evaluate(async ([file, mode]) => {
      const { Sound } = await import(`/src/audio/${file}`);
      const { World } = await import('/src/sim/world.ts');
      const { Track } = await import('/src/sim/track.ts'), { SUNFLOWER } = await import('/src/sim/pistas/index.ts');
      const RATE = 32000, track = new Track(SUNFLOWER);
      const w = new World(track, Array.from({ length: 12 }, (_, i) => ({ name: '', driver: i % 6, control: 'bot' })), 7, { level: 1 });
      const me = w.karts[2];
      let ctx;
      // A troca de aba não existe fora do tempo real.
      document.addEventListener = () => {};
      window.AudioContext = function () { return (ctx = new OfflineAudioContext(1, RATE * 140, RATE)); };
      const sound = new Sound();
      sound.unlock();
      await sound.rec?.ready;
      const old = sound.startRace.length === 0;
      if (mode === 'musica') { if (old) return null; sound.setVolume('motor', 0); }
      old ? sound.startRace() : sound.startRace(me);
      const count = {};
      let alarm = 0, lap = 1;
      const step = () => {
        w.step();
        for (const e of w.events) {
          if (e.kart === me.id) count[e.type] = (count[e.type] ?? 0) + 1;
          if (mode === 'tudo' || (mode === 'musica' && e.type === 'go')) sound.event(e, old ? me.id : me, w.karts);
        }
        w.events.length = 0;
        if (mode === 'tudo') {
          if (w.t <= 0 && w.t >= -180 && w.t % 60 === 0) sound.beep();
          const near = me.finish === null && w.threats(me)[0];
          if (!near) alarm = 0;
          else if (--alarm <= 0) { sound.alarm(near.kind, 1 - Math.min(1, near.gap / 1500)); alarm = Math.max(14, Math.min(48, near.gap / 22)); }
          const l = Math.floor(me.prog / track.length) + 1;
          if (l > lap && l <= 3) { lap = l; sound.lap(l === 3); }
        }
        sound.update(me, w, false);
      };
      let end = 0;
      const tick = (i) => {
        step();
        if (me.finish !== null && !end) end = i / 60;
        if (i < 139 * 60) ctx.suspend((i + 1) / 60).then(() => { tick(i + 1); ctx.resume(); });
      };
      tick(0);
      const d = (await ctx.startRendering()).getChannelData(0);
      // Espectro por janela, com a curva de sensibilidade do ouvido (ponderação A).
      const N = 2048, rows = [], re = new Float64Array(N), im = new Float64Array(N);
      const A = (f) => { const q = f * f; return (12194 ** 2 * q * q) / ((q + 20.6 ** 2) * Math.sqrt((q + 107.7 ** 2) * (q + 737.9 ** 2)) * (q + 12194 ** 2)) * 1.2589; };
      const fft = () => {
        for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
        for (let L = 2; L <= N; L <<= 1) for (let i = 0; i < N; i += L) for (let k = 0; k < L / 2; k++) {
          const a = (-2 * Math.PI * k) / L, c = Math.cos(a), s = Math.sin(a), p = i + k, q = p + L / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c;
          re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y;
        }
      };
      const last = Math.floor((end || 130) * RATE);
      let peak = 0;
      for (let i = 0; i < last; i++) peak = Math.max(peak, Math.abs(d[i]));
      for (let p = 3 * RATE; p + N < last; p += RATE / 8) {
        for (let i = 0; i < N; i++) { re[i] = d[p + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); im[i] = 0; }
        fft();
        const s = new Float64Array(N / 2);
        for (let k = 1; k < N / 2; k++) s[k] = (re[k] ** 2 + im[k] ** 2) * A((k * RATE) / N) ** 2 / (N * N) * 10.67;
        rows.push(s);
      }
      const db = (x) => 10 * Math.log10(x + 1e-12), sum = (s, a, b) => { let t = 0; for (let k = Math.round((a * N) / RATE); k < (b * N) / RATE && k < N / 2; k++) t += s[k]; return t; };
      const loud = rows.map((s) => db(sum(s, 20, 16000))), sorted = [...loud].sort((a, b) => a - b), q = (p) => +sorted[Math.floor(sorted.length * p)].toFixed(1);
      const centre = rows.map((s) => { let a = 0, b = 0; for (let k = 1; k < N / 2; k++) { a += s[k] * k; b += s[k]; } return (a / b) * (RATE / N); }).sort((a, b) => a - b);
      let same = 0;
      for (let i = 8; i < rows.length; i++) { let ab = 0, a = 0, b = 0; for (let k = 2; k < 400; k++) { const x = Math.sqrt(rows[i][k]), y = Math.sqrt(rows[i - 8][k]); ab += x * y; a += x * x; b += y * y; } same += ab / Math.sqrt(a * b + 1e-30); }
      const total = rows.reduce((t, s) => t + sum(s, 20, 16000), 0);
      // Imagem: tempo na horizontal, 40 Hz a 8 kHz na vertical.
      const cv = Object.assign(document.createElement('canvas'), { width: rows.length, height: 220 }), g = cv.getContext('2d'), px = g.createImageData(cv.width, 220);
      rows.forEach((s, x) => { for (let y = 0; y < 220; y++) { const f = 40 * 200 ** (1 - y / 219), v = Math.max(0, Math.min(1, (db(s[Math.max(1, Math.round((f * N) / RATE))]) + 85) / 60)), o = (y * cv.width + x) * 4; px.data.set([255 * Math.min(1, v * 1.8), 255 * Math.max(0, v * 1.8 - 0.8), 120 * v, 255], o); } });
      g.putImageData(px, 0, 0);
      const pcm = new Int16Array(last);
      for (let i = 0; i < last; i++) pcm[i] = Math.max(-1, Math.min(1, d[i])) * 32767;
      let bin = ''; const u = new Uint8Array(pcm.buffer);
      for (let i = 0; i < u.length; i += 32768) bin += String.fromCharCode(...u.subarray(i, i + 32768));
      return {
        medidas: { segundos: +(end || 0).toFixed(1), pico: +peak.toFixed(2), volumeBaixo: q(0.1), volumeMediano: q(0.5), volumeAlto: q(0.9), centroHz: Math.round(centre[centre.length >> 1]), asperoPct: +((100 * rows.reduce((t, s) => t + sum(s, 1500, 6000), 0)) / total).toFixed(1), igualA1s: +(same / (rows.length - 8)).toFixed(3) },
        count, png: cv.toDataURL().split(',')[1], wav: btoa(bin),
      };
    }, [file, mode]);
    await page.close();
    if (!r) return;
    console.log(mode, JSON.stringify(r.medidas), mode === 'tudo' ? JSON.stringify(r.count) : '');
    const name = `${OUT}som-${file.replace('.ts', '')}-${mode}`, pcm = Buffer.from(r.wav, 'base64'), h = Buffer.alloc(44);
    writeFileSync(`${name}.png`, Buffer.from(r.png, 'base64'));
    h.write('RIFF'); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
    h.writeUInt32LE(32000, 24); h.writeUInt32LE(64000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    writeFileSync(`${name}.wav`, Buffer.concat([h, pcm]));
  }));
} finally {
  await browser.close();
  await site.close();
}
