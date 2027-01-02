import type { Item } from '../sim/items.ts';

const s = (body: string) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
const mush = (c: string) => `<path d="M17 27h14l3 17H14z" fill="#fff3d6" stroke="#14233f" stroke-width="2"/><path d="M3 29C4 15 13 6 24 6s20 9 21 23c-13 4-29 4-42 0z" fill="${c}" stroke="#14233f" stroke-width="2"/><g fill="#fff8e4"><circle cx="15" cy="20" r="3.4"/><circle cx="27" cy="14" r="2.8"/><circle cx="35" cy="23" r="3"/><circle cx="25" cy="25" r="2.2"/></g>`;
const shell = (c: string, d: string, extra = '') => `${extra}<path d="M5 31C5 14 14 7 24 7s19 7 19 24z" fill="${c}" stroke="#14233f" stroke-width="2"/><path d="M24 13l8 5-3 9H19l-3-9zM8 27l6-7 3 8zM40 27l-6-7-3 8z" fill="${d}"/><rect x="2" y="30" width="44" height="9" rx="4.5" fill="#fff3d6" stroke="#14233f" stroke-width="2"/>`;
/** Desenhos próprios; cada item tem forma própria, além da cor. */
const three = (body: string) => s([[0, 22], [24, 22], [12, 0]].map(([x, y]) => `<g transform="translate(${x} ${y}) scale(.5)">${body}</g>`).join(''));
const DROP = '<path d="M24 4c8 12 14 18 14 26a14 12 0 0 1-28 0C10 22 16 16 24 4z" fill="#7b2cbf" stroke="#14233f" stroke-width="2"/>';
export const ICONS: Record<Item, string> = {
  banana3: three(DROP), disc3: three(shell('#2fb344', '#1b7f2c')), hunter3: three(shell('#e5262b', '#a5141c')),
  squid: s('<path d="M24 2c12 8 13 18 11 26H13C11 20 12 10 24 2z" fill="#8a3ffc"/><path d="M14 28v16M21 28v18M28 28v18M34 28v16" stroke="#ff5fa2" stroke-width="5" stroke-linecap="round"/><circle cx="19" cy="22" r="4" fill="#fff"/><circle cx="29" cy="22" r="4" fill="#fff"/>'),
  ghost: s('<path d="M8 44V22a16 18 0 0 1 32 0v22l-6-5-5 5-5-5-5 5-5-5z" fill="#d9fff8" stroke="#14233f" stroke-width="2"/><path d="M9 17h30v9H9z" fill="#2a2350"/><circle cx="19" cy="21" r="3" fill="#fff6a8"/><circle cx="29" cy="21" r="3" fill="#fff6a8"/>'),
  boomerang: s('<path d="M6 40 20 12q4-7 8 0l14 28" fill="none" stroke="#ff9d2e" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'),
  banana: s('<path d="M21 4h6l1 9c6 3 15 14 18 29-8-3-14-9-17-16l-5 20-5-20C16 33 10 39 2 42 5 27 14 16 20 13z" fill="#ffd21f" stroke="#a86a00" stroke-width="2"/><path d="M21 4h6v5h-6z" fill="#5b3a1a"/>'),
  disc: s(shell('#2fb344', '#1b7f2c')),
  // O vermelho leva uma ponta em cima, para distinguir sem depender da cor.
  hunter: s(shell('#e5262b', '#a5141c', '<path d="M24 0l6 10H18z" fill="#14233f"/>')),
  turbo: s(mush('#e5262b')),
  turbo3: three(mush('#e5262b')),
  gold: s(mush('#ffb400') + '<path d="M15 9 13 0l6 4 5-4 5 4 6-4-2 9z" fill="#ffe14d" stroke="#14233f" stroke-width="1.5"/>'),
  bomb: s('<circle cx="22" cy="28" r="16" fill="#20222b"/><path d="M32 15c3-7 8-6 9-10" stroke="#b8c0cc" stroke-width="4" fill="none"/><circle cx="42" cy="5" r="5" fill="#ff7b00"/><circle cx="16" cy="23" r="4" fill="#6b7080"/>'),
  blue: s('<path d="M4 32a20 20 0 0 1 40 0z" fill="#2f7bff"/><path d="M2 32h44v7H2z" fill="#fff1cf"/><path d="M19 13 24 1l5 12zM5 24 1 12l11 5zM43 24l4-12-11 5z" fill="#ffb627"/>'),
  star: s('<path d="M24 2 31 17l16 2-12 11 3 16-14-8-14 8 3-16L1 19l16-2z" fill="#ffd21f" stroke="#a86a00" stroke-width="2.5" stroke-linejoin="round"/><path d="M24 2v23L1 19zM24 25l23-6-9 27zM24 25 10 46l14-8z" fill="#ffef8f"/>'),
  rocket: s('<path d="M24 1c9 8 11 18 9 30H15C13 19 15 9 24 1z" fill="#f4f6fb" stroke="#14233f" stroke-width="2"/><circle cx="24" cy="17" r="5" fill="#3d8bfd"/><path d="M15 24 6 36l9-3zM33 24l9 12-9-3z" fill="#e63946"/><path d="M19 33l5 14 5-14z" fill="#ff9d00"/>'),
  storm: s('<path d="M12 26a9 9 0 0 1 1-18 12 12 0 0 1 22 2 8 8 0 0 1 1 16z" fill="#9aa4bf"/><path d="M26 20 16 34h7l-3 13 13-17h-8l4-10z" fill="#ffe14d" stroke="#14233f" stroke-width="1.5"/>'),
  wave: s('<circle cx="24" cy="24" r="6" fill="#7df9ff"/><g fill="none" stroke="#7df9ff" stroke-width="4"><circle cx="24" cy="24" r="13"/><circle cx="24" cy="24" r="21" stroke-dasharray="9 5"/></g>'),
  fire: s('<path d="M25 2c2 9 15 12 15 27a16 16 0 0 1-32 0c0-7 4-11 6-16 2 4 3 5 5 6 1-7 2-11 6-17z" fill="#ff6a13" stroke="#14233f" stroke-width="2"/><path d="M25 20c1 5 8 7 8 14a9 9 0 0 1-18 0c0-4 2-6 4-9 1 2 2 3 3 3 0-3 1-5 3-8z" fill="#ffd60a"/>'),
  plant: s('<path d="M24 47V30" stroke="#2f8f2f" stroke-width="5"/><path d="M24 44C14 44 8 40 7 34c8 0 14 3 17 10zM24 44c10 0 16-4 17-10-8 0-14 3-17 10z" fill="#49b649" stroke="#14233f" stroke-width="1.5"/><path d="M4 14C8 2 40 2 44 14L24 20z" fill="#7ed957" stroke="#14233f" stroke-width="2"/><path d="M4 22c4 13 36 13 40 0l-20-3z" fill="#c2287a" stroke="#14233f" stroke-width="2"/><path d="M9 14l3 6 3-7 4 7 5-5 5 5 4-7 3 7 3-6" fill="#fff" stroke="#14233f" stroke-width="1"/>'),
  coin: s('<circle cx="24" cy="24" r="20" fill="#ffc61a" stroke="#ff9d00" stroke-width="4"/><path d="M24 12l4 12-4 12-4-12z" fill="#fff6cf"/>'),
};

/** Troca os desenhos por fotos dos modelos; se a foto falhar, ficam os desenhos. */
export const FACES: string[] = [];
/** Fotos dos carros, rodas e paraquedas. */
export const PECAS: string[][] = [[], [], []];
export function usePhotos(p: { pecas: readonly string[][]; pilotos: string[]; itens: Record<Item, string> }): void {
  FACES.push(...p.pilotos);
  p.pecas.forEach((l, i) => PECAS[i]!.push(...l));
  for (const [k, url] of Object.entries(p.itens)) ICONS[k as Item] = `<img src="${url}" alt="">`;
}
