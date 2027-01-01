---
name: publicando-o-jogo
description: Publica o jogo de kart, com o site no GitHub Pages e o servidor de salas no Render.
disable-model-invocation: true
---

# Publicando o jogo

Publicar torna o jogo visível na internet. Só com pedido do Thiago.

1. `npm run check` e `npm run e2e` passando.
2. Confira de novo os limites em render.com/docs/free e na página de limites do GitHub Pages.
3. Servidor: o Thiago cria o serviço no Render a partir de `render.yaml` e informa o endereço.
4. Site: variável `VITE_SERVER_URL` do repositório com `wss://…`, Pages em "GitHub Actions"; o push em `main` publica.
5. Abra o endereço publicado, crie uma sala e entre de outro computador.
6. Registre endereço e data em `docs/planejamento.md`.

Senhas e chaves ficam com o Thiago; nunca no repositório.
