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
export const TEMPO = { value: 0 };
const BALANCO = `
#ifdef USE_INSTANCING
  float fase = tempo * 1.6 + instanceMatrix[3].x * .35 + instanceMatrix[3].z * .27;
  transformed.xz += vec2(sin(fase), cos(fase * .8)) * .018 * transformed.y * transformed.y / (1. + transformed.y * .4);
#endif`;
