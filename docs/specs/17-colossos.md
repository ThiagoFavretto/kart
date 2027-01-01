# Spec 17: Ruínas dos Colossos
Estrutura lida em Thwomp Ruins (F49): começo ao ar livre, túnel com pedras que esmagam, pedras que rolam, três rotas, voo perto do fim. Traçado, medidas, nome, estátuas e visual são nossos.
## Percurso
Largada na selva; curva longa até o templo; corredor com prensas alternadas, ou a volta por fora, mais longa e com lajes; ladeira com pedras rolando contra os karts; voo de asa sobre o desfiladeiro; curvas fechadas entre ruínas, com atalho de mato; duas prensas antes da chegada.
## Critérios de aceite
- [x] Volta de 45 a 65 s; os adversários usam os dois caminhos e todos terminam.
- [x] O corredor sempre tem passagem para quem espera ou desvia.
- [x] Cenário de selva e templo próprio; colosso de desenho próprio, diferente do Thwomp.
- [x] O mato do atalho só compensa com impulso.
- [x] Mesma fluidez das outras pistas.
## Como testar
`node tools/pista/medir.ts 3` | corrida inteira e online no Chrome, com fotos de cada trecho.
