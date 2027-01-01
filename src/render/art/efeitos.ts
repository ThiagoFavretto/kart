import * as THREE from 'three';
import { TEMPO } from './material.ts';

/** Fogo do escapamento: gota de luz somada, com miolo claro e ponta que tremula. */
export interface Chama { mesh: THREE.Mesh; cor: THREE.Color }
const GOTA = new THREE.LatheGeometry(Array.from({ length: 14 }, (_, i) => { const t = i / 13; return new THREE.Vector2(Math.sin(Math.PI * Math.min(1, t * 1.0 + 0.12) ** 0.62) * 0.21, t * 1.15); }), 14).rotateX(-Math.PI / 2);
export function chama(tam = 1): Chama {
  const cor = new THREE.Color(0xff8a1f);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { tempo: TEMPO, cor: { value: cor }, fase: { value: Math.random() * 9 } },
    vertexShader: `varying vec3 n, v; varying float t; uniform float tempo, fase;
      void main(){ t = -position.z / 1.15; vec3 p = position;
        p.xy += vec2(sin(tempo * 41. + fase + t * 7.), cos(tempo * 37. + fase + t * 6.)) * .05 * t;
        p.z *= 1. + .22 * sin(tempo * 53. + fase) ;
        vec4 m = modelViewMatrix * vec4(p, 1.); v = -m.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 n, v; varying float t; uniform vec3 cor;
      void main(){ float f = pow(abs(dot(normalize(n), normalize(v))), 1.1), a = min(1., f * 2.2) * smoothstep(1., .35, t);
        gl_FragColor = vec4(mix(cor * 1.15, vec3(1.5, 1.15, .45), smoothstep(.5, 1., f * (1.1 - t))) * a, a * .7);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(GOTA, mat);
  mesh.scale.setScalar(tam);
  mesh.visible = false;
  return { mesh, cor };
}

export type Grao = 'brilho' | 'faisca' | 'fumaca' | 'estrela' | 'caco' | 'bolha';
const TIPO: Record<Grao, number> = { brilho: 0, faisca: 1, fumaca: 2, estrela: 3, caco: 4, bolha: 5 };
const MAX = 1400;
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; tipo: number; r: number; g: number; b: number; giro: number; peso: number }

/** Partículas macias viradas para a câmera, em uma única malha. Fumaça cobre; luz soma. */
export class Graos {
  readonly mesh: THREE.InstancedMesh;
  private readonly p: P[] = Array.from({ length: MAX }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0, tipo: 0, r: 1, g: 1, b: 1, giro: 0, peso: 9 }));
  private next = 0;
  private readonly pos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private readonly cor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private readonly info = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private readonly c = new THREE.Color();

  constructor() {
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.setAttribute('iPos', this.pos); geo.setAttribute('iCor', this.cor); geo.setAttribute('iInfo', this.info);
    for (const a of [this.pos, this.cor, this.info]) a.setUsage(THREE.DynamicDrawUsage);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      vertexShader: `attribute vec4 iPos, iCor, iInfo; varying vec2 q; varying vec4 c; varying float tipo;
        void main(){ c = iCor; tipo = iInfo.x; q = position.xy;
          vec4 m = viewMatrix * vec4(iPos.xyz, 1.);
          vec2 d = q * iPos.w;
          if (tipo == 1.) { // Faísca: risco na direção do movimento.
            vec2 v = (viewMatrix * vec4(iInfo.yzw, 0.)).xy; float l = length(v); v = l > .01 ? v / l : vec2(0., 1.);
            d = v * d.y * (1. + min(l * .22, 4.)) + vec2(-v.y, v.x) * d.x * .55;
          } else d = mat2(cos(iInfo.y), sin(iInfo.y), -sin(iInfo.y), cos(iInfo.y)) * d;
          if (tipo == 2.) m.xyz += vec3(0., .75, .3) * iPos.w; // A fumaça apoia no chão em vez de ser cortada por ele.
          m.xy += d; gl_Position = iCor.a <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * m; }`,
      fragmentShader: `varying vec2 q; varying vec4 c; varying float tipo;
        void main(){ float r = length(q), a; vec3 k = c.rgb; float soma = 1.;
          if (tipo < 1.5) { a = pow(max(1. - r, 0.), 1.7); k = mix(k, vec3(1.3), smoothstep(.55, 1., 1. - r)) * 1.5; }
          else if (tipo < 2.5) { float b = 1. - smoothstep(.45, 1., r + .12 * sin(atan(q.y, q.x) * 5. + c.r * 9.)); a = b * .55; k *= .82 + .3 * (q.y * .5 + .5); soma = 0.; }
          else if (tipo < 3.5) { float s = abs(q.x) * abs(q.y) * 9. + r * r * .9; a = smoothstep(1., .25, s + r * .35); k = mix(k, vec3(1.25), a * .45) * 1.25; }
          else if (tipo > 4.5) { a = smoothstep(1., .9, r) * (.25 + smoothstep(.55, .9, r) * .6 + smoothstep(.3, .1, length(q - vec2(-.35, .4)))); }
          else { a = step(abs(q.x), .8) * step(abs(q.y), .55); soma = 0.; }
          a *= c.a; if (a < .004) discard;
          gl_FragColor = vec4(k * a, a * (1. - soma));
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  emit(x: number, y: number, z: number, color: number, speed: number, size: number, life: number, lift: number, tipo: Grao = 'brilho', peso = 9): void {
    const q = this.p[this.next]!;
    this.next = (this.next + 1) % MAX;
    const r = () => (Math.random() - 0.5) * 2 * speed;
    this.c.set(color);
    Object.assign(q, { x, y, z, vx: r(), vy: Math.random() * lift, vz: r(), life, max: life, size, tipo: TIPO[tipo], r: this.c.r, g: this.c.g, b: this.c.b, giro: Math.random() * 6, peso: tipo === 'fumaca' ? -0.8 : peso });
  }
  burst(x: number, y: number, z: number, n: number, color: number, speed: number, tipo: Grao = 'faisca', size = 0.16): void {
    for (let i = 0; i < n; i++) this.emit(x, y, z, color, speed * 0.6, size * (0.7 + Math.random() * 0.8), 0.4 + Math.random() * 0.5, speed, tipo);
  }
  ring(x: number, y: number, z: number, color: number, speed = 22): void {
    for (let i = 0; i < 72; i++) {
      this.emit(x, y, z, color, 0, 0.55, 0.5, 0, 'faisca', 0);
      const q = this.p[(this.next + MAX - 1) % MAX]!, a = (i / 72) * Math.PI * 2;
      q.vx = Math.cos(a) * speed; q.vz = Math.sin(a) * speed; q.vy = 0.6;
    }
  }
  step(dt: number): void {
    let fim = 0;
    for (let i = 0; i < MAX; i++) {
      const q = this.p[i]!;
      if (q.life <= 0) { if (this.cor.array[i * 4 + 3]) this.cor.array[i * 4 + 3] = 0; continue; }
      fim = i + 1;
      q.life -= dt;
      q.vy -= q.peso * dt;
      if (q.tipo === 2) { const f = Math.exp(-dt * 2.2); q.vx *= f; q.vy *= f; q.vz *= f; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const t = Math.max(0, q.life / q.max);
      this.pos.setXYZW(i, q.x, q.y, q.z, q.size * (q.tipo === 2 ? 1.9 - t : 0.35 + 0.65 * t));
      this.cor.setXYZW(i, q.r, q.g, q.b, q.tipo === 2 ? t * Math.min(1, (1 - t) * 8) : Math.min(1, t * 2.5));
      if (q.tipo === 1) this.info.setXYZW(i, 1, q.vx, q.vy, q.vz); else this.info.setXYZW(i, q.tipo, q.giro + t * 2, 0, 0);
    }
    // Só vai para a placa o trecho com partículas vivas.
    this.mesh.count = fim; this.mesh.visible = fim > 0;
    if (fim) for (const a of [this.pos, this.cor, this.info]) { a.clearUpdateRanges(); a.addUpdateRange(0, fim * 4); a.needsUpdate = true; }
  }
}

/** Marcas de pneu deixadas na derrapagem; as mais antigas somem. */
export class Marcas {
  readonly mesh: THREE.Mesh;
  private static readonly N = 900;
  private readonly pos = new THREE.BufferAttribute(new Float32Array(Marcas.N * 12), 3);
  private readonly nasce = new THREE.BufferAttribute(new Float32Array(Marcas.N * 4).fill(-99), 1);
  private i = 0;
  private readonly fim = new Map<string, [number, number, number, number, number, number, number]>();
  constructor() {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let k = 0; k < Marcas.N; k++) idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2);
    g.setAttribute('position', this.pos); g.setAttribute('nasce', this.nasce); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { tempo: TEMPO },
      vertexShader: 'attribute float nasce; varying float a; uniform float tempo; void main(){ a = .5 * clamp(1. - (tempo - nasce - 3.) / 5., 0., 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.05, .05, .07, a); }',
    }));
    this.mesh.frustumCulled = false;
  }
  limpa(): void { (this.nasce.array as Float32Array).fill(-99); this.nasce.needsUpdate = true; this.fim.clear(); }
  /** lado: vetor unitário para a esquerda do kart. */
  risca(quem: string, x: number, y: number, z: number, lx: number, lz: number): void {
    const w = 0.13, a = [x + lx * w, y, z + lz * w] as const, b = [x - lx * w, y, z - lz * w] as const, v = this.fim.get(quem);
    if (v && TEMPO.value - v[6] < 0.12) {
      if (Math.hypot(v[0] - a[0], v[2] - a[2]) < 0.25) return;
      const k = this.i; this.i = (k + 1) % Marcas.N;
      [v.slice(0, 3), v.slice(3, 6), a, b].forEach((p, j) => { this.pos.setXYZ(k * 4 + j, p[0]!, p[1]!, p[2]!); this.nasce.setX(k * 4 + j, TEMPO.value); });
      this.pos.needsUpdate = this.nasce.needsUpdate = true;
    }
    this.fim.set(quem, [...a, ...b, TEMPO.value]);
  }
}

