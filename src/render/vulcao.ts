import * as THREE from 'three';
import { BASE, type Track } from '../sim/track.ts';
import { GRAMA, RUIDO, TEMPO } from './art/material.ts';
import { Encosta, ruido } from './encosta.ts';
import { SCALE } from './models.ts';
import { ATRAS, canvas, coberto, dice, gate, lados, Mata, type MataOpcoes, mix, pad, parado, ramp, ribbon, roads, type Scenery, sky, smooth, spot, stands, terrain, vira } from './scenery.ts';

/** Vulcão Fornalha: encostas de basalto, mar de lava e o cone que solta fumaça. */
const LAVA = `
  vec3 lava(vec2 w, float t){
    vec2 d = vec2(ruido(w * .09 + t * .05), ruido(w * .09 + 40. - t * .04)) * 5.;
    float a = ruido(w * .16 + d * .5 + vec2(t * .12, 0.)), b = ruido(w * .55 + d - vec2(0., t * .16)), c = ruido(w * 1.9 + d);
    float veio = 1. - abs(a * 2. - 1.), fino = 1. - abs(b * 2. - 1.);
    float q = smoothstep(.62, .98, veio) + smoothstep(.72, 1., fino) * .55 + c * .12;
    vec3 k = mix(vec3(.085, .018, .016), vec3(.62, .07, .01), smoothstep(.05, .45, q));
    k = mix(k, vec3(1.25, .30, .02), smoothstep(.35, .8, q));
    return mix(k, vec3(2., 1.1, .28), smoothstep(.8, 1.35, q));
  }`;
function marDeLava(nivel: number): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: '#include <fog_pars_vertex>\nvarying vec3 m; void main(){ vec4 w = modelMatrix * vec4(position, 1.); m = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <fog_pars_fragment>\nvarying vec3 m; uniform float tempo;${GRAMA}${LAVA}
      void main(){ gl_FragColor = vec4(lava(m.xz, tempo), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.uniforms.tempo = TEMPO; mat.uniforms.cantos = RUIDO;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2), mat);
  o.position.set(-60, nivel, 60); o.renderOrder = ATRAS.mar;
  return o;
}

