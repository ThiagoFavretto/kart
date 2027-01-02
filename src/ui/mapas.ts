import type { Track } from '../sim/track.ts';
import { outline } from './hud.ts';

/** Fotos do próprio jogo, feitas por tools/arte/mapas.mjs, na ordem de TRACKS. */
const FOTOS = import.meta.glob<string>('./mapas/*.webp', { eager: true, query: '?url', import: 'default' });
const foto = (i: number) => FOTOS[`./mapas/${i}.webp`] ?? '';
/** Uma linha sobre cada pista, na ordem de TRACKS. */
const NOTA = ['curta, curvas abertas e uma ponte', 'longa, com voo, lago e dois caminhos', 'lava, barras de fogo, gêiseres e martelos', 'selva, colossos que esmagam e pedras rolando', 'enorme: duas voltas, quatro voos, caminhos por cima e por baixo'];

/** Foto grande da pista escolhida, com o traçado no canto, e as opções embaixo para quem pode escolher. */
export class Mapas {
  private readonly vista = document.createElement('figure');
  private readonly opcoes = document.createElement('fieldset');
  private readonly tracks: readonly Track[];
  private visto = -1;

  constructor(el: HTMLElement, tracks: readonly Track[], escolhe: (i: number) => void) {
    this.tracks = tracks;
    this.vista.className = 'mapa';
    this.opcoes.className = 'tracks';
    const nome = `track-${el.id}`;
    this.opcoes.append(...tracks.map((t, i) => {
      const label = document.createElement('label'), input = document.createElement('input'), card = document.createElement('span'), img = document.createElement('img');
      label.className = 'track';
      Object.assign(input, { type: 'radio', name: nome });
      Object.assign(img, { src: foto(i), alt: '' });
      input.addEventListener('change', () => escolhe(i));
      card.append(img, t.name);
      label.append(input, card);
      return label;
    }));
    el.append(this.vista, this.opcoes);
  }

  mostra(i: number, escolhe = true): void {
    this.opcoes.hidden = !escolhe;
    this.opcoes.querySelectorAll('input').forEach((e, n) => { e.checked = n === i; });
    if (i === this.visto) return;
    this.visto = i;
    const t = this.tracks[i]!, img = document.createElement('img'), texto = document.createElement('figcaption'), nome = document.createElement('b');
    Object.assign(img, { src: foto(i), alt: `Foto da pista ${t.name}` });
    nome.textContent = t.name;
    texto.append(nome, NOTA[i] ?? '');
    this.vista.replaceChildren(img, outline(t), texto);
  }
}
