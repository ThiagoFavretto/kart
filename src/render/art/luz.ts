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
  private readonly saida = new OutputPass();
  private readonly soma = { value: 1 };
  private readonly cena: THREE.Scene;
  private readonly cam: THREE.Camera;
  /** Intervalos entre os quadros recentes. */
  private readonly tempos: number[] = [];
  private espera = 1;
  /** Níveis melhores já experimentados de novo nesta visita. */
  private readonly tentou = new Set<number>();
  /** 0 = completo; 1 = sem brilho; 2 = resolução menor; 3 = mínima. Fica guardado para a próxima visita. */
  nivel = lido();
  private w = 1;
  private h = 1;
  private readonly r: THREE.WebGLRenderer;
  constructor(r: THREE.WebGLRenderer, cena: THREE.Scene, cam: THREE.Camera) {
    this.r = r; this.cena = cena; this.cam = cam;
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.45, 1.7);
    this.composer.addPass(new RenderPass(cena, cam));
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.saida);
    // O brilho é somado na passagem final. Do jeito original, ele seria pintado sobre a imagem suavizada, que teria de ser refeita inteira.
    const quadro = (this.bloom as unknown as { _fsQuad: { material: THREE.Material; render(r: THREE.WebGLRenderer): void } })._fsQuad, pinta = quadro.render.bind(quadro);
    quadro.render = (q) => { if (quadro.material !== this.bloom.blendMaterial) pinta(q); };
    const m = this.saida.material, le = 'gl_FragColor = texture2D( tDiffuse, vUv );';
    if (!m.fragmentShader.includes(le)) throw new Error('OutputPass mudou: reveja a soma do brilho');
    m.uniforms.brilho = { value: this.bloom.renderTargetsHorizontal[0]!.texture }; m.uniforms.soma = this.soma;
    m.fragmentShader = m.fragmentShader.replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse, brilho; uniform float soma;').replace(le, `${le}\nif (soma > 0.) gl_FragColor.rgb += texture2D(brilho, vUv).rgb;`);
  }
  size(w: number, h: number): void {
    this.w = w; this.h = h;
    const px = Math.min(devicePixelRatio, [1.75, 1.5, 1, 0.75][this.nivel]!);
    this.r.setPixelRatio(px); this.r.setSize(w, h, false);
    this.composer.setPixelRatio(px); this.composer.setSize(w, h);
    this.bloom.enabled = this.nivel === 0;
    this.soma.value = this.nivel === 0 ? 1 : 0;
  }
  /** Prepara os programas da placa sem travar a página. Precisa do mesmo destino do desenho real: a cor de saída faz parte do programa. */
  async aquece(): Promise<void> {
    const { r } = this, antes = r.getRenderTarget();
    r.setRenderTarget(this.composer.renderTarget1);
    const pronto = r.compileAsync(this.cena, this.cam);
    r.setRenderTarget(antes);
    // Com a placa muito ocupada o aviso de pronto pode não chegar nunca; depois do limite a corrida segue, e o que faltar é preparado ao desenhar.
    await Promise.race([pronto, new Promise((r) => setTimeout(r, LIMITE))]);
  }
  /** Desenha sem mostrar na tela. */
  ensaia(): void { this.composer.renderToScreen = false; this.composer.render(0); this.composer.renderToScreen = true; }
  /** Nova corrida: dá uma segunda chance ao nível de cima, porque a queda pode ter vindo de outro programa aberto. */
  recomeca(): void {
    this.tempos.length = 0; this.espera = 1;
    if (this.nivel > 0 && !this.tentou.has(this.nivel - 1)) { this.tentou.add(this.nivel - 1); this.muda(this.nivel - 1); }
  }
  private muda(n: number): void {
    this.nivel = n; this.tempos.length = 0; this.espera = 0.5;
    this.size(this.w, this.h);
    try { localStorage.setItem(CHAVE, String(n)); } catch { /* sem armazenamento, decide de novo na próxima visita */ }
  }
  render(dt: number): void {
    this.composer.render(dt);
    if (document.hidden || dt <= 0 || (this.espera -= dt) > 0) return;
    this.tempos.push(dt);
    // Decide por meio segundo a um segundo e meio de quadros, pelo valor do meio: um engasgo isolado não muda a qualidade.
    const soma = this.tempos.reduce((a, b) => a + b, 0), n = this.tempos.length;
    if (n < 8 || soma < (n < 30 ? 1.2 : 0.8)) return;
    const meio = [...this.tempos].sort((a, b) => a - b)[n >> 1]!;
    this.tempos.length = 0;
    if (meio > 1 / 48 && this.nivel < 3) this.muda(Math.min(3, this.nivel + (meio > 1 / 26 ? 2 : 1)));
  }
}
const CHAVE = 'kart-nivel';
/** Espera máxima pela preparação da placa, em ms (decisão nossa). */
const LIMITE = 4000;
function lido(): number { try { const n = Number(localStorage.getItem(CHAVE)); return n >= 0 && n <= 3 ? Math.floor(n) : 0; } catch { return 0; } }