/** Basalto: cinza nas encostas, cinza clara no plano, rocha quente perto da lava. */
function basalto(nivel: number, cratera: { x: number; z: number; y: number; r: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.cantos = RUIDO;
    s.uniforms.tempo = TEMPO;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; varying vec3 vNm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position, 1.)).xyz; vNm = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; varying vec3 vNm; uniform float tempo; vec3 quente;${GRAMA}${LAVA}`)
      .replace('#include <map_fragment>', `
        vec2 w = vMundo.xz; float perto = smoothstep(90., 8., length(vViewPosition));
        float a = ruido(w * .06), b = ruido(w * .33 + 7.), c = ruido(w * 2.1), f = ruido(w * 8.);
        vec3 pedra = mix(vec3(.10, .075, .10), vec3(.30, .22, .24), ruido(vec2((w.x + w.y) * .9, vMundo.y * .35)) * .7 + b * .3);
        vec3 cinza = mix(vec3(.20, .165, .18), vec3(.40, .33, .32), b * .6 + c * .4) * (1. + (f - .5) * .5 * perto);
        cinza = mix(cinza, vec3(.46, .24, .15), smoothstep(.55, .8, a) * .6);
        vec3 g = mix(pedra, cinza, smoothstep(.7, .88, abs(vNm.y) + (c - .5) * .1));
        // Veios acesos nas pedras baixas e rios que descem do cone.
        float baixo = smoothstep(5., 0., vMundo.y - (${nivel.toFixed(2)})), veio = smoothstep(.94, .995, 1. - abs(ruido(w * .28 + b * .6) * 2. - 1.));
        vec2 k = w - vec2(${cratera.x.toFixed(1)}, ${cratera.z.toFixed(1)}); float r = length(k), ang = atan(k.y, k.x);
        float rio = smoothstep(.86, .97, sin(ang * 5. + sin(r * .07) * .7 + b * .5) * .5 + .5) * smoothstep(${(cratera.r * 3.4).toFixed(1)}, ${(cratera.r * 1.4).toFixed(1)}, r) * smoothstep(${(cratera.r * 0.5).toFixed(1)}, ${(cratera.r * 0.8).toFixed(1)}, r);
        quente = lava(w + vec2(0., -tempo * .5), tempo) * max(rio, 0.) * 1.2 + vec3(1., .22, .02) * (veio * (.25 + baixo) * .9 + baixo * baixo * .28);
        diffuseColor.rgb = mix(g, vec3(.03), rio);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += quente;');
  };
  return m;
}
/** Pista de pedra escura, com remendos e rachaduras mornas. */
function piso(): THREE.MeshStandardMaterial {
  const r = dice(70), brasa = canvas(1024, 1024, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 1024); rachas(c, '#ff5a10', 3); }), tex = canvas(1024, 1024, (c) => {
    c.fillStyle = '#5b5460'; c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 20000; i++) { c.fillStyle = r() > 0.5 ? `rgba(255,230,220,${r() * 0.08})` : `rgba(12,6,14,${0.05 + r() * 0.12})`; const t = 1 + r() * 3; c.fillRect(r() * 1024, r() * 1024, t, t); }
    for (let i = 0; i < 20; i++) { const x = r() * 1024, y = r() * 1024, t = 60 + r() * 150; for (const dy of [-1024, 0, 1024]) { const g = c.createRadialGradient(x, y + dy, 0, x, y + dy, t); g.addColorStop(0, 'rgba(30,18,26,.2)'); g.addColorStop(1, 'rgba(30,18,26,0)'); c.fillStyle = g; c.fillRect(x - t, y + dy - t, t * 2, t * 2); } }
    rachas(c, '#1d1216', 7);
    c.fillStyle = '#f2dcc0'; for (const x of [34, 976]) c.fillRect(x, 0, 14, 1024);
    c.fillStyle = 'rgba(255,190,80,.85)'; c.fillRect(507, 0, 10, 300); c.fillRect(507, 512, 10, 300);
  });
  return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: brasa, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.8 });
}
function rachas(c: CanvasRenderingContext2D, cor: string, larga: number): void {
  const r = dice(33); c.strokeStyle = cor; c.lineWidth = larga; c.lineJoin = 'round';
  for (let i = 0; i < 9; i++) { let x = 90 + r() * 840, y = r() * 1024; const pts: [number, number][] = [[x, y]]; for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 120; y += 20 + r() * 40; pts.push([x, y]); } for (const dy of [0, -1024]) { c.beginPath(); pts.forEach(([a, b], k) => (k ? c.lineTo(a, b + dy) : c.moveTo(a, b + dy))); c.stroke(); } }
}

