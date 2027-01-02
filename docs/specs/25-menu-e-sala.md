# 25. Menu inicial e sala

Pedido: organizar o menu, destacar o multiplayer, esconder de quem não lidera a sala os botões de iniciar, destacar quem entra e mostrar foto do mapa.

## Decisões nossas
- O menu inicial tem só dois caminhos: jogar com amigos, maior e primeiro, e jogar sozinho. Controles, volume e itens ficam embaixo.
- Kart e pista são escolhidos em uma segunda tela, a mesma peça de tela na corrida sozinho e na sala.
- Foto tirada do próprio jogo por `tools/arte/mapas.mjs`, com o traçado pequeno no canto.
- Lidera quem criou a sala; se sair, o próximo assume e mantém a pista escolhida.

## Critérios de aceite
- [x] Só o líder vê a escolha de pista, os adversários e o botão de começar.
- [x] Os convidados veem a foto do mapa mudar quando o líder escolhe.
- [x] Cada jogador aparece com rosto, nome, montagem e a marca de líder.
- [x] Cabe em 1366 x 768 sem rolar com três jogadores.
