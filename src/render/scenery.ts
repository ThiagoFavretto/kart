import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BASE, type Sample, type Track, VERGE } from '../sim/track.ts';
import { forma } from './art/loja.ts';
import { CEU } from './art/luz.ts';
import { GRAMA, pintura, RUIDO, SOMBRA_COPIAS, TEMPO } from './art/material.ts';
import { buildIslands } from './ilhas.ts';
import { buildRuins } from './ruinas.ts';
import { buildVolcano } from './vulcao.ts';
import { buildCanyon } from './canion.ts';
import { SCALE } from './models.ts';

/** Chão, pista e enfeites. Nada aqui afeta a simulação. */
export interface Scenery { group: THREE.Group; update(cam: THREE.Vector3): void; /** Altura do lago em que se mergulha, em metros, ou null. */ lago: number | null; /** Centro da cortina d'água sobre a pista. */ cortina?: THREE.Vector3; ceu: THREE.Object3D; clima?: Clima }
/** Névoa e sol próprios da pista. */
export interface Clima { nevoa: number; perto: number; longe: number; sol: number; forca: number; ambiente: number; /** Céu refletido nas peças. */ luz?: { alto: number; meio: number; baixo: number; chao: number } }

/** Cor do horizonte, igual à da névoa. */
export const HAZE = 0xc9e8f8;
const AGUA = -1.1;

export function buildScenery(track: Track): Scenery {
  return track.theme === 'canion' ? buildCanyon(track) : track.theme === 'fogo' ? buildVolcano(track) : track.theme === 'ruinas' ? buildRuins(track) : track.theme === 'ilhas' ? buildIslands(track) : buildMeadow(track);
}

function buildMeadow(track: Track): Scenery {
  const group = new THREE.Group(), chao = new Chao(track), matas: Mata[] = [], gira: THREE.Object3D[] = [];
  const mata = (nome: string, m: THREE.Matrix4[], o: MataOpcoes = {}) => { if (m.length) { const x = new Mata(nome, m, o); matas.push(x); group.add(x.group); } };
  const ceu = sky();
  group.add(ceu, terrain(chao, grass()), water(chao, AGUA, { x: chao.rio.x, z: chao.rio.z + 110 - 280, w: 110, l: 560 }), ...roads(track, grass()), ...bridge(track));
  for (const r of track.ramps) group.add(ramp(track, r.s, r.d, r.w, r.len, r.h));
  for (const p of track.pads) group.add(pad(track, p.s, p.d, p.w, p.len));
  group.add(gate(track));
  stands(track, chao, mata);
  plants(track, chao, mata);
  roadside(track, chao, mata);
  landmarks(track, chao, mata, group, gira);
  parado(group, gira);
  return {
    group, ceu, lago: null,
    update(cam) {
      for (const m of matas) m.update(cam);
      gira.forEach((g, i) => { g.rotation.z = TEMPO.value * (0.45 + i * 0.12); });
    },
  };
}

/** Repetível entre máquinas e recargas. */
export function dice(seed: number): () => number {
  return () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
}
export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, cor = true): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

// ---------- relevo ----------
/** Altura do terreno: acompanha a pista por perto, ondula no meio e vira morro no horizonte. O rio corta tudo. */
/** Relevo de uma pista: altura do chão em cada ponto, em metros. */
export interface Relevo { altura(x: number, z: number): number }
class Chao implements Relevo {
  readonly rio: { x: number; z: number; cos: number; sin: number; w: number };
  private readonly s: { x: number; y: number; z: number; w: number }[];
  constructor(track: Track) {
    this.s = track.samples.filter((_, i) => i % 2 === 0).map((p) => ({ x: p.x * SCALE, y: p.y * SCALE, z: p.z * SCALE, w: p.w * SCALE / 2 }));
    const on = track.samples.filter((p) => p.fall), mid = on[on.length >> 1]!;
    this.rio = { x: mid.x * SCALE, z: mid.z * SCALE, cos: mid.tx, sin: mid.tz, w: (on.length * track.step * SCALE) / 2 };
  }
  /** Distância até a beira do asfalto e altura da pista ali perto. */
  perto(x: number, z: number): { d: number; y: number } {
    let d = Infinity, soma = 0, y = 0;
    for (const s of this.s) {
      const r = Math.hypot(x - s.x, z - s.z), e = r - s.w;
      if (e < d) d = e;
      const k = 1 / (1 + r * r * r * r);
      soma += k; y += k * s.y;
    }
    return { d, y: y / soma };
  }
  /** Distância assinada até a margem; negativa dentro d'água. */
  margem(x: number, z: number): number {
    const { rio: r } = this, dx = x - r.x, dz = z - r.z;
    const ao = dx * r.cos + dz * r.sin, longo = dx * -r.sin + dz * r.cos;
    // Ao sul o rio termina em lago, antes da reta de largada; ao norte segue até o horizonte.
    const curva = Math.sin(longo * 0.021) * 14 * smooth(20, 90, Math.abs(longo));
    const fim = 1 - smooth(62, 95, dz);
    return Math.abs(ao - curva) - (r.w * 0.94 + Math.sin(longo * 0.05) * 2 * smooth(18, 40, Math.abs(longo))) * Math.max(0.001, fim) + (1 - fim) * 30;
  }
  altura(x: number, z: number): number {
    const p = this.perto(x, z), verge = VERGE * SCALE;
    const livre = smooth(verge + 4, verge + 42, p.d);
    const centro = Math.hypot(x, z + 110), longe = smooth(210, 480, centro);
    const onda = Math.sin(x * 0.031 + 1.3) * Math.sin(z * 0.027) * 2.6 + Math.sin(x * 0.083 + z * 0.05) * 0.8 + 1.4;
    const serra = (34 + 26 * Math.sin(Math.atan2(z + 110, x) * 5 + 1) + 14 * Math.sin(x * 0.019) * Math.cos(z * 0.023)) * longe;
    const base = mix(p.y - 0.12 - 0.5 * smooth(verge, verge + 6, p.d), onda * 1.0 + serra, livre);
    // Junto ao asfalto o terreno fica abaixo das faixas de grama, que têm a borda exata.
    const solo = mix(base - 0.55, base, smooth(verge - 1.5, verge + 3.5, p.d));
    const m = this.margem(x, z);
    return mix(Math.min(solo, AGUA - 2.2), solo, smooth(-3.5, 6.5, m));
  }
}