const DISCO = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), PAREDE = new THREE.CylinderGeometry(1, 1, 0.24, 64, 1, true).translate(0, 0.08, 0), CUPULA = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1);
/** Área da Onda, com raio 1: disco no chão com anéis, borda em pé e cúpula leve. */
export function onda(): { mesh: THREE.Group; mat: THREE.ShaderMaterial } {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tempo: TEMPO, some: { value: 1 } },
    vertexShader: 'varying vec3 l; varying float f; void main(){ l = position; vec4 m = modelViewMatrix * vec4(position, 1.); f = 1. - abs(dot(normalize(normalMatrix * normal), normalize(-m.xyz))); gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 l; varying float f; uniform float tempo, some;
      void main(){ float r = length(l.xz), a;
        if (r < .985 && l.y < .001) a = .16 + .3 * smoothstep(.55, 1., sin(r * 26. - tempo * 30.)) * r + .8 * smoothstep(.93, .97, r);
        else if (r > .985) a = .95 * smoothstep(.21, -.02, l.y);
        else a = .05 + .4 * f * f;
        gl_FragColor = vec4(mix(vec3(.12, .75, 1.), vec3(.85, 1., 1.), smoothstep(.5, 1., a)), min(1., a) * some);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Group();
  for (const g of [DISCO, PAREDE, CUPULA]) { const m = new THREE.Mesh(g, mat); m.renderOrder = 4; mesh.add(m); }
  mesh.children[0]!.position.y = 0.008;
  return { mesh, mat };
}
