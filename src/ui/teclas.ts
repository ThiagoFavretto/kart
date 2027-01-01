/** Mapa de controles: duas teclas e botões de gamepad por ação. Sem DOM, para poder testar. */
export const ACTIONS = ['gas', 'brake', 'left', 'right', 'drift', 'item', 'back'] as const;
export type Action = (typeof ACTIONS)[number];
export interface Controls { keys: Record<Action, [string, string]>; pad: Record<Action, number[]> }

export const defaults = (): Controls => ({
  keys: { gas: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], drift: ['Space', ''], item: ['Enter', 'KeyE'], back: ['KeyQ', ''] },
  pad: { gas: [0], brake: [1], left: [14], right: [15], drift: [5, 7], item: [4, 6], back: [2, 3] },
});

/** Ctrl+W fecha a aba, cinco toques no Shift abrem as teclas de aderência, Alt abre o menu, e assim por diante. */
export const refused = (code: string) => !code || /^(Control|Shift|Alt|Meta|OS|F\d+$|Tab|Escape|CapsLock|ContextMenu|PrintScreen|Unidentified|Browser|Media|Audio|Launch)/.test(code);

/** Põe a tecla na ação. Se outra ação a usava, recebe em troca a que saiu. */
export function assign(c: Controls, action: Action, slot: 0 | 1, code: string): boolean {
  if (refused(code)) return false;
  const old = c.keys[action][slot];
  for (const a of ACTIONS) for (const i of [0, 1] as const) if (c.keys[a][i] === code) c.keys[a][i] = old;
  c.keys[action][slot] = code;
  // A troca com uma vaga vazia pode deixar outra ação sem nenhuma tecla.
  for (const a of ACTIONS) if (!c.keys[a][0] && !c.keys[a][1]) {
    const used = new Set(ACTIONS.flatMap((x) => c.keys[x]));
    c.keys[a][0] = [...defaults().keys[a], ...ACTIONS.flatMap((x) => defaults().keys[x]), 'KeyZ', 'KeyX', 'KeyC'].find((k) => k && !used.has(k))!;
  }
  return true;
}
export function assignPad(c: Controls, action: Action, button: number): void {
  const old = c.pad[action];
  for (const a of ACTIONS) if (a !== action && c.pad[a].includes(button)) { c.pad[a] = c.pad[a].filter((b) => b !== button); if (!c.pad[a].length) c.pad[a] = old.filter((b) => b !== button); }
  c.pad[action] = [button];
}

/** Lê o que foi guardado; o que não servir volta ao padrão. */
export function parse(text: string | null): Controls {
  const out = defaults();
  let raw: Partial<Controls> | null = null;
  try { raw = JSON.parse(text ?? 'null') as Partial<Controls> | null; } catch { return out; }
  const keys = raw?.keys, pad = raw?.pad, seen = new Set<string>();
  const good = keys && ACTIONS.every((a) => {
    const k = keys[a];
    return Array.isArray(k) && k.length === 2 && !!(k[0] || k[1]) && k.every((x) => x === '' || (typeof x === 'string' && !refused(x) && !seen.has(x) && !!seen.add(x)));
  });
  if (good) out.keys = keys;
  if (pad && ACTIONS.every((a) => Array.isArray(pad[a]) && pad[a].every((b) => Number.isInteger(b)))) out.pad = pad;
  return out;
}

const NAMES: Record<string, string> = {
  Space: 'Espaço', Enter: 'Enter', NumpadEnter: 'Enter numérico', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: 'Apagar', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'Page Up', PageDown: 'Page Down',
};
/** Nome da tecla na tela; `layout` traduz para o teclado da pessoa. */
export const keyName = (code: string, layout?: { get(c: string): string | undefined }) =>
  !code ? '—' : NAMES[code] ?? layout?.get(code)?.toUpperCase() ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', 'Cima', 'Baixo', 'Esquerda', 'Direita'];
export const padName = (b: number[]) => b.map((i) => PAD[i] ?? `Botão ${i}`).join(' ou ') || '—';
