import { ITEM_HELP, ITEM_LABEL, type Item, ITEMS } from '../sim/items.ts';
import type { Kart } from '../sim/kart.ts';
import { chase, gather, give, type Rivals, spent } from '../sim/testes.ts';
import type { World } from '../sim/world.ts';
import { $ } from './hud.ts';
import { ICONS } from './icons.ts';
import { mapped } from './input.ts';

/** Painel flutuante do modo de testes: um botão por poder. */
export class TestPanel {
  private world: World | null = null;
  private me!: Kart;
  private last: Item | null = null;
  private wait = 0;

  constructor() {
    const button = (html: string, label: string, run: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = html;
      b.title = label;
      b.setAttribute('aria-label', label);
      b.addEventListener('click', () => { run(); b.blur(); });
      return b;
    };
    $('test-items').append(...ITEMS.map((item) => button(ICONS[item], ITEM_LABEL[item], () => this.pick(item))));
    const incoming = { squid: () => chase(this.world!, this.me, 'squid'), hunter: () => chase(this.world!, this.me, 'hunter'), blue: () => chase(this.world!, this.me, 'blue') };
    $('test-in').append(...Object.entries(incoming).map(([kind, run]) => button(ICONS[kind as Item], `Receber ${ITEM_LABEL[kind as Item]}`, run)));
    $('test-rivals').addEventListener('change', () => { if (this.world) gather(this.world, this.me, this.mode, true); $('test-rivals').blur(); });
    $('test-repeat').addEventListener('change', () => $('test-repeat').blur());
    $('test-toggle').addEventListener('click', () => { this.toggle(); $('test-toggle').blur(); });
    addEventListener('keydown', (e) => {
      const typing = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLSelectElement;
      if (e.code === 'KeyT' && !mapped('KeyT') && !e.repeat && this.world && !typing) this.toggle();
    });
  }

  private get mode(): Rivals { return $<HTMLSelectElement>('test-rivals').value as Rivals; }
  private toggle(): void {
    const closed = !$('test-body').hidden;
    $('test-body').hidden = closed;
    $('test-toggle').textContent = closed ? 'Mostrar poderes (T)' : 'Esconder (T)';
  }

  start(world: World | null, me: Kart): void {
    this.world = world;
    this.me = me;
    this.last = null;
    $('test').hidden = !world;
    $('hud').classList.toggle('testing', !!world);
    $('test-help').textContent = 'Clique em um poder para recebê-lo e aperte E para usar.';
    for (const b of $('test-items').children) b.classList.remove('on');
    if (world) gather(world, me, this.mode, true);
  }

  private pick(item: Item): void {
    if (!this.world) return;
    this.last = item;
    this.wait = 0;
    give(this.me, item);
    $('test-help').textContent = `${ITEM_LABEL[item]}: ${ITEM_HELP[item]}.`;
    [...$('test-items').children].forEach((b, i) => b.classList.toggle('on', ITEMS[i] === item));
  }

  step(): void {
    if (!this.world) return;
    gather(this.world, this.me, this.mode);
    const again = this.last && $<HTMLInputElement>('test-repeat').checked && spent(this.me);
    this.wait = again ? this.wait + 1 : 0;
    if (this.wait > 40) { give(this.me, this.last!); this.wait = 0; }
  }
}
