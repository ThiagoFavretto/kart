# 21. Ilhas do Vento, o super mapa

Pedido: mapa grande, caminhos por cima e por baixo, mais pulos com asa. Tema escolhido por nós.

## Critérios de aceite
- [x] O dobro do comprimento do Cânion, em duas voltas de cerca de dois minutos.
- [x] Quatro voos no caminho principal, um com três argolas, e um quinto voo num desvio; mais de 20 s no ar por volta.
- [x] Quatro desvios: por cima da vila dos moinhos, por baixo do aqueduto, por baixo das passarelas do leste (sem voo) e pelas dunas de nuvem, que pedem turbo.
- [x] O caracol passa por cima de si mesmo, e o primeiro voo passa por cima da região da largada.
- [x] Doze karts do computador terminam, sem ninguém preso, e usam todos os desvios.
- [x] Cenário próprio: ilhas soltas sobre mar de nuvens, moinhos, cascatas, passarelas presas a balões.
- [x] Mesma fluidez das outras pistas.
- [x] Corrida inteira sozinho e online, com a mesma classificação nos dois computadores.

## Como testar
regra: `npx vitest run tests/unit/pistas.test.ts` | medida: `node tools/pista/medir.ts 4` | no jogo: `node tests/e2e/run.mjs ilhas onlineIlhas`
