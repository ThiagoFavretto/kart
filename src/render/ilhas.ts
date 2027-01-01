import * as THREE from 'three';
import { BASE, HOOP, type Hoop, type Pad, type Track } from '../sim/track.ts';
import { CEU } from './art/luz.ts';
import { GRAMA, pintura, RUIDO, TEMPO } from './art/material.ts';
import { ruido } from './encosta.ts';
import { SCALE } from './models.ts';
import { ATRAS, canvas, coberto, dice, gate, lados, malha, Mata, type MataOpcoes, mix, NUVEM, onTrack, pad, parado, pedacos, ramp, type Relevo, ribbon, roads, type Scenery, sky, smooth, spot, stands, vira, vizinhos } from './scenery.ts';

/** Ilhas do Vento: ilhas soltas sobre um mar de nuvens, passarelas seguras por balões, moinhos e argolas. */
const MAR = -30, NEVOA = 0xffe3cf;

/** Grama em cima; terra e pedra em camadas por baixo. */
function solo(pedra: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.cantos = RUIDO;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying float vAlto;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 mundo = vec4(position, 1.);
      #ifdef USE_INSTANCING
        mundo = instanceMatrix * mundo;
      #endif
      vMundo = (modelMatrix * mundo).xyz; vAlto = position.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; varying float vAlto;${GRAMA}`)
      .replace('#include <map_fragment>', `
        vec2 w = vMundo.xz; float dist = length(vViewPosition), perto = smoothstep(70., 6., dist);
        float a = ruido(w * .06), b = ruido(w * .27 + 7.), c = ruido(w * 2.1), f = ruido(w * 11.);
        ${pedra ? `
        float y = vMundo.y + a * 3. + b * 1.2, k = ruido(vec2(y * .7, 3.)), l = ruido(vec2(y * 2.4, w.x * .12 + w.y * .1));
        vec3 g = mix(vec3(.30, .19, .22), vec3(.66, .47, .42), k * .6 + l * .5);
        g *= .8 + .4 * ruido(vec2((w.x + w.y) * .9, y * .35));
        // Luz quente que volta das nuvens.
        g = mix(g, vec3(.95, .66, .55), smoothstep(2., ${(MAR + 4).toFixed(1)}, vMundo.y) * .45);` : `
        vec3 g = mix(vec3(.10, .36, .10), vec3(.33, .60, .13), a * .75 + b * .35);
        g = mix(g, vec3(.62, .70, .20), smoothstep(.6, .9, ruido(w * .035 + 20.)) * .5);
        g *= 1. + ((c - .5) * .25 + (f - .5) * .7) * perto;`}
        diffuseColor.rgb = g;`);
  };
  m.customProgramCacheKey = () => `solo${pedra}`;
  return m;
}

/** Forma da ilha em cada amostra: quanto sobra de chão além da cerca, de cada lado, e a fundura da pedra. */
class Ilha implements Relevo {
  readonly sobra = new Map<number, [number, number]>();
  readonly fundo = new Map<number, number>();
  private readonly track: Track;
  constructor(track: Track) {
    this.track = track;
    track.lanes.forEach((l, b) => {
      const n = l.samples.length, at = (k: number) => l.samples[b ? Math.max(0, Math.min(n - 1, k)) : (k + n) % n]!;
      const bruto = l.samples.map((s, k): [number, number, number] => {
        const i = b * BASE + k;
        // Perto de passarela ou voo a ilha acaba em ponta.
        let fim = 12;
        for (let e = -12; e <= 12; e++) if (at(k + e).deck || at(k + e).air) fim = Math.min(fim, Math.abs(e));
        const t = smooth(0, 12, fim), largada = b === 0 && Math.abs(track.delta(0, k * track.step)) < 900;
        const lado = (sinal: 1 | -1): number => {
          const de = s.w / 2 + s.verge + 20, quer = largada ? 300 : (90 + 210 * ruido(k * 0.07 + 5 * sinal, b * 3 + 1)) * t;
          for (let e = 0; e < quer; e += 25) {
            const d = sinal * (de + e);
            if (d * s.curve > 0.75 || this.ocupado(i, s.x + s.tz * d, s.z - s.tx * d, s.y)) return Math.max(0, e - 25);
          }
          return quer;
        };
        let f = (150 + 190 * ruido(k * 0.09, b + 7)) * (fim <= 1 ? 0.02 : mix(0.2, 1, t));
        // Por cima de outro caminho a pedra fica rasa.
        for (const { q, i: j } of vizinhos(track, s.x, s.z, 700)) {
          const v = s.y - q.y;
          if (!this.mesmo(i, j) && v > 60 && Math.hypot(q.x - s.x, q.z - s.z) < q.w / 2 + s.w / 2 + 300) f = Math.min(f, Math.max(18, v - 190));
        }
        return [lado(1), lado(-1), f];
      });
      bruto.forEach((_, k) => {
        const perto = Array.from({ length: 9 }, (_, e) => bruto[b ? Math.max(0, Math.min(n - 1, k + e - 4)) : (k + e - 4 + n) % n]!);
        const suave = (c: 0 | 1 | 2) => Math.min(bruto[k]![c], perto.reduce((a, p) => a + p[c], 0) / 9);
        this.sobra.set(b * BASE + k, [suave(0), suave(1)]); this.fundo.set(b * BASE + k, suave(2));
      });
    });
  }
  private mesmo(i: number, j: number): boolean {
    const n = this.track.samples.length, d = Math.abs(i - j);
    return Math.floor((i + 500) / BASE) === Math.floor((j + 500) / BASE) && Math.min(d, i < BASE - 500 ? n - d : d) < 30;
  }
  private ocupado(i: number, x: number, z: number, y: number): boolean {
    return vizinhos(this.track, x, z, 420).some(({ q, i: j }) => !this.mesmo(i, j) && Math.abs(q.y - y) < 330 && Math.hypot(q.x - x, q.z - z) < q.w / 2 + 130);
  }
  altura(x: number, z: number): number {
    let d = Infinity, y = MAR;
    for (const { q } of vizinhos(this.track, x / SCALE, z / SCALE, 800)) { const e = Math.hypot(q.x - x / SCALE, q.z - z / SCALE); if (!q.air && !q.deck && e < d) { d = e; y = q.y * SCALE - 0.2; } }
    return y;
  }
}

function ilhas(track: Track, ilha: Ilha, grama: THREE.Material, pedra: THREE.Material): THREE.Object3D[] {
  return track.lanes.flatMap((_, b) => lados((s) => {
    const g = new THREE.Group(), c = s > 0 ? 0 : 1;
    const beira = (i: number) => { const p = track.at(i); return corte(i) ?? p.w / 2 + p.verge + 20 + ilha.sobra.get(b ? i : i % track.samples.length)![c]; };
    // Onde dois caminhos se encostam, a ilha de um para antes do asfalto do outro.
    const corte = (i: number): number | null => {
      const p = track.at(i), todo = p.w / 2 + p.verge + 20;
      for (let d = b ? 0 : p.w / 2 + 12; d <= todo; d += 10) {
        const x = p.x + p.tz * d * s, z = p.z - p.tx * d * s;
        if (vizinhos(track, x, z, 400).some(({ q, b: o }) => !o !== !b && !q.air && Math.abs(q.y - p.y) < 190 && Math.hypot(q.x - x, q.z - z) < q.w / 2 + (b && Math.abs(q.y - p.y) > 30 ? q.verge + 20 : 14))) return Math.max(1, d - 16);
      }
      return null;
    };
    const fundo = (i: number) => ilha.fundo.get(b ? i : i % track.samples.length)! * SCALE;
    const fora = (i: number) => { const p = track.at(i); return p.air || p.deck; };
    const topo = ribbon(track, (i) => { if (fora(i) || corte(i) !== null) return null; const p = track.at(i), h = p.w / 2 + p.verge, e = beira(i); return vira(s, [[h - 14, -0.14], [h + 20, -0.12], [mix(h + 20, e, 0.5), 0.05], [e - 4, -0.25], [e + 6, -0.7]]); }, grama, 100, b);
    const baixo = ribbon(track, (i) => {
      if (fora(i)) return null;
      const e = beira(i), f = fundo(i), l = Math.min(1, f), n = ruido(i * 0.35, b * 9 + c * 4) - 0.5, m = ruido(i * 0.5 + 40, b + c * 7) - 0.5;
      return vira(s, [[e + 6, -0.7], [e + 2 + n * 30 * l, -0.7 - f * 0.16], [e * (0.86 + m * 0.12), -0.7 - f * (0.4 + n * 0.12)], [e * (0.55 + n * 0.14), -0.7 - f * (0.72 + m * 0.2)], [e * 0.24, -0.7 - f * 0.93], [0, -0.7 - f]]);
    }, pedra, 100, b);
    topo.castShadow = baixo.castShadow = true;
    g.add(topo, baixo);
    return g;
  }));
}

type Poe = (n: string, m: THREE.Matrix4[], o?: MataOpcoes) => void;

/** Passarela clara com quilha por baixo, presa a balões. */
function passarelas(track: Track, mata: Poe): THREE.Object3D[] {
  const r = dice(3), at = (i: number) => track.at(i), half = (i: number) => at(i).w / 2;
  const tabua = canvas(128, 256, (c) => { c.fillStyle = '#e9d3b0'; c.fillRect(0, 0, 128, 256); for (let y = 0; y < 256; y += 32) { c.fillStyle = `rgba(150,96,54,${0.06 + r() * 0.16})`; c.fillRect(0, y, 128, 32); c.fillStyle = 'rgba(110,66,40,.7)'; c.fillRect(0, y, 128, 3); } });
  const mat = new THREE.MeshStandardMaterial({ map: tabua, roughness: 0.75, side: THREE.DoubleSide }), corda = new THREE.MeshStandardMaterial({ color: 0xf6efe0, roughness: 0.8 });
  const muro: THREE.Matrix4[] = [], balao: THREE.Matrix4[] = [], out: THREE.Object3D[] = [];
  track.lanes.forEach((l, b) => {
    for (const o of lados((s) => ribbon(track, (i) => (at(i).deck ? vira(s, [[half(i) + 10, 0.03], [half(i) + 26, 0.05], [half(i) + 28, -0.1], [half(i) + 24, -0.8], [half(i) * 0.5, -1.7], [0, -2]]) : null), mat, 90, b))) { o.castShadow = true; out.push(o); }
    l.samples.forEach((s, k) => {
      if (!s.deck) return;
      for (const lado of [-1, 1]) {
        const d = lado * (s.w / 2 + 19), x = s.x + s.tz * d, z = s.z - s.tx * d;
        if (!coberto(track, b * BASE + k, d, 10)) muro.push(spot(x * SCALE, s.y * SCALE + 0.05, z * SCALE, s.heading, [1, 1, Math.max(0.5, 1 - s.curve * d)]));
        if (k % 16 !== (lado > 0 ? 4 : 12)) continue;
        const e = lado * (s.w / 2 + 190), bx = s.x + s.tz * e, bz = s.z - s.tx * e;
        // Nenhum balão no meio de outro caminho.
        if (vizinhos(track, bx, bz, 500).some(({ q }) => q.y > s.y - 100 && Math.hypot(q.x - bx, q.z - bz) < q.w / 2 + 110)) continue;
        balao.push(spot(bx * SCALE, s.y * SCALE + 3.5, bz * SCALE, r() * 6, 0.8));
        const A = new THREE.Vector3(x * SCALE, s.y * SCALE, z * SCALE), B = new THREE.Vector3(bx * SCALE, s.y * SCALE + 4.2, bz * SCALE), c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, A.distanceTo(B), 5), corda);
        c.position.copy(A).lerp(B, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); out.push(c);
      }
    });
  });
  mata('c_mureta.tudo', muro, { perto: 30, some: 360 });
  mata('c_balao.tudo', balao, { perto: 50, sombra: false, cores: [0xffffff, 0xffd98a, 0x9fd4ff, 0xb9f0b0, 0xe0b8ff] });
  return out;
}

/** Nuvem fofa por cima do atalho. */
function dunas(track: Track): THREE.Object3D[] {
  const r = dice(21), tex = canvas(512, 512, (c) => {
    c.fillStyle = '#eef3ff'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) { const x = r() * 512, y = r() * 512, t = 30 + r() * 60, g = c.createRadialGradient(x, y - t * 0.3, 0, x, y, t); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.7, 'rgba(226,232,252,.5)'); g.addColorStop(1, 'rgba(190,200,236,0)'); c.fillStyle = g; for (const a of [-512, 0, 512]) { c.save(); c.translate(0, a); c.fillRect(x - t, y - t, t * 2, t * 2); c.restore(); } }
  }), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return track.lanes.map((_, b) => ribbon(track, (i) => { const s = track.at(i); return s.rough ? [[s.w / 2 + 30, -0.05], [s.w / 2 + 8, 0.34], [s.w / 4, 0.16], [0, 0.22], [-s.w / 4, 0.16], [-s.w / 2 - 8, 0.34], [-s.w / 2 - 30, -0.05]] : null; }, mat, 300, b));
}

/** Tambor listrado que joga o kart para cima. */
function mola(track: Track, p: Pad): THREE.Object3D {
  const g = new THREE.Group(), W = (p.w * SCALE) / 2, L = (p.len * SCALE) / 2;
  const tampa = canvas(256, 256, (c) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff4f7b'; c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 128, (i * Math.PI) / 6, ((i + 1) * Math.PI) / 6); c.fill(); } c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(128, 128, 44, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(128, 96); c.lineTo(156, 132); c.lineTo(100, 132); c.fill(); });
  const corpo = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.08, 0.3, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x4b57c9, roughness: 0.4 }));
  const pele = new THREE.Mesh(new THREE.CircleGeometry(0.97, 32).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardMaterial({ map: tampa, roughness: 0.4, emissive: 0xffffff, emissiveMap: tampa, emissiveIntensity: 0.25 }));
  const aro = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 10, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffc61a, roughness: 0.25, metalness: 0.4 }));
  corpo.position.set(0, 0.12, L); pele.position.set(0, 0.25, L); aro.position.set(0, 0.26, L);
  for (const m of [corpo, pele, aro]) { m.scale.set(W, 1, L); m.receiveShadow = true; }
  g.add(corpo, pele, aro);
  return onTrack(track, p.s, p.d, g, 0, p.b);
}

/** Argola: por dentro dela, voando, há impulso. */
function argola(track: Track, h: Hoop): THREE.Object3D {
  const g = new THREE.Group(), R = HOOP * SCALE;
  g.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.42, 14, 64), new THREE.MeshStandardMaterial({ color: 0xffc61a, roughness: 0.25, metalness: 0.3, emissive: 0xff9d1a, emissiveIntensity: 0.55 })));
  const branco = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.5 });
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, m = new THREE.Mesh(new THREE.TorusGeometry(R, 0.47, 12, 6, 0.24), branco); m.rotation.z = a; g.add(m); }
  onTrack(track, h.s, h.d, g, 0, h.b);
  g.position.y = h.y * SCALE;
  return g;
}

/** Mar de nuvens: ondas largas de verdade, franja pintada. */
function mar(cx: number, cz: number): THREE.Group {
  const geo = new THREE.PlaneGeometry(2800, 2800, 180, 180).rotateX(-Math.PI / 2).translate(cx, MAR, cz);
  const mat = new THREE.ShaderMaterial({
    fog: false, uniforms: { tempo: TEMPO, cantos: RUIDO, haze: { value: new THREE.Color(NEVOA) }, sol: { value: CEU.sol } },
    vertexShader: `varying vec3 p; varying float h; uniform float tempo;${GRAMA}
      float monte(vec2 q){ q += tempo * vec2(.010, .006); float a = ruido(q), b = ruido(q * 2.3 + 5.), c = ruido(q * 5.1 + 9.); return pow(a, 1.4) * .6 + b * .28 + c * .14; }
      void main(){ p = position; h = monte(p.xz * .018); p.y += h * 16. - 8.; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec3 p; varying float h; uniform vec3 haze, sol; uniform float tempo;${GRAMA}
      float fofo(vec2 q){ return ruido(q) * .5 + ruido(q * 2.1 + 3.) * .3 + ruido(q * 4.7 + 8.) * .2; }
      void main(){ vec2 q = p.xz * .06 + tempo * .03; float d = length(p - cameraPosition), e = .25;
        float a = fofo(q), luz = clamp((a - fofo(q + sol.xz * e)) * 2.4 + .5, 0., 1.);
        vec3 k = mix(vec3(.56, .60, .86), vec3(1., .93, .86), clamp(h * 1.1 + (a - .5) * .5, 0., 1.));
        k = mix(k, vec3(1.06, 1., .95), luz * smoothstep(.3, .8, h) * .7);
        k = mix(k, haze, smoothstep(120., 1000., d));
        gl_FragColor = vec4(k, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // As ondas sobem e descem até 8 m além da malha parada.
  const g = pedacos(geo, mat, 180, 9);
  for (const m of g.children) m.renderOrder = ATRAS.mar;
  return g;
}

/** Cascata que cai da beira de uma ilha e se desfaz nas nuvens. */
function cascata(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tempo: TEMPO, cantos: RUIDO },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float tempo;${GRAMA}
      void main(){ vec2 p = vec2(v.x * 9., v.y * 16. + tempo * 5.); float n = ruido(p * vec2(1.6, .3)) * .6 + ruido(p * vec2(4., .6) + 9.) * .4;
        float b = smoothstep(0., .15, v.x + (n - .5) * .1) * smoothstep(1., .85, v.x + (n - .5) * .1);
        gl_FragColor = vec4(mix(vec3(.55, .80, .95), vec3(1.), smoothstep(.35, .7, n)), b * (.55 + n * .5) * smoothstep(0., .45, v.y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Ilha redonda, uma malha para a grama e outra para a pedra. */
function ilhota(semente: number): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const N = 28, raio = (a: number) => 1 + (ruido(Math.cos(a) * 1.6 + semente * 9, Math.sin(a) * 1.6 + 4) - 0.5) * 0.6;
  const gera = (aneis: [number, number][]) => {
    const pos: number[] = [], idx: number[] = [];
    aneis.forEach(([f, y], j) => { for (let i = 0; i <= N; i++) { const a = ((i % N) / N) * Math.PI * 2, n = y < -0.06 && j < aneis.length - 1 ? (ruido(i % N + semente * 5, j * 3.1) - 0.5) * 0.24 : 0, R = f * raio(a) * (1 + n); pos.push(Math.cos(a) * R, y + n * 0.35, Math.sin(a) * R); if (i && j) { const o = j * (N + 1) + i; idx.push(o - N - 2, o - N - 1, o - 1, o - N - 1, o, o - 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  return [gera([[0, 0.05], [0.4, 0.045], [0.8, 0.015], [0.97, -0.01], [1, -0.05]]), gera([[1, -0.05], [0.95, -0.2], [0.72, -0.42], [0.5, -0.62], [0.24, -0.85], [0, -1]])];
}

function soltas(track: Track, grama: THREE.Material, pedra: THREE.Material, group: THREE.Group, poe: (n: string, m: THREE.Matrix4) => void, moinhos: THREE.Matrix4[]): void {
  const r = dice(77), listas: THREE.Matrix4[][] = [[], [], []], agua = cascata(), feitas: [number, number, number][] = [];
  for (let t = 0; t < 900 && feitas.length < 58; t++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 560, x = Math.cos(a) * d, z = 47 + Math.sin(a) * d * 0.95, R = 9 + r() ** 2 * 26, y = MAR + 14 + r() * 46;
    if (feitas.some(([u, v, w]) => Math.hypot(u - x, v - z) < w + R + 8)) continue;
    if (vizinhos(track, x / SCALE, z / SCALE, R / SCALE + 700).some(({ q }) => Math.hypot(q.x * SCALE - x, q.z * SCALE - z) < R * 1.35 + (q.w * SCALE) / 2 + (q.air ? 14 : 20))) continue;
    feitas.push([x, z, R]);
    const giro = r() * 6, fundo = R * (0.8 + r() * 0.5);
    listas[feitas.length % 3]!.push(spot(x, y, z, giro, [R, fundo, R]));
    const chao = (u: number) => y + fundo * mix(0.05, 0.01, u) - 0.25;
    const moinho = R > 18 && moinhos.length < 11;
    if (moinho) moinhos.push(spot(x, y + fundo * 0.045 - 0.5, z, r() * 6, 0.9 + r() * 0.5));
    for (let k = 0; k < R * 1.1; k++) {
      const b = r() * Math.PI * 2, u = Math.sqrt(r()) * 0.66, v = r();
      if (moinho && u < 0.3) continue;
      poe(v < 0.34 ? 'c_arvore.tudo' : v < 0.6 ? 'c_pinheiro.tudo' : v < 0.85 ? 'c_arbusto.tudo' : 'c_pedra.tudo', spot(x + Math.cos(b) * u * R, chao(u), z + Math.sin(b) * u * R, r() * 6, 0.8 + r() * 0.8));
    }
    if (r() < 0.45) { const b = r() * 6, h = y - MAR + 2, q = new THREE.Mesh(new THREE.PlaneGeometry(3 + R * 0.16, h), agua); q.position.set(x + Math.cos(b) * R * 0.99, y - h / 2 + 0.1, z + Math.sin(b) * R * 0.99); q.rotation.y = Math.PI / 2 - b; group.add(q); }
  }
  listas.forEach((l, i) => ilhota(i + 1).forEach((g, j) => { const m = new THREE.InstancedMesh(g, j ? pedra : grama, l.length); l.forEach((q, k) => m.setMatrixAt(k, q)); m.receiveShadow = true; m.castShadow = false; m.computeBoundingSphere(); group.add(m); }));
}

function enfeites(track: Track, ilha: Ilha, poe: (n: string, m: THREE.Matrix4) => void, moinhos: THREE.Matrix4[]): void {
  const r = dice(42);
  track.lanes.forEach((l, b) => l.samples.forEach((s, k) => {
    if (s.air || s.deck) return;
    const i = b * BASE + k, e = ilha.sobra.get(i)!;
    for (const lado of [1, -1] as const) {
      const de = s.w / 2 + s.verge, sobra = e[lado > 0 ? 0 : 1], em = (d: number): [number, number, number] => [(s.x + s.tz * d) * SCALE, s.y * SCALE, (s.z - s.tx * d) * SCALE];
      if (coberto(track, i, lado * (de + 20), 60)) continue;
      if (!s.rough) { const [x, y, z] = em(lado * (de + 14)); if (k % 2 === 0) poe('c_cerca.tudo', spot(x, y - 0.12, z, s.heading, [1.1, 1.1, Math.max(0.3, 1 - s.curve * lado * de)])); }
      for (let q = 0; q < 3; q++) { const [x, y, z] = em(lado * (s.w / 2 + 20 + r() * (s.verge - 24))); poe(r() < 0.3 ? 'c_flor.tudo' : 'c_capim.tudo', spot(x, y - 0.02, z, r() * 6, 0.5 + r() * 0.6)); }
      if (sobra < 50 || (b === 0 && Math.abs(track.delta(0, k * track.step)) < 620)) continue;
      const v = r(), [x, y, z] = em(lado * (de + 40 + r() * (sobra - 45)));
      if (v < 0.2) poe('c_arbusto.tudo', spot(x, y - 0.1, z, r() * 6, 0.8 + r() * 0.7));
      else if (v < 0.34 && sobra > 90) poe(r() < 0.5 ? 'c_arvore.tudo' : 'c_pinheiro.tudo', spot(x, y - 0.1, z, r() * 6, 0.7 + r() * 0.5));
      else if (v < 0.4) poe('c_pedra.tudo', spot(x, y - 0.1, z, r() * 6, 0.6 + r() * 0.7));
      else if (v < 0.55) poe('c_girassol.tudo', spot(x, y - 0.1, z, s.heading + Math.PI, 0.8 + r() * 0.4));
      // Vila dos moinhos.
      if (b === 0 && sobra > 170 && k % 9 === 0 && track.place(k * track.step, 0).i > 0 && Math.abs(k / track.samples.length - 0.11) < 0.06) { const [a, c, d] = em(lado * (de + 130)); moinhos.push(spot(a, c - 0.5, d, s.heading + (lado > 0 ? Math.PI * 0.75 : -Math.PI * 0.75), 0.75)); }
    }
  }));
  let ultimo = -99;
  track.samples.forEach((s, i) => {
    const forte = Math.abs(s.curve) > 0.0009 && [-2, 2].every((k) => Math.abs(track.at(i + k).curve) <= Math.abs(s.curve));
    if (!forte || i - ultimo < 14 || s.air) return;
    ultimo = i;
    const lado = -Math.sign(s.curve);
    for (const k of [-5, 0, 5]) { const q = track.at(i + k), d = lado * (q.w / 2 + q.verge + 34); if (!q.air && !coberto(track, i + k, d, 120)) poe(s.curve > 0 ? 'c_esquerda.tudo' : 'c_direita.tudo', spot((q.x + q.tz * d) * SCALE, q.y * SCALE - (q.deck ? 0.9 : 0.1), (q.z - q.tx * d) * SCALE, q.heading + Math.PI + lado * 0.55, 1.5)); }
  });
}

/** Nuvens baixas pegam a cor da tarde, não a da névoa azul dos outros mapas. */
function bruma(): THREE.ShaderMaterial {
  const m = NUVEM.clone();
  m.uniforms = { sol: { value: CEU.sol }, haze: { value: new THREE.Color(NEVOA) } };
  m.fragmentShader = m.fragmentShader.replace('vec3(.50, .66, .86), vec3(1.0, .985, .95)', 'vec3(.62, .62, .88), vec3(1.03, .97, .91)').replace('smoothstep(60., 190., p.y) * .6 + .4', 'smoothstep(900., 200., length(p - cameraPosition)) * .75 + .25');
  return m;
}

export function buildIslands(track: Track): Scenery {
  const group = new THREE.Group(), ilha = new Ilha(track), matas: Mata[] = [], ceu = sky({ alto: 0x2f6fd6, meio: 0x8fc0f5, baixo: NEVOA }), grama = solo(false), pedra = solo(true), gira: THREE.Object3D[] = [];
  const mata: Poe = (nome, m, o = {}) => { if (m.length) { const x = new Mata(nome, m, { bloco: 110, ...o }); matas.push(x); group.add(x.group); } };
  group.add(ceu, mar(0, 47), ...roads(track, grama), ...ilhas(track, ilha, grama, pedra), ...passarelas(track, mata), ...dunas(track));
  for (const p of track.ramps) group.add(ramp(track, p.s, p.d, p.w, p.len, p.h, p.glide, p.b));
  for (const p of track.pads) group.add(p.spring ? mola(track, p) : pad(track, p.s, p.d, p.w, p.len, p.b));
  for (const h of track.hoops) group.add(argola(track, h));
  group.add(gate(track));
  stands(track, ilha, mata, [-170, 150, 430], false);
  const L: Record<string, THREE.Matrix4[]> = {}, poe = (nome: string, m: THREE.Matrix4) => { (L[nome] ??= []).push(m); }, moinhos: THREE.Matrix4[] = [], VENTO = pintura({ balanco: true });
  enfeites(track, ilha, poe, moinhos);
  soltas(track, grama, pedra, group, poe, moinhos);
  const O: Record<string, MataOpcoes> = {
    'c_capim.tudo': { mat: VENTO, sombra: false, perto: 10, some: 70 }, 'c_flor.tudo': { mat: VENTO, sombra: false, perto: 10, some: 60, cores: [0xffffff, 0xffc4dd, 0xfff0a0, 0xcfe0ff] }, 'c_girassol.tudo': { mat: VENTO, sombra: false, perto: 14, some: 260 },
    'c_cerca.tudo': { sombra: false, perto: 15, some: 220 }, 'c_arbusto.tudo': { perto: 15, some: 180 }, 'c_pedra.tudo': { perto: 25, some: 160 }, 'c_arvore.tudo': { perto: 25, some: 420 }, 'c_pinheiro.tudo': { perto: 25, some: 420 }, 'c_esquerda.tudo': { perto: 50 }, 'c_direita.tudo': { perto: 50 },
  };
  for (const [nome, lista] of Object.entries(L)) mata(nome, lista, O[nome]);
  mata('c_moinho.torre', moinhos, { perto: 90 });
  for (const m of moinhos) {
    const g = new THREE.Group(), pas = malha('c_moinho.pas');
    m.decompose(g.position, g.quaternion, g.scale); pas.position.set(0, 13.1, 3.6);
    g.add(pas); group.add(g); gira.push(pas);
  }
  const r = dice(17), anel = (n: number, de: number, ate: number, baixo: number, alto: number, t: number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + r() * 0.3, d = de + r() * (ate - de); return spot(Math.cos(a) * d, baixo + r() * (alto - baixo), 47 + Math.sin(a) * d, r() * 6, t * (0.7 + r() * 0.8)); });
  mata('c_nuvem.tudo', [...anel(26, 480, 900, 70, 230, 5.5), ...anel(46, 330, 900, MAR - 6, MAR + 2, 6)], { mat: bruma(), sombra: false, perto: 0, some: 4000 });
  parado(group, gira);
  return {
    group, ceu, lago: null, clima: { nevoa: NEVOA, perto: 110, longe: 1150, sol: 0xffe2b8, forca: 2.9, ambiente: 0.95, luz: { alto: 0x2f6fd6, meio: 0x8fc0f5, baixo: 0xffe3cf, chao: 0xd9c9dc } },
    update(cam) { for (const m of matas) m.update(cam); gira.forEach((g, i) => { g.rotation.z = TEMPO.value * (0.5 + (i % 5) * 0.1); }); },
  };
}
