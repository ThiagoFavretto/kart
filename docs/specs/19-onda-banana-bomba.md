# Spec 19: área da Onda, banana para a frente e arremesso mais longe
Pedido do Thiago: a Onda mostra a área que pega; a banana pode ser jogada para a frente; bomba e banana caem mais longe, sem acertar quem jogou.
Causa do defeito: o arremesso caía a uma distância fixa e não somava a velocidade do kart, que chegava junto com a bomba.
## Critérios de aceite
- [x] Bomba e banana jogadas para a frente caem 540 à frente de onde o kart estará, parado, em velocidade máxima e com turbo.
- [x] Nas quatro pistas, correndo e com turbo logo depois do arremesso, quem joga nunca é atingido. A bomba jogada explode 20 quadros depois de tocar o chão.
- [x] Numa curva, caem na beira da pista em vez de fora dela.
- [x] Banana: o poder normal deixa atrás; "Usar poder para a frente" (R, ou analógico para a frente com o botão de poder) joga adiante (F52). Vale na mão, no trio e no Carrossel, sozinho e online.
- [x] Quem já tinha escolhido as teclas não perde a escolha.
- [x] Onda: disco, borda e cúpula do tamanho exato do alcance, acompanhando o kart enquanto atinge (18 quadros).
## Como testar
regra: `npx vitest run tests/unit/poderes.test.ts tests/unit/teclas.test.ts` | no jogo: `node tests/e2e/run.mjs controls items testes online`
