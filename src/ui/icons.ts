import type { Item } from '../sim/items.ts';

const s = (body: string) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
const bolt = (x: number, y: number, k: number, c: string) => `<path transform="translate(${x} ${y}) scale(${k})" d="M14 0 0 18h9l-4 14L22 11h-10z" fill="${c}" stroke="#14233f" stroke-width="2" stroke-linejoin="round"/>`;
/** Desenhos próprios; cada item tem forma própria, além da cor. */
export const ICONS: Record<Item, string> = {
  oil: s('<path d="M24 4c8 12 14 18 14 26a14 12 0 0 1-28 0C10 22 16 16 24 4z" fill="#7b2cbf" stroke="#14233f" stroke-width="2"/><ellipse cx="19" cy="30" rx="3" ry="5" fill="#d9b8ff"/>'),
  disc: s('<circle cx="24" cy="24" r="19" fill="#2ec4b6" stroke="#fff" stroke-width="5"/><circle cx="24" cy="24" r="6" fill="#14233f"/>'),
  hunter: s('<path d="M24 1l7 9h-14zM4 38l2-12 9 7zM44 38l-2-12-9 7z" fill="#14233f"/><circle cx="24" cy="25" r="15" fill="#ff3b3b" stroke="#fff" stroke-width="5"/><path d="M24 15v20M14 25h20" stroke="#fff" stroke-width="3"/>'),
  turbo: s(bolt(6, 2, 1.45, '#ffc61a')),
  turbo3: s(bolt(0, 13, 0.85, '#ffc61a') + bolt(14, 2, 0.95, '#ffc61a') + bolt(28, 14, 0.85, '#ffc61a')),
  gold: s('<circle cx="24" cy="24" r="22" fill="#fff1a8"/>' + bolt(7, 2, 1.4, '#ff9d00')),
  bomb: s('<circle cx="22" cy="28" r="16" fill="#20222b"/><path d="M32 15c3-7 8-6 9-10" stroke="#b8c0cc" stroke-width="4" fill="none"/><circle cx="42" cy="5" r="5" fill="#ff7b00"/><circle cx="16" cy="23" r="4" fill="#6b7080"/>'),
  wasp: s('<ellipse cx="14" cy="15" rx="11" ry="7" fill="#caf0f8"/><ellipse cx="34" cy="15" rx="11" ry="7" fill="#caf0f8"/><ellipse cx="24" cy="27" rx="11" ry="15" fill="#ffd60a"/><path d="M14 22h20M13 29h22M17 36h14" stroke="#20222b" stroke-width="4"/><path d="M24 41v7" stroke="#20222b" stroke-width="3"/>'),
  star: s('<path d="M24 2 42 16 35 44H13L6 16z" fill="#5dfdcb" stroke="#fff" stroke-width="3"/><path d="M24 2v42M6 16l29 28M42 16 13 44" stroke="#ff5d8f" stroke-width="2"/>'),
  rocket: s('<path d="M24 1c9 8 11 18 9 30H15C13 19 15 9 24 1z" fill="#f4f6fb" stroke="#14233f" stroke-width="2"/><circle cx="24" cy="17" r="5" fill="#3d8bfd"/><path d="M15 24 6 36l9-3zM33 24l9 12-9-3z" fill="#e63946"/><path d="M19 33l5 14 5-14z" fill="#ff9d00"/>'),
  storm: s('<path d="M12 26a9 9 0 0 1 1-18 12 12 0 0 1 22 2 8 8 0 0 1 1 16z" fill="#9aa4bf"/><path d="M26 20 16 34h7l-3 13 13-17h-8l4-10z" fill="#ffe14d" stroke="#14233f" stroke-width="1.5"/>'),
  wave: s('<circle cx="24" cy="24" r="6" fill="#7df9ff"/><g fill="none" stroke="#7df9ff" stroke-width="4"><circle cx="24" cy="24" r="13"/><circle cx="24" cy="24" r="21" stroke-dasharray="9 5"/></g>'),
  coin: s('<circle cx="24" cy="24" r="20" fill="#ffc61a" stroke="#ff9d00" stroke-width="4"/><path d="M24 12l4 12-4 12-4-12z" fill="#fff6cf"/>'),
};
