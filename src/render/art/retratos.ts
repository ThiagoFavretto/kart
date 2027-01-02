import * as THREE from 'three';
import type { Item } from '../../sim/items.ts';
import { ASAS, CARROS, RODAS } from '../../sim/pecas.ts';
import { forma, tingida } from './loja.ts';
import { ajusta, ambiente } from './luz.ts';
import { pintura } from './material.ts';
import { CABECA } from './medidas.ts';

/** Fotos dos próprios modelos para menu e painel: o desenho da tela é sempre igual ao da pista. */
const ITENS: Record<Item, string[]> = {
  banana: ['i_banana'], disc: ['i_verde'], hunter: ['i_vermelho'], turbo: ['i_turbo'], turbo3: ['i_turbo', 'i_turbo', 'i_turbo'], gold: ['i_ouro'], bomb: ['i_bomba'], blue: ['i_azul'],
  star: ['i_estrela'], rocket: ['i_foguete'], storm: ['i_apagao'], wave: ['i_onda'], coin: ['i_moeda'], fire: ['i_fogo'], plant: ['i_planta'],
  banana3: ['i_banana', 'i_banana', 'i_banana'], disc3: ['i_verde', 'i_verde', 'i_verde'], hunter3: ['i_vermelho', 'i_vermelho', 'i_vermelho'],
  squid: ['i_lula'], ghost: ['i_fantasma'], boomerang: ['i_bumerangue'],
};

interface Fotos { pecas: readonly string[][]; pilotos: string[]; itens: Record<Item, string> }
const CHAVE = 'kart-fotos';
/** As fotos só mudam quando o jogo é publicado de novo: guarda as da versão atual. O endereço deste arquivo identifica a versão. */
export function retratos(): Fotos {
  if (import.meta.env.DEV) return fotografa();
  try { const g = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as { versao: string; fotos: Fotos } | null; if (g?.versao === import.meta.url) return g.fotos; } catch { /* refaz abaixo */ }
  const fotos = fotografa();
  try { localStorage.setItem(CHAVE, JSON.stringify({ versao: import.meta.url, fotos })); } catch { /* sem espaço: refaz na próxima visita */ }
  return fotos;
}
function fotografa(): Fotos {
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
    } else if (['banana3', 'disc3', 'hunter3'].includes(item)) {
      nomes.forEach((n, i) => { const m = poe(`${n}.tudo`); m.position.set([-0.62, 0.62, 0][i]!, [0, 0, 0.72][i]!, [0, 0, -0.1][i]!); m.rotation.x = 0.3; });
    } else nomes.forEach((n, i) => { const m = poe(`${n}.tudo`); if (nomes.length > 1) { m.position.set((i - 1) * 0.62, i === 1 ? 0 : -0.12, i === 1 ? 0.3 : 0); m.rotation.z = (1 - i) * 0.22; } });
    return [item, foto(160, item === 'rocket' || item === 'fire' ? 1.0 : item === 'coin' ? 0.3 : item === 'star' ? 0.25 : 0.5, item === 'coin' || item === 'star' ? 0.05 : item === 'boomerang' ? 1.1 : 0.28, 0.72)];
  })) as Record<Item, string>;
  // As peças aparecem nas cores de um piloto só; o kart montado, ao lado, mostra as certas.
  const pecas = ([[CARROS, 'carro', 0.7, 0.3, 0.8], [RODAS, 'roda', 1.1, 0.12, 0.86], [ASAS, 'asa', 0.45, 0.1, 0.7]] as const).map(([l, n, a, s, f]) => l.map((_, i) => { grupo.add(new THREE.Mesh(tingida(`${n}${i}.tudo`, 3), mat)); return foto(192, a, s, f); }));
  cena.environment.dispose();
  mat.dispose();
  r.dispose();
  r.forceContextLoss();
  return { pecas, pilotos, itens };
}
