// Mede cada efeito sozinho: volume percebido, duração e parte áspera. Uso: node tools/som/efeitos.mjs [arquivo]
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const site = await createServer({ server: { port: 5198 }, logLevel: 'error' });
await site.listen();
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(String(e)));
  await page.goto('http://localhost:5198/atelie.html');
  const rows = await page.evaluate(async (file) => {
    document.addEventListener = () => {};
    const { Sound } = await import(`/src/audio/${file}`), old = Sound.prototype.startRace.length === 0, rows = [];
    const ev = (type, value = 0, item) => (s) => s.event({ type, value, item, kart: 0, x: 0, y: 0, z: 0 }, old ? 0 : { id: 0, x: 0, z: 0, yaw: 0, place: 1 });
    const list = {
      'contagem': (s) => s.beep(), 'já': ev('go'), 'volta': (s) => s.lap(false), 'última volta': (s) => s.lap(true), 'pulo': ev('hop'), 'faísca 1': ev('charge', 1), 'faísca 3': ev('charge', 3),
      'turbo 1': ev('boost', 1), 'turbo 3': ev('boost', 3), 'placa': ev('pad'), 'manobra': ev('trick'), 'moeda': ev('coin'), 'caixa': ev('box'), 'mordida': ev('bite'), 'estrela': ev('use', 0, 'star'),
      'onda': ev('use', 0, 'wave'), 'fogo': ev('use', 0, 'fire'), 'raio': ev('use', 0, 'storm'), 'foguete': ev('use', 0, 'rocket'), 'lula': ev('use', 0, 'squid'), 'tinta': ev('ink'), 'fantasma': ev('steal'), 'armar trio': ev('deploy'),
      'casco': ev('throw', 0, 'disc'), 'banana': ev('throw', 0, 'banana'), 'bumerangue': ev('throw', 0, 'boomerang'), 'bomba': ev('throw', 0, 'bomb'), 'pouso': ev('land'), 'golpe': ev('hit'), 'bloqueio': ev('block'), 'batida': ev('bump'),
      'queda': ev('fall'), 'afogou': ev('stall'), 'explosão': ev('explode'), 'chegada': ev('finish'), 'alarme vermelho': (s) => s.alarm('hunter', 1), 'alarme azul': (s) => s.alarm('blue', 1),
    };
    for (let i = 0; i < 6; i++) for (const l of ['lanca', 'acerta', 'apanha', 'turbo', 'manobra', 'passa', 'vence']) list[`voz ${i} ${l}`] = (s) => s.rec?.play(`voz${i}.${l}`, s.bus.vozes, 0.9);
    const R = 32000;
    for (const [name, play] of Object.entries(list)) {
      let ctx;
      window.AudioContext = function () { return (ctx = new OfflineAudioContext(1, R * 2, R)); };
      const s = new Sound();
      s.unlock();
      await s.rec?.ready;
      play(s);
      const d = (await ctx.startRendering()).getChannelData(0);
      let peak = 0, end = 0, best = 0, all = 0, rough = 0;
      for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); peak = Math.max(peak, a); if (a > 0.005) end = i; }
      const pass = async (type, f) => { const o = new OfflineAudioContext(1, d.length, R), b = new AudioBuffer({ length: d.length, sampleRate: R }); b.copyToChannel(d, 0); const q = new AudioBufferSourceNode(o, { buffer: b }), x = new BiquadFilterNode(o, { type, frequency: f }); q.connect(x).connect(o.destination); q.start(); return (await o.startRendering()).getChannelData(0); };
      const soft = await pass('highpass', 500), high = await pass('highpass', 2500);
      for (let i = 0; i < d.length; i++) { all += soft[i] ** 2; rough += high[i] ** 2; }
      for (let i = 0; i + 3200 < d.length; i += 800) { let e = 0; for (let j = 0; j < 3200; j++) e += soft[i + j] ** 2; best = Math.max(best, e / 3200); }
      rows.push([name, (10 * Math.log10(best + 1e-9)).toFixed(1), (end / R).toFixed(2), Math.round((100 * rough) / (all + 1e-9)), peak.toFixed(2)]);
    }
    return rows;
  }, process.argv[2] ?? 'sound.ts');
  console.log('som | volume dB | duração s | áspero % | pico\n' + rows.map((r) => r.join(' | ')).join('\n'));
} finally {
  await browser.close();
  await site.close();
}
