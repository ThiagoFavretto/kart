// Junta as gravações livres de docs/licencas.md em src/audio/gravacoes.ogg e o índice em gravacoes.json.
// Uso: node tools/som/gravacoes.mjs PASTA (uma subpasta por pacote: agua, bang, bicho, car, gritos, robo, sfx1, sfx2, vozf, vozm e baixados, com kart.mp3).
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const R = 48000, root = process.argv[2];
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = new Map(walk(root).map((p) => {
  const rel = p.slice(root.length + 1).replaceAll('\\', '/'), type = /Type (\d)/.exec(rel)?.[1] ?? '';
  return [`${rel.split('/')[0]}${type}/${basename(rel).replace(/\.\w+$/, '').replace('sfx100v2_', '')}`, p];
}));

/** Lê, corta o silêncio, muda a altura (v) e filtra. [de, ate] em segundos da gravação. */
function read(name, { v = 1, hp = 30, lp = 15000, de, ate, extra = '' } = {}) {
  const f = files.get(name);
  if (!f) throw new Error(`sem gravação: ${name}`);
  const cut = de === undefined ? [] : ['-ss', String(de), '-t', String(ate - de)];
  const b = execFileSync('ffmpeg', ['-v', 'error', ...cut, '-i', f, '-ac', '1', '-af', `aresample=${R},asetrate=${Math.round(R * v)},aresample=${R},highpass=f=${hp},lowpass=f=${lp}${extra}`, '-f', 'f32le', '-'], { maxBuffer: 1e9 });
  const d = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  if (de !== undefined) return d;
  let pk = 0;
  for (const x of d) pk = Math.max(pk, Math.abs(x));
  const a = Math.max(0, d.findIndex((x) => Math.abs(x) > pk * 0.03) - 96);
  let z = d.length - 1;
  while (z > a && Math.abs(d[z]) < pk * 0.012) z--;
  return d.slice(a, z);
}
/** Volume pela janela de 100 ms mais forte, ouvida sem o grave que caixa pequena não toca; picos acima de 0,9 são arredondados, não cortados. */
function level(d, db) {
  const n = Math.min(d.length, R / 10);
  const h = new Float32Array(d.length), q = Math.exp((-2 * Math.PI * 450) / R);
  for (let i = 1; i < d.length; i++) h[i] = q * (h[i - 1] + d[i] - d[i - 1]);
  let e = 0, best = 0;
  for (let i = 0; i < d.length; i++) { e += h[i] ** 2; if (i >= n) e -= h[i - n] ** 2; if (i >= n - 1) best = Math.max(best, e); }
  const g = 10 ** (db / 20) / Math.sqrt(best / n + 1e-12);
  return d.map((x) => { const y = x * g, a = Math.abs(y); return a < 0.7 ? y : Math.sign(y) * (0.7 + 0.2 * Math.tanh((a - 0.7) / 0.2)); });
}
const fade = (d, out = 0.02) => { const a = 48, z = Math.min(d.length >> 1, out * R); for (let i = 0; i < a; i++) d[i] *= i / a; for (let i = 0; i < z; i++) d[d.length - 1 - i] *= i / z; return d; };
/** Camadas: [nome, opções com vol em dB e em = atraso em segundos]. */
function mix(layers) {
  const parts = layers.map(([n, o = {}]) => ({ d: level(read(n, o), o.vol ?? 0), at: Math.round((o.em ?? 0) * R) }));
  const out = new Float32Array(Math.max(...parts.map((p) => p.at + p.d.length)));
  for (const p of parts) p.d.forEach((x, i) => { out[p.at + i] += x * 0.3; });
  return out;
}
/** Emenda o fim no começo com mistura de x segundos: o laço não estala nem marca o passo. */
function loop(d, x) {
  const n = Math.round(x * R), out = d.slice(0, d.length - n);
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI / 2; out[i] = d[i] * Math.sin(t) + d[d.length - n + i] * Math.cos(t); }
  return out;
}
const join2 = (list, x) => list.reduce((a, b) => { const n = Math.round(x * R), out = new Float32Array(a.length + b.length - n); out.set(a); for (let i = 0; i < b.length; i++) { const t = Math.min(1, i / n), j = a.length - n + i; out[j] = (i < n ? out[j] * Math.cos((t * Math.PI) / 2) : 0) + b[i] * Math.sin((t * Math.PI) / 2); } return out; });

