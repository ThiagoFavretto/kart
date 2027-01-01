---
name: testando-jogando
description: Testa o jogo de kart interagindo com ele no navegador, com teclado, capturas de tela e dois jogadores online. Use depois de mudar tela, controles, som, física ou rede, e antes de publicar.
---

# Testando jogando

1. `npm run build` e depois `npm run e2e`. O roteiro abre o Chrome, dirige, usa item, termina uma corrida e cria uma sala com dois navegadores. Capturas vão para `tests/e2e/out/`.
2. Abra as capturas e olhe: a pista aparece? O kart está no chão? O HUD está legível? Algo sobreposto?
3. Explore à mão o que mudou, com `npm run dev` e `npm run server`. Em `window.__kart` há o estado do jogo para inspeção.
4. Tente quebrar: andar ao contrário, sair da pista, usar item na chegada, trocar de aba, derrubar o servidor no meio.
5. Anote em cada achado: o que fez, o que esperava, o que aconteceu, captura.

O roteiro automático não julga diversão nem sensação de direção. Diga isso no relato e peça ao Thiago para jogar.
