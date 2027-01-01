import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BALL, barAngle, GEYSER, type Hazard, pose, ROLL, spotOf } from '../sim/perigos.ts';
import type { Track } from '../sim/track.ts';
import type { Graos } from './art/efeitos.ts';
import { GRAMA, pintura, RUIDO, TEMPO } from './art/material.ts';
import { SCALE } from './models.ts';
import { canvas, dice, malha } from './scenery.ts';

interface Peca { h: Hazard; g: THREE.Group; move(t: number, perto: boolean, dentro: boolean): void; x: number; z: number; raio: number }

/** Lava que corre: crosta escura com veios acesos. `uv` dá o caminho. */
const jato = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tempo: TEMPO, cantos: RUIDO },
  vertexShader: 'varying vec2 v; uniform float tempo; void main(){ v = uv; vec3 p = position; p.xz *= 1. + .12 * sin(tempo * 13. + uv.y * 14.) + .1 * sin(tempo * 21. + uv.x * 18.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
  fragmentShader: `varying vec2 v; uniform float tempo;${GRAMA}
    void main(){ vec2 p = vec2(v.x * 14., v.y * 5. - tempo * 5.); float n = ruido(p) * .6 + ruido(p * 2.3) * .4;
      vec3 c = mix(vec3(1., .16, .01), vec3(1.9, 1.05, .25), smoothstep(.3, .75, n + (1. - v.y) * .2));
      gl_FragColor = vec4(c, smoothstep(1., .75, v.y + (n - .5) * .35) * (.72 + n * .4));
      #include <colorspace_fragment>
    }`,
});
const BOLA = new THREE.ShaderMaterial({
  uniforms: { tempo: TEMPO, cantos: RUIDO },
  vertexShader: `varying vec3 l, n, e; void main(){ l = position; mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = m * instanceMatrix;
    #endif
    vec4 w = m * vec4(position, 1.); n = normalize(mat3(m) * normal); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 l, n, e; uniform float tempo;${GRAMA}
    void main(){ float a = ruido(l.xy * 4. + tempo * vec2(.8, -2.)) * .5 + ruido(l.zy * 5. - tempo * vec2(1.1, 1.6)) * .5, f = max(dot(normalize(n), normalize(e)), 0.);
      gl_FragColor = vec4(mix(vec3(.85, .08, .0), vec3(1.9, .78, .10), smoothstep(.35, 1.05, f * .6 + a * .6)), 1.);
      #include <colorspace_fragment>
    }`,
});
const SOMBRA = canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 20, 64, 64, 62); g.addColorStop(0, 'rgba(20,6,4,.85)'); g.addColorStop(0.72, 'rgba(20,6,4,.7)'); g.addColorStop(0.8, 'rgba(255,90,20,.95)'); g.addColorStop(0.93, 'rgba(255,150,40,.9)'); g.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
const POCA = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { tempo: TEMPO, cantos: RUIDO },
  vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 q; uniform float tempo;${GRAMA}
    void main(){ float n = ruido(q * 3.5 + tempo * .6) * .6 + ruido(q * 8. - tempo) * .4, r = length(q) + (n - .5) * .35;
      gl_FragColor = vec4(mix(vec3(1.9, 1.1, .3), vec3(.9, .1, .01), smoothstep(.2, .85, r + n * .3)), smoothstep(1., .8, r));
      #include <colorspace_fragment>
    }`,
});

/** Chão marcado onde a pedra cai: laje rachada com moldura que acende no aviso. */
function marca(fogo: boolean): THREE.MeshStandardMaterial {
  const r = dice(31), tex = canvas(256, 256, (c) => {
    c.fillStyle = fogo ? '#3a333c' : '#a89a72'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = fogo ? '#1a1416' : '#6b5f43'; c.lineWidth = 3;
    for (let i = 0; i < 14; i++) { let x = 128, y = 128; const a = (i / 14) * 6.28 + r() * 0.3; c.beginPath(); c.moveTo(x, y); for (let k = 1; k < 7; k++) { x = 128 + Math.cos(a + (r() - 0.5) * 0.5) * k * 22; y = 128 + Math.sin(a + (r() - 0.5) * 0.5) * k * 22; c.lineTo(x, y); } c.stroke(); }
    c.lineWidth = 13; c.strokeStyle = fogo ? '#ff6a14' : '#c8502c'; c.strokeRect(13, 13, 230, 230);
  });
  const luz = canvas(256, 256, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256); c.lineWidth = 17; c.strokeStyle = fogo ? '#ff7a1a' : '#ff5a2a'; c.strokeRect(13, 13, 230, 230); });
  return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: luz, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
const pedraLisa = () => { const r = dice(12); return canvas(256, 256, (c) => { c.fillStyle = '#b9ab80'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,245,210,.12)' : 'rgba(60,48,26,.12)'; c.fillRect(r() * 256, r() * 256, 2 + r() * 5, 2 + r() * 3); } c.strokeStyle = '#6f6242'; c.lineWidth = 7; c.strokeRect(20, 20, 216, 216); c.beginPath(); c.arc(128, 128, 62, 0, 7); c.stroke(); c.beginPath(); c.arc(128, 128, 30, 0, 7); c.stroke(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; c.beginPath(); c.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34); c.lineTo(128 + Math.cos(a) * 58, 128 + Math.sin(a) * 58); c.stroke(); } }); };

/** Desenho dos perigos. A posição vem da simulação; aqui só há aparência. */
export class Perigos {
  readonly group = new THREE.Group();
  private readonly pecas: Peca[];
  private readonly track: Track;
  private readonly graos: Graos;
  private readonly fogo: boolean;
  private dt = 0;
  constructor(track: Track, graos: Graos) {
    this.track = track; this.graos = graos; this.fogo = track.theme === 'fogo';
    this.pecas = track.hazards.map((h) => this.cria(h));
    for (const p of this.pecas) this.group.add(p.g);
  }
  /** `sob`: perigo que cobre o kart de quem joga; fica translúcido para não tapar a vista. */
  update(t: number, dt: number, cam: THREE.Vector3, sob: number): void {
    this.dt = dt;
    for (const p of this.pecas) { const d = Math.hypot(cam.x - p.x, cam.z - p.z) - p.raio; p.g.visible = d < 260; if (p.g.visible) p.move(t, d < 75, p.h.id === sob); }
  }
  /** O golpe no chão: poeira na pedra, respingo na lava. */
  event(tipo: 'slam' | 'erupt' | 'impact', id: number, x: number, y: number, z: number): void {
    const s = this.graos, r = ((this.track.hazards[id] as { w?: number }).w ?? 60) * SCALE * 0.5;
    if (tipo === 'slam') {
      for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; s.emit(x + Math.cos(a) * r * 1.15, y + 0.2, z + Math.sin(a) * r * 1.15, this.fogo ? 0x6a5a5a : 0xd8caa0, 2.4, 0.9, 0.7, 1.6, 'fumaca'); }
      s.burst(x, y + 0.2, z, 16, this.fogo ? 0xff8a2a : 0xb8a87a, 9, this.fogo ? 'faisca' : 'caco', 0.2);
    } else { s.burst(x, y + 0.3, z, 22, 0xff6a13, tipo === 'impact' ? 10 : 14, 'brilho', 0.6); s.burst(x, y + 0.3, z, 14, 0xffc24a, 15); if (tipo === 'impact') s.burst(x, y + 0.4, z, 8, 0x4a4046, 5, 'fumaca', 1); }
  }

  private place(g: THREE.Object3D, s: number, d: number, b: number | undefined, y = 0): void {
    const p = this.track.place(s, d, b), q = this.track.place(s + 30, d, b);
    g.position.set(p.x * SCALE, p.y * SCALE + y, p.z * SCALE);
    g.rotation.set(-Math.atan2(q.y - p.y, 30), p.heading, 0, 'YXZ');
  }

  private cria(h: Hazard): Peca {
    const g = new THREE.Group(), { graos } = this, chance = (porSegundo: number) => Math.random() < this.dt * porSegundo, c = this.track.place(h.s + h.span / 2, h.d, h.b);
    const base = { h, g, x: c.x * SCALE, z: c.z * SCALE, raio: (Math.abs(h.span) * SCALE) / 2 };
    const aponta = (x = 0, y = 0, z = 0) => g.localToWorld(new THREE.Vector3(x, y, z));
    switch (h.kind) {
      case 'press': {
        const W = h.w * SCALE, L = h.len * SCALE, tinta = pintura(), bloco = malha(this.fogo ? 'c_martelo.tudo' : 'c_colosso.tudo', tinta), mat = marca(this.fogo);
        const chao = new THREE.Mesh(new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), mat); chao.position.y = 0.035; chao.receiveShadow = true;
        // O modelo tem 6,2 m de lado; o rosto olha para quem chega.
        bloco.scale.setScalar(Math.min(W, L) / 6.2); bloco.rotation.y = Math.PI;
        g.add(chao, bloco); this.place(g, h.s, h.d, h.b);
        return { ...base, move: (t, perto, dentro) => {
          if (tinta.transparent !== dentro) { tinta.transparent = dentro; tinta.opacity = dentro ? 0.35 : 1; tinta.needsUpdate = true; }
          const p = pose(h, t), treme = p.warn > 0 && p.y > 1 ? p.warn * 0.14 : 0;
          bloco.position.set(treme * Math.sin(t * 2.3), p.y * SCALE + 0.02 + treme * Math.sin(t * 3.1), 0);
          mat.emissiveIntensity = p.warn * 1.6;
          if (perto && p.warn > 0 && chance(30)) { const v = aponta((Math.random() - 0.5) * W, p.y * SCALE, (Math.random() - 0.5) * L); graos.emit(v.x, v.y, v.z, this.fogo ? 0xff8a2a : 0xcdbf95, 0.4, 0.14, 0.7, 0, this.fogo ? 'faisca' : 'caco'); }
        } };
      }
      case 'slab': {
        const W = h.w * SCALE, L = h.len * SCALE, A = 4.2, tex = pedraLisa(), lado = new THREE.MeshStandardMaterial({ map: tex, color: 0xd8c898, roughness: 0.92 }), topo = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xff5a2a, emissiveIntensity: 0, roughness: 0.9 });
        const caixa = new THREE.Mesh(new RoundedBoxGeometry(W, A, L, 2, 0.12), lado), face = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, L * 0.95).rotateX(-Math.PI / 2), topo);
        caixa.position.y = -A / 2; face.position.y = 0.012; caixa.castShadow = caixa.receiveShadow = face.receiveShadow = true;
        const move = new THREE.Group(); move.add(caixa, face); g.add(move); this.place(g, h.s, h.d, h.b);
        return { ...base, move: (t, perto) => {
          const p = pose(h, t);
          move.position.y = p.y * SCALE + 0.05 + p.warn * 0.05 * (1 + Math.sin(t * 2.4)); move.position.x = p.warn * 0.06 * Math.sin(t * 3.3);
          topo.emissiveIntensity = p.warn * 0.9;
          if (perto && p.warn > 0 && chance(26)) { const e = Math.random() * 6.28, v = aponta(Math.cos(e) * W * 0.55, 0.1, Math.sin(e) * L * 0.55); graos.emit(v.x, v.y, v.z, 0xd8caa0, 0.8, 0.35, 0.5, 1, 'fumaca'); }
        } };
      }
      case 'geyser': {
        const R = h.r * SCALE, cone = malha('c_fumarola.tudo'), col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 1, 20, 8, true).translate(0, 0.5, 0), jato), nucleo = new THREE.Mesh(col.geometry, jato);
        cone.scale.set(R / 2.6, 0.32, R / 2.6); g.add(cone, col, nucleo); this.place(g, h.s, h.d, h.b); col.renderOrder = nucleo.renderOrder = 3;
        return { ...base, move: (t, perto) => {
          const p = pose(h, t), y = p.y * SCALE;
          col.visible = nucleo.visible = y > 0.2; col.scale.set(R, y, R); nucleo.scale.set(R * 0.6, y * 1.12, R * 0.6); nucleo.rotation.y = t * 0.2;
          if (!perto) return;
          if (p.warn > 0 && chance(20 + p.warn * 50)) { const v = aponta((Math.random() - 0.5) * R, 0.3, (Math.random() - 0.5) * R); graos.emit(v.x, v.y, v.z, Math.random() < 0.5 ? 0xff6a13 : 0xffc24a, 0.7, 0.16 + p.warn * 0.2, 0.5, 2 + p.warn * 3, 'brilho'); }
          if (p.active && y > GEYSER.high * SCALE * 0.5 && chance(50)) { const v = aponta(0, y * 0.95, 0); graos.emit(v.x, v.y, v.z, Math.random() < 0.5 ? 0xff6a13 : 0xffb020, 3.4, 0.4, 0.8, 2.5, 'brilho'); }
        } };
      }
      case 'bar': {
        const poste = malha('c_braseiro.tudo'), n = h.arms * Math.floor((h.arm - 20) / BALL), bolas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.62, 16, 12), BOLA, n), o = new THREE.Object3D();
        poste.scale.set(1.5, 1.35, 1.5); bolas.frustumCulled = false; g.add(poste, bolas); this.place(g, h.s, h.d, h.b);
        return { ...base, move: (t, perto) => {
          let i = 0;
          for (let a = 0; a < h.arms; a++) { const w = barAngle(h, t, a); for (let r = 20 + BALL; r <= h.arm; r += BALL) {
            o.position.set(Math.sin(w) * r * SCALE, 0.85 + Math.sin(t * 0.12 + r) * 0.08, Math.cos(w) * r * SCALE); o.updateMatrix();
            if (i < n) bolas.setMatrixAt(i++, o.matrix);
            if (perto && chance(9)) { const v = aponta(o.position.x, o.position.y + 0.3, o.position.z); graos.emit(v.x, v.y, v.z, Math.random() < 0.5 ? 0xff6a13 : 0xffb020, 0.4, 0.34, 0.35, 1.5, 'brilho', -3); }
          } }
          bolas.count = i; bolas.instanceMatrix.needsUpdate = true;
        } };
      }
      case 'roll': {
        const R = h.r * SCALE, bola = malha('c_bola.tudo'), eixo = new THREE.Group(); eixo.add(bola); g.add(eixo);
        const fim = Math.abs(h.span) / ROLL.speed;
        return { ...base, move: (t, perto) => {
          const p = pose(h, t); eixo.visible = p.active;
          if (!p.active) return;
          const at = spotOf(h, p); this.place(g, at.s, at.d, h.b);
          const tam = Math.min(1, p.n / 14, (fim - p.n) / 8); eixo.scale.setScalar(Math.max(0.01, tam) * R); eixo.position.y = R * 0.97 + Math.abs(Math.sin(t * 0.11)) * 0.15;
          bola.rotation.x = (Math.sign(h.span) * p.n * ROLL.speed) / h.r;
          if (perto && chance(28)) { const v = aponta((Math.random() - 0.5) * R * 1.4, 0.1, 0); graos.emit(v.x, v.y, v.z, 0xcdbf95, 1, 0.6, 0.6, 1.2, 'fumaca'); }
        } };
      }
      case 'rain': {
        const R = h.r * SCALE, sombra = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: SOMBRA, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })), poca = new THREE.Mesh(sombra.geometry, POCA), pedra = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), BOLA);
        sombra.position.y = 0.07; poca.position.y = 0.09; pedra.scale.setScalar(R * 0.62); g.add(sombra, poca, pedra);
        return { ...base, move: (t, perto) => {
          const p = pose(h, t), at = spotOf(h, p); this.place(g, at.s, at.d, h.b);
          sombra.visible = p.warn > 0; sombra.scale.setScalar(R * (0.35 + 0.75 * p.warn));
          pedra.visible = p.warn > 0; pedra.position.y = p.y * SCALE + R * 0.5;
          poca.visible = p.active; poca.scale.setScalar(R * 1.15 * Math.min(1, p.n / 5, (70 - p.n) / 22));
          if (pedra.visible && p.y < 1400 && chance(60)) { const v = aponta(0, pedra.position.y + R * 0.6, 0); graos.emit(v.x, v.y, v.z, Math.random() < 0.6 ? 0xff6a13 : 0x4a4046, 0.6, 0.8, 0.6, 1, Math.random() < 0.6 ? 'brilho' : 'fumaca', -2); }
          if (perto && p.active && chance(24)) { const v = aponta((Math.random() - 0.5) * R * 1.4, 0.2, (Math.random() - 0.5) * R * 1.4); graos.emit(v.x, v.y, v.z, 0xff8a1f, 0.4, 0.36, 0.5, 1.8, 'brilho', -3); }
        } };
      }
    }
  }
}
