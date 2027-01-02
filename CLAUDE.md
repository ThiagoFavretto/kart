# Kart

Jogo de kart com itens, no navegador, para PC, com corrida online entre amigos. Responda em português do Brasil.

## Comandos
- Jogo: `npm run dev`. Servidor de salas: `npm run server` (porta 8787).
- Verificação completa: `npm run check`. Um teste: `npx vitest run tests/unit/kart.test.ts`
- Modelos 3D (só ao mudar `tools/arte`): `npm run arte`
- Medir uma pista sem abrir o jogo (volta, quedas, desvios): `node tools/pista/medir.ts 1`. Fotos dela: `PISTA=1 node tools/arte/cena.mjs PASTA nome:fração`
- Medir a sincronização online sem abrir o jogo: `node tools/rede/medir.ts 5` (quadros de ida). Fotos das pistas do menu, ao mudar cenário: `node tools/arte/mapas.mjs`
- Comparar o desempenho de duas versões construídas: `node tools/desempenho/medir.mjs DIST saida.json fotos=PASTA`, depois `comparar.mjs`
- Teste jogando no Chrome: `npm run build` e `npm run e2e`
- Modo de testes: botão no menu; entrega qualquer item. Item novo em `ITEMS` já aparece lá.

## Processo
Pesquisa, mecânicas, planejamento, specs, desenvolvimento, teste de código, teste jogando. Cada etapa tem uma skill em `.claude/skills`.
- Regra ou número de jogo vem de fonte registrada em `docs/fontes.md`. Sem fonte, marque "decisão nossa".
- O que as fontes não resolvem vai para `docs/impedimentos.md` e para o Thiago.
- "Não dá" é resposta aceita, com o motivo.

## Decisões que o código não mostra
- Cada navegador simula o próprio kart; o servidor decide itens, golpes e chegada. Motivo: o Render não tem região no Brasil.
- O servidor roda TypeScript direto no Node: imports com `.ts` e sem `enum`, `namespace` ou parâmetros-propriedade.
- Pista nova: definição em `src/sim/pistas`, no fim de `TRACKS` (a posição é o número usado na rede), e cenário do tema em `src/render`.
- Arte, sons e nomes são próprios ou de licença livre, nunca da Nintendo.
- Publicar só com pedido do Thiago.
