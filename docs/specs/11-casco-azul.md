# Spec 11: casco azul pelo chão
"ir até quem está em primeiro por baixo, pelo meio da pista, e atrapalhar por quem ele passar."
Substitui a Vespa azul. Fonte: F44.
## Critérios de aceite
- [x] Corre pelo chão no meio da pista; só sobe no golpe final sobre o líder.
- [x] Derruba quem encontra no caminho e segue; quem está na beira escapa; quem lançou não é atingido.
- [x] Estrela, Foguete e Fantasma passam ilesos; só a Onda o destrói.
- [x] Modelo, ícone, som e nome novos, com desenho próprio.
## Como testar
regra: `npx vitest run tests/unit/race.test.ts` | no jogo: `node tests/e2e/run.mjs items testes`