let gramaMat: THREE.MeshStandardMaterial | null = null;
/** Grama pintada pela posição no mundo: terreno e beira da pista usam a mesma, sem emenda. */
function grass(): THREE.MeshStandardMaterial {
  if (gramaMat) return gramaMat;
  const folhas = canvas(512, 512, (c) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, 512, 512);
    const r = dice(5);
    for (let i = 0; i < 5200; i++) {
      const x = r() * 512, y = r() * 512, l = 7 + r() * 13, v = (96 + r() * 74) | 0;
      c.strokeStyle = `rgba(${v},${v},${v},.55)`; c.lineWidth = 1.6 + r() * 1.5;
      for (const [a, b] of [[0, 0], [512, 0], [0, 512], [-512, 0], [0, -512]] as const) { c.beginPath(); c.moveTo(x + a, y + b); c.quadraticCurveTo(x + a + (r() - 0.5) * 4, y + b - l * 0.6, x + a + (r() - 0.5) * 9, y + b - l); c.stroke(); }
    }
  }, false);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.cantos = RUIDO;
    s.uniforms.folhas = { value: folhas };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position, 1.)).xyz; vNm = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; varying vec3 vNm; uniform sampler2D folhas;${GRAMA}`)
      .replace('#include <map_fragment>', `
        vec2 w = vMundo.xz;
        float a = ruido(w * .055), b = ruido(w * .21 + 7.), f1 = texture2D(folhas, w * .22).r, f2 = texture2D(folhas, w * .061 + .37).r;
        vec3 g = mix(vec3(.105, .33, .035), vec3(.30, .60, .07), a * .75 + b * .35);
        g = mix(g, vec3(.47, .66, .10), smoothstep(.62, .9, ruido(w * .03 + 20.)) * .55);
        float dist = length(vViewPosition);
        g *= 1. + (f1 - .5) * 1.5 * smoothstep(70., 5., dist) + (f2 - .5) * .9 * smoothstep(260., 30., dist);
        // Areia na margem e terra nos barrancos.
        vec3 areia = mix(vec3(.72, .55, .30), vec3(.86, .71, .43), b);
        float praia = smoothstep(-.05, -.75, vMundo.y + (b - .5) * .5);
        g = mix(g, areia, praia);
        g = mix(g, vec3(.33, .2, .1) * (.8 + b * .5), smoothstep(.78, .6, abs(vNm.y) + (b - .5) * .12) * (1. - praia) * .7);
        g = mix(g, vec3(.10, .32, .34), smoothstep(${(AGUA + 0.1).toFixed(2)}, ${(AGUA - 1.6).toFixed(2)}, vMundo.y));
        diffuseColor.rgb = g;`);
  };
  return (gramaMat = m);
}

/** Divide uma malha em grade N por N em pedaços que somem sozinhos fora da vista; os vértices são os mesmos. */
export function pedacos(geo: THREE.BufferGeometry, mat: THREE.Material, N: number, folga = 0, K = 5): THREE.Group {
  const g = new THREE.Group(), idx = geo.index!.array, pos = geo.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) {
    const lista: number[] = [], caixa = new THREE.Box3();
    for (let j = Math.floor((a * N) / K); j < Math.floor(((a + 1) * N) / K); j++) for (let i = Math.floor((b * N) / K); i < Math.floor(((b + 1) * N) / K); i++) {
      const o = (j * N + i) * 6;
      for (let k = 0; k < 6; k++) { lista.push(idx[o + k]!); caixa.expandByPoint(v.fromBufferAttribute(pos, idx[o + k]!)); }
    }
    const p = new THREE.BufferGeometry();
    for (const [nome, at] of Object.entries(geo.attributes)) p.setAttribute(nome, at);
    p.setIndex(lista);
    p.boundingBox = caixa.expandByScalar(folga); p.boundingSphere = caixa.getBoundingSphere(new THREE.Sphere());
    g.add(new THREE.Mesh(p, mat));
  }
  return g;
}
/** Ordem de desenho do que fica atrás: o fundo só pinta onde nada mais próximo já pintou. */
export const ATRAS = { chao: 1, mar: 2, ceu: 3 };

export function terrain(chao: Relevo, mat: THREE.Material, N = 200, cx = 0, cz = -130): THREE.Group {
  const R = 760, geo = new THREE.PlaneGeometry(2, 2, N, N).rotateX(-Math.PI / 2), p = geo.getAttribute('position') as THREE.BufferAttribute;
  // Malha mais fina no centro, onde se corre.
  const warp = (u: number) => u * (0.34 + 0.66 * u * u) * R;
  for (let i = 0; i < p.count; i++) { const x = warp(p.getX(i)) + cx, z = warp(p.getZ(i)) + cz; p.setXYZ(i, x, chao.altura(x, z), z); }
  geo.computeVertexNormals();
  const g = pedacos(geo, mat, N);
  for (const m of g.children) { m.receiveShadow = true; m.renderOrder = ATRAS.chao; }
  return g;
}

/** Espelho d'água; o terreno decide onde ele aparece. */
export function water(chao: Relevo, nivel: number, area: { x: number; z: number; w: number; l: number }): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({ color: 0x1b93c9, roughness: 0.07, metalness: 0.1, transparent: true, side: THREE.DoubleSide, forceSinglePass: true });
  mat.onBeforeCompile = (s) => {
    s.uniforms.cantos = RUIDO;
    s.uniforms.tempo = TEMPO;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; attribute float fundo; varying float vFundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position, 1.)).xyz; vFundo = fundo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; varying float vFundo; uniform float tempo;${GRAMA}
      float onda(vec2 p){ return ruido(p + tempo * vec2(.35, .5)) + .5 * ruido(p * 2.1 - tempo * vec2(.6, .2)); }`)
      .replace('#include <map_fragment>', `
        vec2 w = vMundo.xz;
        diffuseColor.rgb = mix(vec3(.10, .62, .62), vec3(.01, .20, .46), smoothstep(.1, 2.6, vFundo));
        float esp = smoothstep(.42, .0, vFundo + (onda(w * .9) - .75) * .35);
        float riscos = smoothstep(.93, 1.0, 1. - abs(onda(w * .45) - .78)) * .32;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), max(esp * .85, riscos));
        diffuseColor.a = mix(.72, .93, smoothstep(0., 1.8, vFundo));`)
      .replace('#include <normal_fragment_maps>', `
        vec2 e = vec2(.12, 0.); float o0 = onda(w * .8);
        vec3 nw = normalize(vec3(o0 - onda((w + e.xy) * .8), .55, o0 - onda((w + e.yx) * .8)));
        normal = normalize((viewMatrix * vec4(nw, 0.)).xyz);`);
  };
  const geo = new THREE.PlaneGeometry(area.w, area.l, Math.round(area.w / 2.5), Math.round(area.l / 3.7)).rotateX(-Math.PI / 2), p = geo.getAttribute('position') as THREE.BufferAttribute, f = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { const x = area.x + p.getX(i), z = area.z + p.getZ(i); p.setXYZ(i, x, nivel, z); f[i] = Math.max(0, nivel - chao.altura(x, z)); }
  geo.setAttribute('fundo', new THREE.BufferAttribute(f, 1));
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

