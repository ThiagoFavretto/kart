import * as THREE from 'three';
import { type Item, RING } from '../sim/items.ts';
import type { ThingKind } from '../sim/world.ts';
import { chama, type Chama } from './art/efeitos.ts';
import { DE_FABRICA, type Montagem } from '../sim/pecas.ts';
import { forma, montado, tingida } from './art/loja.ts';
import { pintura } from './art/material.ts';
import { ALTO_EIXO, CABECA, EIXOS, RAIO } from './art/medidas.ts';
import { Bracos } from './piloto.ts';

/** Monta no jogo os modelos esculpidos em tools/arte. Medidas em metros: 1 unidade do jogo = 0,05 m. */
export const SCALE = 0.05;

const COMUM = pintura();

/** Malha que troca para a versão leve quando fica longe. */
export function peca(nome: string, mat: THREE.Material = COMUM): THREE.Mesh {
  const m = new THREE.Mesh(forma(nome), mat);
  m.castShadow = m.receiveShadow = true;
  m.userData.nome = nome;
  return m;
}

export interface KartModel {
  root: THREE.Group;
  /** Inclina e gira sem afetar a posição. */
  body: THREE.Group;
  wheels: THREE.Object3D[];
  front: THREE.Object3D[];
  head: THREE.Object3D;
  held: THREE.Group;
  arms: Bracos;
  flames: Chama[];
  rocket: THREE.Mesh;
  /** Asa do voo e hélice da água. */
  glider: THREE.Mesh; prop: THREE.Mesh;
  /** O brilho próprio deste material serve à Estrela. */
  tint: THREE.MeshStandardMaterial;
  shadow: THREE.Mesh;
  detail(far: boolean): void;
}

const BLOB = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const BLOB_MAT = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  // Retângulo macio: sombra de contato embaixo do assoalho.
  fragmentShader: 'varying vec2 v; void main(){ vec2 q = max(abs(v) - vec2(.35, .5), 0.) / vec2(.65, .5); gl_FragColor = vec4(.03, .04, .1, .62 * pow(1. - clamp(length(q), 0., 1.), 1.6)); }',
});

export function kartModel(driver: number, [carro, roda, asa]: Montagem = DE_FABRICA[driver]!): KartModel {
  const nome = `piloto${driver}`, tint = pintura({ contorno: 0.42 });
  const [x, f, t] = EIXOS[carro]!, [alto, tam] = CABECA[driver]!;
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
  const trocas: [THREE.Mesh, (longe: boolean) => THREE.BufferGeometry][] = [];
  const poe = (g: (longe: boolean) => THREE.BufferGeometry, pai: THREE.Object3D) => { const m = new THREE.Mesh(g(false), tint); m.castShadow = m.receiveShadow = true; trocas.push([m, g]); pai.add(m); return m; };
  // Rodas maiores ou menores sobem ou baixam o kart inteiro.
  const casco = new THREE.Group();
  casco.position.y = RAIO[roda]! - ALTO_EIXO;
  root.add(body);
  body.add(casco);
  poe((l) => montado(driver, carro, l), casco);
  poe((l) => forma(`${nome}.cabeca`, l), head);
  head.position.set(0, alto, -0.16);
  head.scale.setScalar(tam);
  casco.add(head);
  const wheels: THREE.Object3D[] = [], front: THREE.Object3D[] = [];
  for (const [a, z] of [[-x, f], [x, f], [-x, t], [x, t]] as const) {
    const pivot = new THREE.Group();
    pivot.position.set(a, ALTO_EIXO, z);
    wheels.push(poe((l) => tingida(`roda${roda}.tudo`, driver, l), pivot));
    casco.add(pivot);
    if (z > 0) front.push(pivot);
  }
  const arms = new Bracos(driver, casco, tint);
  for (const m of arms.malhas) trocas.push([m, (l) => forma(m.userData.nome as string, l)]);
  const held = new THREE.Group();
  held.position.set(0, 0.25, -2);
  root.add(held);
  const pesada = carro === 4;
  const flames = (pesada ? [-0.4, -0.24, 0.24, 0.4] : [-0.27, 0.27]).map((a) => {
    const c = chama(pesada ? 0.85 : 1);
    c.mesh.position.set(a, 0.6, -1.33);
    casco.add(c.mesh);
    return c;
  });
  const rocket = peca('i_foguete.tudo', tint);
  rocket.scale.setScalar(1.55);
  rocket.position.y = -0.25;
  rocket.visible = false;
  root.add(rocket);
  const glider = new THREE.Mesh(tingida(`asa${asa}.tudo`, driver), tint), prop = peca('i_helice.tudo', tint);
  glider.position.set(0, 1.6, 0);
  prop.position.set(0, 0.62, -1.5);
  glider.visible = prop.visible = false;
  glider.castShadow = true;
  casco.add(glider, prop);
  const shadow = new THREE.Mesh(BLOB, BLOB_MAT);
  shadow.scale.set(2.5, 1, 3.5);
  let longe = false;
  return {
    root, body, wheels, front, head, held, arms, flames, rocket, glider, prop, tint, shadow,
    detail(far) {
      if (far === longe) return;
      longe = far;
      for (const [m, g] of trocas) m.geometry = g(far);
      // De longe, a sombra dos braços se perde na do corpo.
      for (const m of arms.malhas) m.castShadow = !far;
    },
  };
}

