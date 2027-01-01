# Spec 14: caixa dupla empilhada e um poder por fileira
Dois pedidos: "um cubo em cima do outro" e "limite a um por trecho". Fonte: F45.
## Critérios de aceite
- [x] A caixa dupla são dois cubos do tamanho normal, um sobre o outro; somem juntos e dão dois poderes.
- [x] Encostar em duas caixas da mesma fileira dá um poder só; as duas somem.
- [x] Na fileira seguinte pega de novo. Vale para jogador e computador, sozinho e online.
## Como testar
regra: `npx vitest run tests/unit/race.test.ts` | no jogo: foto da fileira com a caixa dupla.