export function buildVolcano(track: Track): Scenery {
  const nivel = track.lava! * SCALE, r = dice(51), cratera = { x: -62, z: 52, y: 78, r: 26 };
  const livre = (x: number, z: number) => {
    const n = ruido(x * 0.045 + 3, z * 0.045), f = ruido(x * 0.14, z * 0.14), R = Math.hypot(x - cratera.x, z - cratera.z);
    // Cone do vulcão no miolo da pista, com a boca afundada.
    const cone = R < cratera.r ? cratera.y - 14 * smooth(cratera.r, cratera.r * 0.5, R) : cratera.y * (1 - smooth(cratera.r * 0.85, 92, R)) ** 1.5 + 1;
    const longe = smooth(300, 480, Math.hypot(x + 60, z - 90));
    const ilhas = mix(nivel - 4, 4 + n * 12, smooth(0.5, 0.74, n + f * 0.12)) + longe * (30 + 50 * ruido(x * 0.012, z * 0.012 + 4));
    const praca = Math.hypot(Math.max(0, Math.abs(x - 16) - 40), z);
    return Math.max(cone + (f - 0.5) * 5, mix(0.4, ilhas, smooth(24, 42, praca)));
  };
  const chao = new Encosta(track, nivel, livre, 7), solo = basalto(nivel, cratera), ceu = sky({ alto: 0x2b1838, meio: 0x8c2f3a, baixo: 0xf08a4a });
  const group = new THREE.Group(), matas: Mata[] = [], mata = (nome: string, m: THREE.Matrix4[], o: MataOpcoes = {}) => { if (m.length) { const x = new Mata(nome, m, o); matas.push(x); group.add(x.group); } };
  group.add(ceu, terrain(chao, solo, 240, -50, 60), marDeLava(nivel), ...roads(track, solo, piso()));
  // Passarelas maciças: paredes de pedra até dentro da lava.
  const at = (i: number) => track.at(i);
  track.lanes.forEach((_, b) => group.add(...lados((s) => ribbon(track, (i) => { const q = at(i), h = q.w / 2; return q.fall ? vira(s, [[h + 10, 0.03], [h + 22, 0.05], [h + 25, -0.3], [h + 32, -2.2], [h + 46, (track.lava! - q.y) * SCALE - 1]]) : null; }, solo, 90, b))));
  for (const p of track.ramps) group.add(ramp(track, p.s, p.d, p.w, p.len, p.h, p.glide, p.b));
  for (const p of track.pads) group.add(pad(track, p.s, p.d, p.w, p.len, p.b));
  group.add(gate(track));
  stands(track, chao, mata, [-170, 150, 430], false);

  const L: Record<string, THREE.Matrix4[]> = {}, poe = (nome: string, m: THREE.Matrix4) => { (L[nome] ??= []).push(m); };
  track.lanes.forEach((lane, b) => lane.samples.forEach((s, k) => {
    if (s.air) return;
    const i = b * BASE + k;
    for (const lado of [-1, 1]) {
      const d = lado * (s.w / 2 + (s.fall ? 15 : s.verge + 16)), x = (s.x + s.tz * d) * SCALE, z = (s.z - s.tx * d) * SCALE;
      if (coberto(track, i, d, s.fall ? 20 : 150)) continue;
      if (s.fall) { if (k % 7 === 3) poe('c_braseiro.tudo', spot(x, s.y * SCALE, z, s.heading, 0.8)); }
      else if (k % 12 === 6) poe('c_braseiro.tudo', spot(x, s.y * SCALE - 0.15, z, s.heading, 1.25));
      else if (r() < 0.22) poe('c_basalto.tudo', spot(x + (r() - 0.5), s.y * SCALE - 0.8, z + (r() - 0.5), r() * 6, 0.35 + r() * 0.35));
      else if (r() < 0.12) poe('c_lasca.tudo', spot(x, s.y * SCALE - 0.4, z, r() * 6, 0.6 + r() * 0.5));
    }
  }));
  let ultimo = -99;
  track.samples.forEach((s, i) => {
    if (Math.abs(s.curve) < 0.0009 || i - ultimo < 14 || s.air || s.fall || ![-2, 2].every((k) => Math.abs(at(i + k).curve) <= Math.abs(s.curve))) return;
    ultimo = i; const lado = -Math.sign(s.curve);
    for (const k of [-5, 0, 5]) { const q = at(i + k), d = lado * (q.w / 2 + q.verge + 36); if (!q.fall && !coberto(track, i + k, d, 190)) poe(s.curve > 0 ? 'c_esquerda.tudo' : 'c_direita.tudo', spot((q.x + q.tz * d) * SCALE, q.y * SCALE - 0.1, (q.z - q.tx * d) * SCALE, q.heading + Math.PI + lado * 0.55, 1.5)); }
  });
  for (let i = 0; i < 2600; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 340, x = -50 + Math.cos(a) * d, z = 60 + Math.sin(a) * d;
    if (chao.perto(x, z) < 13) continue;
    const y = chao.altura(x, z), inclina = Math.hypot(chao.altura(x + 1, z) - y, chao.altura(x, z + 1) - y), t = r();
    if (y < nivel + 0.4) { if (y > nivel - 4.2 && t < 0.3) poe('c_basalto.tudo', spot(x, nivel - 1, z, r() * 6, 0.8 + r() * 1.4)); continue; }
    if (inclina > 0.9) continue;
    if (t < 0.25) poe('c_basalto.tudo', spot(x, y - 0.8, z, r() * 6, 0.8 + r() * 2));
    else if (t < 0.45) poe('c_lasca.tudo', spot(x, y - 0.5, z, r() * 6, 0.9 + r() * 1.5));
    else if (t < 0.62 && inclina < 0.4) poe('c_queimada.tudo', spot(x, y - 0.1, z, r() * 6, 0.9 + r() * 0.9));
  }
  const O: Record<string, MataOpcoes> = { 'c_braseiro.tudo': { perto: 25, some: 320 }, 'c_basalto.tudo': { perto: 35, some: 420 }, 'c_lasca.tudo': { perto: 28, some: 330 }, 'c_queimada.tudo': { perto: 30, some: 280 }, 'c_esquerda.tudo': { perto: 50 }, 'c_direita.tudo': { perto: 50 } };
  for (const [nome, lista] of Object.entries(L)) mata(nome, lista, O[nome]);
  group.add(fumaca(cratera));
  // Boca do vulcão, cheia de lava.
  const boca = new THREE.Mesh(new THREE.CircleGeometry(cratera.r * 0.95, 32).rotateX(-Math.PI / 2), (marDeLava(0).material as THREE.Material)); boca.position.set(cratera.x, cratera.y - 7, cratera.z); group.add(boca);
  parado(group);
  return { group, ceu, lago: null, clima: { nevoa: 0xc9694a, perto: 70, longe: 720, sol: 0xffc08a, forca: 2.3, ambiente: 0.85, luz: { alto: 0x4a2a4c, meio: 0xa8584e, baixo: 0xffb27a, chao: 0x9a3c1c } }, update(cam) { for (const m of matas) m.update(cam); } };
}

