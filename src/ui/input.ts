import type { Input } from '../sim/kart.ts';

// Sem Ctrl (Ctrl+W fecha a aba) nem Shift (cinco toques abrem as teclas de aderência do Windows).
const KEYS: Record<string, keyof typeof down> = {
  KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'drift', KeyE: 'item', KeyQ: 'back',
};
const down = { gas: false, brake: false, left: false, right: false, drift: false, item: false, back: false };
const held = new Set<string>();
/** Toques mais curtos que um quadro ainda contam. */
const tapped = new Set<string>();
let steer = 0;
let pausePad = false;
export const onPause: { run: () => void } = { run: () => {} };

const typing = () => document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLSelectElement;
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) onPause.run();
  if (!(e.code in KEYS) || typing()) return;
  if (!(document.activeElement instanceof HTMLButtonElement)) e.preventDefault();
  held.add(e.code);
  tapped.add(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());

/** Lê teclado e gamepad para a entrada do kart. Chamado uma vez por passo. */
export function readInput(out: Input, autoGas: boolean): void {
  for (const k in down) down[k as keyof typeof down] = false;
  for (const c of [...held, ...tapped]) down[KEYS[c]!] = true;
  tapped.clear();
  const pad = navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard');
  const b = (i: number) => !!pad?.buttons[i]?.pressed;

  // O teclado chega ao máximo em poucos quadros, para permitir correções curtas.
  const want = (down.left ? 1 : 0) - (down.right ? 1 : 0);
  steer += Math.max(-0.2, Math.min(0.2, want - steer));
  const axis = pad ? -(pad.axes[0] ?? 0) : 0;
  const pads = (b(14) ? 1 : 0) - (b(15) ? 1 : 0);
  out.steer = Math.abs(axis) > 0.15 ? Math.max(-1, Math.min(1, axis)) : pads || steer;
  out.brake = down.brake || b(1);
  out.gas = down.gas || b(0) || (autoGas && !out.brake);
  out.drift = down.drift || b(5) || b(7);
  out.item = down.item || b(4) || b(6);
  out.back = down.back || b(3) || b(2);
  const start = b(9);
  if (start && !pausePad) onPause.run();
  pausePad = start;
}
