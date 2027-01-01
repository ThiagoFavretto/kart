import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DRIVERS } from '../sim/constants.ts';
import type { ThingKind } from '../sim/world.ts';

/** Modelos próprios, montados por código. Medidas em metros: 1 unidade do jogo = 0,05 m. */
export const SCALE = 0.05;

const cache = new Map<string, THREE.Material>();
export function paint(color: number, rough = 0.55, metal = 0): THREE.MeshStandardMaterial {
  const key = `${color}/${rough}/${metal}`;
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return cache.get(key) as THREE.MeshStandardMaterial;
}

export function part(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  return m;
}
const ball = (r: number) => new THREE.SphereGeometry(r, 20, 14);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);

export interface KartModel {
  root: THREE.Group;
  /** Inclina e gira sem afetar a posição. */
  body: THREE.Group;
  wheels: THREE.Object3D[];
  front: THREE.Object3D[];
  head: THREE.Object3D;
  held: THREE.Group;
  flames: THREE.Mesh[];
  tint: THREE.MeshStandardMaterial;
  shadow: THREE.Mesh;
}

const TIRE = new THREE.CylinderGeometry(0.34, 0.34, 0.34, 20).rotateZ(Math.PI / 2);
const HUB = new THREE.CylinderGeometry(0.17, 0.17, 0.36, 12).rotateZ(Math.PI / 2);
const FLAME = new THREE.ConeGeometry(0.17, 0.9, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.45);
const BLOB = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);

export function kartModel(driver: number): KartModel {
  const d = DRIVERS[driver]!;
  const tint = new THREE.MeshStandardMaterial({ color: d.color, roughness: 0.4, metalness: 0.05 });
  const dark = paint(0x23252f, 0.8), accent = paint(d.accent, 0.45), metal = paint(0xb8c0cc, 0.3, 0.7);
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);

  // Chassi
  body.add(part(new THREE.CapsuleGeometry(0.42, 1.0, 6, 14).rotateX(Math.PI / 2).scale(1.15, 0.62, 1), tint, 0, 0.42, 0.1));
  body.add(part(ball(0.44).scale(1.05, 0.6, 1.25), tint, 0, 0.45, 0.85));
  body.add(part(new THREE.TorusGeometry(0.3, 0.07, 8, 20, Math.PI).rotateX(-0.5), accent, 0, 0.6, 1.02));
  body.add(part(box(1.5, 0.12, 0.24), accent, 0, 0.36, 1.22));
  for (const s of [-1, 1]) {
    body.add(part(new THREE.CapsuleGeometry(0.17, 0.75, 4, 10).rotateX(Math.PI / 2), tint, s * 0.62, 0.38, 0));
    body.add(part(new THREE.CylinderGeometry(0.1, 0.13, 0.5, 12).rotateX(Math.PI / 2 - 0.25), metal, s * 0.3, 0.55, -1.02));
  }
  body.add(part(box(0.8, 0.62, 0.16), dark, 0, 0.82, -0.52, -0.18));
  body.add(part(box(1.25, 0.08, 0.34), accent, 0, 1.0, -0.98, 0.15));
  for (const s of [-1, 1]) body.add(part(box(0.07, 0.42, 0.1), dark, s * 0.42, 0.8, -0.95));
  body.add(part(new THREE.TorusGeometry(0.17, 0.035, 8, 18), dark, 0, 0.86, 0.42, -0.5));

  const wheels: THREE.Object3D[] = [], front: THREE.Object3D[] = [];
  for (const [x, z] of [[-0.72, 0.78], [0.72, 0.78], [-0.74, -0.7], [0.74, -0.7]] as const) {
    const pivot = new THREE.Group(), spin = new THREE.Group();
    spin.add(part(TIRE, dark), part(HUB, accent));
    pivot.position.set(x, 0.34, z);
    pivot.add(spin);
    root.add(pivot);
    wheels.push(spin);
    if (z > 0) front.push(pivot);
  }

  const head = new THREE.Group();
  head.position.set(0, 1.42, -0.16);
  character(driver, head, body, tint, accent);
  body.add(head);

  bake(head, tint);
  bake(body, tint);
  for (const w of wheels) bake(w, null);

  const held = new THREE.Group();
  held.position.set(0, 0.35, -1.75);
  root.add(held);
  const flames = [-0.3, 0.3].map((x) => {
    const f = part(FLAME, new THREE.MeshBasicMaterial({ color: 0xffa62b, transparent: true, opacity: 0.9, depthWrite: false }), x, 0.58, -1.22);
    f.castShadow = f.visible = false;
    body.add(f);
    return f;
  });
  // A cor passa a vir dos vértices; o material segue servindo ao brilho do Prisma.
  tint.color.set(0xffffff);
  tint.vertexColors = true;
  const shadow = new THREE.Mesh(BLOB, new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.scale.set(1.0, 1, 1.35);
  return { root, body, wheels, front, head, held, flames, tint, shadow };
}

