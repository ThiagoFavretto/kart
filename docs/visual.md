# Visual

## Diagnóstico (01/01/2027, capturas da primeira versão)
| O que se vê | Causa | Resposta |
|---|---|---|
| Cabeça é uma bola, chassi é uma cápsula, braços são tubos | peças são primitivas inteiras, com emenda visível | esculpir por campo de distância e fundir as peças |
| De costas quase não se distingue um piloto do outro | silhueta igual; só muda a cor | forma dominante diferente para cada um |
| Tudo parece o mesmo plástico | um material só, sem reflexo de ambiente | rugosidade, metal e oclusão por vértice; céu como luz |
| Fogo são cones, faíscas são losangos | geometria opaca | partículas macias com brilho somado |
| Grama é um tom só, morros são meias-esferas | sem relevo nem variação | terreno com relevo e cor variada |
| Céu borrado | ruído de senos esticado | nuvens esculpidas e céu limpo |
| Cores lavadas | curva de tom ACES | curva neutra, que preserva cor saturada |

## Técnica
Cada modelo é um campo de distância (SDF) em `tools/arte`. A união suave funde braço com ombro e nariz com rosto, como argila. O gerador transforma o campo em malha, calcula oclusão, reduz triângulos com o meshoptimizer que já vem no Three.js e grava um único arquivo binário. Cada modelo tem uma versão leve para longe, usando os mesmos vértices.

Cor com borda nítida: uma peça por cor. Faixa pintada é a mesma superfície, um pouco maior, cortada por uma máscara.

## Alternativas avaliadas
| Opção | Decisão |
|---|---|
| Blender | não está instalado; mais poderoso para esculpir à mão, mas exige instalar e o resultado não se revisa como código. Fica como opção |
| Modelos CC0 prontos (F22) | genéricos e com estilos que não combinam entre si; não trariam os nossos pilotos |
| Gerador 3D por IA (Tripo e afins) | serviço externo com chave e custo |

## Fontes
| Id | Fonte | O que sustenta |
|---|---|---|
| V1 | [Inigo Quilez: união suave](https://iquilezles.org/articles/smin/) | fórmula da fusão entre peças |
| V2 | [Inigo Quilez: funções de distância](https://iquilezles.org/articles/distfunctions/) | formas de base |
| V3 | [Creative Bloq: silhueta](https://www.creativebloq.com/art/character-design/how-to-design-instantly-recognisable-characters-using-strong-silhouettes) | reconhecer em preto; uma forma dominante (lido pelo resumo da busca) |
| V4 | [80.lv: linguagem de formas](https://80.lv/articles/character-design-shape-language-and-readability/) | redondo é fofo, quadrado é forte, triângulo é agressivo (lido pelo resumo da busca) |
| V5 | [Mario Wiki: Mario Kart 8](https://www.mariowiki.com/Mario_Kart_8) | o jogo original corta sombra, polígonos dos outros karts e resolução quando a tela enche; metade da arte 3D veio de um estúdio grande |

Não achamos fonte oficial que descreva os materiais e a luz do Mario Kart 8. As escolhas de cor, luz e forma são **decisão nossa**.

## Skills de desenho procuradas (01/01/2027)
Nenhuma instalada.
| Skill | Motivo |
|---|---|
| threejs-procedural-creatures (linegel) | exige WebGPU e outro sistema de materiais; só parte do texto é visível |
| img2threejs (jangtrinh) | depende de scripts Python que não aparecem no pacote listado; boa parte trata de facas de Counter-Strike |
| tinyworld-lowpoly (jasonkneen) | regras de outro projeto, com estilo de blocos |
| blender-3d-modeling (terminalskills) | exige Blender; texto incompleto na página |

No lugar delas, criamos `.claude/skills/modelando-em-codigo`.
