export const ITEMS = [
  'oil', 'disc', 'hunter', 'turbo', 'bomb', 'wasp', 'turbo3', 'star', 'rocket', 'storm', 'gold', 'wave', 'coin', 'fire', 'plant',
] as const;
export type Item = (typeof ITEMS)[number];

export const ITEM_LABEL: Record<Item, string> = {
  oil: 'Óleo', disc: 'Casco verde', hunter: 'Casco vermelho', turbo: 'Turbo', bomb: 'Bomba', wasp: 'Vespa azul', turbo3: 'Turbo triplo',
  star: 'Prisma', rocket: 'Foguete', storm: 'Apagão', gold: 'Turbo dourado', wave: 'Onda', coin: 'Moeda',
  fire: 'Bola de fogo', plant: 'Planta carnívora',
};

export const ITEM_HELP: Record<Item, string> = {
  oil: 'fica na pista e faz rodar; segure como escudo',
  disc: 'vai reto e ricocheteia nos muros; segure como escudo',
  hunter: 'persegue quem está logo à sua frente; segure como escudo',
  turbo: 'um impulso', turbo3: 'três impulsos', gold: 'impulsos à vontade por alguns segundos',
  bomb: 'explode e atinge quem estiver perto',
  wasp: 'persegue o primeiro colocado; só a Onda a destrói',
  star: 'invencível por alguns segundos', rocket: 'pilota sozinho em alta velocidade',
  storm: 'atinge todos que estão à sua frente', wave: 'destrói o que estiver perto, até a Vespa azul',
  coin: 'duas moedas; cada moeda aumenta a velocidade máxima',
  fire: 'dez bolas em dez segundos; aperte várias vezes',
  plant: 'morde quem e o que estiver na frente, pega moedas e dá um impulso por mordida',
};

/** Itens que podem ficar atrás do kart como escudo. */
export const HOLDABLE: ReadonlySet<Item> = new Set(['oil', 'disc', 'hunter', 'bomb']);
/** F11: negados a quem está parado ou de ré. */
const STRONG: ReadonlySet<Item> = new Set(['turbo3', 'star', 'rocket', 'storm', 'gold', 'wasp']);

/**
 * F3: MK8, Grand Prix, pilotos humanos, chances em 200. Cada linha vale até a distância indicada.
 * Ordem de ITEMS. Colunas de itens que não temos foram retiradas; o sorteio normaliza o resto.
 */
export const ITEM_TABLE: readonly (readonly [distance: number, weights: readonly number[]])[] = [
  [400, [65, 50, 5, 5, 0, 0, 0, 0, 0, 0, 0, 5, 70, 0, 0]],
  [1000, [20, 25, 50, 20, 10, 0, 0, 0, 0, 0, 0, 5, 15, 10, 10]],
  [2000, [10, 20, 30, 25, 15, 0, 15, 0, 0, 0, 0, 5, 5, 10, 15]],
  [3300, [0, 15, 20, 50, 5, 0, 60, 0, 0, 0, 0, 0, 0, 5, 5]],
  [5500, [0, 0, 10, 30, 0, 5, 85, 25, 10, 0, 25, 0, 0, 0, 0]],
  [8000, [0, 0, 0, 10, 0, 5, 65, 40, 30, 5, 40, 0, 0, 0, 0]],
  [13000, [0, 0, 0, 0, 0, 5, 35, 35, 60, 10, 55, 0, 0, 0, 0]],
  [26000, [0, 0, 0, 0, 0, 0, 10, 30, 85, 15, 60, 0, 0, 0, 0]],
  [Infinity, [0, 0, 0, 0, 0, 0, 30, 40, 70, 0, 60, 0, 0, 0, 0]],
];

export interface RollContext {
  distance: number;
  /** Parado ou de ré. */
  idle: boolean;
  /** Item já guardado: duas moedas seguidas não saem (F13). */
  other: Item | null;
  /** Vespa e Apagão ficam um tempo fora depois de usados. */
  rareLocked: boolean;
  /** Já há uma planta em jogo: só uma por vez (F5). */
  plantOut: boolean;
}

export function rollItem(ctx: RollContext, random: () => number): Item {
  const row = ctx.idle ? ITEM_TABLE[0]! : ITEM_TABLE.find(([d]) => ctx.distance <= d)!;
  const allowed = (item: Item) =>
    !(ctx.idle && STRONG.has(item)) &&
    !(item === 'plant' && ctx.plantOut) &&
    !(item === 'coin' && ctx.other === 'coin') &&
    !(ctx.rareLocked && (item === 'wasp' || item === 'storm'));
  const weights = row[1].map((w, i) => (allowed(ITEMS[i]!) ? w : 0));
  let pick = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) {
    pick -= weights[i]!;
    if (pick < 0) return ITEMS[i]!;
  }
  return 'turbo';
}
