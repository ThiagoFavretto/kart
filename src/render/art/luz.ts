import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/** Cores do céu, usadas também como luz ambiente e reflexo. */
export const CEU = { alto: 0x1f74dd, meio: 0x6cc0f7, baixo: 0xd9f1ff, chao: 0x6f9a45, sol: new THREE.Vector3(0.5, 0.72, 0.42).normalize() };

/** Estúdio ao ar livre: céu em degradê, sol e nuvens claras que aparecem como reflexo na pintura e no cromo. */
export function ambiente(r: THREE.WebGLRenderer, cor: { alto: number; meio: number; baixo: number; chao: number } = CEU): THREE.Texture {
  const cena = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { a: { value: new THREE.Color(cor.alto) }, b: { value: new THREE.Color(cor.meio) }, c: { value: new THREE.Color(cor.baixo) }, d: { value: new THREE.Color(cor.chao) }, s: { value: CEU.sol } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 a, b, c, d, s;
      void main(){ vec3 n = normalize(p); float h = n.y;
        vec3 k = h > 0. ? mix(mix(c, b, smoothstep(0., .25, h)), a, smoothstep(.2, .95, h)) : mix(c * .8, d * .55, smoothstep(0., -.12, h));
        float nuvem = smoothstep(.35, .8, sin(n.x * 5. + 1.) * sin(n.z * 4. + n.x * 3.)) * smoothstep(.08, .3, h) * smoothstep(.95, .6, h);
        k = mix(k, vec3(1.5), nuvem * .8);
        k += vec3(1., .88, .68) * (smoothstep(.965, .99, dot(n, s)) * 14. + pow(max(dot(n, s), 0.), 12.) * .5);
        gl_FragColor = vec4(k, 1.); }`,
  });
  cena.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat));
  const g = new THREE.PMREMGenerator(r), t = g.fromScene(cena, 0.01).texture;
  g.dispose();
  return t;
}
export function ajusta(r: THREE.WebGLRenderer): void {
  r.toneMapping = THREE.NeutralToneMapping;
  r.toneMappingExposure = 1;
}

/** Brilho leve em volta do que emite luz. Se o computador não acompanha, baixa a qualidade sozinho. */
export class Acabamento {
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private lento = 0;
  private espera = 3;
  /** 0 = completo; 1 = sem brilho; 2 = resolução menor; 3 = mínima. */
  nivel = 0;
  private w = 1;
  private h = 1;
  private readonly r: THREE.WebGLRenderer;
  constructor(r: THREE.WebGLRenderer, cena: THREE.Scene, cam: THREE.Camera) {
    this.r = r;
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.45, 1.7);
    this.composer.addPass(new RenderPass(cena, cam));
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }
  size(w: number, h: number): void {
    this.w = w; this.h = h;
    const px = Math.min(devicePixelRatio, [1.75, 1.5, 1, 0.75][this.nivel]!);
    this.r.setPixelRatio(px); this.r.setSize(w, h, false);
    this.composer.setPixelRatio(px); this.composer.setSize(w, h);
    this.bloom.enabled = this.nivel === 0;
  }
  render(dt: number): void {
    this.composer.render(dt);
    if (document.hidden || dt <= 0) return;
    if ((this.espera -= dt) > 0) return;
    // Média móvel: um engasgo isolado não muda a qualidade.
    this.lento += (Math.min(dt, 0.1) - this.lento) * 0.02;
    if (this.lento > 1 / 48 && this.nivel < 3) { this.nivel++; this.lento = 0; this.espera = 3; this.size(this.w, this.h); }
  }
}
