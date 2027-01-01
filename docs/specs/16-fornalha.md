# Spec 16: Vulcão Fornalha
Estrutura lida em Grumble Volcano (F47) e Bowser's Castle do 8 (F48): salto logo após a largada, caminho sem proteção sobre a lava, bifurcação, voo de asa saindo da montanha, curva longa com lava caindo do céu. Traçado, medidas, nome e visual são nossos.
## Percurso
Largada na encosta; salto sobre uma fenda; passarela sobre o lago de lava, que se divide em duas: larga com barras de fogo ou estreita com gêiseres; subida pela montanha com prensas; voo de asa sobre a cratera; curva longa sob chuva de lava, com atalho de cinza; gêiseres na reta de chegada.
## Critérios de aceite
- [x] Volta de 45 a 65 s; os adversários usam os dois caminhos e todos terminam.
- [x] Quem cai na lava volta para a pista.
- [x] Céu, luz, chão e enfeites próprios de vulcão; lava que se mexe e brilha.
- [x] A cinza do atalho só compensa com impulso.
- [x] Mesma fluidez das outras pistas.
## Como testar
`node tools/pista/medir.ts 2` | corrida inteira e online no Chrome, com fotos de cada trecho.
