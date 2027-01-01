---
name: modelando-em-codigo
description: Esculpe personagens, karts, itens e cenário do jogo de kart por campos de distância em tools/arte, com foto para conferir. Use ao criar ou mudar um modelo 3D, a cor ou o material de uma peça, ou quando um modelo parecer formas geométricas encaixadas.
---

# Modelando em código

Técnica e motivos: `docs/visual.md`. Formas e operações: `tools/arte/sdf.ts`.

## Ciclo
1. Escolha a forma dominante, a que se reconhece em preto e de costas. No jogo se vê o piloto por trás.
2. Edite em `tools/arte/modelos/`. Escala: 1 unidade = 0,05 m; +z é a frente, +x é a esquerda de quem dirige.
3. Gere só o que mudou: `node tools/arte/gerar.ts piloto2 i_bomba`. Sem nomes, gera tudo.
4. Fotografe e olhe a imagem: `node tools/arte/foto.mjs saida.png "m=piloto2&v=frente,costas&col=2" 1200 600`
5. Veja em jogo, com luz e distância reais: `node tools/arte/cena.mjs PASTA "curva:0.3:0:8"` (nome, fração da volta, lado, velocidade).

Repita de 3 a 5 até não achar defeito. Modelo bom no ateliê pode falhar na pista: olhe os dois.

## O que dá aparência de esculpido
- Funda com `une(raio, ...)` o que é do mesmo material. Emenda visível só entre materiais diferentes.
- Uma peça por cor. Faixa pintada é `faixa`; cor calculada por vértice deixa a borda serrilhada.
- Varie rugosidade e metal entre as peças. Tudo igual parece plástico.

## Defeitos que já aconteceram
| Sintoma | Causa |
|---|---|
| Geração lenta ou erro de NaN | cápsula com as duas pontas no mesmo lugar |
| Peça flutuando | `roda` gira em torno da origem; use `move` por fora |
| Olho ou farol sumido | ficou dentro da superfície; empurre para fora |
| Manchas em cilindro liso | anéis fundidos no corpo; faça deles outra peça |
| Halo branco na pista | cor clara com luz própria passou do limiar do brilho |

## Limites
Arte própria, sem copiar personagem da Nintendo. `modelos.bin` fica abaixo de 4 MB comprimido; o gerador mostra o total.
