import type { Input } from '../sim/kart.ts';
import { type Action, ACTIONS, assign, assignPad, defaults, keyName, padName, parse, refused } from './teclas.ts';

const STORE = 'kart.controles';
let controls = parse(localStorage.getItem(STORE));
let KEYS = new Map<string, Action>();
const down = Object.fromEntries(ACTIONS.map((a) => [a, false])) as Record<Action, boolean>;
const held = new Set<string>();
/** Toques mais curtos que um quadro ainda contam. */
const tapped = new Set<string>();
let steer = 0;
/** Continua valendo depois de soltar a tecla, porque o que se segura sai justamente ao soltar. */
let ahead = false;
let pausePad = false;
export const onPause: { run: () => void } = { run: () => {} };
/** Correndo, sem menu na frente: as teclas do jogo são só do jogo. */
export const driving: { on: () => boolean } = { on: () => false };
export const mapped = (code: string) => KEYS.has(code);

function remap(): void {
  KEYS = new Map(ACTIONS.flatMap((a) => controls.keys[a].filter(Boolean).map((c) => [c, a] as const)));
  held.clear(); tapped.clear();
  localStorage.setItem(STORE, JSON.stringify(controls));
}
remap();

/** Espera por uma tecla na tela de controles. */
let waiting: { action: Action; slot: 0 | 1 | 2 } | null = null;
let lastDrive = -Infinity;
const isText = (el: Element | null) => el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'range'].includes(el.type));

// Na captura, antes de qualquer botão da página.
addEventListener('keydown', (e) => {
  if (waiting) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) choose(e.code); return; }
  if (e.code === 'Escape' && !e.repeat) { onPause.run(); return; }
  const at = document.activeElement;
  if (driving.on()) {
    lastDrive = performance.now();
    if (isText(at) || !KEYS.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    // Sem isto, Enter ou Espaço também apertaria o botão que ficou com foco.
    e.preventDefault();
    if (at instanceof HTMLElement && at !== document.body) at.blur();
    held.add(e.code);
    tapped.add(e.code);
  } else if (at instanceof HTMLButtonElement && KEYS.has(e.code) && (held.has(e.code) || performance.now() - lastDrive < 700)) e.preventDefault();
}, true);
addEventListener('keyup', (e) => held.delete(e.code), true);
addEventListener('blur', () => held.clear());

/** Lê teclado e gamepad para a entrada do kart. Chamado uma vez por passo. */
export function readInput(out: Input, autoGas: boolean): void {
  for (const a of ACTIONS) down[a] = false;
  for (const c of [...held, ...tapped]) { const a = KEYS.get(c); if (a) down[a] = true; }
  tapped.clear();
  const gp = gamepad();
  const b = (i: number) => !!gp?.buttons[i]?.pressed, p = (a: Action) => controls.pad[a].some(b);

  // O teclado chega ao máximo em poucos quadros, para permitir correções curtas.
  const want = (down.left ? 1 : 0) - (down.right ? 1 : 0);
  steer += Math.max(-0.2, Math.min(0.2, want - steer));
  const axis = gp ? -(gp.axes[0] ?? 0) : 0;
  const pads = (p('left') ? 1 : 0) - (p('right') ? 1 : 0);
  out.steer = Math.abs(axis) > 0.15 ? Math.max(-1, Math.min(1, axis)) : pads || steer;
  out.brake = down.brake || p('brake');
  out.gas = down.gas || p('gas') || (autoGas && !out.brake);
  out.drift = down.drift || p('drift');
  // A tecla de lançar à frente já usa o poder; no gamepad, também vale o analógico para a frente com o botão de poder.
  const front = down.ahead || p('ahead'), item = down.item || p('item');
  if (front) ahead = true; else if (item) ahead = (gp?.axes[1] ?? 0) < -0.5;
  out.ahead = ahead;
  out.item = item || front;
  out.back = down.back || p('back');
  const start = b(9);
  if (start && !pausePad) onPause.run();
  pausePad = start;
}
const gamepad = () => navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard');