// ---------- pista ----------
/** Faixa ao longo da pista que passa por vários deslocamentos laterais [d, y]. */
export function ribbon(track: Track, perfil: (i: number) => (readonly [number, number])[] | null, mat: THREE.Material, tile: number, b = 0): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = track.lanes[b]!.samples.length, i0 = b * BASE;
  for (let i = i0; i < i0 + n - (b ? 1 : 0); i++) {
    const a = perfil(i), q = perfil(b ? i + 1 : (i + 1) % n);
    if (!a || !q) continue;
    const o = pos.length / 3, c = a.length;
    for (const [s, linha, v] of [[track.at(i), a, i], [track.at(i + 1), q, i + 1]] as const) linha.forEach(([d, y], j) => {
      pos.push((s.x + s.tz * d) * SCALE, s.y * SCALE + y, (s.z - s.tx * d) * SCALE);
      uv.push(j / (c - 1), (v * track.step) / tile);
    });
    for (let j = 0; j < c - 1; j++) idx.push(o + j, o + j + 1, o + c + j, o + j + 1, o + c + j + 1, o + c + j);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  juntaNormais(geo, pos);
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}
/** Os trechos não dividem vértices; sem isto haveria uma quebra de luz a cada dois metros. */
function juntaNormais(geo: THREE.BufferGeometry, pos: number[]): void {
  const nor = geo.getAttribute('normal') as THREE.BufferAttribute, soma = new Map<string, [number, number, number]>();
  const chave = (i: number) => `${pos[i * 3]!.toFixed(3)},${pos[i * 3 + 1]!.toFixed(3)},${pos[i * 3 + 2]!.toFixed(3)}`;
  for (let i = 0; i < nor.count; i++) { const k = chave(i), s = soma.get(k) ?? [0, 0, 0]; s[0] += nor.getX(i); s[1] += nor.getY(i); s[2] += nor.getZ(i); soma.set(k, s); }
  for (let i = 0; i < nor.count; i++) { const s = soma.get(chave(i))!, l = Math.hypot(...s) || 1; nor.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }
}
/** Nos dois lados, com as faces sempre para cima. */
export const lados = (f: (s: 1 | -1) => THREE.Object3D): THREE.Object3D[] => [f(1), f(-1)];
export const vira = (s: number, p: (readonly [number, number])[]): (readonly [number, number])[] => (s > 0 ? [...p].reverse() : p.map(([d, y]) => [-d, y] as const));

/** O ponto ao lado dessa amostra cai dentro do asfalto de outro caminho? */
export function coberto(track: Track, i: number, d: number, folga = 0): boolean {
  const b = Math.floor((i + BASE / 2) / BASE), p = track.at(i), x = p.x + p.tz * d, z = p.z - p.tx * d;
  return vizinhos(track, x, z, 480 + folga).some(({ q, b: c }) => {
    // Trecho de voo não tem asfalto que cubra nada.
    if (c === b || q.air) return false;
    const dx = x - q.x, dz = z - q.z;
    return Math.abs(q.y - p.y) < 60 && Math.abs(dx * q.tx + dz * q.tz) <= track.step * 0.6 && Math.abs(dx * q.tz - dz * q.tx) < q.w / 2 + folga;
  });
}
export interface Vizinho { q: Sample; b: number; /** Índice na pista inteira, como em `track.at`. */ i: number }
const GRADES = new WeakMap<Track, Map<string, Vizinho[]>>(), LADO = 400;
/** Amostras de todos os caminhos perto de um ponto, sem percorrer a pista inteira. */
export function vizinhos(track: Track, x: number, z: number, raio: number): Vizinho[] {
  let g = GRADES.get(track);
  if (!g) {
    g = new Map();
    for (const [b, l] of track.lanes.entries()) l.samples.forEach((q, k) => { const c = `${Math.floor(q.x / LADO)},${Math.floor(q.z / LADO)}`; (g!.get(c) ?? g!.set(c, []).get(c)!).push({ q, b, i: b * BASE + k }); });
    GRADES.set(track, g);
  }
  const out: Vizinho[] = [];
  for (let i = Math.floor((x - raio) / LADO); i <= Math.floor((x + raio) / LADO); i++) for (let j = Math.floor((z - raio) / LADO); j <= Math.floor((z + raio) / LADO); j++) out.push(...(g.get(`${i},${j}`) ?? []));
  return out;
}

