import { DRIVERS, FIRE_FRAMES, FPS, GHOST_FRAMES, GOLD_FRAMES, PLANT, STAR_FRAMES, STAR_POWER } from '../sim/constants.ts';
import { count, ITEM_LABEL, ITEMS } from '../sim/items.ts';
import { type Kart } from '../sim/kart.ts';
import type { Track } from '../sim/track.ts';
import { lapOf, type Threat, type World } from '../sim/world.ts';
import { FACES, ICONS } from './icons.ts';
import { Ink } from './tinta.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
export const clock = (frames: number) => {
  const s = frames / FPS;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
};

/** Painel da corrida. Só toca na página quando um valor muda. */
export class Hud {
  private last = new Map<string, string>();
  private bigTimer = 0;
  private noteTimer = 0;
  private readonly fundo = document.createElement('canvas');
  private tela: CanvasRenderingContext2D | null = null;
  private frame = 0;
  private linhas: HTMLElement[] = [];
  private readonly rostos: HTMLImageElement[] = [];
  private readonly ink = new Ink();

  load(world: World): void {
    this.last.clear();
    this.linhas = [];
    $('big').textContent = $('note').textContent = '';
    $('danger').replaceChildren();
    this.ink.show(0);
    const xs = world.track.samples.map((s) => s.x), zs = world.track.samples.map((s) => s.z);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const k = 600 / Math.max(x1 - x0, z1 - z0);
    this.at = (x, z) => [360 + (x - (x0 + x1) / 2) * k, 360 + (z - (z0 + z1) / 2) * k];
    this.traca(world);
  }
  private at: (x: number, z: number) => [number, number] = () => [0, 0];

  private set(key: string, value: string, run: (v: string) => void): void {
    if (this.last.get(key) === value) return;
    this.last.set(key, value);
    run(value);
  }

  big(text: string, frames = 60): void {
    const el = $('big');
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    this.bigTimer = frames;
  }
  note(text: string, frames = 90): void { $('note').textContent = text; this.noteTimer = frames; }

  update(world: World, me: Kart): void {
    this.frame++;
    if (this.bigTimer > 0 && --this.bigTimer === 0) $('big').textContent = '';
    if (this.noteTimer > 0 && --this.noteTimer === 0) $('note').textContent = '';
    this.set('place', String(me.place), (v) => {
      $('place').firstElementChild!.textContent = v;
      $('place').lastElementChild!.textContent = 'º';
      $('place').classList.remove('up');
      void $('place').offsetWidth;
      $('place').classList.add('up');
    });
    this.set('lap', `Volta ${lapOf(me, world.track)}/${world.track.laps}`, (v) => { $('lap').textContent = v; });
    this.set('coins', String(me.coins), (v) => { $('coins').textContent = v; });
    me.slots.forEach((s, i) => {
      const rolling = s && s.roll > 0;
      const item = s ? (rolling ? ITEMS[Math.floor(this.frame / 5 + i * 3) % ITEMS.length]! : s.item) : null, left = s ? count(s.n) : 0;
      this.set(`slot${i}`, item ? `${item}${rolling ? '' : `!${left}`}` : '', () => {
        const el = $('slots').children[i]!;
        // Conteúdo fixo do próprio jogo, sem texto de jogadores.
        el.innerHTML = item ? ICONS[item] + (!rolling && left > 1 ? `<em>${left}</em>` : '') : '';
        el.classList.toggle('ready', !!item && !rolling);
      });
    });
    this.set('speed', me.boost > 0 || me.rocket > 0 || (me.star > 0 && STAR_POWER > 1) ? '1' : '0', (v) => { $('speed').style.opacity = v; });
    this.ink.show(me.ink);
    const on = me.ghost > 0 ? 'ghost' : me.plant > 0 ? 'plant' : me.fire > 0 ? 'fire' : me.gold > 0 ? 'gold' : me.star > 0 ? 'star' : null;
    this.set('active', on ? on + (on === 'fire' ? me.shots : '') : '', () => {
      $('active').hidden = !on;
      $('active').innerHTML = on ? ICONS[on] + (on === 'fire' ? `<em>${me.shots}</em>` : '') : '';
    });
    if (on) $('active').style.setProperty('--left', String(me[on] / { plant: PLANT.frames, fire: FIRE_FRAMES, gold: GOLD_FRAMES, star: STAR_FRAMES, ghost: GHOST_FRAMES }[on]));
    if (this.frame % 6 === 0) this.order(world, me);
    if (this.frame % 2 === 0) this.map(world, me);
  }

