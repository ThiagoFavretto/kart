/**
 * Ateliê: mostra os modelos de perto, com a luz do jogo. Só para desenvolvimento.
 * ?m=piloto0,piloto1 escolhe modelos; &v=frente,costas,lado,cima escolhe vistas; &d=distância; &y=altura; &longe=1 mostra a versão leve.
 * &pose=segura|arrasta|atingido|vence|perde|lanca:0.2|ativa:0.3 põe o piloto na pose, com o tempo do gesto em segundos; &i=disc põe o item na mão.
 */
import * as THREE from 'three';
import { forma, nomes } from './render/art/loja.ts';
import { ajusta, ambiente, CEU } from './render/art/luz.ts';
import { pintura } from './render/art/material.ts';
import { handModel, kartModel } from './render/models.ts';
import type { Gesto } from './render/piloto.ts';
import type { Montagem } from './sim/pecas.ts';
import type { Item } from './sim/items.ts';

const q = new URLSearchParams(location.search);
const pede = q.get('m')?.split(',') ?? [...new Set(nomes().map((n) => n.split('.')[0]!))];
const vistas = q.get('v')?.split(',') ?? ['frente', 'costas'];
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.shadowMap.enabled = true; ajusta(r);
document.body.append(r.domElement);
const cena = new THREE.Scene();
cena.environment = ambiente(r); cena.environmentIntensity = 0.75;
cena.background = new THREE.Color(0xa9d3ee);
const sol = new THREE.DirectionalLight(0xfff0d2, 2.6);
sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 4; sol.shadow.normalBias = 0.02;
const chao = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8b93a0, roughness: 0.95 }));
chao.receiveShadow = true;
cena.add(sol, sol.target, chao);
const mat = pintura(), longe = q.has('longe');
const grupos = pede.map((m) => {
  const g = new THREE.Group(), nos = nomes().filter((n) => n.startsWith(`${m}.`));
  const poe = (n: string, x = 0, y = 0, z = 0, s = 1) => { const k = new THREE.Mesh(forma(n, longe), mat); k.position.set(x, y, z); k.scale.setScalar(s); k.castShadow = k.receiveShadow = true; g.add(k); };
  const piloto = m.startsWith('piloto') ? Number(m[6]) : -1;
  if (piloto >= 0 && !q.has('solto')) {
    // piloto2-310 monta a Lina no carro 3, com as rodas 1 e o paraquedas 0; &asa=1 mostra o paraquedas.
    const parts = m.slice(8).split('').map(Number), k = kartModel(piloto, parts.length === 3 ? parts as unknown as Montagem : undefined), bracos = k.arms;
    g.add(k.root); k.detail(longe); k.glider.visible = q.has('asa');
    for (const f of k.flames) f.mesh.visible = false;
    const [pose, quando] = (q.get('pose') ?? '').split(':'), estado = { volante: 0, segura: pose === 'segura', arrasta: pose === 'arrasta', atingido: pose === 'atingido', fim: pose === 'vence' || pose === 'perde' ? pose : null } as const;
    bracos.atualiza({ ...estado, segura: true }, 0, 9);
    if (quando) { bracos.faz(pose as Gesto); for (let t = 0; t < Number(quando); t += 1 / 60) bracos.atualiza(estado, t, 1 / 60); }
    else bracos.atualiza(estado, 0, 9);
    const item = q.get('i') as Item | null;
    if (item) bracos.palma.add(handModel(item));
  } else nos.forEach((n) => poe(n));
  cena.add(g);
  return g;
});
const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 500);
const ANG: Record<string, [number, number]> = { frente: [0.5, 0.25], costas: [Math.PI + 0.35, 0.35], lado: [Math.PI / 2, 0.12], cima: [0.4, 1.1], jogo: [Math.PI, 0.38], cara: [0.15, 0.05] };
function desenha(): void {
  const W = innerWidth, H = innerHeight, n = grupos.length * vistas.length;
  const col = q.has('col') ? Number(q.get('col')) : Math.ceil(Math.sqrt((n * W) / H)), lin = Math.ceil(n / col), w = W / col, h = H / lin;
  r.setSize(W, H); r.setScissorTest(true);
  let i = 0;
  for (const v of vistas) for (const g of grupos) {
    grupos.forEach((o) => { o.visible = o === g; });
    const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()).length();
    if (q.has('y')) c.y = Number(q.get('y'));
    const [a, e] = ANG[v]!, d = q.has('d') ? Number(q.get('d')) : t * 1.75;
    chao.position.y = Math.min(0, b.min.y);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    cam.position.set(c.x + Math.sin(a) * Math.cos(e) * d, c.y + Math.sin(e) * d, c.z + Math.cos(a) * Math.cos(e) * d); cam.lookAt(c);
    sol.position.copy(CEU.sol).multiplyScalar(t * 2).add(c); sol.target.position.copy(c);
    Object.assign(sol.shadow.camera, { left: -t, right: t, top: t, bottom: -t, near: 0.1, far: t * 5 }); sol.shadow.camera.updateProjectionMatrix();
    const x = (i % col) * w, y = H - (Math.floor(i / col) + 1) * h;
    r.setViewport(x, y, w, h); r.setScissor(x, y, w, h);
    r.render(cena, cam);
    i++;
  }
  document.title = 'pronto';
}
desenha();
addEventListener('resize', desenha);