/** Coluna de fumaça do cone, com a base iluminada pela lava. */
function fumaca(c: { x: number; y: number; z: number; r: number }): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { tempo: TEMPO, cantos: RUIDO },
    vertexShader: `varying vec2 v; varying float b; uniform float tempo; void main(){ v = uv; vec3 p = position; float h = uv.y; p.xz *= 1. + .1 * sin(h * 9. - tempo * .5) ; p.x += h * h * 60.; p.z += sin(h * 4. - tempo * .2) * 6. * h;
      vec4 m = modelViewMatrix * vec4(p, 1.); b = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 v; varying float b; uniform float tempo;${GRAMA}
      void main(){ vec2 p = vec2(v.x * 12., v.y * 7. - tempo * .22); float n = ruido(p) * .55 + ruido(p * 2.2 + 5.) * .3 + ruido(p * 5.) * .15;
        float ponta = abs(v.x - .5) > .49 ? 0. : 1.;
        vec3 k = mix(vec3(.12, .08, .11), vec3(.42, .28, .29), n); k = mix(vec3(1.5, .42, .08), k, smoothstep(0., .2, v.y + n * .08));
        gl_FragColor = vec4(k, smoothstep(.22, .6, n) * smoothstep(.1, .7, b) * smoothstep(1., .55, v.y) * .92 * max(ponta, .9));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(c.r * 2.6, c.r * 0.8, 170, 32, 24, true), mat);
  m.position.set(c.x, c.y + 76, c.z); m.renderOrder = 1;
  return m;
}
