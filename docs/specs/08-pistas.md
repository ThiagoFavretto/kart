# Spec 08: pistas grandes
## O que as pistas do Mario Kart 8 têm em comum
Lido nas páginas da Mario Wiki (F41, F42, F43). Serve de referência de estrutura; traçado, nome, tema e visual são nossos.

| Pista lida | Elementos que interessam |
|---|---|
| Water Park, Dolphin Shoals | trecho grande debaixo d'água, com caminhos que se dividem e se juntam |
| Shy Guy Falls | paredões, cachoeiras, subida longa e voo de asa na descida |
| Sunshine Airport, Cloudtop Cruise | pista elevada que passa por cima de outro trecho; rampa de voo |
| Thwomp Ruins, Wild Woods | caminhos divididos em alturas diferentes; água no meio da volta |
| Mount Wario, Dragon Driftway | sequência de saltos; curvas longas para derrapar |
| Quase todas | atalho por terreno ruim que só compensa com impulso; reta perto do fim |

## Plano de desenvolvimento
Uma etapa por vez; cada uma só começa com a anterior testada.

1. **Base da pista**: caminhos divididos, trecho por cima e por baixo, parede junto à beira em trecho elevado.
2. **Asa**: rampa de voo, planar, cair na água.
3. **Água**: direção, som e visual.
4. **Escolha de pista** no menu; na sala, quem criou escolhe.
5. **Primeira pista**: Cânion das Cachoeiras. Jogar do início ao fim, medir e ajustar. Depois vieram o Vulcão Fornalha (spec 16) e as Ruínas dos Colossos (spec 17).
6. **Próximas**, uma spec para cada, depois do retorno do Thiago sobre a primeira: montanha de neve com saltos em sequência; cidade à noite com pista elevada; templo submerso.

## Cânion das Cachoeiras
Largada entre paredões; subida com caminho dividido (beirada longa com impulso, ou passagem curta e estreita pela cachoeira); topo com rampa de manobra; ponte por cima da largada; voo de asa sobre o lago; trecho debaixo d'água com atalho de areia por fora; salto na saída; reta que passa por baixo da ponte.

## Critérios de aceite
- [x] Dois caminhos que se separam e se juntam; colocação, volta e itens valem nos dois.
- [x] Trecho por cima de outro sem que kart, objeto ou explosão passe de um andar para o outro.
- [x] Rampa de voo abre a asa sozinha; dá para virar e planar; quem cai no lago volta para a pista.
- [x] Debaixo d'água a direção muda, a tinta sai, e som e imagem mudam.
- [x] Atalho de terreno ruim só compensa com impulso.
- [x] Os adversários completam a corrida usando os dois caminhos, sem ficar presos.
- [x] A pista se escolhe no menu e na sala; todos da sala correm na mesma.
- [x] Volta de 45 a 65 s (decisão nossa).
Números da asa e da água: decisão nossa; as fontes descrevem o efeito, não os valores.
## Como testar
regra: `npx vitest run tests/unit/pistas.test.ts` | no jogo: corrida inteira na pista nova, com capturas de cada trecho, e corrida online nela.
