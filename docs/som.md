# Som

Pedido do Thiago em 01/01/2027: a aceleração era repetitiva e virava ruído ruim em corrida longa; validar os outros sons.

## Causa, medida em uma corrida inteira
O motor antigo era uma onda dente de serra com nota e volume parados na reta. Sozinho, tinha quase o mesmo volume da mistura toda (-30,5 dB contra -30,0 dB): a música ficava por baixo. O tema repetia a cada 13 s; agora a sequência inteira leva mais de 2 minutos.

## Regras
- O volume do motor segue o esforço: aparece ao acelerar, derrapar e no turbo; em velocidade constante recua e deixa o vento (F29, F30).
- A nota do motor nunca fica parada; quatro marchas; kart pesado é mais grave.
- Efeitos ficam acima da música; golpe e explosão abaixam motor e música por um instante.
- Sem onda quadrada nem dente de serra pura em som que se repete.
- Batida no muro toca no máximo a cada 0,3 s; moedas seguidas sobem a escala.
- Três volumes separados (motor, efeitos, música) no menu e na pausa, guardados no navegador.
- Níveis e timbres: decisão nossa.

## Medir
`npm run som` toca uma corrida fora do tempo real e grava WAV e imagem do espectro em `tests/e2e/out`. `node tools/som/efeitos.mjs` mede cada efeito. Medida não substitui ouvido: o julgamento final é do Thiago.
