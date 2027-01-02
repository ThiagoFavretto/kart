# 26. Sincronização

Pedido: verificar se vale a pena uma estratégia contra atraso, como o tick rate do Counter-Strike. Cascos atravessam jogadores, duas pessoas veem coisas diferentes, e item jogado para trás ignora quem está colado. Ajuste que piora não é aceito.

## Resposta
Eram três causas, e nenhuma é o tick rate. O servidor já calcula 60 vezes por segundo e manda 20 estados por segundo.
1. **Sincronização, a principal.** Cada tela mostrava os outros onde estavam 8 quadros mais a ida e volta da rede atrás. Com 167 ms, são uns 155 pontos, dois karts e meio. Os dois se viam à frente um do outro. Quem parecia colado atrás, para o servidor já estava ao lado ou à frente, e o item passava por trás dele.
2. **Bug.** O item jogado para trás nasce 48 pontos atrás e anda 15 antes da primeira conferência. Quem estava a menos disso era pulado.
3. **Bug.** O golpe só era conferido no fim do quadro. O kart de quem joga longe anda 24 pontos de uma vez, e um casco de raspão podia passar.

## Mudança
- Os outros aparecem onde o servidor os terá quando o nosso estado chegar lá (`src/net/previsao.ts`): seguem a pista com a velocidade que tinham, e a correção some em um quarto de segundo. Compensa até 233 ms de ida e volta.
- O golpe é conferido no caminho inteiro do quadro, e no primeiro quadro o caminho começa no kart que jogou.
- O casco some da tela ao encostar, sem esperar o aviso do servidor.

## Medidas
`node tools/rede/medir.ts 5`: a sala de verdade e dois navegadores simulados, 167 ms de ida e volta.

| | Antes | Depois |
|---|---|---|
| Distância entre onde o outro aparece e onde está | 155 | 16 |
| Os 5% piores | 204 | 35 |
| Casco para trás em quem aparece a 45 a 110 pontos, com 67 ms | 0% | 100% |
| Banana para trás, mesma situação, com 67 ms | 0 a 4% | 100% |
| Tranco do outro kart por quadro, 99% dos quadros abaixo de | 0,6 | 1,5 |
| O mesmo com rede ruim (pacotes até 167 ms atrasados, Ruínas) | 30 | 8 |

Um kart tem 60 pontos, 3 m. O custo é um tranco um pouco maior com rede boa: 1,5 ponto são 7 cm.

## O que continua imperfeito
- Quando o outro muda de direção de repente ou leva um golpe, a tela leva um instante para corrigir.
- Acima de 233 ms, parte do atraso volta a aparecer.
- As medidas são de simulação; falta sentir com amigos em redes de verdade.

## Descartado
- Aumentar o tick rate: não mexe em nenhuma das três causas e pesa no servidor grátis.
- Voltar o tempo no servidor, como o Counter-Strike (F60): acertaria o que a tela de quem joga mostra, mas quem está à frente na própria tela seria atingido por algo jogado para trás.