  /** Mostra quem persegue o jogador: lado, distância e tipo. */
  danger(list: Threat[]): void {
    const box = $('danger');
    this.set('danger', list.map((t) => t.kind).join(), () => {
      box.replaceChildren(...list.map((t) => {
        const el = document.createElement('div'), name = document.createElement('b'), icon = document.createElement('span');
        el.className = 'alert';
        el.style.setProperty('--hue', t.kind === 'blue' ? '#1f5fd6' : '#e5262b');
        name.textContent = `${ITEM_LABEL[t.kind]} atrás!`;
        icon.innerHTML = ICONS[t.kind];
        el.append(icon, name);
        return el;
      }));
    });
    list.forEach((t, i) => {
      const s = (box.children[i] as HTMLElement).style, near = 1 - Math.min(1, t.gap / 1500);
      s.setProperty('--side', t.side.toFixed(2));
      s.setProperty('--size', (0.75 + near * 0.5).toFixed(2));
      s.setProperty('--beat', t.gap < 350 ? '0.09s' : t.gap < 900 ? '0.2s' : '0.4s');
    });
  }

  private order(world: World, me: Kart): void {
    const list = [...world.karts].sort((a, b) => a.place - b.place);
    this.set('order', list.map((k) => k.id).join(), () => {
      // As linhas são reaproveitadas: refazer cada rosto a cada ultrapassagem custa caro.
      $('order').replaceChildren(...list.map((k) => {
        const li = (this.linhas[k.id] ??= document.createElement('li'));
        if (!li.firstChild) { li.append(document.createElement('b'), dot(k.driver), k.name); li.classList.toggle('me', k === me); }
        li.firstChild!.textContent = String(k.place);
        return li;
      }));
    });
  }

  /** O traçado não muda durante a corrida: fica pronto em uma imagem. */
  private traca(world: World): void {
    this.fundo.width = this.fundo.height = 720;
    const c = this.fundo.getContext('2d')!;
    c.lineJoin = 'round';
    for (const [w, s] of [[34, 'rgba(20,35,63,.7)'], [20, '#fff']] as const) {
      c.lineWidth = w; c.strokeStyle = s;
      world.track.lanes.forEach((l, b) => {
        c.beginPath();
        for (const p of l.samples) c.lineTo(...this.at(p.x, p.z));
        if (!b) c.closePath();
        c.stroke();
      });
    }
    const s = world.track.at(0), [fx, fy] = this.at(s.x, s.z);
    c.fillStyle = '#ff7a1a';
    c.fillRect(fx - 5, fy - 16, 10, 32);
  }

  private map(world: World, me: Kart): void {
    const c = (this.tela ??= $<HTMLCanvasElement>('map').getContext('2d')!);
    c.clearRect(0, 0, 720, 720);
    c.drawImage(this.fundo, 0, 0);
    const spot = (x: number, z: number, r: number, color: string, line: string) => {
      c.beginPath(); c.arc(...this.at(x, z), r, 0, 7); c.fillStyle = color; c.fill(); c.lineWidth = 5; c.strokeStyle = line; c.stroke();
    };
    // Os primeiros colocados por cima dos últimos, e o próprio por cima de todos.
    for (let p = world.karts.length; p > 0; p--) for (const k of world.karts) if (k.place === p && k !== me) this.rosto(c, k, 24, '#fff');
    for (const e of world.things) if (e.kind === 'blue' || (e.kind === 'hunter' && e.target === me.id)) spot(e.x, e.z, 15, e.kind === 'blue' ? '#2f7bff' : '#e5262b', '#fff');
    this.rosto(c, me, 34, '#ff7a1a');
  }

  /** Rosto do piloto em um disco da cor dele. */
  private rosto(c: CanvasRenderingContext2D, k: Kart, r: number, anel: string): void {
    const [x, y] = this.at(k.x, k.z), img = (this.rostos[k.driver] ??= Object.assign(new Image(), { src: FACES[k.driver] ?? '' }));
    c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.fillStyle = anel; c.fill();
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = hex(DRIVERS[k.driver]!.color); c.fill();
    if (img.complete && img.naturalWidth) c.drawImage(img, x - r * 1.2, y - r * 1.25, r * 2.4, r * 2.4);
  }
}

/** Desenho do traçado, para escolher a pista. */
export function outline(track: Track): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  const xs = track.samples.map((s) => s.x), zs = track.samples.map((s) => s.z), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const k = 100 / Math.max(x1 - x0, (z1 - z0) * 1.5);
  svg.setAttribute('viewBox', '-60 -42 120 84');
  svg.setAttribute('aria-hidden', 'true');
  for (const [w, cor] of [[9, '#14233f'], [5, '#fff']] as const) track.lanes.forEach((l, b) => {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', `M${l.samples.map((s) => `${((s.x - (x0 + x1) / 2) * k).toFixed(1)} ${((s.z - (z0 + z1) / 2) * k).toFixed(1)}`).join('L')}${b ? '' : 'Z'}`);
    path.setAttribute('fill', 'none'); path.setAttribute('stroke', cor); path.setAttribute('stroke-width', String(w)); path.setAttribute('stroke-linejoin', 'round');
    svg.append(path);
  });
  return svg;
}

export function dot(driver: number): HTMLElement {
  const d = document.createElement('span');
  d.className = 'dot';
  d.style.backgroundColor = hex(DRIVERS[driver]!.color);
  if (FACES[driver]) d.style.backgroundImage = `url(${FACES[driver]})`;
  return d;
}
