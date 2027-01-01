# Skills de terceiros

Procuradas em [skills.sh](https://www.skills.sh/) em 01/01/2027. Regra: ler o SKILL.md e todo script antes de instalar; copiar os arquivos para o repositório em vez de usar o instalador, para que nada mude sem revisão. Licença MIT nas três instaladas.

## Instaladas (só texto, sem scripts)
| Skill | Origem e commit | Por que ajuda |
|---|---|---|
| threejs-performance | cloudai-x/threejs-skills `9dd1234` | escrita para a r188, a versão que usamos |
| threejs-debug-profiler | majidmanzarpour/threejs-game-skills `def2d5b` | roteiro para tela preta, desempenho e som |
| build-game-audio-feedback | mengto/skills `e822e1e` | lista curta de boas práticas de som |

## Recusadas
| Skill | Motivo |
|---|---|
| author-game-levels (mengto) | proíbe rampas e desníveis, que são parte do jogo |
| threejs-gameplay-systems (majidmanzarpour) | cria outro projeto por script Python e empurra o motor Rapier; conflita com nossa arquitetura |
| threejs-3d-generator e threejs-audio-generator (majidmanzarpour) | dependem de serviços externos com chave; a de 3D usa a API Tripo |
| webapp-testing (anthropics) | confiável, mas exige Python; nosso teste já usa Playwright em Node |
| as demais threejs-* (cloudai-x) | ocupam contexto com assunto que não usamos agora |
| playwright-stealth-verify, anti-detect-browser | servem para burlar detecção de robôs; não têm uso aqui |
| threejs-procedural-creatures, img2threejs, tinyworld-lowpoly, blender-3d-modeling | desenho 3D; motivos em `docs/visual.md` |

Não lidas e por isso não instaladas: geradores de música e de sprites que dependem de serviço externo. O jogo usa som e modelos gerados por código.