/** Efeitos: cada lista é uma variação. */
const E = {
  motor: { laco: () => loop(read('car/Car_Engine_Loop', { de: 0, ate: 2.95, lp: 7000 }), 0.35), db: -16 },
  pneu: { laco: () => loop(join2([[17.1, 18.4], [27.15, 28.3], [40.6, 41.9]].map(([de, ate]) => level(read('baixados/kart', { de, ate, hp: 1900, lp: 5200, v: 0.62 }), -18)), 0.3), 0.3), db: -18 },
  giro: { laco: () => loop(read('sfx2/loop_machine_04', { de: 0, ate: 4.5, hp: 250, lp: 5000, v: 1.25 }), 0.4), db: -18 },
  zumbido: { laco: () => loop(read('sfx2/loop_machine_03', { de: 0, ate: 1.84, lp: 5000, v: 2 }), 0.15), db: -18 },
  pavio: { laco: () => loop(read('bang/fw_loop', { de: 1, ate: 6, hp: 1500 }), 0.4), db: -19 },
  chama: { laco: () => loop(read('bang/fw_loop', { de: 7, ate: 12, lp: 1800, v: 0.7 }), 0.4), db: -18 },
  explosao: [[['bang/cannon_02', { v: 0.8 }], ['bang/bang_03', { v: 0.7, lp: 900 }], ['sfx2/thunder_01', { vol: -9, lp: 500 }]], [['bang/bang_01', { v: 0.75 }], ['bang/bang_03', { v: 0.62, lp: 900 }], ['bang/fw_06', { vol: -5, em: 0.06 }]]],
  golpe: [[['sfx1/slam_02'], ['sfx1/metal_09', { lp: 5000, vol: -4 }]], [['sfx1/slam_06'], ['sfx1/metal_10', { lp: 5000, vol: -3 }]], [['sfx1/hit_03', { v: 0.8 }], ['sfx1/slam_04'], ['sfx2/metal_hit_01', { vol: -5 }]]],
  batida: [[['car/Car_Hood_Close', { v: 0.9 }]], [['sfx1/slam_03']], [['car/Car_Door_Close']]],
  pouso: [[['sfx1/slam_05', { v: 0.8, lp: 2500 }]], [['sfx2/wood_hit_02', { v: 0.7 }], ['sfx1/metal_04', { lp: 5000, vol: -8 }]]],
  lanca: [[['sfx2/air_03', { lp: 1900, v: 0.55 }]], [['sfx2/air_03', { lp: 1900, v: 0.65 }]], [['sfx2/air_03', { lp: 1900, v: 0.48 }]]],
  casco: [[['sfx2/air_03', { lp: 1900, v: 0.6 }], ['sfx1/metal_06', { lp: 5000, v: 1.2, vol: -5, em: 0.05 }]], [['sfx2/air_03', { lp: 1900, v: 0.5 }], ['sfx1/metal_03', { lp: 5000, v: 1.3, vol: -5, em: 0.05 }]]],
  oleo: [[['agua/slime_09'], ['sfx1/plop_02', { v: 0.6, vol: -6 }]], [['agua/slime_15']]],
  bumerangue: [[['sfx2/air_03', { lp: 1900, v: 0.6 }], ['sfx2/air_03', { lp: 1900, v: 0.7, em: 0.2, vol: -3 }], ['sfx2/air_03', { lp: 1900, v: 0.8, em: 0.38, vol: -6 }]]],
  fogo: [[['bang/fw_05', { lp: 5000 }], ['bang/fw_loop', { de: 2, ate: 2.5, vol: -6 }]], [['bang/fw_01', { v: 0.85 }]]],
  onda: [[['car/Car_Horn', { v: 0.62 }], ['bang/bang_07', { v: 0.6 }]]],
  raio: [[['sfx2/thunder_01', { de: 0.1, ate: 3.2 }], ['bang/bang_06', { vol: -2 }], ['bang/fw_02', { vol: -8 }]]],
  turbo: [[['sfx2/air_02', { lp: 1900, v: 0.6 }], ['bang/bang_10', { v: 0.8, vol: -2 }]], [['sfx2/air_02', { lp: 1900, v: 0.7 }], ['bang/shot_01', { v: 0.7, vol: -2 }]]],
  foguete: [[['bang/fw_02', { v: 0.7 }], ['sfx2/air_02', { lp: 1900, v: 0.5 }], ['bang/cannon_01', { vol: -2 }]]],
  estrela: [[['sfx1/bell_01', { lp: 6000, vol: -2 }], ['sfx2/air_02', { lp: 1900, v: 0.8, vol: -8 }], ['sfx1/bell_03', { lp: 6000, vol: -6, em: 0.1 }]]],
  mordida: [[['bicho/eat_02', { v: 0.8 }], ['sfx1/slam_05', { vol: -6 }]], [['bicho/eat_04', { v: 0.7 }], ['sfx1/slam_04', { vol: -6 }]]],
  tinta: [[['agua/slime_16', { v: 0.7 }], ['agua/splash_04', { em: 0.05 }]], [['agua/slime_15', { v: 0.7 }], ['agua/splash_08', { em: 0.04 }]]],
  fantasma: [[['bicho/ooh', { v: 0.5 }], ['bicho/breath', { v: 0.6, vol: -4, em: 0.1 }]], [['bicho/weird_02', { v: 0.5 }], ['bicho/breath', { v: 0.5, vol: -4 }]]],
  arma: [[['sfx2/air_03', { lp: 1900, v: 0.7, vol: -2 }], ['sfx2/metal_02', { lp: 5000, em: 0.06 }], ['sfx2/metal_05', { lp: 5000, em: 0.15, vol: -2 }], ['sfx2/metal_03', { lp: 5000, em: 0.24, vol: -3 }]]],
  bloqueio: [[['sfx1/metal_09', { lp: 5000, lp: 5000 }], ['sfx1/metal_02', { lp: 5000, vol: -6 }]], [['sfx1/metal_08', { lp: 5000, lp: 5000 }], ['sfx2/metal_06', { lp: 5000, vol: -8 }]]],
  caixa: [[['sfx2/glass_05', { lp: 6500 }]], [['sfx2/glass_06', { lp: 6500 }], ['sfx1/glass_01', { vol: -5 }]], [['sfx2/glass_02', { lp: 6500 }]]],
  agua: [[['agua/splash_04']], [['agua/splash_08'], ['agua/splash_02', { vol: -4 }]], [['agua/splash_11']]],
  festa: [[['bang/fw_03'], ['bang/fw_04', { em: 0.5 }], ['bang/fw_06', { em: 1.1, vol: -3 }]]],
};
/** Seis pilotos; a ordem é a de DRIVERS. Cada situação tem pelo menos duas falas. */
const V = [
  { o: { v: 1.12 }, lanca: 'vozf3/attack1 vozf3/attack2 vozf3/attack3', acerta: 'vozf3/healed1 vozf3/healed3', apanha: 'vozf3/damaged1 vozf3/damaged2 vozf3/damaged3', turbo: 'vozf3/jump2 vozf3/jump3', manobra: 'vozf3/jump1 vozf3/jump3', passa: 'vozf3/healed3 vozf3/healed2', vence: 'vozf3/healed2 vozf3/healed1' },
  { o: { v: 0.84 }, lanca: 'vozm/attack1 vozm/attack5 vozm/attack8', acerta: 'vozm/yes0 vozm/attackbig4', apanha: 'vozm/hurt0 vozm/hurt1 vozm/hurt5', turbo: 'vozm/attackbig3 vozm/attack7', manobra: 'vozm/jump0 vozm/jump1', passa: 'vozm/yes1 vozm/greet0', vence: 'vozm/victory0 vozm/victory1' },
  { o: { v: 0.95 }, lanca: 'vozf1/attack1 vozf1/attack2 vozf1/attack3', acerta: 'vozf1/healed2 vozf1/healed1', apanha: 'vozf1/damaged1 vozf1/damaged2 vozf1/damaged3', turbo: 'vozf1/jump1 vozf1/jump2', manobra: 'vozf1/jump3 vozf1/jump2', passa: 'vozf1/healed1 vozf1/healed3', vence: 'vozf1/healed2 vozf1/healed3' },
  { o: { v: 1.08, extra: ',aecho=0.8:0.6:9|17:0.4|0.25' }, lanca: 'robo/TargetAcquired robo/TargetFound', acerta: 'robo/TargetDown robo/OneMoreDown robo/TargetNeutralized', apanha: 'robo/Ouch robo/ThatHurt', turbo: 'bicho/misc_08 bicho/cute_01', manobra: 'bicho/cute_05 bicho/cute_09', passa: 'robo/TargetOutOfSight robo/WhereDidYouGo', vence: 'robo/MissionObjectiveSet robo/TargetNeutralized' },
  { o: { v: 1.06 }, lanca: 'gritos/1yell1 gritos/1yell9 gritos/3yell3', acerta: 'gritos/2yell7 gritos/1yell4', apanha: 'gritos/3grunt1 gritos/3grunt5 gritos/3yell8', turbo: 'gritos/yell12 gritos/3yell4', manobra: 'gritos/1yell7 gritos/1yell16', passa: 'gritos/yell13 gritos/2yell1', vence: 'gritos/yell4 gritos/2yell11' },
  { o: { v: 0.84, hp: 190 }, lanca: 'bicho/troll_02 bicho/monster_03 bicho/grunt_03', acerta: 'bicho/monster_06 bicho/troll_01', apanha: 'bicho/hurt_04 bicho/hurt_05 bicho/troll_03', turbo: 'bicho/roar_02 bicho/grunt_01', manobra: 'bicho/grunt_02 bicho/ooh', passa: 'bicho/troll_03 bicho/grunt_01', vence: 'bicho/monster_07 bicho/monster_06' },
];

