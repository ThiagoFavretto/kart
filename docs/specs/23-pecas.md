# 23. Piloto, carro, rodas e paraquedas

Pedido: pesquisar a "meta" do Mario Kart, ver o que cada peça influencia e deixar o jogador escolher as quatro coisas antes da corrida, sozinho ou na sala.

## O que a pesquisa mostrou (F1, F58 e F59)
- Cada piloto, carro, roda e paraquedas tem pontos em cada atributo. A soma dos quatro é o nível, de 0 a 20.
- Entre o menor e o maior nível a velocidade muda pouco (7,525 a 8,0), e o turbo da derrapagem quase dobra (21 a 40 quadros no primeiro estágio). Por isso as combinações mais citadas juntam turbo e aceleração altos, como Teddy Buggy, Roller e Cloud Glider. Essa explicação é conclusão nossa a partir da tabela.

## Decisões nossas
- 6 pilotos, 5 carros, 4 rodas e 4 paraquedas: 480 combinações. Cada um copia a linha de pontos de uma peça do Mario Kart 8 Deluxe; nome e forma são próprios.
- Atributos usados: velocidade, água, ar, aceleração, peso, curva, tração e turbo. Antigravidade e invencibilidade ficaram de fora: o jogo não tem a primeira, e a segunda mudaria o equilíbrio dos golpes.
- O computador usa a montagem de fábrica do piloto, perto dos níveis que ele tinha.
- Peças na cor do piloto.

## Critérios de aceite
- [x] A tela mostra as quatro escolhas, o kart montado girando e as barras de atributos.
- [x] O nível é a soma dos pontos, e nenhuma peça é melhor que outra do mesmo tipo em tudo.
- [x] A escolha vale na física, aparece no modelo e chega aos outros jogadores.
- [x] Montagem inválida vinda da rede vira a de fábrica.
- [x] O número de desenhos por quadro não aumenta: piloto e carro são uma malha só.
