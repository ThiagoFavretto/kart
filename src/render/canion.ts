import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BASE, type Track, VERGE } from '../sim/track.ts';
import { forma } from './art/loja.ts';
import { GRAMA, pintura, RUIDO, TEMPO } from './art/material.ts';
import { SCALE } from './models.ts';
import { canvas, coberto, dice, gate, lados, malha, Mata, type MataOpcoes, mix, NUVEM, onTrack, pad, parado, ramp, type Relevo, ribbon, roads, type Scenery, sky, smooth, spot, stands, terrain, vira, water } from './scenery.ts';

/** Cânion das Cachoeiras: paredões em camadas, lago de mergulho, ponte sobre a largada e cachoeiras. */
const V = VERGE * SCALE;

const acaso = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function ruido(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j);
  return mix(mix(acaso(i, j), acaso(i + 1, j), u), mix(acaso(i, j + 1), acaso(i + 1, j + 1), u), v);
}
/** Altura em patamares, com paredes íngremes entre eles. */
const degrau = (h: number, t = 7) => (Math.floor(h / t) + smooth(0.62, 0.95, h / t - Math.floor(h / t))) * t;

interface P { x: number; y: number; z: number; w: number; v: number }
class Vale implements Relevo {
  readonly nivel: number;
  private readonly chao: P[] = [];
  private readonly lago: P[] = [];
  private readonly alto: P[] = [];
  constructor(track: Track) {
    this.nivel = track.water! * SCALE;
    for (const l of track.lanes) l.samples.forEach((s, i) => {
      if (i % 2) return;
      const p = { x: s.x * SCALE, y: s.y * SCALE, z: s.z * SCALE, w: (s.w * SCALE) / 2, v: s.verge * SCALE };
      if (s.deck) this.alto.push(p); else if (!s.air) this.chao.push(p);
      if (s.air || s.water) this.lago.push(p);
    });
  }
  private beira(lista: P[], x: number, z: number): { d: number; p: P } {
    let d = Infinity, p = lista[0]!;
    for (const s of lista) { const e = Math.hypot(x - s.x, z - s.z) - s.w; if (e < d) { d = e; p = s; } }
    return { d, p };
  }
  /** Distância até a beira do asfalto mais próximo que toca o chão. */
  perto(x: number, z: number): number { return this.beira(this.chao, x, z).d; }
  /** Distância até a ponte. */
  ponte(x: number, z: number): number { return this.beira(this.alto, x, z).d; }
  altura(x: number, z: number): number {
    const { nivel } = this, n = ruido(x * 0.06 + 9, z * 0.06) - 0.5;
    let d = Infinity, soma = 0, y = 0, v = V;
    for (const s of this.chao) {
      const r = Math.hypot(x - s.x, z - s.z), e = r - s.w, k = 1 / (1 + r * r * r * r);
      if (e < d) { d = e; v = s.v; }
      soma += k; y += k * s.y;
    }
    y /= soma;
    const centro = Math.hypot(x + 48, z + 24), longe = smooth(230, 420, centro);
    let h = degrau(4 + 34 * ruido(x * 0.013 + 3, z * 0.013 + 1) * smooth(0.25, 0.8, ruido(x * 0.013 + 3, z * 0.013 + 1) + 0.2) + n * 5) + longe * degrau(66 * ruido(x * 0.009, z * 0.009 + 5), 11);
    // Praça da largada e vale do miolo, com a lagoa onde caem as cachoeiras.
    h = mix(0.3, h, smooth(26, 40, Math.hypot(Math.max(0, Math.abs(x - 16) - 34), z) + n * 6));
    const miolo = Math.hypot((x - 92) / 62, (z + 70) / 42);
    h = mix(nivel - 4.5, h, smooth(0.62, 0.98, miolo + n * 0.25));
    const dl = this.beira(this.lago, x, z).d;
    h = mix(nivel - 11 + n * 5, h, smooth(24, 34, dl + n * 12));
    // Debaixo da ponte o chão não passa do tabuleiro.
    if (d > v) { const q = this.beira(this.alto, x, z); if (q.d < 14) h = Math.min(h, mix(q.p.y - 4, h, smooth(4, 14, q.d))); }
    const solto = smooth(v + 1, v + 7 + n * 4, d);
    const solo = mix(y - 0.12 - 0.5 * smooth(v, v + 5, d), h, solto);
    // Junto ao asfalto o terreno fica abaixo da faixa de beira.
    return solo - 0.6 * (1 - smooth(v - 1.5, v + 1.5, d));
  }
}

