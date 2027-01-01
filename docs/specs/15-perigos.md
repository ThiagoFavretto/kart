# Spec 15: perigos que se mexem na pista
Base das pistas novas. Lido em F47 a F51; as formas, os números e os tempos são nossos.

| Perigo | De onde vem a ideia | Regra aqui |
|---|---|---|
| Prensa | Thwomps dos castelos do Bowser e do Thwomp Ruins | sobe e desce sozinha; treme antes de cair; esmaga quem está embaixo; no chão, é parede |
| Pedra que rola | rolos do Thwomp Ruins, pedras do Bowser's Castle | desce um trecho da pista de tempos em tempos e esmaga |
| Laje que salta | pedras que sobem e descem (pedido do Thiago) | levanta de repente: quem está em cima é lançado e pode fazer manobra; levantada, é parede |
| Gêiser de lava | Lava Geysers do Bowser's Castle do 8 | borbulha, depois jorra e queima |
| Barra de fogo | Fire Bars | bolas de fogo girando em volta de um poste |
| Chuva de lava | bolas de lava do Grumble Volcano | sombra no chão mostra onde cai; queima por um instante |

Ficam de fora: pista que desmorona a cada volta (Grumble Volcano) e plataforma que anda de lado. As duas mudam o chão durante a corrida e pedem outra base.
## Critérios de aceite
- [x] A posição de cada perigo depende só do relógio da corrida: é igual em todos os computadores. Online, a diferença entre duas telas é só a diferença de atraso de rede entre elas.
- [x] Online, o golpe vale pelo que o jogador via na tela, mesmo com atraso de rede.
- [x] Todo perigo avisa antes: tremor, bolhas ou sombra.
- [x] Estrela, Foguete e Fantasma passam ilesos.
- [x] Os adversários desviam ou freiam; alguns erram, mas todos terminam.
- [x] Ninguém fica preso.
## Como testar
regra: `npx vitest run tests/unit/perigos.test.ts` | medida: `node tools/pista/medir.ts 2` e `3` | no jogo: fotos de cada perigo parado, avisando e agindo.
