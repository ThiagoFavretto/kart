import { DRIVERS } from '../sim/constants.ts';
import { ASAS, CARROS, type Montagem, montagem, niveis, PONTOS, RODAS } from '../sim/pecas.ts';
import { Vitrine } from '../render/vitrine.ts';
import { $, hex } from './hud.ts';
import { FACES, PECAS } from './icons.ts';

const ROTULO: Record<(typeof PONTOS)[number], [nome: string, efeito: string]> = {
  speed: ['Velocidade', 'velocidade máxima no asfalto'],
  accel: ['Aceleração', 'quanto demora para voltar à velocidade máxima'],
  turbo: ['Turbo', 'duração e força do impulso da derrapagem, da manobra e quanto é fácil carregar'],
  handling: ['Curva', 'quanto o kart vira'],
  weight: ['Peso', 'quem é mais pesado empurra, quem é leve é empurrado'],
  traction: ['Tração', 'firmeza na grama e na terra'],
  water: ['Na água', 'velocidade debaixo d’água'],
  air: ['No ar', 'velocidade de paraquedas'],
};
const GRUPOS = [['carro', 'Carro', CARROS], ['rodas', 'Rodas', RODAS], ['asa', 'Paraquedas', ASAS]] as const;

/** Escolha de piloto, carro, rodas e paraquedas. Uma só, que muda de lugar entre a corrida sozinho e a sala. */
export class Garagem {
  readonly el = $('garagem');
  private piloto = 2;
  private pecas: Montagem;
  private vitrine: Vitrine | null = null;
  private readonly muda: () => void;

  constructor(piloto: number, pecas: unknown, muda: () => void) {
    this.piloto = DRIVERS[piloto] ? piloto : 2;
    this.pecas = montagem(pecas, this.piloto);
    this.muda = muda;
    $('drivers').append(...DRIVERS.map((d, i) => this.opcao('driver', i, d.name, FACES[i] ?? '', i === this.piloto, hex(d.color))));
    GRUPOS.forEach(([id, , lista], g) => $(id).append(...lista.map((p, i) => this.opcao(id, i, p.nome, PECAS[g]![i] ?? '', i === this.pecas[g], ''))));
    $('pontos').append(...Object.entries(ROTULO).map(([id, [nome, efeito]]) => {
      const li = document.createElement('li'), barra = document.createElement('i'), n = document.createElement('b'), t = document.createElement('span');
      li.dataset.ponto = id; li.title = efeito; t.textContent = nome;
      li.append(t, barra, n);
      return li;
    }));
    this.desenha();
  }
  get driver(): number { return this.piloto; }
  get parts(): Montagem { return this.pecas; }

  /** Põe a garagem nessa tela. */
  vai(para: HTMLElement): void {
    para.prepend(this.el);
    this.vitrine ??= new Vitrine($<HTMLCanvasElement>('vitrine'));
    this.vitrine.mostra(this.piloto, this.pecas, false);
  }

  private opcao(grupo: string, i: number, nome: string, foto: string, marcada: boolean, cor: string): HTMLElement {
    const label = document.createElement('label'), input = document.createElement('input'), card = document.createElement('span'), img = document.createElement('img');
    label.className = 'peca';
    Object.assign(input, { type: 'radio', name: grupo, value: String(i), checked: marcada });
    Object.assign(img, { src: foto, alt: '' });
    if (cor) card.style.setProperty('--cor', cor);
    card.append(img, nome);
    label.append(input, card);
    input.addEventListener('change', () => {
      if (grupo === 'driver') this.piloto = i;
      else { const p: [number, number, number] = [...this.pecas]; p[GRUPOS.findIndex(([id]) => id === grupo)] = i; this.pecas = p; }
      this.desenha();
      this.vitrine?.mostra(this.piloto, this.pecas, grupo === 'asa');
      this.muda();
    });
    return label;
  }

  private desenha(): void {
    const st = niveis(this.piloto, this.pecas);
    for (const li of $('pontos').children as HTMLCollectionOf<HTMLElement>) {
      const v = st[li.dataset.ponto as keyof typeof ROTULO];
      li.style.setProperty('--nivel', String(v / 20));
      li.lastElementChild!.textContent = String(v);
    }
    GRUPOS.forEach(([id, rotulo, lista], g) => { const nota = document.createElement('small'); nota.textContent = lista[this.pecas[g]!]!.nota; $(id).querySelector('legend')!.replaceChildren(`${rotulo} `, nota); });
  }
}
export const resumo = ([c, r, a]: Montagem) => `${CARROS[c]!.nome}, ${RODAS[r]!.nome}, ${ASAS[a]!.nome}`;