// ---------- tela de controles ----------
const LABEL: Record<Action, [string, string]> = {
  gas: ['Acelerar', 'Segure quando aparecer o 2 para largar com impulso'], brake: ['Frear e dar ré', ''], left: ['Virar à esquerda', ''], right: ['Virar à direita', ''],
  drift: ['Pular e derrapar', 'Segure virando para derrapar e solte com faísca para ganhar impulso. No ar, depois da rampa, faz a manobra'],
  item: ['Usar poder', 'Segure para deixá-lo atrás como escudo'], ahead: ['Usar poder para a frente', 'Joga a banana adiante. No gamepad, também o analógico para a frente com o botão de poder'], back: ['Olhar para trás', 'Junto com o poder, lança para trás'],
};
let layout: { get(c: string): string | undefined } | undefined;
const boxes = [...document.querySelectorAll<HTMLElement>('.controls')];
let message = '';

function choose(code: string): void {
  const w = waiting!;
  if (code === 'Escape') message = '';
  else if (w.slot === 2) return;
  else if (refused(code)) { message = 'Essa tecla é do navegador ou do Windows. Aperte outra, ou Esc para desistir.'; draw(); return; }
  else { assign(controls, w.action, w.slot, code); message = ''; remap(); }
  waiting = null;
  draw(w);
}
function watchPad(before: boolean[]): void {
  const w = waiting;
  if (w?.slot !== 2) return;
  const now = gamepad()?.buttons.map((b) => b.pressed) ?? [], i = now.findIndex((on, k) => on && !before[k] && k !== 9);
  if (i >= 0) { assignPad(controls, w.action, i); waiting = null; message = ''; remap(); draw(w); return; }
  requestAnimationFrame(() => watchPad(now));
}
function draw(focus?: { action: Action; slot: number }): void {
  for (const box of boxes) {
    const had = box.contains(document.activeElement);
    const rows = ACTIONS.map((a) => {
      const row = document.createElement('div'), name = document.createElement('span'), b = document.createElement('b');
      row.className = 'control';
      b.textContent = LABEL[a][0];
      name.append(b, LABEL[a][1] ? ` ${LABEL[a][1]}` : '');
      row.append(name, ...([0, 1, 2] as const).map((slot) => {
        const btn = document.createElement('button'), on = waiting?.action === a && waiting.slot === slot, what = slot < 2 ? keyName(controls.keys[a][slot as 0 | 1], layout) : padName(controls.pad[a]);
        btn.type = 'button';
        btn.textContent = on ? (slot === 2 ? 'Aperte…' : 'Aperte a tecla…') : what;
        btn.dataset.key = `${a}${slot}`;
        btn.setAttribute('aria-label', `${LABEL[a][0]}, ${slot === 2 ? 'gamepad' : slot ? 'segunda tecla' : 'tecla'}: ${what}. Trocar`);
        btn.classList.toggle('on', on);
        btn.addEventListener('click', () => {
          const same = waiting?.action === a && waiting.slot === slot;
          waiting = same ? null : { action: a, slot };
          message = same ? '' : slot === 2 ? (gamepad() ? 'Aperte um botão do gamepad, ou Esc para desistir.' : 'Nenhum gamepad ligado. Ligue e aperte um botão dele, ou Esc para desistir.') : 'Aperte a tecla nova, ou Esc para desistir.';
          draw({ action: a, slot });
          if (waiting && slot === 2) watchPad(gamepad()?.buttons.map((q) => q.pressed) ?? []);
        });
        return btn;
      }));
      return row;
    });
    const head = document.createElement('div'), note = document.createElement('p'), reset = document.createElement('button');
    head.className = 'control head';
    head.innerHTML = '<span></span><span>Tecla</span><span>Outra</span><span>Gamepad</span>';
    note.setAttribute('role', 'status');
    note.textContent = message || 'Clique para trocar. Esc ou Start pausa a corrida.';
    reset.type = 'button';
    reset.textContent = 'Voltar ao padrão';
    reset.addEventListener('click', () => { controls = defaults(); waiting = null; message = ''; remap(); draw(); });
    box.replaceChildren(head, ...rows, note, reset);
    if (focus && had) box.querySelector<HTMLElement>(`[data-key=${focus.action}${focus.slot}]`)?.focus();
  }
}
draw();
addEventListener('pointerdown', (e) => { if (waiting && !(e.target as Element).closest?.('.controls')) { waiting = null; message = ''; draw(); } });
(navigator as { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().then((m) => { layout = m; draw(); }, () => {});
