import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BASE, type Track, VERGE } from '../sim/track.ts';
import { pintura } from './art/material.ts';
import { Encosta, ruido } from './encosta.ts';
import { SCALE } from './models.ts';
import { canvas, coberto, dice, gate, GRAMA, Mata, type MataOpcoes, mix, NUVEM, pad, ramp, ribbon, roads, type Scenery, sky, smooth, spot, stands, terrain, water } from './scenery.ts';

/** Ruínas dos Colossos: selva, pirâmides em degraus e um desfiladeiro com rio. */
function selva(nivel: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position, 1.)).xyz; vNm = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; varying vec3 vNm;${GRAMA}`).replace('#include <map_fragment>', `
      vec2 w = vMundo.xz; float perto = smoothstep(80., 6., length(vViewPosition));
      float a = ruido(w * .06), b = ruido(w * .27 + 7.), c = ruido(w * 1.7), f = ruido(w * 9.);
      vec3 relva = mix(vec3(.055, .22, .035), vec3(.24, .47, .07), a * .5 + b * .35 + c * .2) * (1. + (f - .5) * .8 * perto);
      vec3 terra = mix(vec3(.34, .22, .11), vec3(.55, .40, .22), b * .6 + c * .4);
      vec3 pedra = mix(vec3(.30, .27, .20), vec3(.58, .52, .38), ruido(vec2((w.x + w.y) * .7, vMundo.y * .6)) * .8 + c * .2);
      pedra = mix(pedra, relva * .9, smoothstep(.5, .7, b + c * .2) * .7);
      vec3 g = mix(relva, terra, smoothstep(.62, .78, a * .6 + b * .5));
      g = mix(pedra, g, smoothstep(.66, .84, abs(vNm.y) + (c - .5) * .1));
      g = mix(g, vec3(.42, .40, .26), smoothstep(.6, -.2, vMundo.y - (${nivel.toFixed(2)})));
      diffuseColor.rgb = g;`);
  };
  return m;
}
/** Calçada de lajes antigas, com musgo nas juntas. */
function calcada(): THREE.MeshStandardMaterial {
  const r = dice(18), relevo: [number, number, number, number][] = [], tex = canvas(1024, 1024, (c) => {
    c.fillStyle = '#5f6a3c'; c.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 6; x++) { const X = x * 204.8 + (y % 2) * 102, Y = y * 128, v = 150 + r() * 42; relevo.push([X + 5, Y + 5, 195, 118]); c.fillStyle = `rgb(${v | 0},${(v * 0.93) | 0},${(v * 0.74) | 0})`; c.beginPath(); c.roundRect(X + 5, Y + 5, 195, 118, 13); c.fill(); }
    for (let i = 0; i < 16000; i++) { c.fillStyle = r() > 0.5 ? `rgba(255,250,220,${r() * 0.12})` : `rgba(50,42,20,${r() * 0.14})`; const t = 1 + r() * 4; c.fillRect(r() * 1024, r() * 1024, t, t); }
    for (let i = 0; i < 70; i++) { const x = r() < 0.6 ? (r() < 0.5 ? r() * 150 : 1024 - r() * 150) : r() * 1024, y = 40 + r() * 944, t = 12 + r() * 38, g = c.createRadialGradient(x, y, 0, x, y, t); g.addColorStop(0, 'rgba(84,122,44,.6)'); g.addColorStop(1, 'rgba(84,122,44,0)'); c.fillStyle = g; c.fillRect(x - t, y - t, t * 2, t * 2); }
    c.fillStyle = 'rgba(200,80,44,.75)'; for (const x of [34, 972]) c.fillRect(x, 0, 18, 1024);
  }), bump = canvas(512, 512, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512); c.fillStyle = '#fff'; for (const [x, y, w, h] of relevo) { c.beginPath(); c.roundRect(x / 2, y / 2, w / 2, h / 2, 7); c.fill(); } }, false);
  return new THREE.MeshStandardMaterial({ map: tex, bumpMap: bump, bumpScale: 2, roughness: 0.88 });
}
/** Pirâmide em degraus com templo no alto. */
function piramide(x: number, y: number, z: number, lado: number, andares: number, giro: number, mat: THREE.Material, claro: THREE.Material): THREE.Group {
  const g = new THREE.Group(), partes = new Map<THREE.Material, THREE.BufferGeometry[]>(), alto = lado * 0.11, caixa = (w: number, h: number, l: number, px: number, py: number, pz: number, m = mat) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); const uv = o.geometry.getAttribute('uv') as THREE.BufferAttribute, n = o.geometry.getAttribute('normal') as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.abs(n.getX(i)) > 0.5 ? l : w) * 0.11, uv.getY(i) * (Math.abs(n.getY(i)) > 0.5 ? l : h) * 0.11); (partes.get(m) ?? partes.set(m, []).get(m)!).push(o.geometry.translate(px, py, pz)); };
  for (let i = 0; i < andares; i++) { const w = lado * (1 - i * 0.145); caixa(w, alto, w, 0, alto * (i + 0.5), 0); caixa(w + 0.8, 0.6, w + 0.8, 0, alto * (i + 1) - 0.2, 0, claro); }
  const topo = alto * andares, w = lado * (1 - andares * 0.145);
  for (const a of [0, 1, 2, 3]) for (let i = 0; i < andares * 3; i++) { const h = (alto / 3) * (i + 1), d = lado * 0.5 * (1 - (i / (andares * 3)) * andares * 0.145) + lado * 0.05 * (1 - i / (andares * 3)) + 0.6; const [s, c] = [Math.sin((a * Math.PI) / 2), Math.cos((a * Math.PI) / 2)]; caixa(a % 2 ? 2 : lado * 0.2, h, a % 2 ? lado * 0.2 : 2, s * d, h / 2, c * d, claro); }
  caixa(w * 0.8, alto * 1.5, w * 0.8, 0, topo + alto * 0.75, 0, claro); caixa(w * 0.95, alto * 0.35, w * 0.95, 0, topo + alto * 1.6, 0);
  const escuro = new THREE.MeshStandardMaterial({ color: 0x1a1610 }); for (const a of [0, 1, 2, 3]) { const [s, c] = [Math.sin((a * Math.PI) / 2), Math.cos((a * Math.PI) / 2)]; caixa(a % 2 ? 0.3 : w * 0.25, alto, a % 2 ? w * 0.25 : 0.3, s * w * 0.4, topo + alto * 0.5, c * w * 0.4, escuro); }
  // Uma malha por material, em vez de dezenas de blocos.
  for (const [m, lista] of partes) { const o = new THREE.Mesh(mergeGeometries(lista), m); o.castShadow = o.receiveShadow = true; g.add(o); }
  g.position.set(x, y, z); g.rotation.y = giro;
  return g;
}
function alvenaria(cor: string, junta: string): THREE.MeshStandardMaterial {
  const r = dice(6), t = canvas(512, 512, (c) => { c.fillStyle = junta; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { c.fillStyle = cor; c.globalAlpha = 0.72 + r() * 0.28; c.fillRect(x * 128 + (y % 2) * 64 + 2, y * 64 + 2, 124, 60); } c.globalAlpha = 1; for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * 512, q = 14 + r() * 40, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(74,116,46,.7)'); g.addColorStop(1, 'rgba(74,116,46,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); } });
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 });
}

export function buildRuins(track: Track): Scenery {
  const nivel = track.water! * SCALE, r = dice(64);
  const livre = (x: number, z: number) => {
    const n = ruido(x * 0.03 + 3, z * 0.03 + 8), f = ruido(x * 0.11, z * 0.11), longe = smooth(230, 430, Math.hypot(x + 50, z + 20));
    const praca = Math.hypot(Math.max(0, Math.abs(x - 10) - 45), z);
    return mix(0.3, 1 + n * 9 + f * 2, smooth(24, 46, praca)) + longe * (18 + 55 * ruido(x * 0.011 + 2, z * 0.011));
  };
  const chao = new Encosta(track, nivel, livre, 16), solo = selva(nivel), ceu = sky({ alto: 0x2f86c9, meio: 0x8fd0d8, baixo: 0xf3e6b8 }), vento = pintura({ balanco: true });
  const group = new THREE.Group(), matas: Mata[] = [], mata = (nome: string, m: THREE.Matrix4[], o: MataOpcoes = {}) => { if (m.length) { const x = new Mata(nome, m, o); matas.push(x); group.add(x.group); } };
  const voo = track.samples.filter((s) => s.air), meio = voo[voo.length >> 1]!;
  group.add(ceu, terrain(chao, solo, 240, -40, -40), water(chao, nivel, { x: meio.x * SCALE, z: meio.z * SCALE, w: 170, l: 170 }), ...roads(track, solo, calcada()));
  // Mato alto do atalho.
  const mato = new THREE.MeshStandardMaterial({ color: 0x4f8f2c, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  track.lanes.forEach((_, b) => group.add(ribbon(track, (i) => { const s = track.at(i); return s.rough ? [[s.w / 2 + 14, 0.03], [s.w / 4, 0.14], [0, 0.08], [-s.w / 4, 0.14], [-s.w / 2 - 14, 0.03]] : null; }, mato, 300, b)));
  for (const p of track.ramps) group.add(ramp(track, p.s, p.d, p.w, p.len, p.h, p.glide, p.b));
  for (const p of track.pads) group.add(pad(track, p.s, p.d, p.w, p.len, p.b));
  group.add(gate(track));
  stands(track, chao, mata, [-170, 150, 430], false);

  const L: Record<string, THREE.Matrix4[]> = {}, poe = (nome: string, m: THREE.Matrix4) => { (L[nome] ??= []).push(m); };
  const altos: [number, number, number][] = [], longeDe = (x: number, z: number, d: number) => altos.every(([a, b, q]) => Math.hypot(x - a, z - b) > q + d);
  // Pirâmides e colossos sentados, só onde cabem.
  const A = alvenaria('#cdbf90', '#7d7350'), B = alvenaria('#e6d9ad', '#9a8d62');
  for (const [fx, lado, n] of [[0.11, 52, 5], [0.3, 44, 5], [0.5, 60, 5], [0.68, 46, 4], [0.86, 50, 5]] as const) for (const s of [1, -1]) {
    const i = track.place(fx * track.length, 0).i, q = track.at(i), d = s * (q.w / 2 + VERGE + lado * 17), x = (q.x + q.tz * d) * SCALE, z = (q.z - q.tx * d) * SCALE;
    if (chao.perto(x, z) < lado * 0.72 + 7 || !longeDe(x, z, lado * 0.7)) continue;
    altos.push([x, z, lado * 0.72]); group.add(piramide(x, chao.altura(x, z) - 3, z, lado, n, q.heading, A, B)); break;
  }
  for (let fx = 0.04; fx < 0.98; fx += 0.045) for (const s of [1, -1]) {
    const i = track.place(fx * track.length, 0).i, q = track.at(i), d = s * (q.w / 2 + VERGE + 130), x = (q.x + q.tz * d) * SCALE, z = (q.z - q.tx * d) * SCALE;
    if (q.air || chao.perto(x, z) < 12.5 || !longeDe(x, z, 7)) continue;
    altos.push([x, z, 7]); poe('c_estatua.tudo', spot(x, Math.max(chao.altura(x, z), q.y * SCALE - 1.5) - 0.4, z, q.heading - (s * Math.PI) / 2, 1.1)); break;
  }
  track.lanes.forEach((lane, b) => lane.samples.forEach((s, k) => {
    if (s.air) return;
    const i = b * BASE + k;
    for (const lado of [-1, 1]) {
      const d = lado * (s.w / 2 + s.verge + 16), x = (s.x + s.tz * d) * SCALE, z = (s.z - s.tx * d) * SCALE;
      if (coberto(track, i, d, 150)) continue;
      // Muro baixo nos trechos de templo; selva nos outros.
      if (Math.sin(k * 0.045 + b) > 0.1) poe('c_murete.tudo', spot(x, s.y * SCALE - 0.15, z, s.heading, [1, 1, Math.max(0.5, 1 - s.curve * d)]));
      else if (r() < 0.45) poe('c_samambaia.tudo', spot(x, s.y * SCALE - 0.1, z, r() * 6, 0.9 + r() * 0.9));
      if (k % 14 === 7) { const e = lado * (s.w / 2 + s.verge + 34); poe(r() < 0.55 ? 'c_braseiro.tudo' : 'c_coluna.tudo', spot((s.x + s.tz * e) * SCALE, s.y * SCALE - 0.3, (s.z - s.tx * e) * SCALE, s.heading, 1.2)); }
      for (let q = 0; q < 3; q++) if (r() < 0.4) { const e = lado * (s.w / 2 + 24 + r() * Math.max(0, s.verge - 30)); poe('c_capim.tudo', spot((s.x + s.tz * e) * SCALE, s.y * SCALE - 0.02, (s.z - s.tx * e) * SCALE, r() * 6, 0.5 + r() * 0.6)); }
      if (s.rough) for (let q = 0; q < 6; q++) { const e = lado * r() * s.w * 0.5; poe('c_capim.tudo', spot((s.x + s.tz * e) * SCALE, s.y * SCALE, (s.z - s.tx * e) * SCALE, r() * 6, 0.9 + r() * 0.7)); }
    }
  }));
  let ultimo = -99;
  track.samples.forEach((s, i) => {
    if (Math.abs(s.curve) < 0.0009 || i - ultimo < 14 || s.air || ![-2, 2].every((k) => Math.abs(track.at(i + k).curve) <= Math.abs(s.curve))) return;
    ultimo = i; const lado = -Math.sign(s.curve);
    for (const k of [-5, 0, 5]) { const q = track.at(i + k), d = lado * (q.w / 2 + q.verge + 36); if (!coberto(track, i + k, d, 190)) poe(s.curve > 0 ? 'c_esquerda.tudo' : 'c_direita.tudo', spot((q.x + q.tz * d) * SCALE, q.y * SCALE - 0.1, (q.z - q.tx * d) * SCALE, q.heading + Math.PI + lado * 0.55, 1.5)); }
  });
  for (let i = 0; i < 3900; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 360, x = -40 + Math.cos(a) * d, z = -40 + Math.sin(a) * d, c = chao.perto(x, z);
    if (c < 12 || !longeDe(x, z, 1)) continue;
    const y = chao.altura(x, z), inclina = Math.hypot(chao.altura(x + 1, z) - y, chao.altura(x, z + 1) - y), t = r();
    if (y < nivel + 0.8 || inclina > 0.8) continue;
    if (t < 0.24 && c > 15) poe('c_figueira.tudo', spot(x, y - 0.2, z, r() * 6, 0.9 + r() * 0.9));
    else if (t < 0.42 && c > 13) poe('c_palmeira.tudo', spot(x, y - 0.1, z, r() * 6, 0.9 + r() * 0.7));
    else if (t < 0.72) poe('c_samambaia.tudo', spot(x, y - 0.1, z, r() * 6, 1 + r() * 1.5));
    else if (t < 0.8) poe('c_arbusto.tudo', spot(x, y - 0.1, z, r() * 6, 1 + r()));
    else if (t < 0.82) poe('c_coluna.tudo', spot(x, y - 0.5, z, r() * 6, 1 + r() * 0.6));
  }
  const O: Record<string, MataOpcoes> = {
    'c_estatua.tudo': { perto: 45 }, 'c_murete.tudo': { perto: 30, some: 330 }, 'c_samambaia.tudo': { mat: vento, perto: 9, some: 110, sombra: false }, 'c_capim.tudo': { mat: vento, perto: 10, some: 70, sombra: false }, 'c_braseiro.tudo': { perto: 25, some: 300 }, 'c_coluna.tudo': { perto: 35, some: 330 },
    'c_figueira.tudo': { perto: 26 }, 'c_palmeira.tudo': { perto: 14, some: 330 }, 'c_arbusto.tudo': { perto: 25, some: 220 }, 'c_esquerda.tudo': { perto: 50 }, 'c_direita.tudo': { perto: 50 },
  };
  for (const [nome, lista] of Object.entries(L)) mata(nome, lista, O[nome]);
  mata('c_nuvem.tudo', Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * 6.283 + r() * 0.2, d = 460 + r() * 330; return spot(Math.cos(a) * d, 120 + r() * 130, Math.sin(a) * d, r() * 6, 4.2 + r() * 4.5); }), { mat: NUVEM, sombra: false, perto: 2000, some: 4000 });
  group.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  return { group, ceu, lago: null, clima: { nevoa: 0xd9dcae, perto: 70, longe: 760, sol: 0xffe6b0, forca: 2.9, ambiente: 0.95 }, update(cam) { for (const m of matas) m.update(cam); } };
}
