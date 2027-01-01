// Mede uma pista sem abrir o jogo: node tools/pista/medir.ts [número da pista] [semente]
import { TRACKS } from '../../src/sim/pistas/index.ts';
import { Track } from '../../src/sim/track.ts';
import { World } from '../../src/sim/world.ts';

const track = new Track(TRACKS[Number(process.argv[2] ?? 1)]!);
const w = new World(track, Array.from({ length: 12 }, (_, i) => ({ name: `k${i}`, driver: i % 6, control: 'bot' as const })), Number(process.argv[3] ?? 7), { level: 1 });
const inclina = track.samples.map((s, i) => (s.air ? 0 : (track.at(i + 1).y - s.y) / track.step));
console.log(`${track.name}: ${Math.round(track.length)} unidades, subida máx ${(Math.max(...inclina) * 100).toFixed(0)}%, descida ${(Math.min(...inclina) * 100).toFixed(0)}%, desvios ${track.lanes.slice(1).map((l) => `${Math.round(l.s0)}–${Math.round(l.s1)} (${Math.round((l.samples.length - 1) * l.step)})`).join(', ')}`);
console.log(`raio mínimo: ${track.lanes.map((l) => Math.round(1 / Math.max(...l.samples.map((s) => Math.abs(s.curve))))).join(', ')}`);
const conta: Record<string, number> = {}, quedas: string[] = [], voo = w.karts.map(() => 0), lados = new Set<string>(), golpes: Record<string, number> = {};
while (!w.ended && w.t < 60 * 60 * 8) {
  w.step();
  for (const k of w.karts) { if (k.glide) voo[k.id]!++; if (k.track.b) lados.add(`${k.track.b}:${k.id}`); }
  for (const e of w.events) { if (e.type === 'hit' && e.value === -1) golpes[e.hit!] = (golpes[e.hit!] ?? 0) + 1; conta[e.type] = (conta[e.type] ?? 0) + 1; if (e.type === 'fall') quedas.push(`k${e.kart}@${(w.karts[e.kart]!.track.s / track.length).toFixed(3)}`); }
  w.events.length = 0;
}
console.log('chegada (s):', w.karts.map((k) => (k.finish === null ? '-' : (k.finish / 60).toFixed(1))).join(' '), '| volta média', (Math.min(...w.karts.map((k) => k.finish ?? 1e9)) / 60 / track.laps).toFixed(1));
console.log('voo por volta (s):', (voo.reduce((a, b) => a + b) / 60 / 12 / track.laps).toFixed(1), '| karts em cada desvio:', track.lanes.slice(1).map((_, i) => [...lados].filter((q) => q.startsWith(`${i + 1}:`)).length).join(', '));
console.log('eventos:', JSON.stringify(conta));
console.log('golpes dos perigos:', JSON.stringify(golpes));
console.log('quedas:', quedas.slice(0, 30).join(' '));
