# Spec 18: escolher os controles
"configuração para remapear os controles; soltar poder no Enter, caso não atrapalhe no navegador."
Enter não tem função do navegador sobre uma página, mas aciona o botão que estiver com foco. Por isso:
## Critérios de aceite
- [x] Enter solta o poder por padrão; E continua valendo.
- [x] Correndo, toda tecla do jogo é só do jogo, mesmo com foco em "Som" ou no painel de testes.
- [x] Enter apertado quando a corrida acaba não aciona "Correr de novo".
- [x] Fora da corrida, Enter e Espaço acionam botões como em qualquer página.
- [x] Cada ação aceita duas teclas e um botão de gamepad; a tela existe no menu e na pausa.
- [x] Tecla já usada troca de lugar, e nenhuma ação fica sem tecla.
- [x] Ctrl, Shift, Alt, Tab, Windows, Esc e F1 a F12 são recusadas, com aviso: o navegador ou o sistema usa.
- [x] A escolha fica guardada; há botão para voltar ao padrão.
## Como testar
regra: `npx vitest run tests/unit/teclas.test.ts` | no jogo: `node tests/e2e/run.mjs controls`
