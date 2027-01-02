import * as THREE from 'three';
import { CORES, MARCA } from './medidas.ts';
import url from './modelos.bin?url';

/** Modelos esculpidos por tools/arte. Gere de novo com `npm run arte`. */
interface No { v: number; i: number; l: number; min: [number, number, number]; tam: [number, number, number]; em: number }

const dados = await fetch(url).then((r) => { if (!r.ok) throw new Error('Não foi possível carregar os modelos'); return new Response(r.body!.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); });
const fimIndice = 4 + new DataView(dados).getUint32(0, true);
const indice = JSON.parse(new TextDecoder().decode(new Uint8Array(dados, 4, fimIndice - 4))) as Record<string, Record<string, No>>;
const prontas = new Map<string, THREE.BufferGeometry>();

export const nomes = () => Object.entries(indice).flatMap(([m, nos]) => Object.keys(nos).map((n) => `${m}.${n}`));

/** Geometria de um nó, como 'piloto2.cabeca'. A versão de longe usa os mesmos vértices. */
export function forma(nome: string, longe = false): THREE.BufferGeometry {
  const chave = longe ? `${nome}*` : nome;
  let g = prontas.get(chave);
  if (g) return g;
  const [m, n] = nome.split('.') as [string, string];
  const no = indice[m]?.[n];
  if (!no) throw new Error(`Modelo desconhecido: ${nome}`);
  g = new THREE.BufferGeometry();
  if (longe) {
    const perto = forma(nome);
    for (const a of ['position', 'normal', 'color', 'mat']) g.setAttribute(a, perto.getAttribute(a));
    g.boundingSphere = perto.boundingSphere; g.boundingBox = perto.boundingBox;
  }
  let o = fimIndice + no.em;
  const q = new Uint16Array(dados, o, no.v * 3); o += no.v * 6;
  const cor = new Uint16Array(dados, o, no.v * 3); o += no.v * 6;
  const perto = new Uint16Array(dados, o, no.i); o += no.i * 2;
  const fora = new Uint16Array(dados, o, no.l); o += no.l * 2;
  g.setIndex(new THREE.BufferAttribute(longe ? fora : perto, 1));
  if (!longe) {
    const pos = new Float32Array(no.v * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = no.min[i % 3]! + (q[i]! / 65535) * no.tam[i % 3]!;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(cor, 3, true));
    g.setAttribute('mat', new THREE.BufferAttribute(new Uint8Array(dados, o, no.v * 4), 4, true));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(dados, o + no.v * 4, no.v * 3), 3, true));
    g.computeBoundingSphere(); g.computeBoundingBox();
  }
  prontas.set(chave, g);
  return g;
}

const ATRIBUTOS = ['position', 'normal', 'color', 'mat'] as const;
/** As cores de MARCA viram as do piloto. Canais puros, de 0 a 65535, não se confundem com nenhuma outra cor dos modelos. */
function tinge(g: THREE.BufferGeometry, piloto: number): THREE.BufferAttribute {
  const cor = (g.getAttribute('color').array as Uint16Array).slice(), c = new THREE.Color();
  const troca = new Map(Object.entries(MARCA).map(([k, m]) => { c.setHex(CORES[piloto]![k as keyof typeof MARCA]); return [(m >> 16 ? 1 : 0) | ((m >> 8) & 255 ? 2 : 0) | (m & 255 ? 4 : 0), [c.r, c.g, c.b].map((x) => Math.round(x * 65535))] as const; }));
  for (let i = 0; i < cor.length; i += 3) {
    const [r, v, a] = [cor[i]!, cor[i + 1]!, cor[i + 2]!];
    if ([r, v, a].some((x) => x !== 0 && x !== 65535)) continue;
    const nova = troca.get((r ? 1 : 0) | (v ? 2 : 0) | (a ? 4 : 0));
    if (nova) cor.set(nova, i);
  }
  return new THREE.BufferAttribute(cor, 3, true);
}
/** Peça do kart nas cores do piloto. */
export function tingida(nome: string, piloto: number, longe = false): THREE.BufferGeometry {
  const chave = `${nome}/${piloto}${longe ? '*' : ''}`;
  let g = prontas.get(chave);
  if (g) return g;
  const de = forma(nome, longe);
  g = new THREE.BufferGeometry();
  for (const a of ATRIBUTOS) g.setAttribute(a, a !== 'color' ? de.getAttribute(a) : longe ? tingida(nome, piloto).getAttribute(a) : tinge(de, piloto));
  g.setIndex(de.index); g.boundingSphere = de.boundingSphere; g.boundingBox = de.boundingBox;
  prontas.set(chave, g);
  return g;
}
/** Piloto sentado no carro, em uma malha só: a escolha das peças não aumenta os desenhos por quadro. */
export function montado(piloto: number, carro: number, longe = false): THREE.BufferGeometry {
  const chave = `montado${piloto}.${carro}${longe ? '*' : ''}`;
  let g = prontas.get(chave);
  if (g) return g;
  g = new THREE.BufferGeometry();
  const a = forma(`piloto${piloto}.corpo`, longe), b = tingida(`carro${carro}.tudo`, piloto, longe), n = a.getAttribute('position').count;
  if (longe) { const perto = montado(piloto, carro); for (const k of ATRIBUTOS) g.setAttribute(k, perto.getAttribute(k)); }
  else for (const k of ATRIBUTOS) {
    const p = a.getAttribute(k), q = b.getAttribute(k), T = p.array.constructor as new (n: number) => Float32Array;
    const junto = new T(p.array.length + q.array.length);
    junto.set(p.array); junto.set(q.array, p.array.length);
    g.setAttribute(k, new THREE.BufferAttribute(junto, p.itemSize, p.normalized));
  }
  const i = a.index!.array, j = b.index!.array, idx = new Uint16Array(i.length + j.length);
  idx.set(i); for (let t = 0; t < j.length; t++) idx[i.length + t] = j[t]! + n;
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  prontas.set(chave, g);
  return g;
}