export function roads(track: Track, beira: THREE.Material, piso?: THREE.Material): THREE.Object3D[] {
  const r = dice(7);
  const asphalt = canvas(1024, 1024, (c) => {
    c.fillStyle = '#6b6f7b'; c.fillRect(0, 0, 1024, 1024);
    // Brita, manchas, trilha de borracha e remendos.
    for (let i = 0; i < 26000; i++) { const v = r(); c.fillStyle = v > 0.5 ? `rgba(255,255,255,${0.03 + r() * 0.07})` : `rgba(15,18,32,${0.05 + r() * 0.1})`; const t = 1 + r() * 2.4; c.fillRect(r() * 1024, r() * 1024, t, t); }
    for (let i = 0; i < 24; i++) { const x = r() * 1024, y = r() * 1024, t = 60 + r() * 150, g = c.createRadialGradient(x, y, 0, x, y, t); g.addColorStop(0, `rgba(${r() > 0.5 ? '255,255,255' : '20,22,40'},.055)`); g.addColorStop(1, 'rgba(0,0,0,0)'); for (const dy of [-1024, 0, 1024]) { c.save(); c.translate(0, dy); c.fillStyle = g; c.fillRect(x - t, y - t, t * 2, t * 2); c.restore(); } }
    for (const [x, w] of [[330, 110], [694, 110]] as const) { const g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, 'rgba(25,26,40,0)'); g.addColorStop(0.5, 'rgba(25,26,40,.2)'); g.addColorStop(1, 'rgba(25,26,40,0)'); c.fillStyle = g; c.fillRect(x - w, 0, w * 2, 1024); }
    for (const x of [0, 944]) { const g = c.createLinearGradient(x, 0, x + 80, 0); g.addColorStop(x ? 1 : 0, 'rgba(150,140,110,.45)'); g.addColorStop(x ? 0 : 1, 'rgba(150,140,110,0)'); c.fillStyle = g; c.fillRect(x, 0, 80, 1024); }
    // Linhas com tinta gasta.
    c.fillStyle = '#f4f1e6'; for (const x of [34, 976]) c.fillRect(x, 0, 14, 1024);
    c.fillStyle = 'rgba(255,214,80,.92)'; c.fillRect(507, 0, 10, 300); c.fillRect(507, 512, 10, 300);
    c.fillStyle = 'rgba(107,111,123,.75)'; for (let i = 0; i < 700; i++) c.fillRect([32, 974, 505][(r() * 3) | 0]! + r() * 16, r() * 1024, 1 + r() * 3, 1 + r() * 4);
  });
  const relevo = canvas(512, 512, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 22000; i++) { const v = (r() * 255) | 0; c.fillStyle = `rgba(${v},${v},${v},.35)`; c.beginPath(); c.arc(r() * 512, r() * 512, 0.8 + r() * 1.4, 0, 7); c.fill(); } }, false);
  relevo.repeat.set(2, 2);
  const pista = new THREE.MeshStandardMaterial({ map: asphalt, bumpMap: relevo, bumpScale: 1.1, roughness: 0.82 });
  const zebra = canvas(64, 256, (c) => {
    c.fillStyle = '#fbf8f0'; c.fillRect(0, 0, 64, 256); c.fillStyle = '#e02b2f'; c.fillRect(0, 0, 64, 128);
    c.fillStyle = 'rgba(40,30,40,.13)'; for (let i = 0; i < 90; i++) c.fillRect(r() * 64, r() * 256, 2 + r() * 18, 1 + r() * 2);
    c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(0, 126, 64, 3); c.fillRect(0, 253, 64, 3);
  });
  const half = (i: number) => track.at(i).w / 2;
  const sem = (i: number) => { const p = track.at(i); return p.fall || p.deck || p.air; };
  const larga = (i: number) => { let m = 9; for (let k = -6; k <= 6; k++) if (sem(i + k)) m = Math.min(m, Math.abs(k)); return mix(14, VERGE, smooth(1, 6, m)); };
  // Junto de outro caminho, a faixa de grama termina antes do asfalto dele.
  const varios = track.lanes.length > 1;
  const verge = (i: number, s: number) => { let v = larga(i); while (varios && v > 14 && coberto(track, i, s * (half(i) + v), 10)) v -= 12; return v; };
  const some = (i: number, d: number) => varios && coberto(track, i, d);
  const PERTO = VERGE + 26, faixa = new THREE.MeshStandardMaterial({ map: zebra, roughness: 0.45 });
  return track.lanes.flatMap((_, b) => {
    // Na junção, o asfalto do desvio fica por baixo do da pista principal.
    const chao = (b === 0 ? piso ?? pista : (piso ?? pista).clone());
    if (b) { if (!piso) { const m = chao as THREE.MeshStandardMaterial; m.map = asphalt; m.bumpMap = relevo; } chao.polygonOffset = true; chao.polygonOffsetFactor = chao.polygonOffsetUnits = 3; }
    return [
      ribbon(track, (i) => (track.at(i).air || (b && some(i, half(i)) && some(i, -half(i))) ? null : [[half(i) - 1, 0], [half(i) / 2, 0.012], [0, 0.015], [-half(i) / 2, 0.012], [-half(i) + 1, 0]]), chao, 420, b),
      ...lados((s) => ribbon(track, (i) => (track.at(i).air || some(i, s * (half(i) + 6)) ? null : vira(s, [[half(i) - 2, -0.01], [half(i) - 0.5, 0.045], [half(i) + 2, 0.07], [half(i) + 9, 0.07], [half(i) + 11.5, 0.035], [half(i) + 12, -0.05]])), faixa, 90, b)),
      ...lados((s) => ribbon(track, (i) => { if (sem(i) || some(i, s * (half(i) + 20))) return null; const v = verge(i, s); return vira(s, [[half(i) + 11, 0.0], [half(i) + Math.min(30, v * 0.5), 0.01], [half(i) + v * 0.6, 0.02], [half(i) + v, 0], [half(i) + Math.min(PERTO, v + 26), -0.1], [half(i) + v + (v < VERGE - 20 ? 30 : 90), v < VERGE - 20 ? -0.5 : -1.6]]); }, beira, 100, b)),
    ];
  });
}

