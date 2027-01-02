# 22. Otimização

Pedido: o jogo pesa para alguns e fica com poucos quadros por segundo. Deixar mais leve, principalmente o cenário de fundo, sem mudar jogabilidade nem aparência.
Estado anterior: etiqueta local `antes-da-otimizacao` (commit c299801).

## O que pesava
- Começo: cada programa da placa de vídeo era preparado um por um, travando a página, e a qualidade começava no máximo e só descia devagar, a cada visita.
- Uma queda de qualidade causada por outro programa aberto valia até recarregar.
- Chão, água, lava e nuvens refaziam de 16 a 30 contas de sorteio por ponto da tela.
- O céu e o chão eram pintados antes e depois cobertos pelo resto.
- Um bloco de plantas usava o modelo detalhado inteiro se a beirada estivesse perto; as moedas usavam sempre o detalhado, até atrás da câmera.

- O brilho era pintado sobre a imagem suavizada, que era refeita inteira só para isso: um terço do tempo da placa.
- Cópias com e sem cor dividiam o material, e o Three.js trocava de programa até 19 vezes por quadro.
- Cada ultrapassagem recriava os 12 rostos da lista de posições.

## Critérios de aceite
- [x] Mesma corrida: as posições dos 12 karts são iguais, número por número, nas cinco pistas.
- [x] Mesma aparência: fotos do mesmo instante antes e depois, sem diferença visível fora das partículas sorteadas.
- [x] Menos triângulos em todas as pistas.
- [x] A queda de quadros do começo fica mais curta.
- [x] A qualidade escolhida fica guardada e pode voltar a subir.
- [x] Corridas inteiras, sozinho e online, continuam funcionando.

## Medidas
Antes e depois, na mesma corrida, 12 karts, RTX 3070 com a placa livre, 1920x1080:

| Pista | Placa por quadro (ms) | Triângulos (mil) |
|---|---|---|
| Girassóis | 2,31 → 1,75 | 1075 → 794 |
| Cânion | 2,48 → 1,81 | 1414 → 950 |
| Vulcão | 2,37 → 1,67 | 1173 → 791 |
| Ruínas | 2,29 → 1,90 | 1235 → 799 |
| Ilhas | 2,41 → 1,83 | 1727 → 1090 |

Processador 4 vezes mais lento, Ilhas do Vento: cerca de 42 → 50 quadros por segundo. Abertura do jogo neste PC: 4,5 s → 2 s.
Não foi medido em uma placa integrada de verdade; o computador de testes não tem uma.

## Defeito achado no teste
Com dez corridas abertas no mesmo PC, o aviso de que a placa terminou de preparar a pista não chegava, e o jogador ficava parado na largada. A espera agora tem limite de 4 s.

## Fora
- Limitar quadros, mudar modelos ou cores, baixar a qualidade de quem já roda bem.

## Como testar
medida: `npm run build`, guardar `dist`, e `node tools/desempenho/medir.mjs DIST saida.json fotos=PASTA` | fotos: `node tools/desempenho/comparar.mjs ANTES DEPOIS pior.png` | no jogo: `npm run e2e`
