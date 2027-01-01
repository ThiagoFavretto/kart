import type { Item } from '../sim/items.ts';

const s = (body: string) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
const bolt = (x: number, y: number, k: number, c: string) => `<path transform="translate(${x} ${y}) scale(${k})" d="M14 0 0 18h9l-4 14L22 11h-10z" fill="${c}" stroke="#14233f" stroke-width="2" stroke-linejoin="round"/>`;
const shell = (c: string, d: string, extra = '') => `${extra}<path d="M5 31C5 14 14 7 24 7s19 7 19 24z" fill="${c}" stroke="#14233f" stroke-width="2"/><path d="M24 13l8 5-3 9H19l-3-9zM8 27l6-7 3 8zM40 27l-6-7-3 8z" fill="${d}"/><rect x="2" y="30" width="44" height="9" rx="4.5" fill="#fff3d6" stroke="#14233f" stroke-width="2"/>`;
/** Desenhos próprios; cada item tem forma própria, além da cor. */
const three = (body: string) => s([[0, 22], [24, 22], [12, 0]].map(([x, y]) => `<g transform="translate(${x} ${y}) scale(.5)">${body}</g>`).join(''));
const DROP = '<path d="M24 4c8 12 14 18 14 26a14 12 0 0 1-28 0C10 22 16 16 24 4z" fill="#7b2cbf" stroke="#14233f" stroke-width="2"/>';
export const ICONS: Record<Item, string> = {
  oil3: three(DROP), disc3: three(shell('#2fb344', '#1b7f2c')), hunter3: three(shell('#e5262b', '#a5141c')),
  squid: s('<path d="M24 2c12 8 13 18 11 26H13C11 20 12 10 24 2z" fill="#8a3ffc"/><path d="M14 28v16M21 28v18M28 28v18M34 28v16" stroke="#ff5fa2" stroke-width="5" stroke-linecap="round"/><circle cx="19" cy="22" r="4" fill="#fff"/><circle cx="29" cy="22" r="4" fill="#fff"/>'),
  ghost: s('<path d="M8 44V22a16 18 0 0 1 32 0v22l-6-5-5 5-5-5-5 5-5-5z" fill="#d9fff8" stroke="#14233f" stroke-width="2"/><path d="M9 17h30v9H9z" fill="#2a2350"/><circle cx="19" cy="21" r="3" fill="#fff6a8"/><circle cx="29" cy="21" r="3" fill="#fff6a8"/>'),
  boomerang: s('<path d="M6 40 20 12q4-7 8 0l14 28" fill="none" stroke="#ff9d2e" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'),
  eight: s('<text x="24" y="42" font-size="48" font-weight="900" text-anchor="middle" fill="#ffc61a" stroke="#14233f" stroke-width="2">8</text>'),
  oil: s('<path d="M24 4c8 12 14 18 14 26a14 12 0 0 1-28 0C10 22 16 16 24 4z" fill="#7b2cbf" stroke="#14233f" stroke-width="2"/><ellipse cx="19" cy="30" rx="3" ry="5" fill="#d9b8ff"/>'),
  disc: s(shell('#2fb344', '#1b7f2c')),
  // O vermelho leva uma ponta em cima, para distinguir sem depender da cor.
  hunter: s(shell('#e5262b', '#a5141c', '<path d="M24 0l6 10H18z" fill="#14233f"/>')),
  turbo: s(bolt(6, 2, 1.45, '#ffc61a')),
  turbo3: s(bolt(0, 13, 0.85, '#ffc61a') + bolt(14, 2, 0.95, '#ffc61a') + bolt(28, 14, 0.85, '#ffc61a')),
  gold: s('<circle cx="24" cy="24" r="22" fill="#fff1a8"/>' + bolt(7, 2, 1.4, '#ff9d00')),
  bomb: s('<circle cx="22" cy="28" r="16" fill="#20222b"/><path d="M32 15c3-7 8-6 9-10" stroke="#b8c0cc" stroke-width="4" fill="none"/><circle cx="42" cy="5" r="5" fill="#ff7b00"/><circle cx="16" cy="23" r="4" fill="#6b7080"/>'),
  wasp: s('<ellipse cx="14" cy="15" rx="11" ry="7" fill="#caf0f8"/><ellipse cx="34" cy="15" rx="11" ry="7" fill="#caf0f8"/><ellipse cx="24" cy="27" rx="11" ry="15" fill="#2f7bff"/><path d="M14 22h20M13 29h22M17 36h14" stroke="#20222b" stroke-width="4"/><path d="M24 41v7" stroke="#20222b" stroke-width="3"/>'),
  star: s('<path d="M24 2 42 16 35 44H13L6 16z" fill="#5dfdcb" stroke="#fff" stroke-width="3"/><path d="M24 2v42M6 16l29 28M42 16 13 44" stroke="#ff5d8f" stroke-width="2"/>'),
  rocket: s('<path d="M24 1c9 8 11 18 9 30H15C13 19 15 9 24 1z" fill="#f4f6fb" stroke="#14233f" stroke-width="2"/><circle cx="24" cy="17" r="5" fill="#3d8bfd"/><path d="M15 24 6 36l9-3zM33 24l9 12-9-3z" fill="#e63946"/><path d="M19 33l5 14 5-14z" fill="#ff9d00"/>'),
  storm: s('<path d="M12 26a9 9 0 0 1 1-18 12 12 0 0 1 22 2 8 8 0 0 1 1 16z" fill="#9aa4bf"/><path d="M26 20 16 34h7l-3 13 13-17h-8l4-10z" fill="#ffe14d" stroke="#14233f" stroke-width="1.5"/>'),
  wave: s('<circle cx="24" cy="24" r="6" fill="#7df9ff"/><g fill="none" stroke="#7df9ff" stroke-width="4"><circle cx="24" cy="24" r="13"/><circle cx="24" cy="24" r="21" stroke-dasharray="9 5"/></g>'),
  fire: s('<path d="M25 2c2 9 15 12 15 27a16 16 0 0 1-32 0c0-7 4-11 6-16 2 4 3 5 5 6 1-7 2-11 6-17z" fill="#ff6a13" stroke="#14233f" stroke-width="2"/><path d="M25 20c1 5 8 7 8 14a9 9 0 0 1-18 0c0-4 2-6 4-9 1 2 2 3 3 3 0-3 1-5 3-8z" fill="#ffd60a"/>'),
  plant: s('<path d="M24 47V30" stroke="#2f8f2f" stroke-width="5"/><path d="M24 44C14 44 8 40 7 34c8 0 14 3 17 10zM24 44c10 0 16-4 17-10-8 0-14 3-17 10z" fill="#49b649" stroke="#14233f" stroke-width="1.5"/><path d="M4 14C8 2 40 2 44 14L24 20z" fill="#7ed957" stroke="#14233f" stroke-width="2"/><path d="M4 22c4 13 36 13 40 0l-20-3z" fill="#c2287a" stroke="#14233f" stroke-width="2"/><path d="M9 14l3 6 3-7 4 7 5-5 5 5 4-7 3 7 3-6" fill="#fff" stroke="#14233f" stroke-width="1"/>'),
  coin: s('<circle cx="24" cy="24" r="20" fill="#ffc61a" stroke="#ff9d00" stroke-width="4"/><path d="M24 12l4 12-4 12-4-12z" fill="#fff6cf"/>'),
};

/** Troca os desenhos por fotos dos modelos; se a foto falhar, ficam os desenhos. */
export const FACES: string[] = [];
export function usePhotos(p: { pilotos: string[]; itens: Record<Item, string> }): void {
  FACES.push(...p.pilotos);
  for (const [k, url] of Object.entries(p.itens)) ICONS[k as Item] = `<img src="${url}" alt="">`;
}