/** Planta do nariz do kart: caule, folhas e duas mandíbulas que abrem e fecham. Dioneia própria. */
export function plantModel(): { root: THREE.Group; head: THREE.Group; upper: THREE.Group; lower: THREE.Group; neck: THREE.Mesh } {
  const root = new THREE.Group(), head = new THREE.Group(), upper = new THREE.Group(), lower = new THREE.Group();
  root.add(peca('i_planta.base'), head);
  upper.add(peca('i_planta.cima'));
  lower.add(peca('i_planta.baixo'));
  head.add(upper, lower);
  head.position.set(0, 0.72, 0.05);
  // Pescoço que estica no bote.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 12).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3f9a3a, roughness: 0.5 }));
  neck.position.set(0, 0.66, 0.05); neck.castShadow = true;
  root.add(neck);
  return { root, head, upper, lower, neck };
}

const THING: Record<ThingKind, string> = { banana: 'i_banana', disc: 'i_verde', hunter: 'i_vermelho', bomb: 'i_bomba', blue: 'i_azul', fire: 'i_fogo', boomerang: 'i_bumerangue' };
/** Peças que giram em volta do kart ou aparecem na mão. */
const PIECE: Partial<Record<Item, string>> = { ...THING, turbo: 'i_turbo', gold: 'i_ouro', coin: 'i_moeda', star: 'i_estrela', squid: 'i_lula', ghost: 'i_fantasma', storm: 'i_apagao', wave: 'i_onda', rocket: 'i_foguete' };
export function itemModel(item: Item): THREE.Mesh { return peca(`${PIECE[item]!}.tudo`); }
/** Item na mão do piloto: peça única, centrada e com o mesmo tamanho para todos. */
export function handModel(item: Item): THREE.Group {
  const g = new THREE.Group(), dentro = new THREE.Group(), anel = RING[item];
  if (item === 'plant') dentro.add(plantModel().root);
  else dentro.add(itemModel(anel?.[0] ?? item));
  const caixa = new THREE.Box3().setFromObject(dentro), e = caixa.getBoundingSphere(new THREE.Sphere()), s = 0.36 / e.radius;
  dentro.scale.setScalar(s);
  // A base do item encosta na palma.
  dentro.position.copy(e.center).multiplyScalar(-s).y = -caixa.min.y * s - 0.03;
  g.add(dentro);
  return g;
}
export function thingModel(kind: ThingKind): THREE.Group {
  const g = new THREE.Group();
  g.add(peca(`${THING[kind]}.tudo`));
  if (kind === 'banana') g.scale.setScalar(1.15);
  if (kind === 'blue') g.scale.setScalar(1.3);
  return g;
}
