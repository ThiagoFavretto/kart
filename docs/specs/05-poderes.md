# Spec 05: poderes
Ter todos os itens de corrida do Mario Kart 8 Deluxe, com a mesma função.

## O que o Thiago perguntou
| Dúvida | Resposta da fonte |
|---|---|
| O casco verde eram três, girando em volta do carro como escudo? | Existem os dois. O simples é lançado ou segurado atrás. O triplo gira em volta do kart, bloqueia itens, é lançado um a um e atinge quem encosta (F33, F34) |
| O nitro triplo funcionava da mesma forma? | Em parte. No 8, os três cogumelos também giram em volta e são usados um a um, mas não são escudo: quem encosta ganha o impulso (F35) |

## Itens do MK8 Deluxe que faltavam
Triplo de banana, de casco verde e de casco vermelho; lula; bumerangue; oito de uma vez; fantasma. A pena só existe no modo batalha e fica de fora.

## Critérios de aceite
- [x] Trios (óleo, casco verde, casco vermelho): o primeiro toque põe os três girando; cada toque seguinte lança um; bloqueiam projéteis e óleo; atingem quem encosta (F33, F34, F36).
- [x] Turbo triplo gira em volta, não bloqueia, e quem encosta ganha um impulso (F35).
- [x] Lula: tinta na tela de quem está à frente; direção escorrega; impulso de item, placa ou água limpa antes (F37).
- [x] Fantasma: rouba o item principal de um adversário à frente, sorteado; deixa o usuário invisível e imune, sem perder velocidade na grama; sem alvo, dá um turbo; só um por vez; não rouba oito, planta nem foguete, e o item vem inteiro (F38).
- [x] Bumerangue: até três lançamentos, para a frente ou para trás; acerta na ida e na volta; volta para a mão se houver espaço, e some se não houver (F39).
- [x] Oito (retirado na spec 20): moeda, óleo, casco verde, casco vermelho, turbo, bomba, lula e prisma giram juntos; o botão usa o que está mais à frente; quem encosta sofre o efeito (F40).
- [x] Chances de sorteio da tabela de F3. Fantasma: decisão nossa, porque a tabela do Deluxe não foi encontrada.
- [x] Tudo igual na corrida online, decidido pelo servidor.
## Como testar
unitário: um teste por regra acima | no jogo: modo de testes, com captura de cada um | online: dois navegadores.

## Nomes e decisões nossas
Oito virou Carrossel. Primeiro toque só arma o trio. Um casco armado cobre um terço da volta: com três, tudo é bloqueado; com um, há brecha. Duração da tinta: 7 s. Invisibilidade: 5 s, valor do Super Circuit.
No Carrossel online, vale a peça que o jogador viu à frente, enviada pelo navegador dele.

Conferido em 01/01/2027: `tests/unit/poderes.test.ts`, modo de testes e corrida online com dois navegadores no Chrome.
