# Planejamento

## Arquitetura
```
src/sim     regras puras em TypeScript, sem tela nem rede; rodam no navegador e no servidor
src/net     protocolo e cliente WebSocket
src/render  Three.js
src/ui      menus, HUD, teclado e gamepad
src/audio   som gerado por código
server      salas, relógio, itens, adversários do computador
```
**Online:** cada navegador simula o próprio kart e manda o estado 20 vezes por segundo. O servidor roda o mesmo `World`, controla itens, golpes, moedas, adversários e a chegada, e devolve o estado de todos. Os outros karts aparecem interpolados (F18). Entre amigos, confiar na posição enviada é aceitável; o custo é não impedir trapaça.

**Sem servidor:** contra o computador, o `World` inteiro roda no navegador.

## Etapas
| Etapa | Entrega | Pronta quando |
|---|---|---|
| 1 | corrida contra 11 do computador em uma pista | três voltas completas, testes passando |
| 2 | salas online | dois navegadores na mesma corrida terminam com a mesma classificação |
| 3 | publicação | um amigo entra pelo link |
| 4 | ajuste fino com o Thiago jogando | lista de ajustes dele aplicada |
| 5 | mais pistas, pilotos, itens que faltam | specs próprias |

## Riscos
| Risco | Resposta |
|---|---|
| Direção não parece Mario Kart | números de F1 em teste; ajuste jogando |
| Servidor de 0,1 CPU não aguenta | uma sala com 12 custou 0,2% do processador deste PC (01/01/2027); confirmar no Render |
| Servidor dormindo | aviso na tela e nova tentativa |
| Queda de conexão | o computador assume o kart |