/** Junta as peças diretas de um grupo em uma malha só: 12 karts com dezenas de peças custariam centenas de desenhos. */
const WHEEL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
function bake(g: THREE.Object3D, tint: THREE.MeshStandardMaterial | null): void {
  const meshes = g.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh);
  const geo = fuse(meshes.map((m) => {
    m.updateMatrix();
    return [m.geometry.clone().applyMatrix4(m.matrix), (m.material as THREE.MeshStandardMaterial).color.getHex()];
  }));
  g.remove(...meshes);
  const mat = tint ?? WHEEL;
  g.add(part(geo, mat));
}

/** Seis pilotos próprios, cada um com silhueta diferente. */
function character(id: number, head: THREE.Group, body: THREE.Group, tint: THREE.Material, accent: THREE.Material): void {
  const white = paint(0xffffff, 0.4), ink = paint(0x1a1a22, 0.3);
  const skins = [0xfff1c9, 0x9ccc65, 0xffd1b0, 0xc9e4ff, 0xe9a178, 0xd6c6f2];
  const skin = paint(skins[id]!, 0.7);
  body.add(part(new THREE.CapsuleGeometry(0.25, 0.28, 6, 12), accent, 0, 0.92, -0.16));
  for (const s of [-1, 1]) body.add(part(new THREE.CapsuleGeometry(0.075, 0.42, 4, 8), skin, s * 0.27, 0.93, 0.12, 1.15, 0, s * 0.25));
  head.add(part(ball(0.4), skin));
  for (const s of [-1, 1]) {
    head.add(part(ball(0.1).scale(1, 1.35, 0.6), white, s * 0.15, 0.06, 0.34));
    head.add(part(ball(0.055).scale(1, 1.35, 0.6), ink, s * 0.14, 0.06, 0.4));
  }
  const add = (...m: THREE.Mesh[]) => head.add(...m);
  switch (id) {
    case 0: // Pipoca: cabelo em forma de pipoca
      for (const [x, y, z, r] of [[0, 0.42, 0, 0.24], [0.24, 0.34, 0.05, 0.19], [-0.24, 0.34, 0.05, 0.19], [0, 0.34, -0.22, 0.2], [0.1, 0.5, 0.14, 0.15]] as const) add(part(ball(r), x > 0.2 ? tint as THREE.MeshStandardMaterial : white, x, y, z));
      break;
    case 1: // Jabuti: casco e capacete
      body.add(part(ball(0.42).scale(1, 1.05, 0.7), paint(0x8d5a2b, 0.7), 0, 0.98, -0.42));
      add(part(new THREE.SphereGeometry(0.43, 20, 10, 0, Math.PI * 2, 0, 1.35), tint, 0, 0.05, -0.03), part(ball(0.14).scale(1, 0.7, 1), skin, 0, -0.1, 0.38));
      break;
    case 2: // Lina: duas marias-chiquinhas
      add(part(new THREE.SphereGeometry(0.43, 20, 10, 0, Math.PI * 2, 0, 1.4), tint, 0, 0.04, -0.05, -0.25));
      for (const s of [-1, 1]) add(part(ball(0.2).scale(0.8, 1.3, 0.8), tint, s * 0.5, 0.1, -0.1, 0, 0, s * 0.5), part(ball(0.08), white, s * 0.38, 0.2, -0.05));
      break;
    case 3: // Faísca: robô com antena
      add(part(new THREE.CylinderGeometry(0.43, 0.43, 0.2, 20), tint, 0, 0.3, 0), part(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8), ink, 0, 0.55, 0), part(ball(0.1), accent, 0, 0.75, 0));
      for (const s of [-1, 1]) add(part(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 14).rotateZ(Math.PI / 2), accent, s * 0.42, 0, 0));
      break;
    case 4: // Brasa: crista de fogo
      for (let i = 0; i < 4; i++) add(part(new THREE.ConeGeometry(0.15 - i * 0.015, 0.5 - i * 0.07, 10), i % 2 ? paint(0xffb703, 0.5) : tint, 0, 0.5 - i * 0.1, 0.14 - i * 0.19, -0.2 - i * 0.35));
      break;
    default: // Trovão: grande, com chifres
      head.scale.setScalar(1.22);
      for (const s of [-1, 1]) add(part(new THREE.ConeGeometry(0.11, 0.42, 12), accent, s * 0.3, 0.38, 0, 0, 0, -s * 0.5));
      add(part(ball(0.2).scale(1.3, 0.8, 1), paint(0xbba7e0, 0.7), 0, -0.13, 0.3));
  }
}

