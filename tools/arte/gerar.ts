/** Gera src/render/art/modelos.bin. Uso: npm run arte, ou npm run arte -- piloto2 item para refazer só alguns. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { type Malha, malha } from './malha.ts';
import { canion } from './modelos/canion.ts';
import { cenario } from './modelos/cenario.ts';
import { asas } from './modelos/asas.ts';
import { carros, rodas } from './modelos/karts.ts';
import { itens } from './modelos/itens.ts';
import { perigos } from './modelos/perigos.ts';
import { pilotos } from './modelos/pilotos.ts';
import type { Modelo } from './sdf.ts';

const MODELOS: Record<string, Modelo> = { ...pilotos(), ...carros(), ...rodas(), ...asas(), ...itens(), ...cenario(), ...canion(), ...perigos() };
const SAIDA = new URL('../../src/render/art/modelos.bin', import.meta.url);

/** Por nó: posição quantizada em 16 bits, normal em 8, cor linear em 16, material em 8, índices perto e longe. */
interface No { v: number; i: number; l: number; min: number[]; tam: number[]; em: number }
type Indice = Record<string, Record<string, No>>;

function grava(m: Malha): { no: Omit<No, 'em'>; bytes: Buffer } {
  const v = m.pos.length / 3, min = [0, 1, 2].map((a) => menor(m.pos, a)), tam = [0, 1, 2].map((a) => -menor(m.pos.map((p) => -p), a) - min[a]! || 1e-6);
  const pos = new Uint16Array(v * 3).map((_, i) => Math.round(((m.pos[i]! - min[i % 3]!) / tam[i % 3]!) * 65535));
  const nor = new Int8Array(v * 3).map((_, i) => Math.round(m.nor[i]! * 127));
  const cor = new Uint16Array(v * 3).map((_, i) => Math.round(m.cor[i]! * 65535));
  const mat = new Uint8Array(v * 4).map((_, i) => Math.round(m.mat[i]! * 255));
  const buf = [pos, cor, new Uint16Array(m.idx), new Uint16Array(m.longe), mat, nor].map((a) => Buffer.from(a.buffer));
  let bytes = Buffer.concat(buf);
  if (bytes.length % 4) bytes = Buffer.concat([bytes, Buffer.alloc(4 - (bytes.length % 4))]);
  return { no: { v, i: m.idx.length, l: m.longe.length, min, tam }, bytes };
}
const menor = (p: number[], a: number) => { let m = Infinity; for (let i = a; i < p.length; i += 3) if (p[i]! < m) m = p[i]!; return m; };

if (!isMainThread) {
  const [nome, no] = workerData as [string, string];
  const modelo = MODELOS[nome]!, kart = /^(piloto|carro|roda\d|asa\d)/.test(nome);
  const grande = nome.startsWith('c_');
  // No kart, a cabeça não escurece o corpo porque gira separada.
  malha(modelo[no]!, [], { alcance: grande ? 24 : 2.2, chao: kart ? no === 'corpo' || nome.startsWith('carro') : nome.startsWith('c_') && nome !== 'c_nuvem' && nome !== 'c_balao', oclusao: grande ? 1.4 : 0.3, longe: kart ? 7 : 5 }).then((m) => {
    if (m.pos.length / 3 > 65535) throw new Error(`${nome}.${no}: vértices demais`);
    parentPort!.postMessage(grava(m));
  });
} else {
  const so = process.argv.slice(2);
  const antigo = so.length && existsSync(SAIDA) ? le() : {};
  const fila = Object.entries(MODELOS).flatMap(([n, m]) => Object.keys(m).map((no) => [n, no] as [string, string])).filter(([n]) => !antigo[n] || !so.length || so.some((s) => n.startsWith(s)));
  const novos = new Map<string, { no: Omit<No, 'em'>; bytes: Buffer }>();
  const t0 = performance.now();
  const trabalha = async () => {
    for (let t = fila.shift(); t; t = fila.shift()) {
      const tarefa = t;
      novos.set(tarefa.join('.'), await new Promise((ok, erro) => {
        const w = new Worker(new URL(import.meta.url), { workerData: tarefa });
        w.once('message', (r: { no: Omit<No, 'em'>; bytes: Uint8Array }) => ok({ no: r.no, bytes: Buffer.from(r.bytes) })).once('error', erro);
      }));
      const r = novos.get(tarefa.join('.'))!;
      console.log(tarefa.join('.').padEnd(22), `${(r.no.i / 3) | 0} triângulos, ${(r.no.l / 3) | 0} de longe, ${(r.bytes.length / 1024) | 0} KB`);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 4) }, trabalha));
  const indice: Indice = {}, partes: Buffer[] = [];
  let em = 0;
  for (const [n, m] of Object.entries(MODELOS)) for (const no of Object.keys(m)) {
    const r = novos.get(`${n}.${no}`) ?? antigo[n]![no]!;
    (indice[n] ??= {})[no] = { ...r.no, em };
    partes.push(r.bytes); em += r.bytes.length;
  }
  let cab = Buffer.from(JSON.stringify(indice));
  cab = Buffer.concat([cab, Buffer.alloc((4 - (cab.length % 4)) % 4, ' ')]);
  const tam = Buffer.alloc(4); tam.writeUInt32LE(cab.length);
  const tudo = Buffer.concat([tam, cab, ...partes]);
  const leve = deflateRawSync(tudo, { level: 9 });
  writeFileSync(SAIDA, leve);
  console.log(`total ${(tudo.length / 1024) | 0} KB, ${(leve.length / 1024) | 0} KB compactados, em ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}

function le(): Record<string, Record<string, { no: Omit<No, 'em'>; bytes: Buffer }>> {
  const b = inflateRawSync(readFileSync(SAIDA)), n = b.readUInt32LE(0), ind = JSON.parse(b.toString('utf8', 4, 4 + n)) as Indice;
  const nos = Object.values(ind).flatMap((m) => Object.values(m)).sort((a, c) => a.em - c.em);
  return Object.fromEntries(Object.entries(ind).map(([k, m]) => [k, Object.fromEntries(Object.entries(m).map(([q, no]) => {
    const fim = nos[nos.indexOf(no) + 1]?.em ?? b.length - 4 - n, { em, ...resto } = no;
    return [q, { no: resto, bytes: b.subarray(4 + n + em, 4 + n + fim) }];
  }))]));
}
