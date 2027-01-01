# Análise do jogo e do pedido

## O que é
Corrida arcade de kart em terceira pessoa com combate por itens, para até 12 pilotos, em partidas de cerca de 2 minutos. Três sistemas sustentam o gênero:

1. **Direção por habilidade:** pular, derrapar, segurar e soltar na hora certa (F1, F2).
2. **Itens que aproximam o pelotão:** quanto mais longe do líder, mais forte o item (F3, F9).
3. **Gestão de risco:** moedas, item guardado como escudo, atalho com turbo (F6, F8, F13).

Tecnicamente é um jogo 3D em tempo real com simulação a 60 passos por segundo e rede sensível a atraso. A dificuldade está na sensação de direção e no online, não na quantidade de código.

## O que faltava no pedido
| Ponto | Situação |
|---|---|
| Online ou só navegador | Resolvido pelo Thiago em 01/01/2027: correr contra outras pessoas online |
| Tamanho da primeira versão | MK8 Deluxe tem dezenas de pistas e pilotos feitos por uma equipe grande. Aqui: uma pista completa primeiro |
| Arte e som | Não havia etapa. Entrou a skill `criando-arte-e-audio` |
| Publicação | Não havia etapa. Entrou a skill `publicando-o-jogo` |
| Como medir "parecido" | Os números de F1 viram testes automáticos; a sensação é o Thiago quem julga jogando |
| Celular | Fora da primeira versão (o pedido diz PC) |
| Controle (gamepad) | Incluído, junto com teclado |

## O que não dá, ou não dá assim
- **Igual ao Mario Kart 8 Deluxe:** não. Em escala e acabamento, não é alcançável neste formato.
- **Personagens, pistas, músicas e sons da Nintendo:** não serão copiados. O Thiago informou que o uso é só entre amigos, sem venda. Isso reduz a exposição, mas não dá licença, e um jogo de fã gratuito no navegador já foi derrubado (F20). Mecânica pode ser parecida (F19). O jogo segue o mais próximo possível em direção, itens, câmera e ritmo, com arte e som próprios.
- **GitHub Pages ou Netlify sozinhos para o online:** não. Servem só arquivos (F15). O online precisa do servidor no Render.
- **Online instantâneo no Render grátis:** não. O servidor dorme após 15 min e leva cerca de 1 min para acordar (F14). O jogo avisa e espera.
- **Atraso baixo para quem está no Brasil:** não há região brasileira (F14). A mais próxima é a Virgínia. Por isso cada jogador simula o próprio kart.
- **"Nada inventado" em tudo:** não é possível. Pista, arte e alguns tempos não têm fonte. Cada um desses valores está marcado como `decisão nossa` em `src/sim/constants.ts` e em `mecanicas.md`.

## Ferramentas escolhidas
| Opção | Prós | Contras |
|---|---|---|
| **Three.js + TypeScript (escolhida)** | arquivo pequeno; a mesma simulação roda no navegador e no servidor; testes automáticos dirigem o jogo; nada a instalar além do Node, que já está no PC | sem editor visual |
| Godot 4 | editor visual; é o motor da demo Bonetide que o Thiago mandou | precisa instalar; download inicial maior; servidor separado ou Godot no servidor de 0,1 CPU |
| Unity | muito material de kart | instalação pesada, licença, build web grande |

Física própria em vez de motor físico: as fontes dão velocidade, aceleração e curva em unidades por quadro (F1), que entram direto no código.

IDE: VS Code, já instalado. Testes: Vitest e Playwright com o Chrome já instalado.
