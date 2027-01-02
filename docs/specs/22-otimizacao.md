# 22. Otimização

Pedido: o jogo pesa para alguns e fica com poucos quadros por segundo. Deixar mais leve, principalmente o cenário de fundo, sem mudar jogabilidade nem aparência.
Estado anterior: etiqueta local `antes-da-otimizacao` (commit c299801).

## O que pesava
- Começo: cada programa da placa de vídeo era preparado um por um, travando a página, e a qualidade começava no máximo e só descia devagar, a cada visita.
- Uma queda de qualidade causada por outro programa aberto valia até recarregar.
- Chão, água, lava e nuvens refaziam de 16 a 30 contas de sorteio por ponto da tela.
- O céu e o chão eram pintados antes e depois cobertos pelo resto.
- Um bloco de plantas usava o modelo detalhado inteiro se a beirada estivesse perto; as moedas usavam sempre o detalhado, até atrás da câmera.

## Critérios de aceite
- [x] Mesma corrida: as posições dos 12 karts são iguais, número por número, nas cinco pistas.
- [ ] Mesma aparência: fotos do mesmo instante antes e depois, sem diferença visível fora das partículas sorteadas.
- [ ] Menos triângulos em todas as pistas.
- [ ] A queda de quadros do começo fica mais curta.
- [ ] A qualidade escolhida fica guardada e pode voltar a subir.
- [ ] Corridas inteiras, sozinho e online, continuam funcionando.

## Fora
- Limitar quadros, mudar modelos ou cores, baixar a qualidade de quem já roda bem.

## Como testar
medida: `npm run build`, guardar `dist`, e `node tools/desempenho/medir.mjs DIST saida.json fotos=PASTA` | fotos: `node tools/desempenho/comparar.mjs ANTES DEPOIS pior.png` | no jogo: `npm run e2e`