let rochaMat: THREE.MeshStandardMaterial | null = null;
/** Rocha em camadas nas paredes, areia e relva no plano, fundo de lago com luz ondulando. */
function rocha(nivel: number): THREE.MeshStandardMaterial {
  if (rochaMat) return rochaMat;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.cantos = RUIDO;
    s.uniforms.tempo = TEMPO;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position, 1.)).xyz; vNm = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; varying vec3 vNm; uniform float tempo;${GRAMA}`)
      .replace('#include <map_fragment>', `
        vec2 w = vMundo.xz; float dist = length(vViewPosition), perto = smoothstep(90., 8., dist);
        float a = ruido(w * .07), b = ruido(w * .31 + 7.), c = ruido(w * 2.3), f = ruido(w * 9.);
        // Camadas inclinadas de leve, com espessuras diferentes.
        float y = vMundo.y + a * 2.2 + w.x * .02;
        float k = ruido(vec2(y * .55, 3.)), l = ruido(vec2(y * 1.9, 11.)), fino = ruido(vec2(y * 6., 1. + b));
        vec3 pedra = mix(vec3(.47, .15, .075), vec3(.84, .42, .19), k);
        pedra = mix(pedra, vec3(.93, .66, .40), smoothstep(.62, .8, l) * .75);
        pedra *= .82 + .36 * mix(.5, fino, .8) ;
        pedra *= 1. + (ruido(vec2((w.x + w.y) * 1.3, y * .5)) - .5) * .35;
        vec3 areia = mix(vec3(.74, .42, .20), vec3(.90, .62, .34), b * .7 + c * .3);
        areia *= 1. + (f - .5) * .22 * perto;
        vec3 relva = mix(vec3(.16, .36, .06), vec3(.42, .60, .12), b * .6 + c * .5) * (1. + (f - .5) * .5 * perto);
        vec3 plano = mix(areia, relva, smoothstep(.42, .56, a * .7 + c * .22 + b * .14));
        vec3 g = mix(pedra, plano, smoothstep(.72, .86, abs(vNm.y) + (c - .5) * .1));
        float fundo = ${nivel.toFixed(2)} - vMundo.y;
        vec3 leito = mix(vec3(.62, .55, .38), vec3(.86, .80, .58), b * .6 + .4 * sin(w.x * 3. + a * 9. + w.y * 1.4) * .5 + .2);
        vec2 q = w * .55 + vec2(a, b); float t = tempo * .7;
        float rede = 1. - abs(sin(q.x + sin(q.y * 1.3 + t) * 1.1) * sin(q.y - t * .8 + sin(q.x * 1.7 - t) * 1.2));
        leito *= .78 + pow(rede, 7.) * .5;
        leito = mix(leito, pedra, smoothstep(.8, .6, abs(vNm.y)) * .7);
        g = mix(g, leito, smoothstep(-.1, .5, fundo));
        g *= 1. - .35 * smoothstep(.5, .0, abs(fundo + .25));
        diffuseColor.rgb = g;`);
  };
  return (rochaMat = m);
}

/** Água que cai: riscos que descem e espuma nas pontas. uv.y vai de 0, no alto, a 1, embaixo. */
function queda(alfa: number, comprida: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { alfa: { value: alfa }, comp: { value: comprida } }]),
    vertexShader: '#include <fog_pars_vertex>\nvarying vec2 v; void main(){ v = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec2 v; uniform float tempo, alfa, comp;${GRAMA}
      void main(){ vec2 p = vec2(v.x * 9., v.y * comp - tempo * 7.);
        float a = ruido(p * vec2(2.2, .22)), b = ruido(p * vec2(5., .5) + 9.), n = a * .6 + b * .4;
        float borda = smoothstep(0., .1, v.x + (b - .5) * .09) * smoothstep(1., .9, v.x + (a - .5) * .09);
        float esp = max(smoothstep(.1, .0, v.y), smoothstep(.72, 1., v.y));
        vec3 c = mix(vec3(.38, .74, .90), vec3(1.), smoothstep(.35, .72, n) * .85 + esp * .6);
        gl_FragColor = vec4(c * 1.02, borda * min(1., alfa * (.55 + n * .75) + esp * .25) * smoothstep(0., .03, v.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
const comTempo = (m: THREE.ShaderMaterial) => { m.uniforms.tempo = TEMPO; m.uniforms.cantos = RUIDO; return m; };

/** Cachoeira que escorre pelo relevo, a partir de um ponto da pista, olhando para fora dela. */
function cascata(track: Track, vale: Vale, s: number, lado: 1 | -1, larga: number, b = 0): THREE.Mesh | null {
  const p = track.place(s, 0, b), q = track.at(p.i), de = (q.w / 2 + q.verge) * SCALE + 0.5;
  const ox = Math.cos(p.heading) * lado, oz = -Math.sin(p.heading) * lado, X = p.x * SCALE, Z = p.z * SCALE;
  const perfil: [number, number][] = [];
  for (let u = de; u < de + 34; u += 0.4) perfil.push([u, vale.altura(X + ox * u, Z + oz * u)]);
  const topo = perfil.reduce((m, [, y], i) => (y > perfil[m]![1] + 0.4 ? i : m), 0);
  const alto = perfil[topo]![1], base = perfil[0]![1];
  // Começa no pé da parede, não no gramado antes dela; ladeira suave não vira cachoeira.
  let pe = topo;
  while (pe > 0 && perfil[pe]![1] > base + 0.8) pe--;
  if (alto - base < 6 || perfil[topo]![0] - perfil[pe]![0] > (alto - base) * 1.1) return null;
  const N = 12, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const linha = perfil.slice(Math.max(0, pe - 2), Math.min(perfil.length, topo + 6)).reverse();
  linha.forEach(([u], i) => {
    for (let j = 0; j <= N; j++) {
      const t = (j / N - 0.5) * larga, x = X + ox * u - oz * t, z = Z + oz * u + ox * t;
      // A lâmina salta um pouco para fora da parede.
      let y = -Infinity;
      for (const e of [0, 0.7, 1.4]) y = Math.max(y, vale.altura(x + ox * e, z + oz * e));
      pos.push(x, y + 0.3, z); uv.push(j / N, i / (linha.length - 1));
      if (i && j) { const o = i * (N + 1) + j; idx.push(o, o - 1, o - N - 1, o - 1, o - N - 2, o - N - 1); }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  return new THREE.Mesh(geo, comTempo(queda(1, (alto - base) * 1.4)));
}

/** Tabuleiro de madeira, mureta e pilares do trecho elevado. */
function ponte(track: Track, vale: Vale, mata: (n: string, m: THREE.Matrix4[], o?: MataOpcoes) => void): THREE.Object3D[] {
  const r = dice(3), at = (i: number) => track.at(i), half = (i: number) => at(i).w / 2;
  const madeira = canvas(128, 256, (c) => { c.fillStyle = '#a86a3c'; c.fillRect(0, 0, 128, 256); for (let y = 0; y < 256; y += 32) { c.fillStyle = `rgba(80,40,15,${0.08 + r() * 0.2})`; c.fillRect(0, y, 128, 32); c.fillStyle = 'rgba(50,26,10,.75)'; c.fillRect(0, y, 128, 3); for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(70,36,14,.25)'; c.fillRect(r() * 90, y + 4 + r() * 26, 20 + r() * 50, 1.5); } } });
  const mat = new THREE.MeshStandardMaterial({ map: madeira, roughness: 0.8, side: THREE.DoubleSide });
  const out: THREE.Object3D[] = lados((s) => ribbon(track, (i) => (at(i).deck ? vira(s, [[half(i) + 10, 0.03], [half(i) + 26, 0.05], [half(i) + 27, -0.1], [half(i) + 26, -1.0], [0, -1.15]]) : null), mat, 90));
  for (const o of out) o.castShadow = true;
  const muro: THREE.Matrix4[] = [], pedra = new THREE.MeshStandardMaterial({ color: 0xc98a5e, roughness: 0.92 });
  track.samples.forEach((s, i) => {
    if (!s.deck) return;
    for (const lado of [-1, 1]) { const d = lado * (s.w / 2 + 19); muro.push(spot((s.x + s.tz * d) * SCALE, s.y * SCALE + 0.05, (s.z - s.tx * d) * SCALE, s.heading, [1, 1, Math.max(0.5, 1 - s.curve * d)])); }
    if (i % 9 !== 4) return;
    const x = s.x * SCALE, z = s.z * SCALE, chao = vale.altura(x, z), alto = s.y * SCALE - 1 - chao;
    // Nenhum pilar em cima da pista de baixo.
    if (vale.perto(x, z) < 11 || alto < 2) return;
    const g = new THREE.Group();
    for (const lado of [-1, 1]) { const m = new THREE.Mesh(new RoundedBoxGeometry(1.7, alto + 2, 1.7, 2, 0.25), pedra); m.position.set(lado * s.w * SCALE * 0.4, chao + alto / 2 - 1, 0); m.castShadow = m.receiveShadow = true; g.add(m); }
    const viga = new THREE.Mesh(new RoundedBoxGeometry(s.w * SCALE + 1.5, 1.1, 2, 2, 0.2), pedra); viga.position.y = s.y * SCALE - 1.5; viga.castShadow = true; g.add(viga);
    g.position.set(x, 0, z); g.rotation.y = s.heading;
    out.push(g);
  });
  mata('c_mureta.tudo', muro, { perto: 40, some: 400 });
  return out;
}

/** Areia fofa do atalho. */
function areal(track: Track): THREE.Object3D[] {
  const r = dice(21), tex = canvas(512, 512, (c) => {
    c.fillStyle = '#d8b878'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) { const y = r() * 512; c.strokeStyle = `rgba(${r() > 0.5 ? '255,236,190' : '130,92,44'},.22)`; c.lineWidth = 2 + r() * 5; c.beginPath(); c.moveTo(-10, y); c.bezierCurveTo(150, y + r() * 40 - 20, 340, y + r() * 40 - 20, 522, y); c.stroke(); }
    for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(90,60,30,${r() * 0.25})`; c.fillRect(r() * 512, r() * 512, 2, 2); }
  }), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return track.lanes.map((_, b) => ribbon(track, (i) => { const s = track.at(i); return s.rough ? [[s.w / 2 + 14, 0.03], [s.w / 4, 0.16], [0, 0.1], [-s.w / 4, 0.16], [-s.w / 2 - 14, 0.03]] : null; }, mat, 300, b));
}

