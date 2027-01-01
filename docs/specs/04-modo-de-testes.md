# Spec 04: modo de testes
Escolher qualquer poder na hora e ver como ele funciona.
## Critérios de aceite
- [x] Botão no menu principal abre uma corrida sem contagem longa e sem fim de prova.
- [x] Painel flutuante com o ícone de todos os itens de `ITEMS`; clicar entrega o item pronto para usar, sem parar o jogo.
- [x] O painel recolhe e abre por botão e pela tecla T, e não rouba o teclado da direção.
- [x] Opção de repetir o item: ao gastar, ele volta.
- [x] Opção de adversários: correndo ou parados à frente, para servir de alvo.
- [x] Botões "receber": casco vermelho, Vespa azul (e tinta, quando a lula existir), para ver o aviso e o efeito em mim.
- [x] Não existe na corrida online.
## Como testar
no jogo: `node tests/e2e/run.mjs testes` clica em cada ícone, usa o item e confere o efeito.
Conferido em 01/01/2027 no Chrome com `node tests/e2e/run.mjs testes`. "Receber tinta" entra com a spec 05.
