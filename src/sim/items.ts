export const ITEMS = [
  'banana', 'disc', 'hunter', 'turbo', 'bomb', 'blue', 'turbo3', 'star', 'rocket', 'storm', 'gold', 'wave', 'coin', 'fire', 'plant',
  'banana3', 'disc3', 'hunter3', 'squid', 'ghost', 'boomerang',
] as const;
export type Item = (typeof ITEMS)[number];

export const ITEM_LABEL: Record<Item, string> = {
  banana: 'Casca de banana', disc: 'Casco verde', hunter: 'Casco vermelho', turbo: 'Turbo', bomb: 'Bomba', blue: 'Casco azul', turbo3: 'Turbo triplo',
  star: 'Estrela', rocket: 'Foguete', storm: 'Apagão', gold: 'Turbo dourado', wave: 'Onda', coin: 'Moeda',
  fire: 'Bola de fogo', plant: 'Planta carnívora',
  banana3: 'Banana tripla', disc3: 'Casco verde triplo', hunter3: 'Casco vermelho triplo', squid: 'Lula', ghost: 'Fantasma', boomerang: 'Bumerangue',
};

export const ITEM_HELP: Record<Item, string> = {
  banana: 'fica na pista e faz rodar; segure como escudo, ou jogue para a frente',
  disc: 'vai reto e ricocheteia nos muros; segure como escudo',
  hunter: 'persegue quem está logo à sua frente; segure como escudo',
  turbo: 'um impulso', turbo3: 'três turbos giram em volta; cada toque gasta um', gold: 'impulsos à vontade por alguns segundos',
  bomb: 'explode e atinge quem estiver perto',
  blue: 'corre pelo meio da pista até o primeiro e derruba quem estiver no caminho; só a Onda o destrói',
  star: 'invencível por alguns segundos', rocket: 'pilota sozinho em alta velocidade',
  storm: 'atinge todos que estão à sua frente', wave: 'destrói o que estiver perto, até o Casco azul',
  coin: 'duas moedas; cada moeda aumenta a velocidade máxima',
  fire: 'dez bolas em dez segundos; aperte várias vezes',
  plant: 'dá o bote em quem chega perto pela frente e um pouco de lado, come itens na pista, pega moedas e dá um impulso por mordida',
  banana3: 'três cascas giram em volta como escudo; cada toque solta uma atrás ou à frente',
  disc3: 'três cascos giram em volta como escudo; cada toque lança um',
  hunter3: 'três cascos giram em volta como escudo; cada toque lança um, que persegue',
  squid: 'suja de tinta a tela de quem está à sua frente e deixa a pista escorregadia para eles; um turbo limpa',
  ghost: 'rouba o item de alguém à sua frente e deixa você invisível e imune',
  boomerang: 'acerta na ida e na volta; até três lançamentos',
};

/** Itens que podem ficar atrás do kart como escudo. */
export const HOLDABLE: ReadonlySet<Item> = new Set(['banana', 'disc', 'hunter', 'bomb']);
/** Itens que giram em volta do kart depois do primeiro toque (F34 a F36). A peça 0 começa à frente. */
export const RING: Partial<Record<Item, readonly Item[]>> = {
  banana3: ['banana', 'banana', 'banana'], disc3: ['disc', 'disc', 'disc'], hunter3: ['hunter', 'hunter', 'hunter'], turbo3: ['turbo', 'turbo', 'turbo'],
};
/** Peças do anel que param banana, cascos e fogo. */
export const SHIELD: ReadonlySet<Item> = new Set(['banana', 'disc', 'hunter']);
/** F38: o Fantasma não leva estes. */
export const SAFE_FROM_GHOST: ReadonlySet<Item> = new Set(['plant', 'rocket', 'ghost']);
/** Usos de um item novo, um bit por peça: o anel precisa saber qual peça já saiu. */
export const full = (item: Item): number => (1 << (item === 'boomerang' ? 3 : RING[item]?.length ?? 1)) - 1;
export const count = (bits: number): number => { let n = 0; for (; bits; bits &= bits - 1) n++; return n; };

