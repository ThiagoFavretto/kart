---
name: testando-o-codigo
description: Testa as regras do jogo de kart com testes automáticos, verificação de tipos e build. Use depois de mudar código, ao corrigir um defeito ou antes de dar uma tarefa como pronta.
---

# Testando o código

- Tudo: `npm run check`. Um arquivo: `npx vitest run tests/unit/kart.test.ts`.
- Defeito: escreva primeiro o teste que falha, depois corrija.
- Números com fonte têm teste com o valor da fonte, não com a constante do código.
- Use semente fixa no sorteio. Teste que às vezes falha é defeito, não azar.
- Simule corridas inteiras só com o computador: pegam kart preso, volta mal contada e corrida que não termina.
- Relate o que falhou com a saída. Não afrouxe o teste para passar.
