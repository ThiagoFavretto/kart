import * as THREE from 'three';
import type { Item } from '../../sim/items.ts';
import { forma } from './loja.ts';
import { ajusta, ambiente } from './luz.ts';
import { pintura } from './material.ts';
import { CABECA } from './medidas.ts';

/** Fotos dos próprios modelos para menu e painel: o desenho da tela é sempre igual ao da pista. */
const ITENS: Record<Item, string[]> = {
  oil: ['i_oleo'], disc: ['i_verde'], hunter: ['i_vermelho'], turbo: ['i_turbo'], turbo3: ['i_turbo', 'i_turbo', 'i_turbo'], gold: ['i_ouro'], bomb: ['i_bomba'], wasp: ['i_vespa'],
  star: ['i_prisma'], rocket: ['i_foguete'], storm: ['i_apagao'], wave: ['i_onda'], coin: ['i_moeda'], fire: ['i_fogo'], plant: ['i_planta'],
  oil3: ['i_oleo', 'i_oleo', 'i_oleo'], disc3: ['i_verde', 'i_verde', 'i_verde'], hunter3: ['i_vermelho', 'i_vermelho', 'i_vermelho'],
  squid: ['i_lula'], ghost: ['i_fantasma'], boomerang: ['i_bumerangue'],
  eight: ['i_moeda', 'i_oleo', 'i_verde', 'i_vermelho', 'i_turbo', 'i_bomba', 'i_lula', 'i_prisma'],
};

export function retratos(): { pilotos: string[]; itens: Record<Item, string> } {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  ajusta(r);
  const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50), sol = new THREE.DirectionalLight(0xfff0d8, 2.8), mat = pintura({ contorno: 0.5 });
  sol.position.set(-2, 4, 5);
  cena.environment = ambiente(r);
  const grupo = new THREE.Group();
  cena.add(grupo, sol);
  const poe = (n: string) => { const m = new THREE.Mesh(forma(n), mat); grupo.add(m); return m; };
  const foto = (lado: number, angulo: number, sobe: number, folga: number): string => {
    r.setSize(lado, lado);
    const b = new THREE.Box3().setFromObject(grupo), s = b.getBoundingSphere(new THREE.Sphere());
    const d = (s.radius * folga) / Math.sin((cam.fov * Math.PI) / 360);
    cam.position.set(s.center.x + Math.sin(angulo) * d, s.center.y + sobe * d, s.center.z + Math.cos(angulo) * d);
    cam.lookAt(s.center);
    r.render(cena, cam);
    const url = r.domElement.toDataURL('image/webp', 0.9);
    grupo.clear();
    return url;
  };
  const pilotos = CABECA.map((_, i) => { poe(`piloto${i}.cabeca`); return foto(224, 0.42, 0.06, [0.74, 0.74, 0.86, 0.82, 0.74, 0.78][i] ?? 0.9); });
  const itens = Object.fromEntries(Object.entries(ITENS).map(([item, nomes]) => {
    if (item === 'plant') {
      poe('i_planta.base').rotation.y = -0.5;
      for (const [n, a] of [['cima', -0.4], ['baixo', 0.3]] as const) { const m = poe(`i_planta.${n}`); m.position.set(0, 0.78, 0.02); m.rotation.x = a; }
    } else if (item === 'eight') {
      nomes.forEach((n, i) => { const a = (i * Math.PI) / 4, m = poe(`${n}.tudo`); m.position.set(Math.sin(a) * 1.25, Math.cos(a) * 1.25 - (n === 'i_moeda' ? 0 : 0.4), 0); m.scale.setScalar(0.85); });
    } else if (['oil3', 'disc3', 'hunter3'].includes(item)) {
      nomes.forEach((n, i) => { const m = poe(`${n}.tudo`); m.position.set([-0.62, 0.62, 0][i]!, [0, 0, 0.72][i]!, [0, 0, -0.1][i]!); m.rotation.x = 0.3; });
    } else nomes.forEach((n, i) => { const m = poe(`${n}.tudo`); if (nomes.length > 1) { m.position.set((i - 1) * 0.62, i === 1 ? 0 : -0.12, i === 1 ? 0.3 : 0); m.rotation.z = (1 - i) * 0.22; } });
    if (item === 'wasp') for (const s of [1, -1]) { const m = poe('i_vespa.asa'); m.position.set(s * 0.1, 0.8, 0.1); m.rotation.set(0, s < 0 ? Math.PI : 0, s * 0.5); }
    return [item, foto(160, item === 'rocket' || item === 'fire' ? 1.0 : item === 'coin' ? 0.3 : item === 'eight' ? 0 : 0.5, item === 'coin' || item === 'eight' ? 0.05 : item === 'boomerang' ? 1.1 : 0.28, 0.72)];
  })) as Record<Item, string>;
  cena.environment.dispose();
  mat.dispose();
  r.dispose();
  r.forceContextLoss();
  return { pilotos, itens };
}