/** Ponte: bordas, pilares e guarda-corpo baixo, que não segura ninguém. */
function bridge(track: Track): THREE.Object3D[] {
  const r = dice(3);
  const madeira = canvas(128, 256, (c) => { c.fillStyle = '#b57c46'; c.fillRect(0, 0, 128, 256); for (let y = 0; y < 256; y += 32) { c.fillStyle = `rgba(90,50,20,${0.08 + r() * 0.16})`; c.fillRect(0, y, 128, 32); c.fillStyle = 'rgba(60,32,14,.75)'; c.fillRect(0, y, 128, 3); for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(80,44,18,.22)'; c.fillRect(r() * 90, y + 4 + r() * 26, 20 + r() * 50, 1.5); } } });
  const mat = new THREE.MeshStandardMaterial({ map: madeira, roughness: 0.8, side: THREE.DoubleSide });
  const at = (i: number) => track.at(i), half = (i: number) => at(i).w / 2;
  const out: THREE.Object3D[] = lados((s) => ribbon(track, (i) => (at(i).fall ? vira(s, [[half(i) + 10, 0.03], [half(i) + 16, 0.05], [half(i) + 17, -0.1], [half(i) + 16, -0.75], [0, -0.9]]) : null), mat, 90));
  const pedra = new THREE.MeshStandardMaterial({ color: 0xb9b2a2, roughness: 0.9 }), on = track.samples.map((s, i) => [s, i] as const).filter(([s]) => s.fall);
  for (let k = 3; k < on.length - 1; k += 6) {
    const [s] = on[k]!, g = new THREE.Group();
    const pilar = new THREE.Mesh(new RoundedBoxGeometry(s.w * SCALE * 0.8, 6, 1.5, 3, 0.3), pedra), base = new THREE.Mesh(new RoundedBoxGeometry(s.w * SCALE * 0.9, 1, 2.4, 3, 0.3), pedra);
    pilar.position.y = -3.7; base.position.y = -s.y * SCALE + AGUA; pilar.castShadow = pilar.receiveShadow = base.castShadow = true;
    g.add(pilar, base); g.position.set(s.x * SCALE, s.y * SCALE, s.z * SCALE); g.rotation.y = s.heading;
    out.push(g);
  }
  return out;
}

export function onTrack(track: Track, s: number, d: number, o: THREE.Object3D, lift = 0, b = 0): THREE.Object3D {
  const p = track.place(s, d, b), q = track.place(s + 30, d, b);
  o.position.set(p.x * SCALE, p.y * SCALE + lift, p.z * SCALE);
  o.rotation.order = 'YXZ';
  o.rotation.set(-Math.atan2(q.y - p.y, 30), p.heading, 0);
  return o;
}

/** Setas que correm para a frente; servem à rampa e às placas de impulso. */
function setas(fundo: string, borda: string, luz: string, forca: number): THREE.MeshStandardMaterial {
  const tex = canvas(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, borda); g.addColorStop(0.12, fundo); g.addColorStop(0.88, fundo); g.addColorStop(1, borda);
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = luz; c.lineWidth = 46; c.lineJoin = 'round'; c.lineCap = 'round';
    for (const y of [-128, 0, 128, 256]) { c.beginPath(); c.moveTo(54, y + 84); c.lineTo(128, y + 24); c.lineTo(202, y + 84); c.stroke(); }
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: forca, roughness: 0.35 });
  m.onBeforeCompile = (s) => {
    s.uniforms.tempo = TEMPO;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float tempo;')
      .replace('#include <map_fragment>', 'vec2 corre = vMapUv - vec2(0., tempo * 1.4); vec4 seta = texture2D(map, corre); diffuseColor *= seta;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= seta.rgb;');
  };
  return m;
}

export function ramp(track: Track, s: number, d: number, w: number, len: number, h: number, voo = false, b = 0): THREE.Object3D {
  const [W, L, H] = [w * SCALE, len * SCALE, h * SCALE], g = new THREE.Group();
  const shape = new THREE.Shape([new THREE.Vector2(-0.1, -0.1), new THREE.Vector2(L, -0.1), new THREE.Vector2(L, H - 0.03), new THREE.Vector2(0, -0.03)]);
  const corpo = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: W, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.1, bevelSegments: 3 }).rotateY(-Math.PI / 2).translate(W / 2, 0, 0), new THREE.MeshStandardMaterial({ color: 0xd5dcea, roughness: 0.45 }));
  corpo.castShadow = corpo.receiveShadow = true;
  const topo = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.94, Math.hypot(L, H) * 0.97, 1, 1), voo ? setas('#12b5c9', '#0a6f92', '#fff6b0', 0.3) : setas('#1f6df0', '#0e3fa8', '#eaf1ff', 0.08));
  const uv = topo.geometry.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 2);
  topo.rotation.set(-Math.PI / 2 - Math.atan2(H, L), 0, 0); topo.rotation.order = 'XYZ';
  topo.position.set(0, H / 2 + 0.055, L / 2);
  topo.scale.y = -1; (topo.material as THREE.Material).side = THREE.DoubleSide;
  topo.receiveShadow = true;
  g.add(corpo, topo);
  return onTrack(track, s, d, g, 0.02, b);
}

export function pad(track: Track, s: number, d: number, w: number, len: number, b = 0): THREE.Object3D {
  const [W, L] = [w * SCALE, len * SCALE], g = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(W + 0.35, 0.16, L + 0.35, 3, 0.07), new THREE.MeshStandardMaterial({ color: 0x2b3044, roughness: 0.4, metalness: 0.5 }));
  base.position.set(0, 0, L / 2); base.receiveShadow = true;
  const geo = new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2).rotateY(Math.PI), uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 1.5);
  const luz = new THREE.Mesh(geo, setas('#ff6a00', '#d42a00', '#fff27a', 0.45));
  luz.position.set(0, 0.09, L / 2);
  g.add(base, luz);
  return onTrack(track, s, d, g, 0, b);
}

export const MODELO = pintura(), VENTO = pintura({ balanco: true });
export const malha = (nome: string, mat: THREE.Material = MODELO) => { const m = new THREE.Mesh(forma(nome), mat); m.castShadow = m.receiveShadow = true; return m; };

