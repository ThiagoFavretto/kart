# Spec 12: quantos o computador dirige na sala
"quero decidir quantos bots vão ter ou se só vai ter players."
## Critérios de aceite
- [x] Quem criou a sala escolhe de nenhum até completar 12; o padrão completa.
- [x] A corrida começa com vagas vazias, até com dois karts.
- [x] O servidor confere o número recebido.
Quem sai no meio da corrida continua sendo assumido pelo computador até ela acabar: decisão nossa.
## Como testar
regra: `npx vitest run tests/unit/net.test.ts` | no jogo: `node tests/e2e/run.mjs online` corre com 12 e depois só com os dois jogadores.