function enfeites(track: Track, vale: Vale, mata: (n: string, m: THREE.Matrix4[], o?: MataOpcoes) => void): void {
  const r = dice(42), VENTO = pintura({ balanco: true }), n = vale.nivel;
  const L: Record<string, THREE.Matrix4[]> = {}, poe = (nome: string, m: THREE.Matrix4) => { (L[nome] ??= []).push(m); };
  track.lanes.forEach((lane, b) => lane.samples.forEach((s, k) => {
    if (s.air || s.deck) return;
    const i = b * BASE + k;
    for (const lado of [-1, 1]) {
      const em = (d: number): [number, number] => [(s.x + s.tz * d) * SCALE, (s.z - s.tx * d) * SCALE], borda = s.w / 2 + s.verge;
      if (coberto(track, i, lado * (borda + 20), 150)) continue;
      const [x, z] = em(lado * (borda + 14)), [fx, fz] = em(lado * (borda + 150)), cai = vale.altura(fx, fz) < s.y * SCALE - 2;
      // Onde a beira dá para o vazio, mureta; debaixo d'água, corais e pedras.
      if (s.water) { if (r() < 0.55) poe(r() < 0.55 ? 'c_coral.tudo' : 'c_alga.tudo', spot(x + r() * 2 - 1, vale.altura(x, z) + 0.2, z + r() * 2 - 1, r() * 6, 0.9 + r() * 1.1)); else if (r() < 0.3) poe('c_rochedo.tudo', spot(x, vale.altura(x, z) - 0.2, z, r() * 6, 0.5 + r() * 0.5)); }
      else if (cai && s.y * SCALE > n + 1) poe('c_mureta.tudo', spot(x, s.y * SCALE - 0.1, z, s.heading, [1, 1, Math.max(0.5, 1 - s.curve * lado * borda)]));
      else if (r() < 0.16) poe('c_rochedo.tudo', spot(x, s.y * SCALE - 0.4, z, r() * 6, 0.5 + r() * 0.6));
      // Tufos na beira.
      if (!s.water) for (let q = 0; q < 3; q++) { const d = lado * (s.w / 2 + 20 + r() * (s.verge - 24)), [a, c] = em(d); if (r() < 0.5) poe('c_capim.tudo', spot(a, s.y * SCALE - 0.02, c, r() * 6, 0.5 + r() * 0.6)); }
    }
  }));
  // Placas por fora das curvas.
  let ultimo = -99;
  track.samples.forEach((s, i) => {
    const forte = Math.abs(s.curve) > 0.0009 && [-2, 2].every((k) => Math.abs(track.at(i + k).curve) <= Math.abs(s.curve));
    if (!forte || i - ultimo < 14 || s.air || s.deck) return;
    ultimo = i;
    const lado = -Math.sign(s.curve);
    for (const k of [-5, 0, 5]) { const q = track.at(i + k), d = lado * (q.w / 2 + q.verge + 34); if (!q.deck && !coberto(track, i + k, d, 190)) poe(s.curve > 0 ? 'c_esquerda.tudo' : 'c_direita.tudo', spot((q.x + q.tz * d) * SCALE, q.y * SCALE - 0.1, (q.z - q.tx * d) * SCALE, q.heading + Math.PI + lado * 0.55, 1.5)); }
  });
  for (let i = 0; i < 5200; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 380, x = -48 + Math.cos(a) * d, z = -24 + Math.sin(a) * d, c = vale.perto(x, z) - V;
    if (c < 4 || vale.ponte(x, z) < 5) continue;
    const y = vale.altura(x, z), inclina = Math.hypot(vale.altura(x + 1, z) - y, vale.altura(x, z + 1) - y), t = r();
    if (y < n - 1.5) { if (t < 0.5 && inclina < 0.6) poe(t < 0.28 ? 'c_alga.tudo' : 'c_coral.tudo', spot(x, y, z, r() * 6, 1 + r() * 1.6)); continue; }
    if (inclina > 0.45 || y < n + 0.6) continue;
    const verde = ruido(x * 0.03 + 4, z * 0.03) > 0.45;
    if (verde && t < 0.5) poe('c_pinheiro.tudo', spot(x, y - 0.2, z, r() * 6, 0.9 + r() * 1.0));
    else if (!verde && t < 0.2) poe('c_cacto.tudo', spot(x, y - 0.1, z, r() * 6, 1 + r() * 0.8));
    else if (t < 0.6) poe('c_arbusto.tudo', spot(x, y - 0.1, z, r() * 6, 0.8 + r() * 0.9));
    else if (t < 0.7) poe('c_rochedo.tudo', spot(x, y - 0.4, z, r() * 6, 0.7 + r() * 1.5));
    else if (t < 0.72 && c > 8) poe('c_pilar.tudo', spot(x, y - 1, z, r() * 6, 0.9 + r() * 1.1));
  }
  const O: Record<string, MataOpcoes> = {
    'c_coral.tudo': { perto: 22, some: 170, sombra: false, cores: [0xff6f91, 0xffb14a, 0xb07cff, 0xff5a4a, 0x5ad1c8] }, 'c_alga.tudo': { mat: VENTO, perto: 20, some: 170, sombra: false },
    'c_capim.tudo': { mat: VENTO, sombra: false, perto: 10, some: 70 }, 'c_rochedo.tudo': { perto: 30, some: 260 }, 'c_arbusto.tudo': { perto: 25, some: 220 }, 'c_cacto.tudo': { perto: 30, some: 260 },
    'c_mureta.tudo': { perto: 30, some: 330 }, 'c_pinheiro.tudo': { perto: 40, some: 420 }, 'c_pilar.tudo': { perto: 50 }, 'c_esquerda.tudo': { perto: 50 }, 'c_direita.tudo': { perto: 50 },
  };
  for (const [nome, lista] of Object.entries(L)) mata(nome, lista, O[nome]);
  mata('c_balao.tudo', [spot(70, 62, -60, 0, 1.1), spot(-120, 70, -10, 0, 1.3), spot(10, 84, 190, 0, 1.2)], { perto: 90, sombra: false });
  mata('c_nuvem.tudo', Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * Math.PI * 2 + r() * 0.2, d = 460 + r() * 330; return spot(Math.cos(a) * d, 125 + r() * 130, Math.sin(a) * d, r() * 6, 4.2 + r() * 4.5); }), { mat: NUVEM, sombra: false, perto: 2000, some: 4000 });
}

