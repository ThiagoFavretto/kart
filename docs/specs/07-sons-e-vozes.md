# Spec 07: sons e vozes
Som de jogo de corrida, não de brinquedo, e pilotos com voz.
## Critérios de aceite
- [x] Batidas, explosões, água, derrapagem, arremessos e itens usam gravações de licença livre, tratadas e misturadas.
- [x] Cada poder tem som próprio ao usar e, quando se move, som no lugar onde está.
- [x] Seis vozes distintas; cada piloto fala ao arremessar, acertar, ser atingido, usar turbo, fazer manobra, ultrapassar e vencer.
- [x] Nenhuma fala repete a mesma gravação duas vezes seguidas; intervalo mínimo entre falas.
- [x] Origem, autor e licença de cada arquivo em `docs/licencas.md`.
- [x] Nada da Nintendo nem imitação das vozes dela.
## Como testar
medida: `npm run som` e `node tools/som/efeitos.mjs` | ouvido: só o Thiago pode julgar.
