import * as THREE from 'three';

export interface Pintura extends THREE.MeshStandardMaterial { userData: { contorno: { value: THREE.Color } } }

/** Material único dos modelos esculpidos: cor, rugosidade, metal, luz própria e oclusão vêm de cada vértice. */
export function pintura(o: { balanco?: boolean; contorno?: number } = {}): Pintura {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }) as unknown as Pintura;
  // Luz de contorno: separa o personagem do fundo.
  const contorno = { value: new THREE.Color(0xbfe2ff).multiplyScalar(o.contorno ?? 0.3) };
  m.userData = { contorno };
  m.onBeforeCompile = (s) => {
    s.uniforms.contorno = contorno;
    s.uniforms.tempo = TEMPO;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mat; varying vec4 vMat; uniform float tempo;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvMat = mat;${o.balanco ? BALANCO : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMat; uniform vec3 contorno;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vMat.x, .05);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vMat.z * 1.25;\ndiffuseColor.rgb *= 1. - vMat.z * .75;')
      .replace('#include <aomap_fragment>', `
        float ao = vMat.w;
        // A oclusão fica tingida pela cor da peça, em vez de cinza.
        vec3 aoc = mix(vec3(ao), vec3(1.), diffuseColor.rgb * .35 * (1. - ao));
        reflectedLight.indirectDiffuse *= aoc;
        reflectedLight.directDiffuse *= mix(vec3(1.), aoc, .35);
        reflectedLight.indirectSpecular *= ao * ao;
        float beira = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
        reflectedLight.indirectDiffuse += contorno * beira * ao * (.35 + diffuseColor.rgb) * smoothstep(-.3, .6, (vec4(normal, 0.) * viewMatrix).y);`);
  };
  m.customProgramCacheKey = () => `pintura${o.balanco ? 1 : 0}`;
  return m;
}
/** Sombra das cópias. Dividir o material de sombra com as peças soltas faria o Three.js trocar de programa a cada desenho. */
export const SOMBRA_COPIAS = { lisa: new THREE.MeshDepthMaterial(), colorida: new THREE.MeshDepthMaterial() };

export const TEMPO = { value: 0 };

const SORTEIO = 'fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453)';
/** Sorteios dos quatro cantos de cada casa do ruído. Calculados uma vez; sem isto, cada ponto do chão refaz 16 a 30 senos. */
export const RUIDO = { value: null as THREE.Texture | null };
/** Desenha a tabela na própria placa, com a conta original: o desenho do chão continua o mesmo. */
export function preparaRuido(r: THREE.WebGLRenderer): void {
  const alvo = new THREE.WebGLRenderTarget(256, 256, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `float h(vec2 p){ return ${SORTEIO}; }
      void main(){ vec2 i = floor(gl_FragCoord.xy); i -= 256. * step(128., i); gl_FragColor = vec4(h(i), h(i + vec2(1, 0)), h(i + vec2(0, 1)), h(i + vec2(1, 1))); }`,
  });
  const cena = new THREE.Scene(), quadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quadro.frustumCulled = false; cena.add(quadro);
  r.setRenderTarget(alvo); r.render(cena, new THREE.Camera()); r.setRenderTarget(null);
  mat.dispose(); quadro.geometry.dispose();
  RUIDO.value = alvo.texture;
}
/** Ruído suave para os shaders; o material precisa do uniforme `cantos`, que é RUIDO. */
export const GRAMA = `
  uniform highp sampler2D cantos;
  float ruido(vec2 p){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); vec4 c = texelFetch(cantos, ivec2(i) & 255, 0);
    return mix(mix(c.x, c.y, f.x), mix(c.z, c.w, f.x), f.y); }`;
const BALANCO = `
#ifdef USE_INSTANCING
  float fase = tempo * 1.6 + instanceMatrix[3].x * .35 + instanceMatrix[3].z * .27;
  transformed.xz += vec2(sin(fase), cos(fase * .8)) * .018 * transformed.y * transformed.y / (1. + transformed.y * .4);
#endif`;
