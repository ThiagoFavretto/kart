import * as THREE from 'three';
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
