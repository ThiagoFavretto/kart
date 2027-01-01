# Mecânicas

Unidades do MK8: distância em unidades, tempo em quadros (60 por segundo). "Decisão nossa" = nenhuma fonte encontrada.

## Direção
| Regra | Valor | Fonte |
|---|---|---|
| Velocidade máxima, 150cc | 7,525 a 8,0 sem moedas; +0,5 com 10 moedas | F1 |
| Aceleração | por nível: limite por quadro e taxa relativa | F1 |
| Curva e derrapagem | por nível: 0,0065 a 0,0145 e 0,0145 a 0,0205, lidos como rad/quadro | F1; a leitura como rad/quadro é decisão nossa |
| Derrapar exige | 55% da velocidade para começar, 50% para manter | F1 |
| Fora da pista | 70%, 50% ou 30% da velocidade | F1 |
| Meio pelotão empurrado | o mais pesado empurra mais; peso cresce com a velocidade | F1 |

## Mini-turbo
Carga de 5 por quadro com a direção fechada, 2 nos outros casos (F2). Limiares, duração e força dependem do nível (F1). No nível 10: 256, 542 e 828 unidades; 30, 90 e 150 quadros; 1,10 da velocidade. Faíscas azul, laranja e roxa. A direção assistida bloqueia o terceiro nível (F2, F4).

## Outros impulsos
| Impulso | Valor | Fonte |
|---|---|---|
| Manobra na rampa | nível 10: 25 quadros a 1,35 | F1 |
| Largada | segurar o acelerador durante o "2"; 0,5 a 3 s; cedo demais trava | F7 |
| Vácuo | a cerca de dois veículos atrás | F6; tempo para ativar e duração são decisão nossa |
| Turbo (item) e placas | força e duração | decisão nossa |

## Itens
Nomes próprios; função equivalente à do MK8.

| Nosso item | Função | Coluna em F3 |
|---|---|---|
| Moeda | +2 moedas | moeda |
| Casca de banana | fica na pista, atrás ou jogada à frente (F52); serve de escudo atrás | banana |
| Casco verde | reto, ricocheteia; serve de escudo | casco verde |
| Casco vermelho | segue o kart à frente | casco vermelho |
| Turbo, Turbo triplo, Turbo dourado | impulso | cogumelos |
| Banana, Casco verde e Casco vermelho triplos | giram em volta, protegem, saem um por toque | F33, F34, F36 |
| Lula | tinta na tela e direção escorregadia de quem está à frente | F37 |
| Fantasma | rouba um item e deixa invisível | F38 |
| Bumerangue | três lançamentos, ida e volta | F39 |
| Bomba | explode com raio; o arremesso soma a velocidade do kart, distância e pavio decisão nossa | bob-omb |
| Estrela | 7,54 s invencível (F10) | estrela |
| Foguete | piloto automático | bullet bill |
| Apagão | atinge todos à frente | raio |
| Casco azul | corre pelo chão no meio da pista, derruba quem estiver no caminho e explode no líder (F44) | casco espinhoso |
| Bola de fogo | dez tiros em dez segundos (F25) | flor de fogo |
| Planta carnívora | morde à frente, come itens e moedas, impulso de mini-turbo por mordida (F26, F1); uma por vez em jogo (F5); alcance de 145 à frente e mordida por proximidade, decisão nossa | planta piranha |
| Onda | destrói o que está perto, inclusive o Casco azul (F6); raio 220 por 18 quadros, desenhado na tela, decisão nossa | super horn |

- **Velocidade dos projéteis:** casco verde 15 por quadro; vermelho 15 e, a menos de 420 do alvo, 13; azul 24 e 15; bola de fogo 14,5. O kart vai a cerca de 8, ou 10,8 com turbo. Decisão nossa dentro da faixa que F27 e F28 permitem: 200cc fica perto de 12, e só com impulso se escapa do casco travado.
- **Aviso de perseguição (pedido do Thiago):** ícone embaixo da tela do lado por onde vem, cresce e pulsa mais rápido ao chegar perto, com alarme próprio para cada tipo e ponto no mapa. Desenho e tempos: decisão nossa.
- Sorteio pela distância até o líder, com a tabela de F3. Ela é do MK8 de Wii U; a do Deluxe não foi encontrada. O Fantasma não está nela: chance dele, decisão nossa.
- Uma caixa por fileira: a segunda some e não dá nada; só a dupla, de dois cubos empilhados, dá dois (F45).
- Dois itens por piloto; só o primeiro é usado (F4, F9).
- Parado ou de ré não recebe item forte (F11).
- Atingido: perde 3 moedas (F8), fica parado e depois invencível pelos quadros de F1. Isso também responde à queixa de golpes em sequência (F12).

## Pistas grandes
- **Voltas por pista (F54, F55):** pista muito comprida tem menos voltas; a Ilhas do Vento tem duas. Número: decisão nossa.
- **Argolas (F55):** quem passa voando por dentro ganha o impulso de uma placa. Raio de 130: decisão nossa.
- **Molas:** tambor que joga para cima e permite manobra, como a laje dos Colossos. Decisão nossa.
- **Caminhos divididos (F43):** a posição num desvio vale a distância equivalente na pista principal, então colocação, volta e itens funcionam nos dois.
- **Atalho de terreno ruim (F43):** a areia corta a velocidade como qualquer terreno fora da pista; só compensa com impulso. Conferido em teste.
- **Asa (F42):** abre sozinha na rampa azul-clara e não se recolhe; vira-se com a direção normal. Queda, salto e aderência: decisão nossa.
- **Água (F41):** muda velocidade e direção, aparece uma hélice atrás, limpa a tinta e fecha a asa. Os números (6% mais lento, 12% menos curva): decisão nossa.
- **Cair no vão do voo:** volta do outro lado, parado e com três moedas a menos. Decisão nossa: dali não há como tomar impulso de novo.
- **Um andar por vez:** golpes, explosões e batidas não passam da ponte para a pista de baixo.
- Os adversários escolhem o caminho a cada volta e guardam o turbo para a areia.

## Controles
| Ação | Teclado | Gamepad | MK8DX (F4) |
|---|---|---|---|
| Acelerar | W ou ↑ | A | A |
| Frear, ré | S ou ↓ | B | B |
| Direção | A/D ou ←/→ | analógico esquerdo | analógico esquerdo |
| Pular, derrapar, manobra | Espaço | RB ou RT | R ou ZR |
| Item (segurar = escudo) | Enter ou E | LB ou LT | L ou ZL |
| Item para a frente (F52) | R | LB ou LT com o analógico para a frente, ou direcional para cima | L ou ZL com o analógico para a frente |
| Olhar para trás | Q | X | X |
| Pausa | Esc | Start | + |

Tudo menos a pausa se troca em Controles, no menu e na pausa (spec 18).

## Perigos da pista
Sobem, descem, giram e caem em ritmo fixo, igual para todos (F47 a F51). Tempos e medidas em `src/sim/perigos.ts` são decisão nossa (spec 15).
| Perigo | Golpe | Como escapar |
|---|---|---|
| Prensa, pedra que rola | esmaga: 1,5 s parado, perde moedas | passar quando sobe, ou pelo lado |
| Gêiser, barra de fogo, chuva de lava | queima como a bola de fogo | esperar, desviar; a barra também se pula |
| Laje que salta | nenhum: lança para o alto | estar em cima rende manobra; levantada, é parede |

## Fora da primeira versão
Antigravidade, motos, modo batalha, 50/100/200cc, pena (só existe no modo batalha).
