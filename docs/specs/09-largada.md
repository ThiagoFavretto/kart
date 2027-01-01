# Spec 09: todos largam no JÁ
"os bots às vezes largam antes do timer acabar."
Causa: na sala online a contagem do servidor corria enquanto cada navegador ainda montava a pista. No cânion, os adversários apareciam andando 1,5 s antes do JÁ. Sozinho não acontecia.
## Critérios de aceite
- [x] O servidor só começa a contar com a pista na tela de todos, ou depois de 15 s.
- [x] Na contagem, o relógio de cada tela acompanha o do servidor, mesmo se o navegador engasgar.
- [x] Nenhum adversário anda antes do JÁ, sozinho e online, nas duas pistas.
## Como testar
regra: `npx vitest run tests/unit/net.test.ts` | no jogo: `node tests/e2e/run.mjs online` anota o quadro em que o primeiro adversário anda.
