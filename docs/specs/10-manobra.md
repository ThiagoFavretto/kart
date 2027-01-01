# Spec 10: a manobra acaba no ar
"fica na animação de manobra até pousar."
## Critérios de aceite
- [x] A animação dura menos de 0,8 s: uma volta do kart, ou o piloto olha para trás e comemora; depois as mãos voltam ao volante.
- [x] O impulso continua garantido e sai no pouso (F46).
- [x] Na asa, a manobra é sempre a de olhar para trás (F46).
- [x] Uma manobra por salto, como no Mario Kart 8 (F46).
## Como testar
no jogo: `node tests/e2e/run.mjs canion` confere que o gesto acabou com o kart ainda no voo.