export function gate(track: Track): THREE.Object3D {
  const g = new THREE.Group(), w = (track.at(0).w / 2 + 34) * SCALE;
  for (const s of [-1, 1]) { const p = malha('c_poste.tudo'); p.position.set(s * w, -0.1, 0); g.add(p); }
  const sign = canvas(2048, 320, (c) => {
    const f = c.createLinearGradient(0, 0, 0, 320); f.addColorStop(0, '#2f86ff'); f.addColorStop(1, '#0d3fae');
    c.fillStyle = f; c.fillRect(0, 0, 2048, 320);
    for (let x = 0; x < 64; x++) for (const y of [0, 1]) for (const o of [0, 272]) { c.fillStyle = (x + y) % 2 ? '#14161f' : '#fff'; c.fillRect(x * 32, o + y * 24, 32, 24); }
    c.font = 'italic 900 176px "Trebuchet MS", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.strokeStyle = '#0a1f5c'; c.lineWidth = 34; c.strokeText(track.name.toUpperCase(), 1024, 168);
    const t = c.createLinearGradient(0, 90, 0, 230); t.addColorStop(0, '#fff6b0'); t.addColorStop(1, '#ffb400');
    c.fillStyle = t; c.fillText(track.name.toUpperCase(), 1024, 168);
  });
  // Faixa em arco, um pouco curva para a frente.
  const geo = new RoundedBoxGeometry(w * 2 - 0.6, 2.7, 0.55, 5, 0.22), cheia = new THREE.BoxGeometry(w * 2 - 0.6, 2.7, 0.55, 40, 1, 1);
  geo.dispose();
  const arco = (p: THREE.BufferGeometry) => { const a = p.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { const u = a.getX(i) / w; a.setY(i, a.getY(i) + (1 - u * u) * 1.3); } p.computeVertexNormals(); return p; };
  const liso = new THREE.MeshStandardMaterial({ color: 0xffc61a, roughness: 0.3, metalness: 0.3 }), face = new THREE.MeshStandardMaterial({ map: sign, roughness: 0.4, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.18 });
  const faixa = new THREE.Mesh(arco(cheia), [liso, liso, liso, liso, face, face]);
  faixa.position.y = 6.5; faixa.castShadow = true;
  const tubo = (y: number) => { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return new THREE.Vector3(u * w, y + (1 - u * u) * 1.3, 0); })), 40, 0.16, 10), liso); t.castShadow = true; return t; };
  const xadrez = canvas(448, 64, (c) => { for (let x = 0; x < 28; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#1b1d26' : '#fbf8f0'; c.fillRect(x * 16, y * 16, 16, 16); } });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(track.at(0).w * SCALE, 2.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: xadrez, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  line.position.y = 0.03; line.receiveShadow = true;
  g.add(faixa, tubo(7.9), tubo(5.1), line);
  return onTrack(track, 0, 0, g);
}

// ---------- cópias ----------
export interface MataOpcoes { mat?: THREE.Material; some?: number; perto?: number; sombra?: boolean; cores?: number[]; fixa?: boolean; /** Lado do bloco, em metros. */ bloco?: number }
/** Cópias com cor própria usam um gêmeo do material: o mesmo material com e sem cor trocaria de programa várias vezes por quadro. */
const GEMEOS = new WeakMap<THREE.Material, THREE.Material>();
function gemeo(m: THREE.Material): THREE.Material {
  if (!(m instanceof THREE.MeshStandardMaterial)) return m;
  let g = GEMEOS.get(m);
  if (!g) { g = m.clone(); g.userData = m.userData; g.onBeforeCompile = m.onBeforeCompile; g.customProgramCacheKey = m.customProgramCacheKey; GEMEOS.set(m, g); }
  return g;
}
interface Bloco { c: THREE.Vector3; r: number; perto: THREE.InstancedMesh; longe: THREE.InstancedMesh; m: Float32Array; cor: Float32Array | null; /** Quais cópias estão detalhadas. */ quais: Uint8Array; n: number }
/** Muitas cópias de um modelo, em blocos que somem com a distância. Dentro do bloco, só as cópias próximas usam o modelo detalhado. */
export class Mata {
  readonly group = new THREE.Group();
  private readonly blocos: Bloco[] = [];
  private readonly o: MataOpcoes;
  constructor(nome: string, spots: THREE.Matrix4[], o: MataOpcoes) {
    this.o = o;
    const mapa = new Map<string, THREE.Matrix4[]>(), L = o.bloco ?? 48;
    for (const s of spots) { const k = `${Math.floor(s.elements[12] / L)},${Math.floor(s.elements[14] / L)}`; (mapa.get(k) ?? mapa.set(k, []).get(k)!).push(s); }
    const cor = new THREE.Color(), mat = o.cores ? gemeo(o.mat ?? MODELO) : o.mat ?? MODELO;
    for (const lista of mapa.values()) {
      const cria = (longe: boolean) => {
        const m = new THREE.InstancedMesh(forma(nome, longe), mat, lista.length);
        lista.forEach((s, i) => { m.setMatrixAt(i, s); if (o.cores) m.setColorAt(i, cor.set(o.cores[(i * 7 + lista.length) % o.cores.length]!)); });
        m.customDepthMaterial = o.cores ? SOMBRA_COPIAS.colorida : SOMBRA_COPIAS.lisa;
        m.castShadow = (o.sombra ?? true) && !longe; m.receiveShadow = true; m.visible = false;
        m.computeBoundingSphere();
        this.group.add(m);
        return m;
      };
      const perto = cria(false), longe = cria(true), b = perto.boundingSphere!;
      perto.count = 0;
      this.blocos.push({ c: b.center, r: b.radius, perto, longe, m: (longe.instanceMatrix.array as Float32Array).slice(), cor: longe.instanceColor ? (longe.instanceColor.array as Float32Array).slice() : null, quais: new Uint8Array(lista.length), n: 0 });
    }
  }
  update(cam: THREE.Vector3): void {
    const { perto = 28, some = 700 } = this.o;
    for (const b of this.blocos) {
      const d = Math.max(0, cam.distanceTo(b.c) - b.r), near = d < perto;
      if (near || b.n) this.separa(b, cam, near ? perto : 0);
      b.perto.visible = b.n > 0;
      b.longe.visible = b.n < b.quais.length && d < some;
      // Junto do kart, a cópia simples também faz sombra.
      b.longe.castShadow = near && (this.o.sombra ?? true);
    }
  }
  /** Reparte as cópias entre o modelo detalhado e o simples; só mexe na memória da placa quando alguma troca. */
  private separa(b: Bloco, cam: THREE.Vector3, perto: number): void {
    const { m, quais } = b, N = quais.length, todos = perto > 1000;
    let mudou = false;
    for (let i = 0; i < N; i++) {
      const o = i * 16, x = m[o + 12]! - cam.x, y = m[o + 13]! - cam.y, z = m[o + 14]! - cam.z;
      // A folga evita que a cópia fique trocando no limite.
      const raio = perto * (quais[i] ? 1.45 : 1.3) + 4, q = perto > 0 && (todos || x * x + y * y + z * z < raio * raio) ? 1 : 0;
      if (q !== quais[i]) { quais[i] = q; mudou = true; }
    }
    if (!mudou) return;
    let p = 0, l = 0;
    for (let i = 0; i < N; i++) {
      const alvo = quais[i] ? b.perto : b.longe, k = quais[i] ? p++ : l++;
      (alvo.instanceMatrix.array as Float32Array).set(m.subarray(i * 16, i * 16 + 16), k * 16);
      if (b.cor) (alvo.instanceColor!.array as Float32Array).set(b.cor.subarray(i * 3, i * 3 + 3), k * 3);
    }
    b.n = b.perto.count = p; b.longe.count = l;
    for (const q of [b.perto, b.longe]) { q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; }
  }
}
/** O cenário não sai do lugar: calcula as posições uma vez e, a cada quadro, só refaz as peças que giram. */
export function parado(group: THREE.Group, gira: THREE.Object3D[] = []): void {
  group.traverse((o) => { o.updateMatrix(); if (!gira.includes(o)) o.matrixAutoUpdate = false; });
  group.updateMatrixWorld(true);
  group.updateMatrixWorld = () => { for (const g of gira) g.updateMatrixWorld(); };
}
export type Planta = (nome: string, m: THREE.Matrix4[], o?: MataOpcoes) => void;
const EIXO_Y = new THREE.Vector3(0, 1, 0);
export const spot = (x: number, y: number, z: number, turn: number, size: number | [number, number, number]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(EIXO_Y, turn), typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size));

export function stands(track: Track, chao: Relevo, mata: Planta, onde = [-150, 170, 490], ponte = true): void {
  const r = dice(99), casas: THREE.Matrix4[] = [], gente: THREE.Matrix4[] = [];
  const poe = (s: number, lado: 1 | -1) => {
    const a = track.place(s, 0), i = a.i, d = lado * (track.at(i).w / 2 + VERGE + 52), p = track.place(s, d), turn = p.heading - (lado * Math.PI) / 2;
    const y = Math.max(p.y * SCALE - 0.5, chao.altura(p.x * SCALE, p.z * SCALE) - 0.3);
    const m = spot(p.x * SCALE, y, p.z * SCALE, turn, 1);
    casas.push(m);
    for (let f = 0; f < 5; f++) for (let k = 0; k < 15; k++) {
      if (r() < 0.16) continue;
      gente.push(m.clone().multiply(spot(-6.7 + k * 0.96 + (r() - 0.5) * 0.3, 1.15 + f * 0.9, 0.0 - f * 1.15, (r() - 0.5) * 0.7, 0.95 + r() * 0.25)));
    }
  };
  for (const s of onde) { poe(s, 1); poe(s, -1); }
  if (ponte) poe(track.length * 0.56 + 260, 1);
  mata('c_arquibancada.tudo', casas, { perto: 60 });
  mata('c_torcedor.tudo', gente, { mat: TORCIDA, perto: 22, some: 220, sombra: false, cores: [0xff5d5d, 0x4f9bff, 0xffd23f, 0x6fdc7a, 0xff8ad0, 0xffffff, 0xff9a3d, 0xb58cff] });
}
/** A torcida pula, cada um no seu tempo. */
const TORCIDA = pintura();
const base = TORCIDA.onBeforeCompile;
TORCIDA.onBeforeCompile = (s, r) => {
  base.call(TORCIDA, s, r);
  s.vertexShader = s.vertexShader.replace('vMat = mat;', 'vMat = mat;\n#ifdef USE_INSTANCING\n transformed.y += abs(sin(tempo * 5. + instanceMatrix[3].x * 3.1 + instanceMatrix[3].z * 2.3)) * .22;\n#endif').replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n // Só a roupa muda de cor; a pele fica.\n vColor.rgb = color.rgb * mix(vec3(1.), instanceColor.rgb, step(.7, color.b));\n#endif');
};
TORCIDA.customProgramCacheKey = () => 'torcida';

function plants(track: Track, chao: Chao, mata: Planta): void {
  const r = dice(42), flores: THREE.Matrix4[] = [], arv: THREE.Matrix4[] = [], ala: THREE.Matrix4[] = [], moita: THREE.Matrix4[] = [], pedra: THREE.Matrix4[] = [], capim: THREE.Matrix4[] = [], flor: THREE.Matrix4[] = [], vaca: THREE.Matrix4[] = [], feno: THREE.Matrix4[] = [];
  const V = VERGE * SCALE;
  const perto = (s: number, de: number, ate: number) => { const k = track.delta(de * track.length, s); return k > 0 && k < (ate - de) * track.length; };
  const livre = (s: number) => !perto(s, 0.97, 1.05) && !perto(s, 0.56, 0.61);
  // Girassóis em fileiras logo depois da cerca.
  for (let i = 0; i < track.samples.length; i++) {
    const p = track.at(i);
    if (Math.sin(i / 11) < -0.1 || !livre(i * track.step)) continue;
    for (const lado of [-1, 1]) for (let f = 0; f < 3; f++) {
      const d = lado * (p.w / 2 + VERGE + 56 + f * 40 + r() * 16), x = (p.x + p.tz * d) * SCALE, z = (p.z - p.tx * d) * SCALE;
      if (chao.perto(x, z).d < V + 2.4 || chao.margem(x, z) < 6) continue;
      flores.push(spot(x, chao.altura(x, z) - 0.1, z, p.heading + Math.PI + (r() - 0.5), 0.85 + r() * 0.5));
    }
  }
  // Tufos e florzinhas na beira da grama.
  for (let i = 0; i < track.samples.length; i++) for (const lado of [-1, 1]) {
    const p = track.at(i);
    if (track.at(i - 4).fall || track.at(i + 4).fall || p.fall) continue;
    for (let k = 0; k < 7; k++) {
      const d = lado * (p.w / 2 + 18 + r() ** 0.7 * (VERGE - 14)), q = track.place(i * track.step + r() * 40, d);
      const o = spot(q.x * SCALE, q.y * SCALE - 0.01, q.z * SCALE, r() * 6, 0.55 + r() * 0.6);
      (r() < 0.2 ? flor : capim).push(o);
    }
  }
  for (let i = 0; i < 2600; i++) {
    const a = r() * Math.PI * 2, d = 15 + r() * 400, x = Math.cos(a) * d, z = -110 + Math.sin(a) * d, c = chao.perto(x, z).d - V;
    if (c < 3.5 || chao.margem(x, z) < 7) continue;
    const y = chao.altura(x, z), t = r();
    if (c > 11 && arv.length + ala.length < 340 && Math.sin(x * 0.03 + 2) * Math.sin(z * 0.034) > -0.35) (t < 0.68 ? arv : ala).push(spot(x, y - 0.1, z, r() * 6, 0.95 + r() * 0.85));
    else if (t < 0.4) moita.push(spot(x, y - 0.1, z, r() * 6, 0.9 + r() * 1.1));
    else if (t < 0.5) pedra.push(spot(x, y - 0.2, z, r() * 6, 0.6 + r() * 1.1));
    else if (t < 0.58 && c > 8 && vaca.length < 26 && d < 260) vaca.push(spot(x, y - 0.04, z, r() * 6, 1.1));
    else if (t < 0.66 && c > 6 && feno.length < 30 && d < 260) feno.push(spot(x, y - 0.08, z, r() * 6, 1.05));
  }
  const some = 130;
  mata('c_girassol.tudo', flores, { mat: VENTO, sombra: false, perto: 14, some: 320 });
  mata('c_capim.tudo', capim, { mat: VENTO, sombra: false, perto: 10, some: 70 });
  mata('c_flor.tudo', flor, { mat: VENTO, sombra: false, perto: 10, some: 60, cores: [0xffffff, 0xffc4dd, 0xfff0a0, 0xcfe0ff] });
  mata('c_arvore.tudo', arv, { perto: 45 }); mata('c_alamo.tudo', ala, { perto: 45 });
  mata('c_arbusto.tudo', moita, { perto: 25, some: 260 }); mata('c_pedra.tudo', pedra, { perto: 25, some });
  mata('c_vaca.tudo', vaca, { perto: 25, some: 200 }); mata('c_feno.tudo', feno, { perto: 20, some: 200 });
}

export function roadside(track: Track, chao: Chao, mata: Planta): void {
  const cerca: THREE.Matrix4[] = [], esq: THREE.Matrix4[] = [], dir: THREE.Matrix4[] = [], pneus: THREE.Matrix4[] = [], n = track.samples.length;
  for (let i = 0; i < n; i += 2) {
    if ([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].some((k) => track.at(i + k).fall)) continue;
    const s = track.at(i);
    for (const side of [-1, 1]) {
      const d = side * (s.w / 2 + VERGE + 22), bent = 1 - s.curve * d;
      cerca.push(spot((s.x + s.tz * d) * SCALE, s.y * SCALE - 0.12, (s.z - s.tx * d) * SCALE, s.heading, [1.1, 1.1, Math.max(0.3, bent)]));
    }
  }
  // Placas e pneus por fora das curvas fortes.
  let ultimo = -99;
  for (let i = 0; i < n; i++) {
    const s = track.at(i), forte = Math.abs(s.curve) > 0.0011 && [-2, 2].every((k) => Math.abs(track.at(i + k).curve) <= Math.abs(s.curve));
    if (!forte || i - ultimo < 16 || s.fall) continue;
    ultimo = i;
    const lado = -Math.sign(s.curve);
    for (const k of [-5, 0, 5]) {
      const q = track.at(i + k);
      if (q.fall) continue;
      const d = lado * (q.w / 2 + VERGE + 40), x = (q.x + q.tz * d) * SCALE, z = (q.z - q.tx * d) * SCALE;
      if (chao.margem(x, z) < 3) continue;
      (s.curve > 0 ? esq : dir).push(spot(x, q.y * SCALE - 0.25, z, q.heading + Math.PI + lado * 0.55, 1.5));
    }
    for (let k = -9; k <= 9; k++) {
      const q = track.at(i + k);
      if (q.fall || track.at(i + k + 3).fall || track.at(i + k - 3).fall) continue;
      for (const e of [0, 0.5]) { const p = track.place((i + k + e) * track.step, lado * (q.w / 2 + VERGE + 8)); pneus.push(spot(p.x * SCALE, p.y * SCALE - 0.05, p.z * SCALE, k, 0.82)); }
    }
  }
  mata('c_cerca.tudo', cerca, { sombra: false, perto: 40, some: 330 });
  mata('c_esquerda.tudo', esq, { perto: 50 }); mata('c_direita.tudo', dir, { perto: 50 });
  mata('c_pneus.tudo', pneus, { perto: 25, some: 220 });
}

function landmarks(track: Track, chao: Chao, mata: Planta, group: THREE.Group, gira: THREE.Object3D[]): void {
  const beside = (at: number, d: number, size: number) => {
    const p = track.place(at * track.length, d), x = p.x * SCALE, z = p.z * SCALE;
    return spot(x, chao.altura(x, z) - 0.5, z, p.heading + (d > 0 ? Math.PI * 0.75 : -Math.PI * 0.75), size);
  };
  const moinhos = [beside(0.24, 640, 1.2), beside(0.6, -620, 1.3), beside(0.4, 760, 1.1)];
  mata('c_moinho.torre', moinhos, { perto: 90 });
  for (const m of moinhos) {
    const g = new THREE.Group(), pas = malha('c_moinho.pas');
    m.decompose(g.position, g.quaternion, g.scale);
    pas.position.set(0, 13.1, 3.6);
    g.add(pas); group.add(g); gira.push(pas);
  }
  mata('c_celeiro.tudo', [beside(0.09, 640, 1.15), beside(0.83, 660, 1.1)], { perto: 80 });
  mata('c_balao.tudo', [spot(40, 46, -70, 0, 1), spot(-70, 58, -190, 0, 1.3), spot(110, 64, -230, 0, 1.1), spot(-190, 70, -60, 0, 1.2)], { perto: 90, sombra: false });
  const r = dice(17), nuvens = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2 + r() * 0.2, d = 420 + r() * 330; return spot(Math.cos(a) * d, 105 + r() * 120, -110 + Math.sin(a) * d, r() * 6, 4.2 + r() * 4.5); });
  mata('c_nuvem.tudo', nuvens, { mat: NUVEM, sombra: false, perto: 2000, some: 4000 });
}
/** Nuvens não escurecem com a névoa nem com a própria sombra. */
export const NUVEM = new THREE.ShaderMaterial({
  fog: false,
  uniforms: { sol: { value: CEU.sol }, haze: { value: new THREE.Color(HAZE) } },
  vertexShader: `varying vec3 n, p; attribute vec4 mat; varying float ao;
    void main(){ n = normalize(mat3(instanceMatrix) * normal); ao = mat.w; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 n, p; varying float ao; uniform vec3 sol, haze;
    void main(){ vec3 m = normalize(n); float l = smoothstep(-.5, .9, dot(m, sol)), c = smoothstep(-.9, .7, m.y);
      vec3 k = mix(vec3(.50, .66, .86), vec3(1.0, .985, .95), l * .65 + c * .45) * mix(.86, 1., ao);
      k = mix(haze, k, smoothstep(60., 190., p.y) * .6 + .4);
      gl_FragColor = vec4(k, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

export function sky(cor: { alto: number; meio: number; baixo: number } = { alto: CEU.alto, meio: CEU.meio, baixo: HAZE }): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(cor.alto) }, b: { value: new THREE.Color(cor.meio) }, c: { value: new THREE.Color(cor.baixo) }, s: { value: CEU.sol } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 a, b, c, s;
      void main(){ vec3 d = normalize(p); float h = max(d.y, 0.), g = max(dot(d, s), 0.);
        vec3 k = mix(c, b, smoothstep(.02, .24, h)); k = mix(k, a, smoothstep(.16, .8, h));
        k += vec3(1., .9, .7) * (pow(g, 900.) * 3. + pow(g, 24.) * .22);
        gl_FragColor = vec4(k, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), mat);
  m.renderOrder = ATRAS.ceu;
  return m;
}