export function thingModel(kind: ThingKind): THREE.Group {
  const g = new THREE.Group();
  const ink = paint(0x20222b, 0.4);
  switch (kind) {
    case 'oil': {
      const mat = paint(0x2a1b3d, 0.08, 0.4);
      for (const [x, z, r] of [[0, 0, 0.62], [0.45, 0.3, 0.32], [-0.5, 0.15, 0.36], [0.1, -0.5, 0.3]] as const) g.add(part(new THREE.CylinderGeometry(r, r * 1.1, 0.07, 20), mat, x, 0.05, z));
      g.add(part(new THREE.ConeGeometry(0.16, 0.4, 14), paint(0xb15cff, 0.3), 0, 0.3, 0));
      break;
    }
    case 'disc': case 'hunter': {
      const [c, plate] = kind === 'disc' ? [0x2fb344, 0x1b7f2c] : [0xe5262b, 0xa5141c];
      g.add(part(new THREE.SphereGeometry(0.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1), paint(c, 0.25), 0, 0.3, 0));
      g.add(part(new THREE.TorusGeometry(0.6, 0.13, 10, 28).rotateX(Math.PI / 2), paint(0xfff3d6, 0.4), 0, 0.3, 0));
      g.add(part(new THREE.CylinderGeometry(0.2, 0.26, 0.06, 6), paint(plate, 0.3), 0, 0.85, 0));
      for (let i = 0; i < 6; i++) g.add(part(new THREE.CylinderGeometry(0.14, 0.17, 0.05, 6).rotateX(0.95).translate(0, 0.62, 0.45).rotateY((i * Math.PI) / 3), paint(plate, 0.3)));
      // O vermelho tem ponta em cima, para distinguir sem depender da cor.
      if (kind === 'hunter') g.add(part(new THREE.ConeGeometry(0.13, 0.35, 10), ink, 0, 1.05, 0));
      break;
    }
    case 'fire': {
      g.add(part(ball(0.34), new THREE.MeshBasicMaterial({ color: 0xffd60a }), 0, 0.5, 0));
      g.add(part(ball(0.46), new THREE.MeshBasicMaterial({ color: 0xff5a00, transparent: true, opacity: 0.65, depthWrite: false }), 0, 0.5, 0));
      g.add(part(new THREE.ConeGeometry(0.34, 0.9, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7b00, transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.5, -0.6));
      break;
    }
    case 'bomb':
      g.add(part(ball(0.55), ink, 0, 0.55, 0), part(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 12), paint(0xb8c0cc, 0.3, 0.7), 0, 1.12, 0), part(ball(0.13), new THREE.MeshBasicMaterial({ color: 0xff7b00 }), 0.08, 1.35, 0));
      break;
    case 'wasp':
      for (let i = 0; i < 4; i++) g.add(part(ball(0.46 - i * 0.06).scale(1, 1, 0.55), i % 2 ? ink : paint(0x2f7bff, 0.35), 0, 0.5, 0.4 - i * 0.32));
      g.add(part(new THREE.ConeGeometry(0.1, 0.45, 10).rotateX(-Math.PI / 2), ink, 0, 0.5, -0.95));
      for (const s of [-1, 1]) g.add(part(ball(0.5).scale(1, 0.06, 0.5), new THREE.MeshStandardMaterial({ color: 0xcaf0f8, transparent: true, opacity: 0.7 }), s * 0.6, 0.95, 0, 0, 0, s * 0.35));
      break;
  }
  return g;
}

/** Planta do nariz do kart: caule, folhas e duas mandíbulas que abrem e fecham. Dioneia própria. */
export function plantModel(): { root: THREE.Group; head: THREE.Group; upper: THREE.Group; lower: THREE.Group } {
  const root = new THREE.Group(), head = new THREE.Group(), upper = new THREE.Group(), lower = new THREE.Group();
  const green = paint(0x49b649, 0.5), lime = paint(0x7ed957, 0.45), pink = paint(0xc2287a, 0.5), tooth = paint(0xfffbe6, 0.3);
  root.add(part(new THREE.CylinderGeometry(0.09, 0.13, 0.75, 10), green, 0, 0.3, -0.1, 0.35));
  for (const s of [-1, 1]) root.add(part(ball(0.3).scale(1, 0.18, 0.5), green, s * 0.32, 0.1, -0.1, 0, 0, s * 0.35));
  for (const [jaw, up] of [[upper, 1], [lower, -1]] as const) {
    jaw.add(part(new THREE.SphereGeometry(0.46, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62 * up, 1), jawSide(up, lime), 0, 0, 0.42));
    jaw.add(part(new THREE.CircleGeometry(0.43, 22).rotateX((Math.PI / 2) * up), pink, 0, 0.01 * up, 0.42));
    for (let i = -3; i <= 3; i++) jaw.add(part(new THREE.ConeGeometry(0.05, 0.2, 7).rotateX(up > 0 ? Math.PI : 0), tooth, Math.sin(i * 0.42) * 0.41, -0.09 * up, 0.42 + Math.cos(i * 0.42) * 0.41));
    head.add(jaw);
  }
  head.position.set(0, 0.72, 0.05);
  root.add(head);
  return { root, head, upper, lower };
}
// Escala negativa vira as faces; o material dos dois lados evita o buraco.
function jawSide(up: number, mat: THREE.MeshStandardMaterial): THREE.Material {
  if (up > 0) return mat;
  const m = mat.clone();
  m.side = THREE.DoubleSide;
  return m;
}

/** Junta peças de um enfeite em uma geometria colorida por vértice, para desenhar muitas cópias de uma vez. */
export function fuse(parts: [THREE.BufferGeometry, number][]): THREE.BufferGeometry {
  const list = parts.map(([geo, color]) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const c = new THREE.Color(color), n = g.getAttribute('position').count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    g.deleteAttribute('uv');
    return g;
  });
  return mergeGeometries(list);
}
