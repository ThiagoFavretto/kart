---
paths:
  - "src/sim/**"
  - "server/**"
---

# Simulação

- `src/sim` não importa Three.js, DOM, rede nem relógio. Roda igual no navegador e no Node.
- Um passo equivale a 1/60 s. Nada de `Date.now()` ou `Math.random()`; use o sorteio com semente do `World`.
- Constantes ficam em `constants.ts`, com o id da fonte ou "decisão nossa".
- Não crie objetos a cada passo sem necessidade: o servidor grátis tem 0,1 CPU.