/** F11: negados a quem está parado ou de ré. */
const STRONG: ReadonlySet<Item> = new Set(['turbo3', 'star', 'rocket', 'storm', 'gold', 'blue']);

/**
 * F3: MK8, Grand Prix, pilotos humanos, chances em 200. Cada linha vale até a distância indicada.
 * Ordem de ITEMS. O Oito Maluco da fonte ficou de fora, a pedido: nas linhas em que ele aparecia, a soma é 195. As outras somam 200, sem contar o Fantasma, que só existe no Deluxe: chance dele, decisão nossa.
 */
export const ITEM_TABLE: readonly (readonly [distance: number, weights: readonly number[]])[] = [
  [400, [65, 50, 5, 5, 0, 0, 0, 0, 0, 0, 0, 5, 70, 0, 0, 0, 0, 0, 0, 0, 0]],
  [1000, [20, 25, 50, 20, 10, 0, 0, 0, 0, 0, 0, 5, 15, 10, 10, 15, 10, 5, 0, 0, 5]],
  [2000, [10, 20, 30, 25, 15, 0, 15, 0, 0, 0, 0, 5, 5, 10, 15, 10, 10, 15, 0, 8, 10]],
  [3300, [0, 15, 20, 50, 5, 0, 60, 0, 0, 0, 0, 0, 0, 5, 5, 0, 10, 10, 5, 12, 10]],
  [5500, [0, 0, 10, 30, 0, 5, 85, 25, 10, 0, 25, 0, 0, 0, 0, 0, 0, 0, 5, 8, 0]],
  [8000, [0, 0, 0, 10, 0, 5, 65, 40, 30, 5, 40, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  [13000, [0, 0, 0, 0, 0, 5, 35, 35, 60, 10, 55, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  [26000, [0, 0, 0, 0, 0, 0, 10, 30, 85, 15, 60, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
  [Infinity, [0, 0, 0, 0, 0, 0, 30, 40, 70, 0, 60, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
];

export interface RollContext {
  distance: number;
  /** Parado ou de ré. */
  idle: boolean;
  /** Itens que o piloto já tem, na mão ou nos espaços: nenhum deles sai de novo, nem na versão tripla (pedido do Thiago; só a moeda vem de F13). */
  have: readonly Item[];
  /** Sorteados para ele há pouco: saem bem menos. */
  recent: readonly Item[];
  /** Casco azul e Apagão ficam um tempo fora depois de usados. */
  rareLocked: boolean;
  /** Já há uma planta em jogo: só uma por vez (F5). */
  plantOut: boolean;
  /** Fantasma em jogo: só um por vez (F38). */
  ghostOut: boolean;
}

/** Simples e triplo contam como o mesmo item. */
export const family = (item: Item): Item => RING[item]?.[0] ?? item;
/** Peso de um item que acabou de sair para o mesmo piloto: decisão nossa. */
const AGAIN = 0.15;

export function rollItem(ctx: RollContext, random: () => number): Item {
  const row = ctx.idle ? ITEM_TABLE[0]! : ITEM_TABLE.find(([d]) => ctx.distance <= d)!;
  const have = ctx.have.map(family), recent = ctx.recent.map(family);
  const allowed = (item: Item) =>
    !(ctx.idle && STRONG.has(item)) &&
    !(item === 'plant' && ctx.plantOut) &&
    !(item === 'ghost' && ctx.ghostOut) &&
    !have.includes(family(item)) &&
    !(ctx.rareLocked && (item === 'blue' || item === 'storm'));
  const weights = row[1].map((w, i) => (allowed(ITEMS[i]!) ? w * (recent.includes(family(ITEMS[i]!)) ? AGAIN : 1) : 0));
  let pick = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) {
    pick -= weights[i]!;
    if (pick < 0) return ITEMS[i]!;
  }
  return 'turbo';
}
