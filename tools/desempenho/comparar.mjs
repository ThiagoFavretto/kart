// Compara duas pastas de fotos de medir.mjs. Uso: node tools/desempenho/comparar.mjs ANTES DEPOIS [SAIDA.png com a pior de cada pista]
import { readdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const [a, b, saida] = process.argv.slice(2), nav = await chromium.launch({ channel: 'chrome' }), p = await nav.newPage({ viewport: { width: 1500, height: 900 } });
const url = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`, pior = new Map();
for (const f of readdirSync(a).filter((n) => /^p\d-\d\.png$/.test(n))) {
  const r = await p.evaluate(async ([x, y]) => {
    const le = async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); return c.getImageData(0, 0, i.width, i.height).data; };
    const [m, n] = [await le(x), await le(y)]; let soma = 0, muda = 0;
    for (let i = 0; i < m.length; i += 4) { const d = Math.max(Math.abs(m[i] - n[i]), Math.abs(m[i + 1] - n[i + 1]), Math.abs(m[i + 2] - n[i + 2])); soma += d; if (d > 24) muda++; }
    return { media: +(soma / (m.length / 4)).toFixed(2), muda: +((muda * 400) / m.length).toFixed(2) };
  }, [url(`${a}/${f}`), url(`${b}/${f}`)]);
  console.log(f, `diferença média ${r.media} de 255, pontos que mudam ${r.muda}%`);
  if (r.muda >= (pior.get(f[1])?.muda ?? -1)) pior.set(f[1], { f, ...r });
}
if (saida) {
  await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:1fr 1fr;gap:4px">${[...pior.values()].map(({ f }) => [a, b].map((d) => `<img style="width:100%" src="${url(`${d}/${f}`)}">`).join('')).join('')}`);
  await p.screenshot({ path: saida, fullPage: true });
}
await nav.close();