const index = {}, parts = [], used = new Set(), cache = new Map();
let at = 0;
const put = (d) => {
  const s = [+(at / R).toFixed(5), +(d.length / R).toFixed(5)];
  parts.push(d, new Float32Array(R * 0.05));
  at += d.length + R * 0.05;
  return s;
};
for (const [k, v] of Object.entries(E)) {
  if (v.laco) { const d = level(v.laco(), v.db); index[k] = [put(d)]; continue; }
  index[k] = v.map((l) => { l.forEach(([n]) => used.add(n)); return put(fade(level(mix(l), -15), 0.04)); });
}
V.forEach((p, i) => {
  const { o, ...sit } = p;
  for (const [s, list] of Object.entries(sit)) index[`voz${i}.${s}`] = list.split(' ').map((n) => {
    used.add(n);
    const key = `${i}${n}`;
    if (!cache.has(key)) cache.set(key, put(fade(level(read(n, { hp: 90, ...o, extra: `,acompressor=threshold=0.1:ratio=3:attack=4:release=80${o.extra ?? ''}` }), -12))));
    return cache.get(key);
  });
});
const all = new Float32Array(at);
let p = 0;
for (const d of parts) { all.set(d, p); p += d.length; }
const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(R), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '80k', '-map_metadata', '-1', 'src/audio/gravacoes.ogg'], { input: Buffer.from(all.buffer), maxBuffer: 1e9 });
if (r.status) throw new Error(String(r.stderr));
writeFileSync('src/audio/gravacoes.json', `${JSON.stringify(index).replaceAll('"],', '"],\n').replaceAll(']],', ']],\n')}\n`);
console.log(`${(at / R).toFixed(1)} s, ${(statSync('src/audio/gravacoes.ogg').size / 1024).toFixed(0)} KB, ${used.size} gravações`);
for (const [k, l] of Object.entries(index)) if (l.some(([, d]) => d < 0.06)) console.log('curta demais', k, l);