/** Cardumes que dão voltas no lago. */
function peixes(track: Track): { mesh: THREE.InstancedMesh; nada(): void } {
  const r = dice(8), molhado = track.lanes.flatMap((l) => l.samples.filter((s) => s.water)), N = 70, o = new THREE.Object3D(), cor = new THREE.Color();
  const mesh = new THREE.InstancedMesh(forma('c_peixe.tudo'), pintura(), N);
  const lista = Array.from({ length: N }, (_, i) => {
    const s = molhado[Math.floor(((i - (i % 7)) / N) * molhado.length)]!;
    mesh.setColorAt(i, cor.set([0xff8a2a, 0xffd23f, 0x4fb4ff, 0xff5d8f, 0x9d6bff][Math.floor(i / 7) % 5]!));
    return { x: s.x * SCALE, y: s.y * SCALE + 3 + r() * 3.5, z: s.z * SCALE, raio: 8 + (Math.floor(i / 7) % 3) * 3 + r() * 2, fase: Math.floor(i / 7) * 2 + (i % 7) * 0.13 + r() * 0.08, v: 0.22 + (Math.floor(i / 7) % 4) * 0.05, t: 0.6 + r() * 0.5 };
  });
  mesh.frustumCulled = false;
  const nada = () => {
    lista.forEach((p, i) => {
      const a = p.fase + TEMPO.value * p.v;
      o.position.set(p.x + Math.cos(a) * p.raio, p.y + Math.sin(a * 2.3 + i) * 0.4, p.z + Math.sin(a) * p.raio);
      o.rotation.y = -a + Math.sin(TEMPO.value * 9 + i) * 0.16;
      o.scale.setScalar(p.t); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  nada();
  return { mesh, nada };
}

export function buildCanyon(track: Track): Scenery {
  const group = new THREE.Group(), vale = new Vale(track), matas: Mata[] = [], ceu = sky(), chao = rocha(vale.nivel);
  const mata = (nome: string, m: THREE.Matrix4[], o: MataOpcoes = {}) => { if (m.length) { const x = new Mata(nome, m, o); matas.push(x); group.add(x.group); } };
  group.add(ceu, terrain(vale, chao, 260, -48, -24), water(vale, vale.nivel, { x: -30, z: 0, w: 560, l: 620 }), ...roads(track, chao), ...areal(track), ...ponte(track, vale, mata));
  for (const p of track.ramps) group.add(ramp(track, p.s, p.d, p.w, p.len, p.h, p.glide, p.b));
  for (const p of track.pads) group.add(pad(track, p.s, p.d, p.w, p.len, p.b));
  group.add(gate(track));
  stands(track, vale, mata, [-170, 150, 430], false);
  // Arcos de pedra sobre a pista; no caminho estreito, um deles tem cortina d'água.
  const naPista = (b: number, f: number) => { const l = track.lanes[b]!; return l.s0 + (l.s1 - l.s0) * f; };
  for (const [s, b, t] of [[0.115 * track.length, 0, 2], [naPista(1, 0.36), 1, 1.5], [naPista(1, 0.5), 1, 1.55], [naPista(1, 0.64), 1, 1.5], [0.745 * track.length, 0, 2.3]] as const) {
    const m = malha('c_arco.tudo'), g = new THREE.Group(); m.scale.setScalar(t); g.add(m); onTrack(track, s, 0, g, -0.3, b); group.add(g);
  }
  const cortina = new THREE.Mesh(new THREE.PlaneGeometry(25, 14).rotateX(Math.PI).translate(0, 6.6, -7.5), comTempo(queda(0.62, 12)));
  const gc = new THREE.Group(); gc.add(cortina); group.add(onTrack(track, naPista(1, 0.5), 0, gc, 0, 1));
  for (let f = 0.02; f < 0.99; f += 0.045) {
    const i = track.place(f * track.length, 0).i, s = track.at(i);
    if (s.air || s.deck || s.water || s.y < 20) continue;
    for (const lado of [-1, 1] as const) { if (coberto(track, i, lado * (s.w / 2 + s.verge + 200), 200)) continue; const c = cascata(track, vale, f * track.length, lado, 7 + ((f * 997) % 1) * 7); if (c) group.add(c); }
  }
  enfeites(track, vale, mata);
  const cardume = peixes(track);
  group.add(cardume.mesh);
  parado(group);
  gc.updateMatrixWorld(true);
  return { group, ceu, lago: vale.nivel, cortina: new THREE.Vector3(0, 0, -7.5).applyMatrix4(gc.matrixWorld), update(cam) { for (const m of matas) m.update(cam); if (cam.y < vale.nivel + 8) cardume.nada(); } };
}
