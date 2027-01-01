---
name: definindo-mecanicas
description: Define ou altera mecânicas, jogabilidade e controles do kart (direção, derrapagem, mini-turbo, itens, moedas, botões) a partir de fontes. Use ao criar uma regra de jogo, mudar um número de balanceamento, adicionar item ou ajustar controles.
---

# Definindo mecânicas

1. Leia a seção correspondente de `docs/mecanicas.md`.
2. Escreva a regra como algo testável: condição, efeito, valor, unidade (unidades do MK8 e quadros a 60 por segundo) e fonte.
3. Responda: o que o jogador vê e ouve quando acontece? Como abusaria disso? O que a comunidade reclama nessa regra?
4. Atualize `docs/mecanicas.md`, depois `src/sim/constants.ts` com o id da fonte em comentário, depois o teste em `tests/unit`.
5. Ajuste por sensação: mude um valor por vez, anote antes e depois, e peça ao Thiago para jogar. Valor com fonte A ou B só muda com a concordância dele.

Item novo precisa de: função, coluna na tabela de sorteio, se serve de escudo, o que o bloqueia, tempo parado e invencível, uso pelo computador e comportamento online.
