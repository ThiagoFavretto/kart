# Spec 03: visual polido
Quem joga vê personagens, karts, itens e cenário que parecem esculpidos e pintados, não sólidos encaixados. Diagnóstico, fontes e técnica: `docs/visual.md`.

## Itens e critérios de aceite
1. **Ferramenta de escultura**
   - [x] `npm run arte` gera todos os modelos a partir de código; o ateliê (`atelie.html`) mostra cada um de perto.
2. **Pilotos**
   - [x] Os seis se reconhecem só pela silhueta, de costas, que é como se vê na corrida.
   - [x] Têm olhos com íris e brilho, mãos no volante, roupa e partes que se fundem sem emenda.
3. **Karts**
   - [x] Carroceria curva, rodas com aro e sulcos, motor, escapes, faróis, volante e banco visíveis.
   - [x] Três carrocerias: leve, média e pesada.
4. **Itens**
   - [x] Todo item jogável tem modelo esculpido e se distingue pela forma, não só pela cor.
5. **Cenário**
   - [x] Terreno com relevo, árvores, nuvens, água com movimento, asfalto com desgaste, zebra com altura.
   - [x] Largada com pórtico e arquibancada; placas nas curvas fortes.
6. **Luz, material e efeitos**
   - [x] Reflexo do céu na pintura, sombra de contato, faísca, fumaça e fogo com forma suave.
7. **Peso**
   - [x] Arquivos de arte somam até 5 MB transferidos (eram 4 até as specs 16 e 17; decisão nossa).
   - [x] 60 quadros por segundo a 1080p neste PC com 12 karts na tela, medido.

## Evidência (01/01/2027)
| O quê | Medido |
|---|---|
| Arte transferida | 3,66 MB; página inteira 3,85 MB |
| 1920×1080, 12 karts à frente da câmera, sem limite de quadros | mediana 2,7 ms, p99 3,4 ms (60 quadros pedem 16,7 ms) |
| Primeira abertura, arquivos locais | 3,8 s, quase tudo preparo da placa de vídeo; 1,0 s nas seguintes |
| Jogo | `npm run e2e` completo passou: controles, itens, corrida inteira, online, servidor |

Só medido neste PC (RTX 3070). Em placa fraca o jogo baixa a qualidade sozinho, mas isso **não foi testado** em uma.

## Fora desta spec
Regras, velocidade de projéteis, itens novos, avisos de casco (outra conversa). Animação de esqueleto. Novas pistas.

## Como testar
ateliê: captura de cada modelo de frente, de costas e de lado | no jogo: `npm run e2e` e capturas da largada, curva, ponte e itens | desempenho: tempo de quadro na largada com 12 karts.
